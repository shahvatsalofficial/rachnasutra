// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Compares live repository rulesets with .github/rulesets/*.json.
// Usage: node scripts/check-repo-settings.mjs [--live file.json] [--files-only]
import { readFileSync } from 'node:fs';
import { REQUIRED } from './ci-gate.mjs';
import { flag, gh, list, main, read, readJson } from './lib/check.mjs';
import { parseYaml, triggers } from './lib/yaml.mjs';

export const REPO_NAME = 'shahvatsalofficial/rachnasutra';
export const wanted = () => [readJson('.github/rulesets/main.json'), readJson('.github/rulesets/tags.json')];
const rule = (rs, type) => rs?.rules?.find((r) => r.type === type);

/** The policy every main ruleset must meet. */
export function policy(rs) {
  const errors = [];
  const need = (ok, msg) => { if (!ok) errors.push(`main ruleset: ${msg}`); };
  need(rs?.enforcement === 'active', 'not active');
  need(rule(rs, 'deletion'), 'deletion allowed');
  need(rule(rs, 'non_fast_forward'), 'force push allowed');
  need(rule(rs, 'required_linear_history'), 'linear history not required');
  const pr = rule(rs, 'pull_request')?.parameters;
  need(pr, 'pull request not required');
  if (pr) {
    need(pr.required_approving_review_count === 0, 'approvals above 0');
    need(pr.require_code_owner_review === false, 'code owner review required');
    need(pr.required_review_thread_resolution === false, 'conversation resolution required');
  }
  const checks = rule(rs, 'required_status_checks')?.parameters;
  need(checks?.required_status_checks?.some((c) => c.context === 'ci-gate'), 'ci-gate is not required');
  need(checks?.strict_required_status_checks_policy === false, 'branch must be up to date');
  const bypass = rs?.bypass_actors;
  need(Array.isArray(bypass) && bypass.length === 1 && bypass[0].actor_type === 'RepositoryRole' && bypass[0].actor_id === 5 && bypass[0].bypass_mode === 'pull_request', 'bypass is not owner through a pull request only');
  return errors;
}

export function tagPolicy(rs) {
  const errors = [];
  if (rs?.target !== 'tag' || rs?.enforcement !== 'active') errors.push('tag ruleset: not an active tag ruleset');
  if (!rs?.conditions?.ref_name?.include?.includes('refs/tags/v*')) errors.push('tag ruleset: does not cover v* tags');
  for (const t of ['deletion', 'update', 'non_fast_forward']) if (!rule(rs, t)) errors.push(`tag ruleset: missing ${t}`);
  if (rs?.bypass_actors?.length) errors.push('tag ruleset: has a bypass');
  return errors;
}

/** Every key in `want` must match `live`. Extra keys GitHub adds are ignored. */
function diff(want, live, at, out) {
  if (Array.isArray(want)) {
    if (!Array.isArray(live) || live.length !== want.length) { out.push(`${at}: expected ${want.length} item(s)`); return; }
    want.forEach((w, i) => diff(w, w?.type ? live.find((l) => l?.type === w.type) : live[i], `${at}[${w?.type ?? i}]`, out));
  } else if (want && typeof want === 'object') {
    if (!live || typeof live !== 'object') { out.push(`${at}: missing`); return; }
    for (const k of Object.keys(want)) diff(want[k], live[k], `${at}.${k}`, out);
  } else if (want !== live) out.push(`${at}: expected ${JSON.stringify(want)}, found ${JSON.stringify(live)}`);
}

export function drift(expected, live) {
  const errors = [];
  for (const rs of expected) {
    const found = live.find((l) => l.name === rs.name);
    if (!found) { errors.push(`${rs.name}: ruleset is missing`); continue; }
    if (!('bypass_actors' in found)) { errors.push(`NOT_RUN ${rs.name}: this token cannot read bypass actors`); continue; }
    diff(rs, found, rs.name, errors);
  }
  return errors;
}

export function liveRulesets(repo = REPO_NAME) {
  const all = JSON.parse(gh(['api', `repos/${repo}/rulesets?includes_parents=false`]));
  return all.map((r) => JSON.parse(gh(['api', `repos/${repo}/rulesets/${r.id}`])));
}

function afterGate(jobs, job, seen = new Set()) {
  if (seen.has(job)) return false;
  seen.add(job);
  return [].concat(jobs[job]?.needs ?? []).some((n) => n === 'ci-gate' || afterGate(jobs, n, seen));
}

/** Every pull request job must be needed by ci-gate. */
export function gateCoverage(workflows) {
  const errors = [];
  const ci = workflows['ci.yml'];
  const gateJob = ci?.jobs?.['ci-gate'];
  if (!gateJob) return ['ci.yml: no ci-gate job'];
  const needs = [].concat(gateJob.needs ?? []);
  for (const [file, wf] of Object.entries(workflows)) {
    const on = triggers(wf);
    if (!on.includes('pull_request') && !on.includes('pull_request_target')) continue;
    for (const job of Object.keys(wf.jobs ?? {})) {
      if (file === 'ci.yml' && job === 'ci-gate') continue;
      // A follow-up that runs only after ci-gate passed cannot gate itself.
      if (file === 'ci.yml' && afterGate(wf.jobs, job)) continue;
      if (file !== 'ci.yml' || !needs.includes(job)) errors.push(`${file}: pull request job ${job} is missing from ci-gate`);
    }
  }
  for (const job of REQUIRED) if (!needs.includes(job)) errors.push(`ci-gate does not need ${job}`);
  for (const ev of ['pull_request', 'push']) {
    const cfg = ci.on?.[ev] ?? {};
    if (cfg.paths || cfg['paths-ignore'] || cfg['branches-ignore']) errors.push(`ci.yml: path filter on ${ev}`);
  }
  if (gateJob.if !== 'always()') errors.push('ci-gate must run with if: always()');
  const m = ci.jobs.test?.strategy?.matrix ?? {};
  if (JSON.stringify(m.os) !== '["ubuntu-latest","windows-latest"]' || JSON.stringify(m.node) !== '[22,24,26]') errors.push('test matrix must be Windows and Linux on Node 22, 24, 26');
  return errors;
}

export const workflows = () => Object.fromEntries(list('.github/workflows').filter((f) => /\.ya?ml$/.test(f)).map((f) => [f.split('/').pop(), parseYaml(read(f), f)]));

export function checkFiles() {
  const [m, t] = wanted();
  return [...policy(m), ...tagPolicy(t), ...gateCoverage(workflows())];
}

main(import.meta.url, 'check-repo-settings', () => {
  const errors = checkFiles();
  if (flag('--files-only')) return errors;
  const file = flag('--live');
  const live = typeof file === 'string' ? JSON.parse(readFileSync(file, 'utf8')) : liveRulesets();
  return [...errors, ...drift(wanted(), live)];
});
