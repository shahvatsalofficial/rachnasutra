// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';

async function project(files) {
  const root = await mkdtemp(path.join(tmpdir(), 'rs-fp-'));
  for (const [rel, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await writeFile(path.join(root, rel), content, 'utf8');
  }
  return root;
}

const html = (body) => `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>T</title>\n</head>\n<body>\n<main>\n${body}\n</main>\n</body>\n</html>\n`;

test('a visible focus-visible replacement silences outline none on the same base', async () => {
  const quiet = await runAudit(await project({ 'a.css': 'a:focus{outline:none} a:focus-visible{outline:2px solid #00f}\n' }));
  assert.equal(quiet.findings.filter((f) => f.rule === 'RS-A11Y-010').length, 0);
  const bare = await runAudit(await project({ 'a.css': 'a:focus{outline:none}\n' }));
  assert.ok(bare.findings.some((f) => f.rule === 'RS-A11Y-010'));
  const none = await runAudit(await project({ 'a.css': 'a:focus{outline:none} a:focus-visible{outline:none}\n' }));
  assert.ok(none.findings.some((f) => f.rule === 'RS-A11Y-010'));
});

test('missing-name rules skip hidden ancestors and still flag a visible image', async () => {
  const hidden = await runAudit(await project({ 'index.html': html('<div hidden><img src="a.png" width="10" height="10"></div>\n<img src="b.png" width="10" height="10">') }));
  const alts = hidden.findings.filter((f) => f.rule === 'RS-A11Y-001');
  assert.equal(alts.length, 1);
  assert.match(alts[0].evidence[0].excerpt ?? '', /b\.png/);
  const aria = await runAudit(await project({ 'index.html': html('<div aria-hidden="true"><img src="a.png" width="10" height="10"></div>') }));
  assert.equal(aria.findings.filter((f) => f.rule === 'RS-A11Y-001').length, 0);
  const gone = await runAudit(await project({ 'index.html': html('<div style="display:none"><img src="a.png" width="10" height="10"></div>') }));
  assert.equal(gone.findings.filter((f) => f.rule === 'RS-A11Y-001').length, 0);
});

test('print-only contrast is review-required', async () => {
  const print = await runAudit(await project({ 'a.css': '@media print { .note { color: #999999; background: #ffffff; } }\n' }));
  const hit = print.findings.find((f) => f.rule === 'RS-A11Y-013');
  assert.ok(hit);
  assert.equal(hit.status, 'review-required');
  const screen = await runAudit(await project({ 'a.css': '.note { color: #999999; background: #ffffff; }\n' }));
  assert.equal(screen.findings.find((f) => f.rule === 'RS-A11Y-013')?.status, 'confirmed');
});
