import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, readdir, stat, symlink } from 'node:fs/promises';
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

test('a file that exceeds the time limit is named and the scan is partial', async () => {
  const r = await tmp('slow');
  await writeFile(path.join(r, 'slow.html'), '<a '.repeat(150000));
  await writeFile(path.join(r, 'ok.css'), '.a{color:#999;background:#fff}');
  const res = await runAudit(r, { config: { exclude: [], disableRules: [], fileTimeLimitMs: 20 } });
  assert.equal(res.truncated, true);
  assert.match(res.limitations[0], /rules timed out on slow\.html/);
  assert.ok(res.findings.some((f) => f.file === 'ok.css'), 'other files are still checked');
});

test('total size limit stops the scan and says so', async () => {
  const r = await tmp('total');
  for (const n of ['a', 'b', 'c']) await writeFile(path.join(r, `${n}.html`), 'x'.repeat(1000));
  const res = await runAudit(r, { config: { exclude: [], disableRules: [], maxTotalBytes: 2000 } });
  assert.equal(res.truncated, true);
  assert.equal(res.filesScanned, 2);
});

test('hostile repository: binary, invalid UTF-8, deep nesting, minified, odd names', async () => {
  const r = await tmp('hostile');
  await writeFile(path.join(r, 'binary.html'), Buffer.from([0, 1, 2, 255, 0]));
  await writeFile(path.join(r, 'bad-utf8.css'), Buffer.from([0x2e, 0x61, 0xff, 0xfe, 0x7b, 0x7d]));
  await writeFile(path.join(r, 'deep.html'), `${'<div>'.repeat(20000)}${'</div>'.repeat(20000)}`);
  await writeFile(path.join(r, 'min.css'), '.a{color:#999;background:#fff}'.repeat(8000));
  await writeFile(path.join(r, "$(touch pwned) ;'&.html"), '<img src="a.png">');
  const res = await runAudit(r);
  assert.ok(res.findings.some((f) => f.file === "$(touch pwned) ;'&.html"));
});

test('a linked folder that leaves the scan root is not followed', async () => {
  const outside = await tmp('outside');
  await writeFile(path.join(outside, 'secret.html'), '<img src="a.png">');
  const r = await tmp('root');
  // a junction needs no extra rights on Windows; other systems ignore the type
  await symlink(outside, path.join(r, 'link'), 'junction');
  const res = await runAudit(r);
  assert.deepEqual(res.findings, []);
  assert.equal(res.skipped.symlinks, 1);
});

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
