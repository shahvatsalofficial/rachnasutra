// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertOffline, docsPath } from '../dist/offline.js';

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'cli.js');

test('assertOffline throws when the network is disabled', () => {
  assert.throws(() => assertOffline(true), { message: 'RS-E-OFFLINE: network is disabled.' });
  assert.doesNotThrow(() => assertOffline(false));
});

test('docsPath points at the bundled handbook', () => {
  const docs = docsPath().replaceAll('\\', '/');
  assert.ok(docs.endsWith('documents/rachnasutra'), docs);
});

test('docs prints the handbook and --offline rejects browser mode', () => {
  const docs = spawnSync(process.execPath, [CLI, 'docs'], { encoding: 'utf8' });
  assert.equal(docs.status, 0);
  assert.match(docs.stdout.replaceAll('\\', '/'), /documents\/rachnasutra/);
  const blocked = spawnSync(process.execPath, [CLI, 'audit', '--offline', '--mode', 'browser'], { encoding: 'utf8' });
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /RS-E-OFFLINE/);
});
