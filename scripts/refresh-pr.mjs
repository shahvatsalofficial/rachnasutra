// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Open one pull request when a scheduled refresh changed generated files.
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { ROOT } from './lib/check.mjs';

export const REFRESH_PATHS = ['data', 'docs', 'documents', 'README.md', 'llms.txt', 'llms-full.txt'];
const BOT = 'github-actions[bot]';
const BOT_EMAIL = '41898282+github-actions[bot]@users.noreply.github.com';
const TITLE = /^(docs|chore|fix|feat|ci)(\([^)]+\))?: .+/;

export function refreshConfig(env) {
  const name = env.REFRESH_NAME || '';
  const title = env.REFRESH_TITLE || '';
  const body = env.REFRESH_BODY || '';
  const runId = env.GITHUB_RUN_ID || '';
  const repo = env.GITHUB_REPOSITORY || '';
  const errors = [];
  if (!/^[a-z0-9-]{1,40}$/.test(name)) errors.push('REFRESH_NAME must be a short lowercase slug');
  if (!TITLE.test(title) || title.length > 72) errors.push(`REFRESH_TITLE is not conventional: ${title || '(empty)'}`);
  if (!body || body.length > 2000) errors.push('REFRESH_BODY must be 1-2000 characters');
  if (!/^\d{1,20}$/.test(runId)) errors.push('GITHUB_RUN_ID missing');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) errors.push('GITHUB_REPOSITORY missing');
  return { errors, name, title, body, repo, prefix: `chore/${name}-`, branch: `chore/${name}-${runId}` };
}

export function creationBlocked(stderr) {
  return /not permitted to create or approve pull requests/i.test(String(stderr || ''));
}

export function openRefreshPr(config, run, summary) {
  const { title, body, repo, prefix, branch } = config;
  const must = (cmd, args) => {
    const r = run(cmd, args);
    if (r.status !== 0) throw new Error(`${cmd} ${args[0]} failed: ${r.stderr || r.stdout || r.status}`);
    return r.stdout || '';
  };
  must('git', ['add', '-A', '--', ...REFRESH_PATHS]);
  if (run('git', ['diff', '--cached', '--quiet']).status === 0) {
    summary('No changes. No pull request needed.');
    return 'unchanged';
  }
  const open = JSON.parse(must('gh', ['pr', 'list', '--repo', repo, '--state', 'open', '--limit', '100', '--json', 'headRefName,number']) || '[]');
  const existing = open.find((pr) => String(pr.headRefName).startsWith(prefix));
  if (existing) {
    summary(`Pull request #${existing.number} is still open for this refresh.`);
    return 'pending';
  }
  must('git', ['checkout', '-B', branch]);
  must('git', ['-c', `user.name=${BOT}`, '-c', `user.email=${BOT_EMAIL}`, 'commit', '-m', title, '-m', `Signed-off-by: ${BOT} <${BOT_EMAIL}>`]);
  must('gh', ['auth', 'setup-git']);
  must('git', ['push', '-u', 'origin', branch]);
  const created = run('gh', ['pr', 'create', '--repo', repo, '--base', 'main', '--head', branch, '--title', title, '--body', body]);
  if (created.status !== 0) {
    if (!creationBlocked(created.stderr)) throw new Error(`gh pr create failed: ${created.stderr || created.stdout}`);
    summary(`GitHub Actions may not open pull requests here. Open it by hand: https://github.com/${repo}/compare/main...${branch}?expand=1`);
    return 'manual';
  }
  must('gh', ['workflow', 'run', 'ci.yml', '--repo', repo, '--ref', branch]);
  summary(`Opened ${String(created.stdout).trim()} and started CI.`);
  return 'opened';
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/refresh-pr.mjs')) {
  const config = refreshConfig(process.env);
  if (config.errors.length) {
    console.error(config.errors.join('\n'));
    process.exit(1);
  }
  const run = (cmd, args) => spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8' });
  const summary = (line) => {
    console.log(line);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
  };
  try {
    openRefreshPr(config, run, summary);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
