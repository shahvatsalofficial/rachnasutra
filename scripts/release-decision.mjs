// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Decides whether a commit may be published. Anything missing or unreadable stops.
// Usage: node scripts/release-decision.mjs [--fixture file.json] [--gate-only]
import { appendFileSync, readFileSync } from 'node:fs';
import { flag, main, read, readJson } from './lib/check.mjs';
import { api, gateRun, onMain, onNpm, validSha } from './lib/github.mjs';

export function changelogSection(text, version) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const i = lines.findIndex((l) => l === `## ${version}` || l.startsWith(`## ${version} `) || l.startsWith(`## [${version}]`));
  if (i < 0) return null;
  let j = i + 1;
  while (j < lines.length && !lines[j].startsWith('## ')) j++;
  return lines.slice(i + 1, j).join('\n').trim() || null;
}

/** Commit on main and a successful ci-gate for that exact commit. */
export function gateDecision(f) {
  const errors = [];
  if (!/^[0-9a-f]{40}$/.test(f?.sha ?? '')) return ['stop: commit sha missing'];
  if (f.onMain !== true) errors.push('stop: commit is not on main');
  const g = f.gate;
  if (!g || g.name !== 'ci-gate') errors.push('stop: no ci-gate result');
  else if (g.head_sha !== f.sha) errors.push('stop: ci-gate result is for another commit');
  else if (g.status !== 'completed' || g.conclusion !== 'success') errors.push(`stop: ci-gate is ${g.conclusion ?? g.status}`);
  return errors;
}

export function decide(f) {
  const errors = gateDecision(f);
  const v = f?.version;
  if (!/^\d+\.\d+\.\d+$/.test(v ?? '')) return [...errors, 'stop: package version missing'];
  if (f.ref?.startsWith('refs/tags/')) {
    if (f.ref !== `refs/tags/v${v}`) errors.push(`stop: tag ${f.ref.slice(10)} does not match ${v}`);
  } else if (f.ref !== 'refs/heads/main') errors.push(`stop: run from ${f.ref ?? 'an unknown ref'}, expected main or v${v}`);
  const notes = typeof f.changelog === 'string' ? changelogSection(f.changelog, v) : null;
  if (!notes) errors.push(`stop: CHANGELOG.md has no ${v} section`);
  else if (!/^What changed for me:/m.test(notes)) errors.push('stop: release notes miss What changed for me');
  if (f.published !== false) errors.push(f.published === true ? `stop: ${v} is already on npm` : 'stop: npm state unknown');
  return errors;
}

export function gather(sha, { gateOnly = false } = {}) {
  validSha(sha);
  const facts = { sha, onMain: onMain(sha), gate: gateRun(sha) };
  if (gateOnly) return facts;
  const pkg = readJson('package.json');
  return { ...facts, ref: process.env.GITHUB_REF, version: pkg.version, changelog: read('CHANGELOG.md'), published: onNpm(pkg.name, pkg.version) };
}

main(import.meta.url, 'release-decision', () => {
  const file = flag('--fixture');
  const gateOnly = flag('--gate-only') === true;
  const facts = typeof file === 'string' ? JSON.parse(readFileSync(file, 'utf8')) : gather(process.env.RELEASE_SHA || process.env.GITHUB_SHA, { gateOnly });
  const errors = gateOnly ? gateDecision(facts) : decide(facts);
  if (gateOnly && typeof file !== 'string' && process.env.GITHUB_OUTPUT) {
    const current = !errors.length && api('git/ref/heads/main').object.sha === facts.sha;
    appendFileSync(process.env.GITHUB_OUTPUT, `current=${current}\n`);
  }
  if (!errors.length) console.log(gateOnly ? `gate passed for ${facts.sha}` : `publish ${facts.version} from ${facts.sha}`);
  return errors;
});
