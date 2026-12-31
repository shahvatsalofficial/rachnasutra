// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Enforces the delivery rules on workflows, CODEOWNERS, the ruleset and docs.
import { DOCS, HTML, has, list, main, read, readJson, rootArg, section } from './lib/check.mjs';
import { parseYaml, triggers } from './lib/yaml.mjs';

export const RULES = [
  'No macOS runners in CI.',
  'CODEOWNERS lists @vatsalshah-ai.',
  'The main ruleset asks for 0 approvals and no code owner review.',
  'No pull request job waits for a manual approval.',
  'No blocking Lighthouse, live-URL or online vulnerability check on pull requests.',
  'Every job has timeout-minutes of 10 or less.',
];

const TOP = ['name', 'run-name', 'on', 'permissions', 'env', 'defaults', 'concurrency', 'jobs'];
const JOB = ['name', 'needs', 'if', 'runs-on', 'timeout-minutes', 'permissions', 'env', 'defaults', 'strategy', 'steps', 'outputs', 'environment', 'concurrency', 'continue-on-error', 'container', 'services'];
const STEP = ['name', 'id', 'if', 'uses', 'with', 'run', 'shell', 'env', 'working-directory', 'continue-on-error', 'timeout-minutes'];
const FLAKY = [/lighthouse/i, /npm audit/, /--mode browser/, /osv-scanner/, /\b(curl|wget)\b[^\n]*https?:\/\/(?!127\.0\.0\.1|localhost)/, /--url https?:\/\/(?!127\.0\.0\.1|localhost)/];

const unknown = (obj, allowed, at) => Object.keys(obj ?? {}).filter((k) => !allowed.includes(k)).map((k) => `NOT_RUN ${at}: unknown key ${k}`);

export function checkWorkflow(file, text) {
  let wf;
  let on;
  try {
    wf = parseYaml(text, file);
    on = triggers(wf);
  } catch (e) {
    return [`NOT_RUN ${e.message}`];
  }
  const errors = unknown(wf, TOP, file);
  if (!wf.jobs || typeof wf.jobs !== 'object') return [...errors, `NOT_RUN ${file}: no jobs`];
  const pr = on.includes('pull_request') || on.includes('pull_request_target');
  for (const [id, job] of Object.entries(wf.jobs)) {
    const at = `${file}#${id}`;
    errors.push(...unknown(job, JOB, at));
    const runners = JSON.stringify([job['runs-on'], job.strategy?.matrix ?? null]);
    if (/macos/i.test(runners)) errors.push(`${at}: macOS runner`);
    const t = job['timeout-minutes'];
    if (typeof t !== 'number' || t <= 0 || t > 10) errors.push(`${at}: timeout-minutes must be 10 or less`);
    if (!Array.isArray(job.steps)) { errors.push(`NOT_RUN ${at}: no steps`); continue; }
    if (pr && job.environment) errors.push(`${at}: waits on an environment`);
    for (const s of job.steps) {
      errors.push(...unknown(s, STEP, at));
      if (!pr) continue;
      const uses = String(s.uses ?? '');
      const run = String(s.run ?? '');
      if (/manual-approval|trstringer|wait-for-approval/i.test(uses)) errors.push(`${at}: manual approval`);
      if (s['continue-on-error'] === true || job['continue-on-error'] === true) continue;
      if (FLAKY.some((re) => re.test(run) || re.test(uses))) errors.push(`${at}: blocking flaky check in "${s.name ?? run.slice(0, 40)}"`);
      if (uses.startsWith('actions/dependency-review-action') && s.with?.['warn-only'] !== true) errors.push(`${at}: dependency review blocks on an online lookup`);
    }
  }
  return errors;
}

export function checkOwners(text) {
  const lines = text.split('\n').map((l) => l.replace(/#.*/, '').trim()).filter(Boolean);
  return lines.some((l) => l.split(/\s+/).slice(1).includes('@vatsalshah-ai')) ? [] : ['CODEOWNERS does not list @vatsalshah-ai'];
}

export function checkRuleset(rs) {
  const p = rs?.rules?.find((r) => r.type === 'pull_request')?.parameters;
  if (!p) return ['NOT_RUN ruleset: no pull_request rule'];
  const errors = [];
  if (p.required_approving_review_count !== 0) errors.push('ruleset asks for approvals');
  if (p.require_code_owner_review !== false) errors.push('ruleset requires code owner review');
  return errors;
}

export function checkPlatforms(files) {
  const errors = [];
  for (const [f, text] of Object.entries(files)) {
    if (/Windows, macOS,? (and )?Linux|operatingSystem"?:\s*['"][^'"]*macOS/.test(text)) errors.push(`${f}: macOS is listed as supported`);
  }
  for (const f of ['README.md', 'docs/compatibility.md', `${DOCS}/26-support-matrix.md`]) {
    if (!/macOS[^\n]*not tested/i.test(files[f] ?? '')) errors.push(`${f}: macOS is not shown as not tested`);
  }
  return errors;
}

export function checkTemplates(files) {
  const errors = [];
  for (const [f, text] of Object.entries(files)) {
    const body = f === 'CONTRIBUTING.md' ? section(text, 'Delivery rules') ?? '' : text;
    for (const r of RULES) if (!body.includes(r)) errors.push(`${f}: missing rule "${r}"`);
  }
  return errors;
}

export function check(root) {
  const r = (f) => read(f, root);
  const errors = [];
  const wfs = list('.github/workflows', root).filter((f) => /\.ya?ml$/.test(f));
  if (!wfs.length) return ['NOT_RUN: no workflows'];
  for (const f of wfs) errors.push(...checkWorkflow(f, r(f)));
  errors.push(...checkOwners(r('.github/CODEOWNERS')));
  errors.push(...checkRuleset(readJson('.github/rulesets/main.json', root)));
  const plat = ['README.md', 'docs/compatibility.md', 'scripts/build-docs.mjs', `${HTML}/index.html`, ...list(DOCS, root).filter((f) => /^documents\/rachnasutra\/[^/]+\.md$/.test(f))];
  errors.push(...checkPlatforms(Object.fromEntries(plat.filter((f) => has(f, root)).map((f) => [f, r(f)]))));
  const tpl = ['CONTRIBUTING.md', '.github/PULL_REQUEST_TEMPLATE.md', ...list('.github/ISSUE_TEMPLATE', root).filter((f) => !f.endsWith('config.yml'))];
  errors.push(...checkTemplates(Object.fromEntries(tpl.map((f) => [f, r(f)]))));
  return errors;
}

main(import.meta.url, 'check-delivery-rules', () => check(rootArg()));
