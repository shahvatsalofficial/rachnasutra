// Disable comments with reasons and expiry, new file types, ignore files, CSS-in-JS shapes and config errors.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rename } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { runAudit, validateConfig } from '../dist/audit.js';
import { renderHtml, renderMarkdown, renderSarif } from '../dist/report.js';
import { indentedToCss, jsonErrorOffset, looksLikeJsx } from '../dist/syntax.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));
async function put(root, rel, content) {
  const abs = path.join(root, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, content, 'utf8');
}
const cli = (cwd, ...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd });
const where = (res, rule) => res.findings.filter((f) => f.rule === rule).map((f) => `${f.file}:${f.line}`).sort();

test('disable comments need a reason, expire, warn when unused and appear in every report', async () => {
  const r = await tmp('reason');
  await put(r, 'App.jsx', [
    '{/* rachnasutra-disable-next-line RS-A11Y-001 -- logo is decorative until=2999-01-01 */}',
    '<img src="a.png">',
    '{/* rachnasutra-disable-next-line RS-A11Y-001 */}',
    '<img src="b.png">',
    '{/* rachnasutra-disable-next-line RS-A11Y-001 until=2020-01-01 -- old */}',
    '<img src="c.png">',
    '{/* rachnasutra-disable-next-line RS-A11Y-001 until=soon -- bad date */}',
    '<img src="d.png">',
    '{/* rachnasutra-disable-next-line RS-A11Y-007 -- nothing here */}',
    '<p>text</p>',
    '<pre>{/* rachnasutra-disable-file RS-A11Y-001 -- only a sample */}</pre>',
    '',
  ].join('\n'));
  const res = await runAudit(r);
  assert.deepEqual(where(res, 'RS-A11Y-001'), ['App.jsx:4', 'App.jsx:6', 'App.jsx:8']);
  assert.equal(res.suppressed.find((f) => f.rule === 'RS-A11Y-001').suppressedReason, 'logo is decorative');
  const messages = res.suppressionWarnings.map((w) => `${w.line} ${w.message}`).join('\n');
  for (const part of [/^3 .*no reason/m, /^5 .*expired on 2020-01-01/m, /^7 .*not a date/m, /^9 RS-A11Y-007: unused/m]) assert.match(messages, part);
  for (const text of [renderMarkdown(res), renderHtml(res)]) {
    assert.match(text, /Silenced: RS-A11Y-001 App\.jsx:2 \(reason: logo is decorative\)/);
    assert.match(text, /Suppression: App\.jsx:9/);
  }
  const sarif = renderSarif(res).runs[0].results.find((x) => x.suppressions);
  assert.deepEqual(sarif.suppressions, [{ kind: 'inSource', justification: 'logo is decorative' }]);
  const accessibilityOnly = await runAudit(r, { categories: ['performance'] });
  assert.ok(!(accessibilityOnly.suppressionWarnings ?? []).some((w) => /RS-A11Y-007: unused/.test(w.message)));
  const quiet = cli(r, 'audit', r, '--json', '--no-excerpts', '--redact-paths').stdout;
  assert.ok(!quiet.includes('logo is decorative') && !quiet.includes('App.jsx'));
});

test('baseline lives in .rachnasutra, --baseline works without a value, old files are still read', async () => {
  const r = await tmp('where');
  await put(r, 'a.html', '<img src="a.png">\n');
  assert.equal(cli(r, 'baseline', r).status, 0);
  assert.ok(existsSync(path.join(r, '.rachnasutra', 'baseline.json')));
  assert.equal(cli(r, 'ci', r, '--baseline').status, 0);
  assert.equal(cli(r, 'ci', '--baseline', '--json').status, 0);
  await rename(path.join(r, '.rachnasutra', 'baseline.json'), path.join(r, 'rachnasutra.baseline.json'));
  assert.equal(cli(r, 'ci', r, '--baseline').status, 0);
  assert.equal(cli(r, 'baseline', r).status, 0);
  assert.ok(!existsSync(path.join(r, '.rachnasutra', 'baseline.json')), 'an existing old file is updated in place');
});

