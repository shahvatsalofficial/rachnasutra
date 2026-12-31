// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { check } from '../scripts/check-rule-corpus.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';
import { ROOT, at } from '../scripts/lib/check.mjs';

test('the accuracy corpus check is wired and the clean corpus passes', async () => {
  assert.ok(CHECKS.includes('check:corpus'));
  assert.deepEqual(await check(ROOT), []);
});

test('a missing pair, a silent bad fixture and a noisy clean fixture exit 1', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-corpus-'));
  try {
    mkdirSync(at('fixtures', root), { recursive: true });
    cpSync(at('fixtures/rule-corpus', ROOT), at('fixtures/rule-corpus', root), { recursive: true });
    rmSync(at('fixtures/rule-corpus/RS-A11Y-001/must-find', root), { recursive: true, force: true });
    const missing = await check(root);
    assert.ok(missing.some((e) => e.includes('RS-A11Y-001') && e.includes('must-find')));

    cpSync(at('fixtures/rule-corpus/RS-A11Y-001/must-not-find', ROOT), at('fixtures/rule-corpus/RS-A11Y-001/must-find', root), { recursive: true });
    const silent = await check(root);
    assert.ok(silent.some((e) => e.includes('must-find produced no')));

    writeFileSync(at('fixtures/rule-corpus/RS-A11Y-002/must-not-find/index.html', root), '<!doctype html>\n<html>\n<head><title>T</title><meta name="viewport" content="width=device-width"></head>\n<body><main>x</main></body>\n</html>');
    const noisy = await check(root);
    assert.ok(noisy.some((e) => e.includes('must-not-find produced')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
