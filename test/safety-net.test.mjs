// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { followUps } from '../scripts/after-gate.mjs';
import { workflows } from '../scripts/check-repo-settings.mjs';
import { node, read, readJson, section } from '../scripts/lib/check.mjs';
import { healthReport } from '../scripts/repo-health.mjs';
import { isBotMerge, plan } from '../scripts/safety-net.mjs';

const fx = (n) => readJson(`test/fixtures/safety-net/${n}.json`);
const acts = (n) => plan(fx(n)).map((a) => a.do);

test('safety net reacts to each state of main', () => {
  assert.deepEqual(acts('bot-red'), ['open-issue', 'revert']);
  assert.deepEqual(acts('person-red'), ['open-issue']);
  assert.deepEqual(acts('second-failure'), []);
  assert.deepEqual(acts('green'), ['close-issue']);
  assert.deepEqual(acts('no-result'), ['start-ci']);
  assert.deepEqual(plan({ ...fx('green'), openIssue: false, pagesDeployed: false }).map((a) => a.do), ['start-pages']);
  assert.deepEqual(plan({ ...fx('no-result'), ciRuns: 2 }), []);
  assert.throws(() => plan({}));
  assert.equal(node(['scripts/safety-net.mjs', '--fixture', 'test/fixtures/safety-net/bot-red.json']).status, 0);
  assert.equal(node(['scripts/safety-net.mjs', '--fixture', 'package.json']).status, 1);
});

test('only bot merges are reverted and checks start on the revert', () => {
  const c = fx('bot-red').commit;
  assert.equal(isBotMerge(c), true);
  assert.equal(isBotMerge({ ...c, mergedBy: 'User' }), false);
  assert.equal(isBotMerge({ ...c, isRevert: true }), false);
  assert.equal(plan(fx('no-app')).find((a) => a.do === 'revert').startChecks, true);
  assert.equal(plan(fx('bot-red')).find((a) => a.do === 'revert').startChecks, false);
  const src = read('scripts/safety-net.mjs');
  assert.match(src, /'ci\.yml', '--repo', repo\(\), '--ref', a\.branch/);
  assert.match(src, /'--auto', '--squash', '--match-head-commit'/);
  assert.doesNotMatch(src, /--force/);
});

test('a failed gate never publishes or deploys', () => {
  const sha = 'e'.repeat(40);
  for (const gate of ['failure', 'cancelled', 'skipped', 'unknown']) assert.deepEqual(followUps({ event: 'push', ref: 'refs/heads/main', sha, gate }), [['safety-net.yml', {}]]);
  const wf = workflows();
  assert.deepEqual(Object.keys(wf['safety-net.yml'].on), ['schedule', 'workflow_dispatch']);
  assert.ok(wf['repo-health.yml'].on.schedule);
});

test('repo health reports only when there is something to list', () => {
  const h = fx('health');
  assert.match(healthReport(h), /#5 Bump x[\s\S]*Security/);
  assert.equal(healthReport({ ...h, prs: [], runs: [] }), null);
  assert.equal(healthReport({ ...h, prs: [], since: '2027-01-01T00:00:00Z' }), null);
});

test('the manual paths in CONTRIBUTING run in dry-run mode', () => {
  const body = section(read('CONTRIBUTING.md'), 'Manual path');
  const cmds = [...body.matchAll(/npm run manual -- (.+?)`/g)].map((m) => m[1].split(' '));
  assert.deepEqual(cmds.map((c) => c[0]), ['merge', 'revert', 'rerun', 'release']);
  for (const c of cmds) {
    const out = node(['scripts/manual-path.mjs', ...c]);
    assert.equal(out.status, 0, out.stderr);
    assert.match(out.stdout, /^dry run: /);
  }
  assert.equal(node(['scripts/manual-path.mjs', 'merge', 'x;y']).status, 1);
  assert.equal(node(['scripts/manual-path.mjs', 'nope']).status, 1);
});
