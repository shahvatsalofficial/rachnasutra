// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indentedToCss, looksLikeJsx } from '../dist/syntax.js';
import { normalizeFramework } from '../dist/frameworks.js';

test('hostile input does not stall the scanners', () => {
  const n = 200_000;
  const started = Date.now();
  looksLikeJsx(`x = ${' '.repeat(n)}y </a>`);
  indentedToCss(`a\n  b: ${'/'.repeat(n)}\u2028x`);
  assert.ok(Date.now() - started < 3000, `took ${Date.now() - started} ms`);
});

test('unclosed script tags do not stall framework parsing', () => {
  const started = Date.now();
  for (const bit of ['<script>', '<script ', '</script ']) normalizeFramework(bit.repeat(40_000), '.vue');
  assert.ok(Date.now() - started < 3000, `took ${Date.now() - started} ms`);
});

test('a script end tag with a space still ends the script', () => {
  assert.ok(!normalizeFramework('<script>const a = "<img>"</script ><template></template>', '.vue').includes('<img>'));
});
