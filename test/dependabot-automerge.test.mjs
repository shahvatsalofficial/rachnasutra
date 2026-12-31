// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { followUps } from '../scripts/after-gate.mjs';
import { workflows } from '../scripts/check-repo-settings.mjs';
import { decide, isSafeBump, reviewFiles, reviewLock, reviewPackage } from '../scripts/dependabot-automerge.mjs';
import { read, readJson, section } from '../scripts/lib/check.mjs';

const table = readJson('test/fixtures/automerge/table.json');

test('the auto-merge fixture table gives the expected decisions', () => {
  assert.deepEqual(table.map((r) => r.want), ['merge', 'merge', 'hold', 'hold', 'ignore', 'hold', 'hold', 'hold', 'hold']);
  for (const r of table) assert.equal(decide(r.input).action, r.want, r.name);
});

test('patch and ordinary minor bumps are safe, major and 0.x minor are not', () => {
  assert.equal(isSafeBump('1.65.2', '1.66.0'), true);
  assert.equal(isSafeBump('26.6.11', '26.6.12'), true);
  assert.equal(isSafeBump('13.7.0', '14.0.0'), false);
  assert.equal(isSafeBump('0.1.0', '0.2.0'), false);
  assert.equal(isSafeBump('0.0.70', '0.0.71'), true);
  assert.equal(isSafeBump('1.2.3', '1.2.2'), false);
});

test('package.json and lockfile changes are checked key by key', () => {
  const p = (o) => JSON.stringify({ name: 'x', dependencies: { r: '^1.0.0' }, devDependencies: { d: '^1.0.0' }, engines: { node: '>=22' }, ...o });
  assert.equal(reviewPackage(p(), p({ dependencies: { r: '^1.0.1' } })), null);
  assert.match(reviewPackage(p(), p({ dependencies: { r: '^1.1.0' } })), /unsafe dependencies/);
  assert.match(reviewPackage(p(), p({ devDependencies: { d: '^1.0.0', e: '^1.0.0' } })), /list changed/);
  assert.match(reviewPackage(p(), p({ engines: { node: '>=20' } })), /engines/);
  const lock = (v, extra = {}) => JSON.stringify({ name: 'x', version: '1.0.0', lockfileVersion: 3, packages: { '': { name: 'x' }, 'node_modules/d': { version: v, dev: true, resolved: 'https://registry.npmjs.org/d.tgz', ...extra } } });
  assert.equal(reviewLock(lock('1.0.0'), lock('1.1.0')), null);
  assert.match(reviewLock(lock('1.0.0'), lock('2.0.0')), /unsafe bump/);
  assert.match(reviewLock(lock('1.0.0'), lock('1.0.1', { resolved: 'https://evil.example/d.tgz' })), /unexpected source/);
  assert.match(reviewFiles({ 'package.json': { before: '{', after: '{}' } }), /could not be read/);
});

test('GitHub Actions and Docker updates are never auto-merged', () => {
  for (const f of ['.github/workflows/codeql.yml', 'action/action.yml', 'Dockerfile']) {
    assert.match(reviewFiles({ [f]: { before: 'a', after: 'b' } }), /merged by hand/);
    assert.equal(decide({ ...table[0].input, files: { [f]: { before: 'a', after: 'b' } } }).action, 'hold');
  }
  assert.equal(decide({ ...table[0].input, commits: ['dependabot[bot]', 'someone'] }).action, 'hold');
});

test('the auto-merge workflow runs trusted code only', () => {
  const wf = workflows()['dependabot-automerge.yml'];
  assert.deepEqual(Object.keys(wf.on), ['workflow_dispatch']);
  const src = read('scripts/dependabot-automerge.mjs');
  assert.match(src, /'--auto', '--squash', '--match-head-commit'/);
  assert.match(src, /--disable-auto/);
  assert.match(src, /needs-attention/);
  assert.deepEqual(followUps({ event: 'pull_request', author: 'dependabot[bot]', pr: '3', gate: 'failure' }), [['dependabot-automerge.yml', { pr: '3' }]]);
  const body = section(read('CONTRIBUTING.md'), 'Dependency updates');
  for (const w of ['@dependabot rebase', 'AUTOMERGE_ENABLED', 'gh pr close', 'gh pr update-branch', 'gh pr merge']) assert.ok(body.includes(w), w);
});
