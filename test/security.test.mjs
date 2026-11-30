import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { runAudit, extractCssInJs } from '../dist/audit.js';
import { runRules } from '../dist/rules.js';
import { redact } from '../dist/redact.js';
import { looksLikeJsx, indentedToCss, stripMdxCode } from '../dist/syntax.js';
import { inspectTokens } from '../dist/tokens.js';
import { renderHtml, renderMarkdown, renderFixPlanMarkdown, renderFixPlanHtml } from '../dist/report.js';

const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));

// Repeating each of these once made a rule take quadratic time (minutes on a 512 KB file).
const HOSTILE = [
  '<img ', '<img a="', '<a ', '<A', '<div ', '<h1>', '<h1 ', '<label ', '<input ', '<meta ', '<html ', '<svg ', '<video ',
  '<iframe ', '<style>', '<style x="', '<main', '<nav ', 'id="', 'return <', '1', '-', 'a-', 'password=', 'style={{',
  '/*', '<!--', 'css`${', 'styled.a.attrs(', '<title>', 'a{', 'border: x ',
];

for (const seed of HOSTILE) {
  test(`hostile input does not hang the scan: ${JSON.stringify(seed)}`, () => {
    const size = 128 * 1024;
    const text = seed.repeat(Math.ceil(size / seed.length)).slice(0, size);
    const file = { rel: 'x.html', abs: 'x', size, ext: '.html' };
    const started = performance.now();
    for (const kind of ['markup', 'style']) {
      const docs = [{ file, text, kind, isHtmlDoc: kind === 'markup' }];
      runRules({ docs, assets: [], imageBudgetBytes: 1 });
      inspectTokens(docs);
    }
    extractCssInJs(text);
    redact(text);
    looksLikeJsx(text);
    stripMdxCode(text);
    indentedToCss(text);
    // generous for slow CI runners; the quadratic versions needed far longer
    assert.ok(performance.now() - started < 20000, 'scan took too long');
  });
}

async function snapshot(dir) {
  const out = [];
  for (const name of (await readdir(dir, { recursive: true })).sort()) {
    const abs = path.join(dir, name);
    const info = await stat(abs);
    out.push(info.isFile() ? `${name} ${info.mtimeMs} ${createHash('sha256').update(await readFile(abs)).digest('hex')}` : name);
  }
  return out;
}

test('read-only guarantee: an audit changes nothing in the audited folder', async () => {
  const r = await tmp('readonly');
  await mkdir(path.join(r, 'src'));
  await writeFile(path.join(r, 'src', 'index.html'), '<img src="a.png"><a href="/">click here</a>');
  await writeFile(path.join(r, 'src', 'a.css'), '.a{color:#999;background:#fff;outline:none}');
  await writeFile(path.join(r, 'src', 'App.tsx'), 'export const A = () => <div onClick={go}>x</div>;');
  const before = await snapshot(r);
  const res = await runAudit(r);
  assert.ok(res.findings.length > 0);
  assert.deepEqual(await snapshot(r), before);
});

test('repository text cannot add HTML or remote images to any report', async () => {
  const r = await tmp('xss-all');
  await writeFile(path.join(r, 'index.html'), '<img src="a.png"><a href="/">click here</a>');
  const res = await runAudit(r);
  const evil = '<img src=//evil.example/x onerror=alert(1)> ![p](https://evil.example/p.png)';
  for (const f of res.findings) {
    f.title = evil;
    f.evidence[0].excerpt = evil;
  }
  for (const html of [renderHtml(res), renderFixPlanHtml(res.findings)]) {
    assert.ok(!html.includes('<img'), 'raw tag in HTML report');
  }
  for (const md of [renderMarkdown(res), renderFixPlanMarkdown(res.findings)]) {
    const outsideCode = md.replace(/`[^`\n]*`/g, '');
    assert.ok(!outsideCode.includes('<img'), 'raw tag in Markdown report');
    assert.ok(!/(?<!\\)!\[p\]/.test(outsideCode), 'remote image in Markdown report');
  }
});
