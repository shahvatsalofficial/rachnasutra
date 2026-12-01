import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { runAudit } from '../dist/audit.js';
import { applyFixes, planFixes } from '../dist/fix.js';

const CLI = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'cli.js');
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', input: '' });

const PAGE = [
  '<!doctype html>',
  '<html lang="en">',
  '<head>',
  '  <title>T</title>',
  '  <meta name="viewport"',
  '        content="width=device-width, user-scalable=no, maximum-scale=1">',
  '</head>',
  '<body><main>',
  '  <div tabindex="3">x</div><div tabindex=\'7\'>y</div>',
  '  <label for="e">Email</label><input id="e"',
  '    type="email">',
  '  <p lang="">Bonjour</p>',
  '  <img src="a.png">',
  '</main></body>',
  '</html>',
].join('\r\n');

async function project(files) {
  const r = await mkdtemp(path.join(tmpdir(), 'rachnasutra-fix-'));
  for (const [name, text] of Object.entries(files)) await writeFile(path.join(r, name), text);
  return r;
}

test('suggest prints a diff and writes nothing', async () => {
  const r = await project({ 'a.html': PAGE });
  const out = cli('fix', r);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /^--- a\/a\.html\r?\n\+\+\+ b\/a\.html\r?\n@@ /);
  assert.match(out.stderr, /Nothing was written/);
  assert.equal(await readFile(path.join(r, 'a.html'), 'utf8'), PAGE);
});

test('apply without a terminal needs --yes', async () => {
  const r = await project({ 'a.html': PAGE });
  const out = cli('fix', r, '--apply');
  assert.equal(out.status, 2);
  assert.equal(await readFile(path.join(r, 'a.html'), 'utf8'), PAGE);
});

test('apply fixes only what has one safe answer, keeps line endings and verifies', async () => {
  const r = await project({ 'a.html': PAGE, 'b.html': '<!doctype html>\n<html lang="en">\n<head>\n<title>B</title>\n</head>\n<body><main>x</main></body>\n</html>\n' });
  const out = cli('fix', r, '--apply', '--yes');
  assert.equal(out.status, 0, out.stdout + out.stderr);
  assert.match(out.stdout, /0 introduced/);
  const a = await readFile(path.join(r, 'a.html'), 'utf8');
  assert.equal(a, PAGE.replace('width=device-width, user-scalable=no, maximum-scale=1', 'width=device-width')
    .replace('tabindex="3"', 'tabindex="0"').replace("tabindex='7'", "tabindex='0'")
    .replace('<input id="e"', '<input autocomplete="email" id="e"').replace('<p lang="">', '<p>'));
  assert.match(await readFile(path.join(r, 'b.html'), 'utf8'), /<head>\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n<title>/);
  const left = new Set((await runAudit(r)).findings.map((f) => f.rule));
  for (const rule of ['RS-A11Y-003', 'RS-A11Y-006', 'RS-A11Y-019', 'RS-A11Y-022', 'RS-RESP-001']) assert.ok(!left.has(rule), rule);
  assert.ok(left.has('RS-A11Y-001'), 'alt text needs a person');
  assert.deepEqual((await planFixes(r)).patches, []);
});

test('JSX gets the React spelling, and silenced findings are left alone', async () => {
  const r = await project({ 'A.tsx': 'export const A = () => <input type="tel" />;\n{/* rachnasutra-disable-next-line RS-A11Y-006 -- demo */}\nexport const B = () => <div tabIndex="2">x</div>;\n' });
  const { patches } = await planFixes(r);
  assert.equal(patches.length, 1);
  assert.match(patches[0].after, /<input autoComplete="tel" type="tel" \/>/);
  assert.match(patches[0].after, /tabIndex="2"/);
});

test('the diff applies with git', async () => {
  const r = await project({ 'a.html': PAGE });
  const { patches } = await planFixes(r);
  await writeFile(path.join(r, 'fix.patch'), patches[0].diff);
  const git = spawnSync('git', ['-c', 'core.autocrlf=false', 'apply', 'fix.patch'], { cwd: r, encoding: 'utf8' });
  assert.equal(git.status, 0, git.stderr);
  assert.equal(await readFile(path.join(r, 'a.html'), 'utf8'), patches[0].after);
});

test('a file saved after the plan is not overwritten', async () => {
  const r = await project({ 'a.html': PAGE });
  const { audit, patches } = await planFixes(r);
  await writeFile(path.join(r, 'a.html'), `${PAGE}\r\n<!-- edited -->`);
  const done = await applyFixes(r, audit, patches);
  assert.deepEqual(done.skipped, ['a.html']);
  assert.match(await readFile(path.join(r, 'a.html'), 'utf8'), /edited/);
});

test('a file that is not UTF-8 is never rewritten', async () => {
  const r = await project({ 'a.html': Buffer.from([0x3c, 0x70, 0x20, 0x6c, 0x61, 0x6e, 0x67, 0x3d, 0x22, 0x22, 0x3e, 0xe9, 0x3c, 0x2f, 0x70, 0x3e]) });
  assert.deepEqual((await planFixes(r)).patches, []);
});

test('--apply belongs to fix only', () => {
  assert.equal(cli('audit', '.', '--apply').status, 2);
});
