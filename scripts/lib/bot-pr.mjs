// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opens a pull request with changed working-tree files through the GitHub API.
// No token is written to the git config. When GitHub refuses the pull request,
// an issue links to the branch so the change is not lost.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ROOT, at, gh } from './check.mjs';
import { repo, upsertIssue, validSha } from './github.mjs';

export const REVIEWERS = ['vatsalshah-ai', 'vatsalshah12'];

export function changedFiles(cwd = ROOT) {
  const out = spawnSync('git', ['status', '--porcelain', '-z', '--untracked-files=all'], { cwd, encoding: 'utf8' });
  if (out.status !== 0) throw new Error('git status failed');
  return out.stdout.split('\0').filter(Boolean).map((e) => ({ path: e.slice(3), deleted: e.slice(0, 2).includes('D') }));
}

export function branchName(prefix, sha) {
  if (!/^[a-z0-9-]+$/.test(prefix)) throw new Error('bad branch prefix');
  return `bot/${prefix}-${validSha(sha).slice(0, 12)}`;
}

function caller(token) {
  const env = { ...process.env, GH_TOKEN: token };
  return (method, p, body) => {
    const args = ['api', '--method', method, `repos/${repo()}/${p}`];
    const out = body ? gh([...args, '--input', '-'], { env, input: JSON.stringify(body) }) : gh(args, { env });
    return out ? JSON.parse(out) : null;
  };
}

export function openPr({ prefix, title, body, files = changedFiles(), read = (p) => readFileSync(at(p)) }) {
  if (!files.length) return null;
  const app = process.env.APP_TOKEN;
  const call = caller(app || process.env.GH_TOKEN);
  const base = validSha(call('GET', 'git/ref/heads/main').object.sha);
  if (process.env.GITHUB_SHA && process.env.GITHUB_SHA !== base) throw new Error('main moved during this run; the next run will try again');
  const branch = branchName(prefix, base);
  const owner = repo().split('/')[0];
  const existing = call('GET', `pulls?state=all&head=${owner}:${branch}`);
  if (existing.length) return existing[0].html_url;
  const tree = files.map((f) => {
    if (f.deleted) return { path: f.path, mode: '100644', type: 'blob', sha: null };
    const blob = call('POST', 'git/blobs', { content: read(f.path).toString('base64'), encoding: 'base64' });
    return { path: f.path, mode: '100644', type: 'blob', sha: blob.sha };
  });
  const parent = call('GET', `git/commits/${base}`);
  const t = call('POST', 'git/trees', { base_tree: parent.tree.sha, tree });
  const who = { name: 'github-actions[bot]', email: '41898282+github-actions[bot]@users.noreply.github.com' };
  const commit = call('POST', 'git/commits', { message: `${title}\n\nSigned-off-by: ${who.name} <${who.email}>`, tree: t.sha, parents: [base], author: who, committer: who });
  try { call('POST', 'git/refs', { ref: `refs/heads/${branch}`, sha: commit.sha }); } catch {
    call('PATCH', `git/refs/heads/${branch}`, { sha: commit.sha, force: true });
  }
  let pr;
  try {
    pr = call('POST', 'pulls', { title, head: branch, base: 'main', body });
  } catch (e) {
    upsertIssue(`bot-${prefix}`, title, `${body}\n\nGitHub did not allow this workflow to open a pull request (${e.message}). Open it from https://github.com/${repo()}/compare/main...${branch}?expand=1 or configure the automation GitHub App.`);
    return null;
  }
  try { call('POST', `pulls/${pr.number}/requested_reviewers`, { reviewers: REVIEWERS }); } catch (e) { console.log(`review request skipped: ${e.message}`); }
  if (!app) gh(['workflow', 'run', 'ci.yml', '--repo', repo(), '--ref', branch]);
  return pr.html_url;
}
