// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Small GitHub and npm readers shared by the release and safety-net scripts.
import { gh, npm } from './check.mjs';

export const repo = () => process.env.GITHUB_REPOSITORY || 'shahvatsalofficial/rachnasutra';
export const api = (p, opts) => JSON.parse(gh(['api', `repos/${repo()}/${p}`], opts) || 'null');

export function validSha(sha) {
  if (!/^[0-9a-f]{40}$/.test(sha ?? '')) throw new Error('commit sha is missing or malformed');
  return sha;
}

/** True when sha is main or one of its ancestors. */
export function onMain(sha) {
  const c = api(`compare/main...${validSha(sha)}`);
  return c.status === 'identical' || c.status === 'behind';
}

/** The newest ci-gate check run for exactly this commit, or null. */
export function gateRun(sha) {
  const runs = api(`commits/${validSha(sha)}/check-runs?check_name=ci-gate&filter=latest`).check_runs ?? [];
  const run = runs.filter((r) => r.name === 'ci-gate' && r.head_sha === sha && r.app?.slug === 'github-actions').sort((a, b) => b.id - a.id)[0];
  return run ? { name: run.name, head_sha: run.head_sha, status: run.status, conclusion: run.conclusion, url: run.html_url } : null;
}

/** true when published, false when absent. Throws when the registry cannot be read. */
export function onNpm(name, version) {
  const out = npm(['view', `${name}@${version}`, 'version', '--json']);
  if (out.status === 0) return Boolean(out.stdout.trim());
  if (/E404/.test(`${out.stdout}${out.stderr}`)) return false;
  throw new Error(`npm registry unreadable: ${(out.stderr || '').trim().slice(0, 200)}`);
}

/** Open one issue per label, or update the open one. */
export function upsertIssue(label, title, body) {
  gh(['label', 'create', label, '--repo', repo(), '--force', '--color', 'B60205']);
  const open = JSON.parse(gh(['issue', 'list', '--repo', repo(), '--label', label, '--state', 'open', '--json', 'number']));
  if (open[0]) {
    gh(['issue', 'edit', String(open[0].number), '--repo', repo(), '--title', title, '--body-file', '-'], { input: body });
    return open[0].number;
  }
  const url = gh(['issue', 'create', '--repo', repo(), '--label', label, '--title', title, '--body-file', '-'], { input: body }).trim();
  return Number(url.split('/').pop());
}

export function closeIssues(label, comment) {
  const open = JSON.parse(gh(['issue', 'list', '--repo', repo(), '--label', label, '--state', 'open', '--json', 'number']));
  for (const i of open) gh(['issue', 'close', String(i.number), '--repo', repo(), '--comment', comment]);
  return open.length;
}
