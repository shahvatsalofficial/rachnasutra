// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { runAudit } from '../dist/audit.js';
import { renderHtml } from '../dist/report.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUDGET = 400_000;

test('the HTML report puts summary and the first fix before coverage', async () => {
  const res = await runAudit(path.join(REPO, 'fixtures', 'fifty-findings'));
  assert.ok(res.findings.length >= 50, String(res.findings.length));
  const html = renderHtml(res);
  const summary = html.indexOf('<h2>Summary</h2>');
  const fix = html.indexOf('<h2>Fix these first</h2>');
  const findings = html.indexOf('<h2>Findings</h2>');
  const coverage = html.indexOf('<h2>Coverage</h2>');
  const skipped = html.indexOf('What this audit did NOT check');
  assert.ok(summary >= 0 && summary < fix && fix < findings && findings < coverage && coverage < skipped);
  assert.ok(html.includes('does not certify WCAG'));
  assert.ok(html.includes('id="q"') && html.includes('data-copy='));
  assert.ok(html.includes('<details class="card'));
  assert.ok(html.includes('<noscript>'));
  assert.match(html, /@media print\{[\s\S]*details>\*\{display:block!important\}/);
  assert.ok(Buffer.byteLength(html) < BUDGET, `report is ${Buffer.byteLength(html)} bytes`);
});

test('without opening details every finding id is still in the HTML', async () => {
  const res = await runAudit(path.join(REPO, 'fixtures', 'intentionally-broken-ui'));
  const html = renderHtml(res);
  for (const f of res.findings) {
    assert.ok(html.includes(`id="${f.id}"`) || html.includes(`id="h-${f.id}"`), f.id);
    assert.ok(html.includes(f.file), f.file);
  }
});

test('search haystacks and copy targets stay escaped', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'rachnasutra-ux-'));
  await writeFile(path.join(dir, 'page.html'), '<img src="a.png">\n', 'utf8');
  const res = await runAudit(dir);
  res.findings[0].title = '<script>alert(1)</script>';
  res.findings[0].file = 'a&b.html';
  const html = renderHtml(res);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('a&amp;b.html'));
});
