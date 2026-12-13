// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkI18n, reportStrings, rtlPreview } from '../dist/i18n-check.js';
import { runAudit } from '../dist/audit.js';

const KEYS = ['title', 'notChecked', 'resolved', 'new', 'remaining'];

test('RS-I18N-001 flags a missing html lang and accepts one that is set', () => {
  const descendant = '<html>\n<p lang="gu">Hello</p>\n</html>\n';
  const mixed = '<html><p>Hello નમસ્તે</p></html>';
  const ready = '<html lang="gu"><p lang="en">Hello નમસ્તે</p></html>';
  const latinOnly = '<html><p>Hello only</p></html>';
  const badDesc = checkI18n(descendant, 'page.html').filter((f) => f.rule === 'RS-I18N-001');
  const badMixed = checkI18n(mixed, 'page.html').filter((f) => f.rule === 'RS-I18N-001');
  assert.equal(badDesc.length, 1);
  assert.equal(badDesc[0].line, 1);
  assert.equal(badMixed.length, 1);
  assert.equal(checkI18n(ready, 'page.html').filter((f) => f.rule === 'RS-I18N-001').length, 0);
  assert.equal(checkI18n(latinOnly, 'page.html').filter((f) => f.rule === 'RS-I18N-001').length, 0);
});

test('RS-I18N-002 flags physical CSS in RTL and ignores logical properties', () => {
  const physical = [
    '<html dir="rtl" lang="en">',
    '<p style="margin-left: 8px; margin-right: 4px; padding-left: 2px; padding-right: 2px; text-align:left">Hi</p>',
    '<p style="text-align: right">Hi</p>',
    '</html>',
  ].join('\n');
  const logical = '<html dir="rtl" lang="en"><p style="margin-inline-start: 8px; text-align: start">Hi</p></html>';
  const ltr = '<html lang="en"><p style="margin-left: 8px; text-align:left">Hi</p></html>';
  const direction = '<style>body { direction:rtl; padding-left: 4px; }</style>';
  const bad = checkI18n(physical, 'rtl.html').filter((f) => f.rule === 'RS-I18N-002');
  assert.equal(bad.length, 6);
  assert.equal(bad[0].line, 2);
  assert.ok(bad.some((f) => f.title.includes('margin-left')));
  assert.ok(bad.some((f) => f.title.includes('text-align:right')));
  assert.equal(checkI18n(logical, 'rtl.html').filter((f) => f.rule === 'RS-I18N-002').length, 0);
  assert.equal(checkI18n(ltr, 'ltr.html').filter((f) => f.rule === 'RS-I18N-002').length, 0);
  const fromDirection = checkI18n(direction, 'rtl.css').filter((f) => f.rule === 'RS-I18N-002');
  assert.equal(fromDirection.length, 1);
  assert.ok(fromDirection[0].title.includes('padding-left'));
});

test('RS-I18N-003 flags a fixed px width near long text', () => {
  const longText = 'This sentence is definitely longer than forty characters.';
  assert.ok(longText.length > 40);
  const bad = `<div style="width: 240px">${longText}</div>`;
  const short = '<div style="width: 240px">Short label</div>';
  const flexible = `<div style="max-width: 240px">${longText}</div>`;
  const far = `<div style="width: 80px">x</div>${' '.repeat(500)}<p>${longText}</p>`;
  const hits = checkI18n(bad, 'card.html').filter((f) => f.rule === 'RS-I18N-003');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 1);
  assert.equal(checkI18n(short, 'card.html').filter((f) => f.rule === 'RS-I18N-003').length, 0);
  assert.equal(checkI18n(flexible, 'card.html').filter((f) => f.rule === 'RS-I18N-003').length, 0);
  assert.equal(checkI18n(far, 'card.html').filter((f) => f.rule === 'RS-I18N-003').length, 0);
});

test('RS-I18N-004 flags a sentence alt and ignores empty or short alts', () => {
  const bad = '<img src="hero.png" alt="Please open the settings page from the menu now">';
  const empty = '<img src="hero.png" alt="">';
  const short = '<img src="hero.png" alt="Logo">';
  const three = '<img src="hero.png" alt="Save your work">';
  const hits = checkI18n(bad, 'page.html').filter((f) => f.rule === 'RS-I18N-004');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].line, 1);
  assert.equal(checkI18n(empty, 'page.html').filter((f) => f.rule === 'RS-I18N-004').length, 0);
  assert.equal(checkI18n(short, 'page.html').filter((f) => f.rule === 'RS-I18N-004').length, 0);
  assert.equal(checkI18n(three, 'page.html').filter((f) => f.rule === 'RS-I18N-004').length, 0);
});

test('reportStrings returns the five keys in Gujarati, Hindi and English', () => {
  const gu = reportStrings('gu');
  const hi = reportStrings('hi');
  const en = reportStrings('en');
  assert.deepEqual(Object.keys(gu).sort(), [...KEYS].sort());
  assert.deepEqual(Object.keys(hi).sort(), [...KEYS].sort());
  assert.deepEqual(Object.keys(en).sort(), [...KEYS].sort());
  assert.match(Object.values(gu).join(' '), /[\u0A80-\u0AFF]/);
  assert.match(Object.values(hi).join(' '), /[\u0900-\u097F]/);
  assert.equal(en.title, 'Report');
  assert.equal(en.notChecked, 'Not checked');
  assert.equal(en.resolved, 'Resolved');
  assert.equal(en.new, 'New');
  assert.equal(en.remaining, 'Remaining');
  assert.notEqual(gu.title, en.title);
  assert.notEqual(hi.title, en.title);
});

test('rtlPreview sets dir=rtl and lang=gu when the fragment omits them', () => {
  const out = rtlPreview('<p>નમસ્તે</p>');
  assert.match(out, /<html dir="rtl" lang="gu">/);
  assert.ok(out.includes('<p>નમસ્તે</p>'));
  const kept = rtlPreview('<div dir="rtl" lang="gu">Hi</div>');
  assert.match(kept, /<html>\n<div dir="rtl" lang="gu">/);
  assert.match(kept, /dir="rtl"/);
});

test('audit reports RS-I18N-002 from a right-to-left file', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'rachnasutra-i18n-'));
  await writeFile(path.join(root, 'page.html'), '<html dir="rtl"><style>p{margin-left:8px}</style></html>\n');
  const result = await runAudit(root);
  assert.ok(result.findings.some((f) => f.rule === 'RS-I18N-002'));
});
