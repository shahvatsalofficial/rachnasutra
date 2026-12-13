// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hook = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'hooks', 'pre-commit.mjs');

test('self-test parses 200 file names without an audit in under 1s', () => {
  const names = Array.from({ length: 200 }, (_, i) => `src/file-${i}.html`).join(',');
  const run = spawnSync(process.execPath, [hook, '--self-test', '--files', names], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.equal(run.stderr, '');
  const match = /^parsed=(\d+) ms=([\d.]+)\n$/.exec(run.stdout);
  assert.ok(match, run.stdout);
  const ms = Number(match[2]);
  console.log(`hook parse ${ms}ms`);
  assert.equal(Number(match[1]), 200);
  assert.ok(ms < 1000, `parse took ${ms}ms`);
});
