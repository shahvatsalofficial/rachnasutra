#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Enable auto-merge for a Dependabot pull request only when the change is a safe
// dependency bump, ci-gate passed and main requires ci-gate.
import { isDeepStrictEqual } from 'node:util';
import { readFileSync } from 'node:fs';
import { flag, gh, main } from './lib/check.mjs';
import { api, gateRun, repo } from './lib/github.mjs';

const BOT = 'dependabot[bot]';
const WORKFLOW = /^(\.github\/workflows\/[^/]+|action\/action)\.ya?ml$/;
const MARKER = '<!-- rachnasutra-automerge -->';

export function parseSemver(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version ?? '');
  return m ? { major: +m[1], minor: +m[2], patch: +m[3] } : null;
}

/** Patch, or minor when allowed and the major is above 0. Never a downgrade. */
export function isSafeBump(from, to, { minor = true } = {}) {
  const a = parseSemver(from);
  const b = parseSemver(to);
  if (!a || !b || a.major !== b.major) return false;
  if (a.minor !== b.minor) return minor && a.major > 0 && b.minor > a.minor;
  return b.patch >= a.patch;
}

function rangeBump(from, to, opts) {
  const re = /^([\^~]?)(\d+\.\d+\.\d+)$/;
  const a = re.exec(from ?? '');
  const b = re.exec(to ?? '');
  return Boolean(a && b && a[1] === b[1] && isSafeBump(a[2], b[2], opts));
}

export function reviewPackage(before, after) {
  const a = JSON.parse(before);
  const b = JSON.parse(after);
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (k === 'dependencies' || k === 'devDependencies') continue;
    if (!isDeepStrictEqual(a[k], b[k])) return `package.json ${k} changed`;
  }
  for (const [k, minor] of [['dependencies', false], ['devDependencies', true]]) {
    const x = a[k] ?? {};
    const y = b[k] ?? {};
    if (!isDeepStrictEqual(Object.keys(x).sort(), Object.keys(y).sort())) return `package.json ${k} list changed`;
    for (const name of Object.keys(x)) if (x[name] !== y[name] && !rangeBump(x[name], y[name], { minor })) return `unsafe ${k} change ${name} ${x[name]} -> ${y[name]}`;
  }
  return null;
}

export function reviewLock(before, after) {
  const a = JSON.parse(before);
  const b = JSON.parse(after);
  if (a.lockfileVersion !== b.lockfileVersion || a.name !== b.name || a.version !== b.version) return 'lockfile header changed';
  const pa = a.packages ?? {};
  const pb = b.packages ?? {};
  for (const [key, next] of Object.entries(pb)) {
    const prev = pa[key];
    if (!prev) return `new lockfile entry ${key}`;
    if (key === '') {
      const why = reviewPackage(JSON.stringify(prev), JSON.stringify(next));
      if (why) return `lockfile root: ${why}`;
      continue;
    }
    if (next.resolved && !next.resolved.startsWith('https://registry.npmjs.org/')) return `unexpected source for ${key}`;
    if (next.hasInstallScript && !prev.hasInstallScript) return `new install script in ${key}`;
    if (prev.dev && !next.dev) return `${key} became a runtime dependency`;
    if (prev.version !== next.version && !isSafeBump(prev.version, next.version, { minor: next.dev === true })) return `unsafe bump ${key} ${prev.version} -> ${next.version}`;
  }
  return null;
}

export function reviewFiles(files) {
  const names = Object.keys(files ?? {});
  if (!names.length) return 'pull request changes no files';
  for (const name of names) {
    const { before, after } = files[name];
    if (typeof before !== 'string' || typeof after !== 'string') return `${name} was added or removed`;
    let why;
    try {
      if (name === 'package.json') why = reviewPackage(before, after);
      else if (name === 'package-lock.json') why = reviewLock(before, after);
      else if (WORKFLOW.test(name) || name === 'Dockerfile') why = `${name}: GitHub Actions and Docker updates are merged by hand`;
      else why = `unexpected file ${name}`;
    } catch {
      why = `${name} could not be read`;
    }
    if (why) return why;
  }
  return null;
}

