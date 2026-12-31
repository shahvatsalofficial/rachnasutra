// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { judgeGutter, judgeMenu, judgeTheme } from '../scripts/check-browser.mjs';
import { BUDGET, check, checkLinks, checkMenu, checkTracking, checkWording, weight } from '../scripts/check-site.mjs';
import { DOCS, HTML, at, node, read, write } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';
import { MENU, changelogPage } from '../scripts/site.mjs';

function withRoot(edit, fn) {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-site-'));
  try {
    for (const f of [HTML, DOCS, 'README.md', 'CHANGELOG.md']) cpSync(at(f), at(f, root), { recursive: true });
    edit(root);
    return fn(root);
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const cli = (edit) => withRoot(edit, (r) => node(['scripts/check-site.mjs', '--root', r]));
const editHtml = (name, change) => (r) => write(`${HTML}/${name}`, change(read(`${HTML}/${name}`, r)), r);

test('the built site passes the site check', () => {
  assert.ok(CHECKS.includes('check:site'));
  const out = cli(() => {});
  assert.equal(out.status, 0, out.stderr);
  assert.equal(read(`${DOCS}/34-changelog.md`), changelogPage(read('CHANGELOG.md')));
  assert.deepEqual(MENU.map(([l]) => l), ['Home', 'Benchmarks', 'Compare', 'Architecture', 'FAQ', 'Trust and security', 'Changelog', 'Roadmap']);
});

test('planted site problems exit 1', () => {
  const cases = [
    [editHtml('index.html', (h) => h.replace('<a href="34-changelog.html">Changelog</a>', '')), /menu is/],
    [(r) => rmSync(at(`${HTML}/34-changelog.html`, r)), /menu page Changelog/],
    [editHtml('index.html', (h) => h.replace('</article>', '<a href="nope.html">x</a></article>')), /broken link nope\.html/],
    [editHtml('index.html', (h) => h.replace('</article>', '<a href="12-roadmap-and-status.html#no-such-anchor">x</a></article>')), /broken anchor/],
    [editHtml('12-roadmap-and-status.html', (h) => h.replace('<h1', '<h1 data-x="1"')), /HTML differs/],
    [(r) => write(`${DOCS}/34-changelog.md`, `${read(`${DOCS}/34-changelog.md`, r)}Extra.\n`, r), /differs from CHANGELOG\.md/],
    [editHtml('index.html', (h) => h.replace('</head>', '<script src="https://cdn.example/x.js"></script></head>')), /third-party/],
    [(r) => write(`${HTML}/docs.js`, `${read(`${HTML}/docs.js`, r)}window.dataLayer = [];\n`, r), /tracking code/],
    [(r) => write(`${HTML}/search-index.js`, 'x'.repeat(BUDGET), r), /budget/],
    [(r) => write('README.md', read('README.md', r).replace('(https://shahvatsalofficial.github.io/rachnasutra/34-changelog.html)', '(https://example.test/)'), r), /live Changelog/],
  ];
  for (const [edit, re] of cases) {
    const out = cli(edit);
    assert.equal(out.status, 1, String(re));
    assert.match(out.stderr, re);
  }
});

test('site helpers judge menu, links, wording and weight', () => {
  const html = read(`${HTML}/index.html`);
  assert.deepEqual(checkMenu('index.html', html), []);
  assert.deepEqual(checkTracking('x.js', 'const a = 1;'), []);
  assert.ok(checkTracking('x.js', 'window.dataLayer = []').length);
  assert.ok(checkLinks('index.html', '<a href="#missing">x</a>', () => '<p id="ok"></p>').length);
  assert.ok(checkWording('p', 'We leverage a seamless paradigm.').some((e) => e.includes('banned')));
  assert.ok(checkWording('p', `${'word '.repeat(61)}.`).some((e) => e.includes('62-word')));
  assert.deepEqual(checkWording('p', 'Short sentence. Another short one.'), []);
  const size = (f) => statSync(at(`${HTML}/${f}`)).size;
  assert.ok(weight('index.html', html, size) > Buffer.byteLength(html));
  assert.deepEqual(judgeMenu('m', { taps: 2, shown: 8, clipped: 0, overlap: false }), []);
  assert.equal(judgeMenu('m', { taps: 3, shown: 7, clipped: 1, overlap: true }).length, 4);
  assert.deepEqual(judgeTheme('t', 'auto', 'dark', { choice: 'auto', theme: 'dark', stored: null, overflow: 0, violations: [] }), []);
  assert.equal(judgeTheme('t', 'mix', 'light', { choice: 'mix', theme: 'light', stored: 'mix', overflow: 9, violations: ['x'] }).length, 3);
  assert.deepEqual(judgeGutter('h', { tight: [], overflow: 0 }), []);
  assert.equal(judgeGutter('h', { tight: ['h1 too close'], overflow: 4 }).length, 2);
  assert.ok(check().length === 0);
});
