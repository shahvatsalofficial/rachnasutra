// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { actionDefault, judgeVersions } from '../scripts/action-npm-report.mjs';
import { checkManifest } from '../scripts/check-action.mjs';
import { read, readJson } from '../scripts/lib/check.mjs';

test('Action default matches package.json', () => {
  const version = readJson('package.json').version;
  assert.equal(actionDefault(read('action/action.yml')), version);
  assert.deepEqual(checkManifest(read('action/action.yml'), version), []);
  assert.ok(checkManifest(read('action/action.yml'), '0.0.0').some((e) => e.includes('default version')));
});

test('npm compare reports NOT_RUN, DRIFT and PASS', () => {
  assert.equal(judgeVersions({ pkg: '0.21.0', action: '0.21.0', npmOk: false }).state, 'NOT_RUN');
  assert.equal(judgeVersions({ pkg: '0.21.0', action: '0.20.0', npmVersion: '0.20.0', npmOk: true }).state, 'DRIFT');
  assert.equal(judgeVersions({ pkg: '0.21.0', action: '0.21.0', npmVersion: '0.20.0', npmOk: true }).state, 'DRIFT');
  assert.equal(judgeVersions({ pkg: '0.21.0', action: '0.21.0', npmVersion: '0.21.0', npmOk: true }).state, 'PASS');
});
