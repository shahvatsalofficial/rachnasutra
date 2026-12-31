// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Safety net for main: catch up missing checks, report a red main and revert a bad bot merge.
// Usage: node scripts/safety-net.mjs [--fixture file.json] [--dry-run]
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ROOT, flag, gh, main } from './lib/check.mjs';
import { api, closeIssues, gateRun, repo, upsertIssue, validSha } from './lib/github.mjs';

export const LABEL = 'main-red';
export const BOTS = ['dependabot[bot]', 'github-actions[bot]'];
export const revertBranch = (sha) => `revert/${sha.slice(0, 12)}`;

export function isBotMerge(commit) {
  const author = commit?.author;
  if (!author || author.type !== 'Bot') return false;
  if (commit.isRevert || commit.mergedBy !== 'Bot') return false;
  return BOTS.includes(author.login) || /\[bot\]$/.test(author.login ?? '');
}

/** Decide what to do. Pure. */
export function plan(s) {
  if (!/^[0-9a-f]{40}$/.test(s?.sha ?? '')) throw new Error('no main commit');
  const actions = [];
  const g = s.gate;
  if (!g) {
    if (!s.ciRunning && (s.ciRuns ?? 0) < 2) actions.push({ do: 'start-ci', sha: s.sha });
    return actions;
  }
  if (g.status !== 'completed') return actions;
  if (g.conclusion === 'success') {
    if (s.openIssue) actions.push({ do: 'close-issue' });
    if (!s.pagesDeployed && !s.pagesRunning && (s.pagesRuns ?? 0) < 2) actions.push({ do: 'start-pages', sha: s.sha });
    return actions;
  }
  if (g.conclusion === 'cancelled' || g.conclusion === 'skipped') {
    if (!s.ciRunning && (s.ciRuns ?? 0) < 2) actions.push({ do: 'start-ci', sha: s.sha });
    return actions;
  }
  if (!s.openIssue) actions.push({ do: 'open-issue', sha: s.sha });
  if (isBotMerge(s.commit) && !s.revertExists) {
    actions.push({ do: 'revert', sha: s.sha, branch: revertBranch(s.sha), startChecks: !s.appToken });
  }
  return actions;
}

function gather() {
  const sha = validSha(api('git/ref/heads/main').object.sha);
  const c = api(`commits/${sha}`);
  const pulls = api(`commits/${sha}/pulls`);
  const found = pulls.find((p) => p.merge_commit_sha === sha);
  const pr = found ? api(`pulls/${found.number}`) : null;
  const runs = (wf) => api(`actions/workflows/${wf}/runs?per_page=20`).workflow_runs;
  const ci = runs('ci.yml').filter((r) => r.head_sha === sha && r.head_branch === 'main');
  const pages = runs('pages.yml').filter((r) => r.display_title === `Docs site ${sha}`);
  const issues = JSON.parse(gh(['issue', 'list', '--repo', repo(), '--label', LABEL, '--state', 'open', '--json', 'number']));
  const reverts = JSON.parse(gh(['pr', 'list', '--repo', repo(), '--head', revertBranch(sha), '--state', 'all', '--json', 'number']));
  return {
    sha,
    gate: gateRun(sha),
    ciRunning: ci.some((r) => r.status !== 'completed'),
    ciRuns: ci.length,
    pagesRuns: pages.length,
    pagesDeployed: pages.some((r) => r.conclusion === 'success'),
    pagesRunning: pages.some((r) => r.status !== 'completed'),
    openIssue: issues.length > 0,
    revertExists: reverts.length > 0,
    appToken: Boolean(process.env.APP_TOKEN),
    commit: {
      author: pr ? { login: pr.user.login, type: pr.user.type } : { login: c.author?.login, type: c.author?.type },
      mergedBy: pr?.merged_by?.type ?? null,
      isRevert: Boolean(pr?.head?.ref?.startsWith('revert/')) || /^Revert /.test(c.commit.message),
    },
  };
}

function git(args, opts = {}) {
  const out = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', ...opts });
  if (out.status !== 0) throw new Error(`git ${args[0]} failed: ${(out.stderr || '').trim().slice(0, 300)}`);
  return out.stdout.trim();
}

function revert(a) {
  const token = process.env.APP_TOKEN || process.env.GH_TOKEN;
  const env = { ...process.env, GH_TOKEN: token };
  const auth = `AUTHORIZATION: basic ${Buffer.from(`x-access-token:${token}`).toString('base64')}`;
  git(['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'switch', '-c', a.branch, a.sha]);
  git(['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'revert', '--no-edit', a.sha]);
  const head = git(['rev-parse', 'HEAD']);
  git(['-c', `http.https://github.com/.extraheader=${auth}`, 'push', 'origin', `HEAD:refs/heads/${a.branch}`]);
  const url = gh(['pr', 'create', '--repo', repo(), '--base', 'main', '--head', a.branch, '--title', `Revert ${a.sha.slice(0, 12)}`, '--body', `ci-gate failed on main after the bot merge ${a.sha}. This revert merges only when ci-gate passes on it.`], { env }).trim();
  if (a.startChecks) gh(['workflow', 'run', 'ci.yml', '--repo', repo(), '--ref', a.branch]);
  gh(['pr', 'merge', url, '--repo', repo(), '--auto', '--squash', '--match-head-commit', head], { env });
}

function execute(a, s) {
  switch (a.do) {
    case 'start-ci': gh(['workflow', 'run', 'ci.yml', '--repo', repo(), '--ref', 'main']); break;
    case 'start-pages': gh(['workflow', 'run', 'pages.yml', '--repo', repo(), '--ref', 'main', '-f', `sha=${a.sha}`]); break;
    case 'close-issue': closeIssues(LABEL, `main is green again at ${s.sha}.`); break;
    case 'open-issue': upsertIssue(LABEL, 'main is red: ci-gate failed', `ci-gate failed on main at ${a.sha}.\n\n${s.gate?.url ?? ''}\n\nNothing is published or deployed while main is red. This issue closes by itself when main is green.`); break;
    case 'revert': revert(a); break;
    default: throw new Error(`unknown action ${a.do}`);
  }
}

main(import.meta.url, 'safety-net', () => {
  const file = flag('--fixture');
  const s = typeof file === 'string' ? JSON.parse(readFileSync(file, 'utf8')) : gather();
  const actions = plan(s);
  console.log(JSON.stringify(actions));
  if (typeof file === 'string' || flag('--dry-run')) return [];
  const errors = [];
  for (const a of actions) {
    try { execute(a, s); } catch (e) { errors.push(`${a.do}: ${e.message}`); }
  }
  return errors;
});
