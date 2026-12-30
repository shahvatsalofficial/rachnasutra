// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { runAudit } from '../dist/audit.js';
import { parseIgnore, ignoredBy } from '../dist/gitignore.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const BAD = '<img src="a.png">\n';
const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));
async function put(root, rel, content) {
  const abs = path.join(root, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, content, 'utf8');
}
const cli = (cwd, args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd });

test('gitignore matcher honours negation, nested bases and Windows separators', () => {
  const root = parseIgnore('*.html\n!keep.html\nbuild2/\nout\\skip.html\n', '');
  assert.equal(ignoredBy('drop.html', false, root), true);
  assert.equal(ignoredBy('keep.html', false, root), false);
  const nested = [...root, ...parseIgnore('keep.html\n', 'sub')];
  assert.equal(ignoredBy('sub/keep.html', false, nested), true);
  assert.equal(ignoredBy('other/keep.html', false, nested), false);
  assert.equal(ignoredBy('out/skip.html', false, root), true);
});

test('build2, nested ignore files and !keep.html change the scan', async () => {
  const r = await tmp('gi');
  await put(r, '.gitignore', 'build2/\n*.html\n!keep.html\n');
  await put(r, 'keep.html', BAD);
  await put(r, 'drop.html', BAD);
  await put(r, 'build2/gen.html', BAD);
  await put(r, 'pkg/.gitignore', 'nested.html\n');
  await put(r, 'pkg/nested.html', BAD);
  await put(r, 'pkg/seen.html', BAD);
  const res = await runAudit(r);
  const files = res.findings.map((f) => f.file.replace(/\\/g, '/')).sort();
  assert.deepEqual([...new Set(files)], ['keep.html']);
  assert.ok(res.skipped.gitignore >= 3, JSON.stringify(res.skipped));
  const json = JSON.parse(cli(r, ['audit', r, '--format', 'json', '--no-report']).stdout);
  assert.equal(typeof json.skipped.gitignore, 'number');
  assert.ok(json.skipped.gitignore >= 3);
});

test('--no-gitignore scans ignored files and the old skip list still applies', async () => {
  const r = await tmp('nogi');
  await put(r, '.gitignore', 'build2/\n');
  await put(r, 'build2/gen.html', BAD);
  await put(r, 'node_modules/pkg/x.html', BAD);
  const skipped = await runAudit(r);
  assert.equal(skipped.findings.length, 0);
  const scanned = await runAudit(r, { gitignore: false });
  assert.ok(scanned.findings.some((f) => f.file.replace(/\\/g, '/').includes('build2/gen.html')));
  assert.equal(scanned.findings.some((f) => f.file.includes('node_modules')), false);
  const run = cli(r, ['audit', r, '--no-gitignore', '--format', 'json', '--no-report']);
  assert.equal(run.status, 0, run.stderr);
  assert.ok(JSON.parse(run.stdout).findings.some((f) => f.file.replace(/\\/g, '/').includes('build2/gen.html')));
});

test('a gate does not pass when ignore rules remove every file', async () => {
  const r = await tmp('emptygi');
  await put(r, '.gitignore', '*.html\n');
  await put(r, 'only.html', BAD);
  const blocked = cli(r, ['ci', r]);
  assert.equal(blocked.status, 5, blocked.stderr);
  assert.match(blocked.stderr, /RS-E020|RS-E030|no supported file/i);
  assert.equal(cli(r, ['ci', r, '--allow-empty']).status, 0);
});