export function requiresGate(rules) {
  return Array.isArray(rules) && rules.some((r) => r.type === 'required_status_checks' && r.parameters?.required_status_checks?.some((c) => c.context === 'ci-gate'));
}

/** merge, hold or ignore. */
export function decide(s) {
  const hold = (reason, quiet = false) => ({ action: 'hold', reason, quiet });
  if (s.author !== BOT) return { action: 'ignore', reason: 'not a Dependabot pull request' };
  if (s.enabled !== 'true') return hold('AUTOMERGE_ENABLED is not true', true);
  if (!requiresGate(s.rules)) return hold('could not confirm that main requires ci-gate', true);
  if (!s.commits?.length || s.commits.some((c) => c !== BOT)) return hold('a commit is not from Dependabot');
  if (s.gate?.conclusion !== 'success' || s.gate.head_sha !== s.sha) return hold(`ci-gate is ${s.gate?.conclusion ?? 'missing'}`);
  const why = reviewFiles(s.files);
  if (why) return hold(why);
  return { action: 'merge', reason: 'safe dependency update' };
}

function content(file, ref) {
  try {
    const c = api(`contents/${file}?ref=${ref}`);
    return Buffer.from(c.content, 'base64').toString('utf8');
  } catch { return null; }
}

function gather(number) {
  const pr = api(`pulls/${number}`);
  const s = { author: pr.user?.login, enabled: process.env.AUTOMERGE_ENABLED ?? '', sha: pr.head.sha, autoMerge: Boolean(pr.auto_merge), state: pr.state };
  if (s.author !== BOT || s.enabled !== 'true') return s;
  try { s.rules = api('rules/branches/main'); } catch { s.rules = null; }
  if (!requiresGate(s.rules)) return s;
  s.commits = api(`pulls/${number}/commits?per_page=100`).map((c) => c.author?.login ?? '');
  s.gate = gateRun(pr.head.sha);
  const list = api(`pulls/${number}/files?per_page=100`);
  const base = api(`compare/${pr.base.sha}...${pr.head.sha}`).merge_base_commit.sha;
  s.files = Object.fromEntries(list.map((f) => [f.filename, f.status === 'modified' ? { before: content(f.filename, base), after: content(f.filename, pr.head.sha) } : { before: null, after: null }]));
  return s;
}

function flagPr(number, reason) {
  gh(['label', 'create', 'needs-attention', '--repo', repo(), '--force', '--color', 'D93F0B']);
  gh(['pr', 'edit', String(number), '--repo', repo(), '--add-label', 'needs-attention']);
  const body = `${MARKER}\nAuto-merge held: ${reason}.\n\nReview it and merge by hand, or close it.`;
  const mine = api(`issues/${number}/comments?per_page=100`).find((c) => c.user?.type === 'Bot' && c.body?.startsWith(MARKER));
  if (mine) gh(['api', '--method', 'PATCH', `repos/${repo()}/issues/comments/${mine.id}`, '-f', `body=${body}`]);
  else gh(['pr', 'comment', String(number), '--repo', repo(), '--body-file', '-'], { input: body });
}

main(import.meta.url, 'dependabot-automerge', () => {
  const file = flag('--fixture');
  if (typeof file === 'string') {
    console.log(JSON.stringify(decide(JSON.parse(readFileSync(file, 'utf8')))));
    return [];
  }
  const number = Number(process.env.PR_NUMBER);
  if (!Number.isInteger(number) || number < 1) return ['PR_NUMBER is not a positive integer'];
  const s = gather(number);
  if (s.state !== 'open') return [];
  const d = decide(s);
  console.log(`${d.action}: ${d.reason}`);
  if (d.action === 'ignore') return [];
  if (d.action === 'hold') {
    if (s.autoMerge) gh(['pr', 'merge', String(number), '--repo', repo(), '--disable-auto']);
    if (!d.quiet) flagPr(number, d.reason);
    return [];
  }
  gh(['pr', 'merge', String(number), '--repo', repo(), '--auto', '--squash', '--match-head-commit', s.sha]);
  return [];
});
