// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildAcr, parseSignoff, renderAcrMarkdown } from '../dist/acr.js';
import { renderAcrHtml } from '../dist/report.js';

const finding = (rule, status, extra = {}) => ({ id: 'RS-abc', rule, status, file: 'index.html', line: 3, ...extra });
const res = (findings) => ({ findings, generatedAt: '2026-01-01T00:00:00.000Z', tool: { name: 'rachnasutra', version: '0.0.0' } });
const row = (rows, num) => rows.find((r) => r.num === num);

test('without a sign-off nothing is ever Supports', () => {
  const rows = buildAcr(res([finding('RS-A11Y-001', 'confirmed'), finding('RS-A11Y-006', 'review-required')]));
  assert.ok(rows.every((r) => r.status === 'Not Evaluated' || r.status === 'Partially Supports'));
  assert.equal(row(rows, '1.1.1').status, 'Partially Supports');
  assert.equal(row(rows, '1.1.1').evidence[0].label.includes('index.html:3'), true);
  assert.equal(row(rows, '1.1.1').evidence[0].href, 'latest.html#RS-abc');
  assert.equal(row(rows, '2.4.3').status, 'Not Evaluated');
  assert.equal(rows.filter((r) => r.state === 'Manual').every((r) => r.status === 'Not Evaluated'), true);
  assert.equal(rows.some((r) => r.status === 'Does Not Support'), false);
  assert.match(row(rows, '2.4.3').remarks, /need review/);
  assert.equal(row(rows, '1.2.2').status, 'Not Evaluated');
});

test('a sign-off sets the status, and a clash with findings is flagged', () => {
  const s = parseSignoff(JSON.stringify({ '1.1.1': { status: 'Supports', by: 'A. Tester', date: '2026-01-02' } }));
  const r = row(buildAcr(res([finding('RS-A11Y-001', 'confirmed')]), s), '1.1.1');
  assert.equal(r.status, 'Supports');
  assert.equal(r.signedBy, 'A. Tester, 2026-01-02');
  assert.match(r.remarks, /Check this/);
});

test('bad sign-off files are rejected', () => {
  for (const bad of ['[]', '{"9.9.9":{}}', '{"1.1.1":null}', '{"1.1.1":{"status":"Yes","by":"a","date":"2026-01-01"}}', '{"1.1.1":{"status":"Supports","date":"2026-01-01"}}']) {
    assert.throws(() => parseSignoff(bad), undefined, bad);
  }
});

test('both drafts carry the banner and escape file names', () => {
  const r = res([finding('RS-A11Y-001', 'confirmed', { file: 'a|<img>.html' })]);
  const rows = buildAcr(r);
  const md = renderAcrMarkdown(rows, r);
  const html = renderAcrHtml(rows, r);
  assert.match(md, /DRAFT\. Needs human review/);
  assert.match(md, /not a VPAT/);
  assert.match(md, /\]\(latest\.html#RS-abc\)/);
  assert.match(html, /DRAFT\. Needs human review/);
  assert.match(html, /not a VPAT/);
  assert.match(html, /href="latest\.html#RS-abc"/);
  assert.match(html, /id="t-mix"/);
  assert.match(html, /@media print/);
  assert.match(html, /class="tablewrap"/);
  assert.ok(!md.includes('a|<img>') && !html.includes('<img>.html'));
  assert.equal(/https?:\/\//.test(html.replaceAll('http://www.w3.org/2000/svg', '')), false);
});
