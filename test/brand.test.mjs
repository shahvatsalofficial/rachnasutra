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

test('docs theme cycles light, dark and mix, and the header can use the dark mark', () => {
  const home = readFileSync('documents/rachnasutra/html/index.html', 'utf8');
  assert.match(home, /logo-mark-on-dark\.svg/);
  assert.match(home, /t==='dark'\|\|t==='mix'/);
  assert.match(readFileSync('scripts/docs-style.css', 'utf8'), /data-theme=mix/);
  assert.match(readFileSync('scripts/docs-script.js', 'utf8'), /'mix'/);
});

// Machado, Oliveira, Fernandes, "A Physiologically-based Model for Simulation of Color Vision Deficiency", 2009.
// Matrices are the full-severity set used by the color-blind reference implementation.
const CVD = {
  protanopia: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  deuteranopia: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
  tritanopia: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900],
};
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (c) => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const enc = (c) => { const x = c <= 0.0031308 ? 12.92 * c : 1.055 * (c ** (1 / 2.4)) - 0.055; return Math.round(Math.min(1, Math.max(0, x)) * 255); };
const lum = (rgb) => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
const contrast = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const sim = (rgb, m) => { const [r, g, b] = rgb.map(lin); return [0, 1, 2].map((i) => enc(m[i * 3] * r + m[i * 3 + 1] * g + m[i * 3 + 2] * b)); };

test('brand pairs stay above 4.5:1 under protanopia, deuteranopia and tritanopia', () => {
  const pairs = [['#FFFFFF', '#8A3B12', 7.73], ['#F6C9A8', '#141210', 12.31], ['#F0A070', '#141210', 8.87]];
  for (const [fg, bg, normal] of pairs) {
    assert.equal(+contrast(hex(fg), hex(bg)).toFixed(2), normal);
    for (const m of Object.values(CVD)) assert.ok(contrast(sim(hex(fg), m), sim(hex(bg), m)) >= 4.5, `${fg} on ${bg}`);
  }
});

test('the mark is the stitched v2 logo, not a redraw', () => {
  const mark = readFileSync(path.join(assets, 'logo.svg'), 'utf8');
  assert.match(mark, /stroke-dasharray/);
  assert.match(mark, /#8A3B12/);
  assert.match(mark, /#F6C9A8/);
});
