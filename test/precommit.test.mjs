// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkManifest, hookFiles } from '../scripts/check-precommit.mjs';
import { supportedExt } from '../scripts/build-precommit.mjs';
import { readFileSync } from 'node:fs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hook = path.join(REPO, 'hooks', 'pre-commit.mjs');

test('hook file patterns equal the CLI supported extension list', async () => {
  assert.deepEqual(await checkManifest(REPO), []);
  assert.deepEqual(hookFiles(readFileSync(path.join(REPO, '.pre-commit-hooks.yaml'), 'utf8')), await supportedExt(REPO));
});

test('hook fails a planted bad file and passes a clean file', () => {
  const bad = spawnSync(process.execPath, [hook, path.join(REPO, 'fixtures', 'intentionally-broken-ui', 'index.html')], { encoding: 'utf8' });
  const good = spawnSync(process.execPath, [hook, path.join(REPO, 'fixtures', 'good-ui', 'index.html')], { encoding: 'utf8' });
  assert.notEqual(bad.status, 0, bad.stderr || bad.stdout);
  assert.equal(good.status, 0, good.stderr || good.stdout);
});
