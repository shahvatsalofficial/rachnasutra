// HTML report: themes, filters, code context and print. Search and copy use one inline script.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { runAudit } from '../dist/audit.js';
import { renderHtml, renderTokensHtml } from '../dist/report.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));
const SECRET = 'Zq8vN3kLp0Xs7RtY';

test('HTML report has four themes, working filter hooks, print rules and one inline script', async () => {
  const res = await runAudit(path.join(REPO, 'fixtures', 'intentionally-broken-ui'));
  const html = renderHtml(res);
  for (const id of ['t-auto', 't-light', 't-dark', 't-mix']) assert.ok(html.includes(`id="${id}"`), id);
  const boxes = [...html.matchAll(/<input type="checkbox" id="f-((?:s|st)-[a-z-]+)" checked>/g)].map((m) => m[1]);
  assert.ok(boxes.includes('s-high') && boxes.includes('st-confirmed'));
  for (const c of boxes) {
    assert.ok(html.includes(`body:has(#f-${c}:not(:checked)) .f.${c}{display:none}`), c);
    assert.ok(new RegExp(`<tr [^>]*class="f [^"]*\\b${c}\\b`).test(html), `row for ${c}`);
  }
  // print must beat the id-based theme and filter selectors
  assert.match(html, /@media print\{[^@]*--bg:#fbfaf8!important/);
  assert.match(html, /tr\.f\.f\{display:table-row!important\}/);
  assert.equal((html.match(/<h1>/g) ?? []).length, 1);
  assert.equal((renderTokensHtml(res.tokens).match(/<h1>/g) ?? []).length, 1);
  assert.equal((html.match(/<script/g) ?? []).length, 1);
  assert.ok(!/<script[^>]+src=/.test(html));
});

test('code context marks the finding line, escapes and redacts neighbours', async () => {
  const r = await tmp('ctx');
  await writeFile(path.join(r, 'App.jsx'), [
    'const one = 1;', `const apiKey = "${SECRET}";`, '<img src="a.png">', '<b>after</b>', 'const five = 5;', 'const six = 6;', '',
  ].join('\n'));
  const res = await runAudit(r);
  const f = res.findings.find((x) => x.rule === 'RS-A11Y-001');
  assert.equal(f.evidence[0].context.start, 1);
  assert.equal(f.evidence[0].context.lines.length, 5);
  const html = renderHtml(res);
  assert.match(html, /<span class="hit"><i>3<\/i>&lt;img/);
  assert.ok(html.includes('&lt;b&gt;after&lt;/b&gt;'));
  assert.ok(!JSON.stringify(res).includes(SECRET) && !html.includes(SECRET));

  const cli = spawnSync(process.execPath, [path.join(REPO, 'dist', 'cli.js'), 'audit', r, '--json', '--no-excerpts'], { encoding: 'utf8' });
  assert.ok(!cli.stdout.includes('"context"') && !cli.stdout.includes('const one'));
});

test('a file holding a private key gets no code context', async () => {
  const r = await tmp('key');
  await writeFile(path.join(r, 'App.jsx'), '<img src="a.png">\nconst k = `-----BEGIN PRIVATE KEY-----\nMIIBVwIBADANBgkqhkiG9w0BAQEFAASCAUEwggE9AgEAAkEA\n`;\n');
  const res = await runAudit(r);
  assert.ok(res.findings.length);
  assert.ok(res.findings.every((f) => f.evidence.every((e) => !e.context)));
  assert.ok(!renderHtml(res).includes('MIIBVwIBADAN'));
});
