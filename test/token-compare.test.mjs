// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { compareTokens, parseTokenFile, renderTokenCompareHtml } from '../dist/token-compare.js';

const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));

test('DTCG and Figma files parse without a network call', () => {
  const dtcg = parseTokenFile(JSON.stringify({
    color: { light: { blue: { $type: 'color', $value: '#1d4ed8' } }, dark: { blue: { $type: 'color', $value: '#1e3a8a' } } },
    space: { md: { $type: 'dimension', $value: '16px' } },
  }));
  assert.equal(dtcg.find((t) => t.name === 'color.light.blue').theme, 'light');
  const figma = parseTokenFile(JSON.stringify({
    modes: [{ id: 'm1', name: 'Light' }],
    variables: [{ name: 'brand/blue', type: 'COLOR', resolvedValuesByMode: { m1: '#1d4ed8' } }],
  }));
  assert.equal(figma[0].theme, 'light');
  assert.equal(figma[0].value, '#1d4ed8');
});

test('compare lists missing values, unused tokens, a near miss, pairs and swatches', async () => {
  const root = await tmp('tokens');
  await mkdir(path.join(root, 'src'));
  await writeFile(path.join(root, 'src', 'a.css'), 'a{color:#1e40af;padding:16px;font-family:Inter}\n');
  const report = await compareTokens(root, JSON.stringify({
    color: {
      light: { blue: { $type: 'color', $value: '#1d4ed8' }, paper: { $type: 'color', $value: '#ffffff' } },
      dark: { blue: { $type: 'color', $value: '#93c5fd' }, ink: { $type: 'color', $value: '#0f172a' } },
      'high-contrast': { blue: { $type: 'color', $value: '#0000ff' }, paper: { $type: 'color', $value: '#ffffff' } },
    },
    space: { md: { $type: 'dimension', $value: '16px' }, lg: { $type: 'dimension', $value: '32px' } },
    font: { body: { $type: 'fontFamily', $value: 'Inter' } },
  }));
  assert.ok(report.missingFromTokens.some((m) => m.value === '#1e40af'));
  assert.ok(report.unusedTokens.some((t) => t.value === '32px'));
  assert.ok(report.nearMisses.some((n) => n.value === '#1e40af' && n.token.endsWith('blue')));
  assert.ok(report.pairs.some((p) => p.theme === 'light' && p.ratio > 1));
  assert.ok(report.pairs.some((p) => p.theme === 'dark'));
  assert.ok(report.pairs.some((p) => p.theme === 'high-contrast'));
  const html = renderTokenCompareHtml(report);
  assert.match(html, /id="swatches"/);
  assert.match(html, /#1d4ed8/);
  assert.match(html, /not a conformance claim/);
});
