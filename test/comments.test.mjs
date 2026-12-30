// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';
import { blankComments, blankInertTemplates } from '../dist/syntax.js';

async function project(files) {
  const root = await mkdtemp(path.join(tmpdir(), 'rs-comment-'));
  for (const [rel, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await writeFile(path.join(root, rel), content, 'utf8');
  }
  return root;
}

const html = (body) => `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>T</title>\n</head>\n<body>\n<main>\n${body}\n</main>\n</body>\n</html>\n`;

const CASES = [
  { ext: '.html', rule: 'RS-A11Y-001', commented: html('<!-- <img src="old.png"> -->\n<img src="live.png" alt="Logo" width="10" height="10">'), live: html('<img src="old.png">\n<img src="live.png" alt="Logo" width="10" height="10">') },
  { ext: '.jsx', rule: 'RS-A11Y-001', commented: 'export const A = () => <main>{/* <img src="old.png" /> */}<img src="live.png" alt="Logo" /></main>;\n', live: 'export const A = () => <main><img src="old.png" /><img src="live.png" alt="Logo" /></main>;\n' },
  { ext: '.tsx', rule: 'RS-A11Y-001', commented: 'export const A = () => <main>{/* <img src="old.png" /> */}{/* keep */}<img src="live.png" alt="Logo" /></main>;\n', live: 'export const A = () => <main><img src="old.png" /><img src="live.png" alt="Logo" /></main>;\n' },
  { ext: '.js', rule: 'RS-A11Y-001', commented: 'export const A = () => <main>\n// <img src="old.png" />\n<img src="live.png" alt="Logo" />\n</main>;\n', live: 'export const A = () => <main>\n<img src="old.png" />\n<img src="live.png" alt="Logo" />\n</main>;\n' },
  { ext: '.ts', rule: 'RS-A11Y-013', commented: 'const B = styled.button`/* color: #cccccc; background: #ffffff; */ color: #1a1a1a; background: #ffffff;`;\n', live: 'const B = styled.button`color: #cccccc; background: #ffffff;`;\n' },
  { ext: '.css', rule: 'RS-A11Y-013', commented: '/* .old{color:#bbb;background:#fff} */\n.live{color:#111;background:#fff}\n', live: '.old{color:#bbb;background:#fff}\n.live{color:#111;background:#fff}\n' },
  { ext: '.scss', rule: 'RS-A11Y-013', commented: '// .old{color:#bbb;background:#fff}\n.live{color:#111;background:#fff}\n', live: '.old{color:#bbb;background:#fff}\n.live{color:#111;background:#fff}\n' },
  { ext: '.vue', rule: 'RS-A11Y-001', commented: '<template>\n<!-- <img src="old.png"> -->\n<img src="live.png" alt="Logo">\n</template>\n', live: '<template>\n<img src="old.png">\n<img src="live.png" alt="Logo">\n</template>\n' },
  { ext: '.svelte', rule: 'RS-A11Y-001', commented: '<!-- <img src="old.png"> -->\n<img src="live.png" alt="Logo">\n', live: '<img src="old.png">\n<img src="live.png" alt="Logo">\n' },
  { ext: '.astro', rule: 'RS-A11Y-001', commented: '---\nconst x = 1;\n---\n<!-- <img src="old.png"> -->\n<img src="live.png" alt="Logo">\n', live: '---\nconst x = 1;\n---\n<img src="old.png">\n<img src="live.png" alt="Logo">\n' },
  { ext: '.php', rule: 'RS-A11Y-001', commented: '<!-- <img src="old.png"> -->\n<img src="live.png" alt="Logo">\n', live: '<img src="old.png">\n<img src="live.png" alt="Logo">\n' },
  { ext: '.mdx', rule: 'RS-A11Y-001', commented: '{/* <img src="old.png" /> */}\n<img src="live.png" alt="Logo" />\n', live: '<img src="old.png" />\n<img src="live.png" alt="Logo" />\n' },
];

test('commented bad code is silent and the same code uncommented still fires', async () => {
  for (const c of CASES) {
    const quiet = await runAudit(await project({ [`file${c.ext}`]: c.commented }));
    assert.equal(quiet.findings.filter((f) => f.rule === c.rule).length, 0, `${c.ext} commented`);
    const loud = await runAudit(await project({ [`file${c.ext}`]: c.live }));
    assert.ok(loud.findings.some((f) => f.rule === c.rule), `${c.ext} uncommented`);
  }
});

test('inert HTML template content is not scanned', async () => {
  const quiet = await runAudit(await project({ 'index.html': html('<template><img src="{{u}}"></template>\n<p>ok</p>') }));
  assert.equal(quiet.findings.filter((f) => f.rule === 'RS-A11Y-001').length, 0);
  const loud = await runAudit(await project({ 'Card.vue': '<template><img src="{{u}}"></template>\n' }));
  assert.ok(loud.findings.some((f) => f.rule === 'RS-A11Y-001'));
});

test('strings that look like comments do not hide later code', async () => {
  const js = 'const u = "http://x";\nconst s = "/*";\nexport const A = () => <img src="old.png" />;\n';
  const res = await runAudit(await project({ 'a.jsx': js }));
  assert.ok(res.findings.some((f) => f.rule === 'RS-A11Y-001'));
  const kept = blankComments(js, '.jsx');
  assert.match(kept, /<img src="old.png"/);
  assert.equal(kept.length, js.length);
});

test('blanking keeps length, line breaks and later line numbers', () => {
  const src = 'a\n<!--\n<img src="x">\n-->\nb\n';
  const out = blankComments(src, '.html');
  assert.equal(out.length, src.length);
  assert.equal(out.split('\n').length, src.split('\n').length);
  assert.equal(out.split('\n')[4], 'b');
  const templ = blankInertTemplates('<p>a</p>\n<template>\n<img src="x">\n</template>\n<p>b</p>\n');
  assert.match(templ, /<p>b<\/p>/);
  assert.doesNotMatch(templ, /<img/);
});

test('disable comments still silence a finding after comment blanking', async () => {
  const res = await runAudit(await project({
    'a.html': html('<img src="a.png"> <!-- rachnasutra-disable-line RS-A11Y-001 -- reviewed -->\n<img src="b.png" alt="B" width="1" height="1">'),
  }));
  assert.equal(res.findings.filter((f) => f.rule === 'RS-A11Y-001').length, 0);
  assert.ok(res.suppressed.some((f) => f.rule === 'RS-A11Y-001'));
});
