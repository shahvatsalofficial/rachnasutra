// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applySafeFix, planFixes, unfixedReasons } from '../dist/fix.js';

const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('a mistyped command suggests the closest one and exits 2', () => {
  const out = spawnSync(process.execPath, [path.join(REPO, 'dist', 'cli.js'), 'audt', 'fx'], { encoding: 'utf8' });
  assert.equal(out.status, 2);
  assert.match(out.stderr, /Did you mean "audit"\?\nUsage: rachnasutra audit/);
});

test('the viewport meta gets its own line with LF and CRLF', () => {
  for (const eol of ['\n', '\r\n']) {
    const src = ['<html lang="en">', '  <head><title>x</title></head>', '</html>'].join(eol);
    const out = applySafeFix(src, { rule: 'RS-RESP-001', line: 2, file: 'a.html' });
    assert.equal(out, ['<html lang="en">', '  <head>', '    <meta name="viewport" content="width=device-width, initial-scale=1">', '    <title>x</title></head>', '</html>'].join(eol));
  }
});

test('every unfixed finding in the sample has a reason', async () => {
  const { audit, patches } = await planFixes(path.join(REPO, 'fixtures', 'intentionally-broken-ui'));
  const reasons = unfixedReasons(audit, patches);
  const fixed = new Set(patches.flatMap((p) => p.findings.map((f) => f.id)));
  for (const f of audit.findings) if (!fixed.has(f.id)) assert.ok(reasons.some((r) => r.startsWith(`${f.rule} (`) && r.includes(': ')), f.rule);
});
