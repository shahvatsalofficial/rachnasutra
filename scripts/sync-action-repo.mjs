// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// After a release, copy generated Action files to rachnasutra-action and move v1.
// Live publish stays NOT_RUN until the owner creates that repository and token.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ACTION_FILES, ACTION_REPO, applyActionRepo } from './build-action-repo.mjs';
import { ROOT, at, readJson } from './lib/check.mjs';

export const ACTION_REMOTE = 'shahvatsalofficial/rachnasutra-action';

export function syncPlan({ token, version, testsPassed }) {
  if (!testsPassed) return { state: 'blocked', reason: 'tests did not pass' };
  if (!token) return { state: 'NOT_RUN', reason: 'ACTION_REPO_TOKEN is not set' };
  if (!/^\d+\.\d+\.\d+$/.test(version)) return { state: 'blocked', reason: `bad version ${version}` };
  return { state: 'ready', version, major: 'v1', tag: `v${version}` };
}

function run(cmd, args, cwd) {
  return spawnSync(cmd, args, { cwd, encoding: 'utf8' });
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/sync-action-repo.mjs')) {
  applyActionRepo();
  const version = readJson('package.json').version;
  const plan = syncPlan({ token: process.env.ACTION_REPO_TOKEN, version, testsPassed: process.env.ACTION_TESTS_PASSED === '1' });
  if (plan.state !== 'ready') {
    console.log(`sync-action-repo: ${plan.state} ${plan.reason}`);
    process.exitCode = plan.state === 'blocked' ? 1 : 0;
  } else {
    const dir = mkdtempSync(path.join(tmpdir(), 'rs-action-repo-'));
    try {
      const clone = spawnSync('gh', ['repo', 'clone', ACTION_REMOTE, dir, '--', '--depth', '1'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, GH_TOKEN: process.env.ACTION_REPO_TOKEN } });
      if (clone.status !== 0) {
        console.log(`sync-action-repo: NOT_RUN ${ACTION_REMOTE} is not available`);
        process.exitCode = 0;
      } else {
        for (const f of ACTION_FILES) cpSync(at(`${ACTION_REPO}/${f}`), path.join(dir, f));
        run('git', ['add', ...ACTION_FILES], dir);
        const dirty = run('git', ['status', '--porcelain'], dir);
        if (dirty.stdout.trim()) {
          run('git', ['-c', 'user.name=github-actions[bot]', '-c', 'user.email=41898282+github-actions[bot]@users.noreply.github.com', 'commit', '-m', `Release ${plan.tag}`, '-m', 'Signed-off-by: github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>'], dir);
          run('git', ['push', 'origin', 'HEAD:main'], dir);
        }
        run('git', ['tag', '-f', plan.tag], dir);
        run('git', ['tag', '-f', plan.major], dir);
        run('git', ['push', 'origin', plan.tag, '--force'], dir);
        run('git', ['push', 'origin', plan.major, '--force'], dir);
        console.log(`sync-action-repo: pushed ${plan.tag} and moved ${plan.major}`);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}
