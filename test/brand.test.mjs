// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const assets = path.join('assets');

test('brand SVGs have no script and no external reference', () => {
  const svgs = readdirSync(assets).filter((name) => name.endsWith('.svg'));
  assert.ok(svgs.includes('logo.svg') && svgs.includes('logo-horizontal-light.svg') && svgs.includes('logo-horizontal-dark.svg') && svgs.includes('favicon.svg') && svgs.includes('logo-mark-mono.svg'));
  for (const name of svgs) {
    const text = readFileSync(path.join(assets, name), 'utf8');
    const outsideNamespace = text.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
    assert.doesNotMatch(text, /<script/i, name);
    assert.doesNotMatch(outsideNamespace, /https?:/i, name);
    assert.doesNotMatch(text, /xlink:href\s*=\s*["'](?!#)/i, name);
    assert.match(text, /<svg\b/, name);
  }
});

test('the mark is the stitched v2 logo, not a redraw', () => {
  const mark = readFileSync(path.join(assets, 'logo.svg'), 'utf8');
  assert.match(mark, /stroke-dasharray/);
  assert.match(mark, /#8A3B12/);
  assert.match(mark, /#F6C9A8/);
});
