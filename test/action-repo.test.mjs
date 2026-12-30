// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { applyActionRepo } from '../scripts/build-action-repo.mjs';
import { checkActionRepo } from '../scripts/check-action-repo.mjs';
import { pack, judge } from '../scripts/check-action.mjs';
import { syncPlan } from '../scripts/sync-action-repo.mjs';
import { at, node, read, readJson } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';

test('generated action repository passes clean', () => {
  applyActionRepo();
  assert.ok(CHECKS.includes('check:action-repo'));
  assert.deepEqual(checkActionRepo(), []);
  assert.equal(node(['scripts/check-action-repo.mjs']).status, 0);
});

test('planted action repository problems exit 1', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-action-repo-'));
  try {
    applyActionRepo();
    for (const f of ['action', 'LICENSE', 'package.json', 'action-repo']) cpSync(at(f), at(f, root), { recursive: true });
    mkdirSync(at('action-repo/.github/workflows', root), { recursive: true });
    writeFileSync(at('action-repo/.github/workflows/ci.yml', root), 'name: bad\n');
    writeFileSync(at('action-repo/extra.txt', root), 'no\n');
    const errors = checkActionRepo(root).join('\n');
    assert.match(errors, /unrelated file/);
    assert.equal(node(['scripts/check-action-repo.mjs', '--root', root]).status, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('generated README example runs on a fixture', () => {
  const readme = read('action-repo/README.md');
  assert.match(readme, /uses: shahvatsalofficial\/rachnasutra-action@v1/);
  const version = readJson('package.json').version;
  const base = mkdtempSync(path.join(tmpdir(), 'rs-action-ex-'));
  try {
    const tarball = pack(base);
    const project = mkdtempSync(path.join(base, 'project-'));
    cpSync(at('fixtures/good-ui'), project, { recursive: true });
    const output = path.join(base, 'out.txt');
    writeFileSync(output, '');
    const res = node([at('action-repo/run.mjs')], {
      cwd: project,
      env: { ...process.env, GITHUB_WORKSPACE: project, GITHUB_OUTPUT: output, RUNNER_TEMP: base, RACHNASUTRA_ACTION_TARBALL: tarball, RS_FAIL_ON: 'confirmed-critical', RS_PATH: '.', RS_VERSION: version },
    });
    assert.equal(res.status, 0, res.stderr || res.stdout);
    const broken = mkdtempSync(path.join(base, 'broken-'));
    cpSync(at('fixtures/intentionally-broken-ui'), broken, { recursive: true });
    const bad = node([at('action-repo/run.mjs')], {
      cwd: broken,
      env: { ...process.env, GITHUB_WORKSPACE: broken, GITHUB_OUTPUT: output, RUNNER_TEMP: base, RACHNASUTRA_ACTION_TARBALL: tarball, RS_FAIL_ON: 'confirmed-critical', RS_PATH: '.', RS_VERSION: version },
    });
    assert.equal(bad.status, 1);
    assert.deepEqual(judge('clean', { status: 0, outputs: { 'exit-code': '0' }, sarif: { runs: [1] }, log: '' }, 0), []);
  } finally { rmSync(base, { recursive: true, force: true }); }
});

test('sync stays NOT_RUN without a token and blocks when tests fail', () => {
  assert.equal(syncPlan({ token: '', version: '0.21.0', testsPassed: true }).state, 'NOT_RUN');
  assert.equal(syncPlan({ token: 'x', version: '0.21.0', testsPassed: false }).state, 'blocked');
  assert.equal(syncPlan({ token: 'x', version: '0.21.0', testsPassed: true }).major, 'v1');
});
