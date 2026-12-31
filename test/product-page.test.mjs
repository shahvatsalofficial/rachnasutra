// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { check } from '../scripts/check-product-page.mjs';
import { HTML, at, node, read, write } from '../scripts/lib/check.mjs';
import { PRODUCT_PAGE } from '../scripts/product-page.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';

test('product page links pass clean', () => {
  assert.ok(CHECKS.includes('check:product-page'));
  assert.deepEqual(check(), []);
  assert.equal(node(['scripts/check-product-page.mjs']).status, 0);
  assert.equal(PRODUCT_PAGE, 'https://shahvatsal.com/open-source/rachnasutra');
});

test('a page without the product link exits 1', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-product-'));
  try {
    for (const f of ['README.md', 'llms.txt', 'package.json', `${HTML}/index.html`, `${HTML}/00-overview.html`]) cpSync(at(f), at(f, root), { recursive: true });
    write('README.md', read('README.md', root).replaceAll(PRODUCT_PAGE, 'https://example.test/'), root);
    const out = node(['scripts/check-product-page.mjs', '--root', root]);
    assert.equal(out.status, 1);
    assert.match(out.stderr, /README\.md: product page link missing/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