test('new file types and JSX in .js are scanned at the true line', async () => {
  const r = await tmp('types');
  await put(r, 'a.js', "import x from 'y';\nexport const A = () => (\n  <div><img src=\"a.png\"></div>\n);\n");
  await put(r, 'b.js', "const html = '<img src=\"a.png\">';\nif (a < b) run();\n");
  await put(r, 'c.mdx', '# Title\n\n```html\n<img src="sample.png">\n```\n\nUse `<img src="x">`.\n\n<img src="real.png" />\n');
  await put(r, 'd.razor', '@page "/x"\n<img src="a.png">\n');
  await put(r, 'e.sass', '.card\n  margin: 0\n  .note\n    color: #999\n    background: #fff\n');
  await put(r, 'f.styl', 'button:focus\n  outline none\n');
  const res = await runAudit(r);
  assert.deepEqual(where(res, 'RS-A11Y-001'), ['a.js:3', 'c.mdx:9', 'd.razor:2']);
  assert.deepEqual(where(res, 'RS-A11Y-013'), ['e.sass:4']);
  assert.deepEqual(where(res, 'RS-A11Y-010'), ['f.styl:2']);
  assert.equal(looksLikeJsx('const a = (i < n) ? 1 : 2;'), false);
  assert.equal(looksLikeJsx("const sample = 'const A = () => <div></div>';"), false);
  assert.equal(looksLikeJsx('// render () => <b></b>\nconst t = `() => <i></i>`;'), false);
  assert.equal(looksLikeJsx("const s = 'it\\'s () => <b></b>';"), false);
  assert.equal(looksLikeJsx('const A = () => (\n  <div>run</div>\n);'), true);
  assert.equal(indentedToCss('a\n  color red\nb\n  margin: 0').split('\n').length, 4);
});

test('ignore files are honoured and skipped folders are listed', async () => {
  const r = await tmp('ignore');
  const img = '<img src="a.png">';
  await put(r, 'src/deep/build/a.html', img);
  await put(r, 'legacy-1/b.html', img);
  await put(r, 'keep/c.html', img);
  await put(r, '.gitignore', '# generated\nbuild/\n');
  await put(r, '.rachnasutraignore', 'legacy-*\n');
  const res = await runAudit(r);
  assert.deepEqual(where(res, 'RS-A11Y-001'), ['keep/c.html:1']);
  assert.deepEqual([...res.skippedFolders].sort(), ['legacy-1', 'src/deep/build']);
  assert.match(renderMarkdown(res), /Skipped folders: /);
  const hidden = cli(r, 'audit', r, '--json', '--redact-paths').stdout;
  assert.ok(!hidden.includes('legacy-1') && !hidden.includes('deep'));
});

test('keyframes templates and css or object styles are read', async () => {
  const r = await tmp('shapes');
  await put(r, 'a.tsx', [
    "import { keyframes } from '@emotion/react';",
    'const fade = keyframes`',
    '  from { opacity: 0; }',
    '  to { opacity: 1; }',
    '`;',
    'export const A = () => <p css={{ color: \'#999\', background: \'#fff\' }}>a</p>;',
    "export const B = styled.div({ color: '#999', background: '#fff' });",
    '',
  ].join('\n'));
  const res = await runAudit(r);
  assert.deepEqual(where(res, 'RS-MOT-001'), ['a.tsx:2']);
  assert.deepEqual(where(res, 'RS-A11Y-013'), ['a.tsx:6', 'a.tsx:7']);
});

test('config errors name file, line and column; the schema matches the accepted keys', async () => {
  const r = await tmp('cfgpos');
  await put(r, 'rachnasutra.config.json', '{\n  "exclude": [,]\n}\n');
  for (const args of [['audit', r, '--no-report'], ['config', 'validate', r]]) {
    const run = cli(r, ...args);
    assert.equal(run.status, 2);
    assert.match(run.stdout + run.stderr, /rachnasutra\.config\.json:2:15/);
  }
  for (const [text, offset] of [['{"a":1,}', 7], ['[1 2]', 3], ['{"a":', 5], ['{a:1}', 1]]) assert.equal(jsonErrorOffset(text), offset, text);
  const schema = JSON.parse(readFileSync(path.join(REPO, 'schemas', 'config.schema.json'), 'utf8'));
  const sample = { $schema: 'x', exclude: [], disableRules: [], failOn: 'high', maxFiles: 1, maxFileBytes: 1, maxTotalBytes: 1, timeBudgetMs: 1, fileTimeLimitMs: 1, imageBudgetKb: 1, baseline: 'b.json' };
  assert.deepEqual(Object.keys(schema.properties).sort(), Object.keys(sample).sort());
  assert.deepEqual(validateConfig(sample), []);
  assert.ok((await readFile(path.join(REPO, 'package.json'), 'utf8')).includes('"schemas"'));
});
