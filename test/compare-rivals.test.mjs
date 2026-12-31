// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkData } from '../scripts/check-compare.mjs';
import { deadLinks } from '../scripts/check-compare-links.mjs';

const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const data = () => read('bench/comparison.json');
const context = { mapping: read('bench/mapping.json'), pin: read('bench/cases/pin.json'), tools: read('bench/tools/package.json').dependencies, version: data().version };

test('a claim without a source or a date fails the compare check', () => {
  for (const key of ['source', 'date']) {
    const c = data();
    delete c.tools.find((t) => t.id === 'impeccable').claims[0][key];
    assert.ok(checkData(c, context).includes('impeccable: claim without source and date'), key);
  }
});

test('the newer rivals are listed with claims and no scores', () => {
  for (const id of ['impeccable', 'axe-mcp', 'hallmark', 'ux-skill', 'accessibility-agents']) {
    const t = data().tools.find((x) => x.id === id);
    assert.ok(t.claims.length, id);
    assert.equal(t.metrics.precision.value, null, id);
  }
});

test('a dead source is reported', async () => {
  const out = await deadLinks([{ source: 'https://a.test', claims: [{ source: 'https://b.test' }] }], async (url) => ({ ok: url.includes('a.'), status: 404 }));
  assert.deepEqual(out, ['https://b.test answered 404']);
});
