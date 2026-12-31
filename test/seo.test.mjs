// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { check, checkPage } from '../scripts/check-seo.mjs';
import { HTML, at, node, read, write } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';
import { HOME_TITLE, pageTitle } from '../scripts/seo.mjs';

function withRoot(edit, fn) {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-seo-'));
  try {
    for (const f of [HTML, 'README.md', 'docs/seo']) cpSync(at(f), at(f, root), { recursive: true });
    edit(root);
    return fn(root);
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const cli = (edit) => withRoot(edit, (r) => node(['scripts/check-seo.mjs', '--root', r]));

test('the built site passes the SEO check', () => {
  assert.ok(CHECKS.includes('check:seo'));
  const out = cli(() => {});
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /NOT_RUN search verification/);
  assert.equal(pageTitle({ home: true }), HOME_TITLE);
  assert.ok(HOME_TITLE.length <= 60);
  assert.deepEqual(check(), []);
});

test('planted SEO problems exit 1', () => {
  const cases = [
    [(r) => write(`${HTML}/index.html`, read(`${HTML}/index.html`, r).replace(/<title>[^<]*<\/title>/, '<title></title>'), r), /missing title/],
    [(r) => write(`${HTML}/index.html`, read(`${HTML}/index.html`, r).replace(/<title>[^<]*<\/title>/, `<title>${'A'.repeat(61)}</title>`), r), /title is 61/],
    [(r) => write(`${HTML}/03-architecture.html`, read(`${HTML}/03-architecture.html`, r).replace(/<link rel="canonical" href="[^"]+"/, ''), r), /canonical is missing/],
    [(r) => write(`${HTML}/index.html`, read(`${HTML}/index.html`, r).replace('<h1>', '<h1></h1><h1>'), r), /h1/],
    [(r) => write(`${HTML}/index.html`, read(`${HTML}/index.html`, r).replace('alt="A real HTML audit report with summary tiles and a Fix these first list"', ''), r), /image without alt/],
    [(r) => rmSync(at(`${HTML}/404.html`, r)), /404\.html: missing/],
    [(r) => write(`${HTML}/sitemap.xml`, read(`${HTML}/sitemap.xml`, r).replace(/<url><loc>[^<]*03-architecture\.html<\/loc><\/url>\n/, ''), r), /sitemap\.xml: missing 03-architecture/],
    [(r) => write('docs/seo/keywords.md', read('docs/seo/keywords.md', r).replaceAll('WCAG', 'standard'), r), /WCAG/],
  ];
  for (const [edit, re] of cases) {
    const out = cli(edit);
    assert.equal(out.status, 1, String(re));
    assert.match(out.stderr, re);
  }
});

test('SEO page helper catches a FAQ mismatch', () => {
  const html = read(`${HTML}/14-faq-and-glossary.html`);
  const seen = { titles: new Set(), descs: new Set() };
  assert.deepEqual(checkPage('14-faq-and-glossary.html', html, seen), []);
  const bad = html.replace('"@type":"FAQPage"', '"@type":"FAQPage","x":1').replace(/"text":"[^"]+"/, '"text":"Different answer."');
  assert.ok(checkPage('14-faq-and-glossary.html', bad, { titles: new Set(), descs: new Set() }).some((e) => e.includes('FAQPage')));
});
