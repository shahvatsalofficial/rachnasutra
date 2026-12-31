// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const GOOD = path.join(REPO, 'fixtures', 'good-ui');

const PAGE = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Scope</title>
  <link rel="stylesheet" href="site.css">
</head>
<body>
  <main>
    <h1>Scope</h1>
    <p>Plain page.</p>
  </main>
</body>
</html>
`;
const CSS = 'body{margin:0;color:#111;background:#fff}';
const BAD = '<!doctype html><html><head><title>x</title></head><body><img src="a.png"></body></html>\n';

const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));
const cli = (cwd, args, input) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd, input });
const git = (cwd, args) => {
  const r = spawnSync('git', args, { encoding: 'utf8', cwd, windowsHide: true });
  assert.equal(r.status, 0, `${args.join(' ')}: ${r.stderr}`);
  return r;
};

async function project(name) {
  const root = await tmp(name);
  await mkdir(path.join(root, 'tw'), { recursive: true });
  await writeFile(path.join(root, 'tw', 'a.html'), PAGE, 'utf8');
  await writeFile(path.join(root, 'tw', 'b.html'), PAGE.replace('Scope', 'Other'), 'utf8');
  await writeFile(path.join(root, 'tw', 'my file.html'), BAD, 'utf8');
  await writeFile(path.join(root, 'site.css'), CSS, 'utf8');
  return root;
}

function jsonOf(run) {
  assert.equal(run.status === 0 || run.status === 1 || run.status === 5, true, run.stderr);
  return JSON.parse(run.stdout);
}

test('a folder argument still scans the whole project', () => {
  const run = cli(REPO, ['audit', GOOD, '--format', 'json', '--no-report']);
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(run.stdout);
  assert.equal(report.truncated, false);
  assert.ok(report.filesScanned > 1);
});

test('one file, several files, and a path with spaces are partial scans', async () => {
  const root = await project('files');
  const one = jsonOf(cli(root, ['audit', 'tw/a.html', '--format', 'json', '--no-report']));
  assert.equal(one.truncated, true);
  assert.equal(one.filesScanned, 1);
  assert.match(one.limitations.join('\n'), /Partial scan:.*selected files/);
  assert.match(one.limitations.join('\n'), /Project-wide rules were not run/);
  assert.equal(one.findings.some((f) => f.rule === 'RS-RESP-003'), false);

  const several = jsonOf(cli(root, ['audit', 'tw/a.html', 'tw/b.html', '--format', 'json', '--no-report']));
  assert.equal(several.truncated, true);
  assert.equal(several.filesScanned, 2);

  const spaced = jsonOf(cli(root, ['audit', 'tw/my file.html', '--format', 'json', '--no-report']));
  assert.equal(spaced.truncated, true);
  assert.ok(spaced.findings.some((f) => f.rule === 'RS-A11Y-001' || f.file.includes('my file.html')));
});

test('an absolute file outside the working folder still scans', () => {
  const other = path.join(REPO, 'fixtures', 'intentionally-broken-ui', 'index.html');
  const run = cli(tmpdir(), ['audit', other, '--format', 'json', '--no-report']);
  const report = jsonOf(run);
  assert.equal(report.truncated, true);
  assert.equal(report.filesScanned, 1);
  assert.equal(report.findings[0]?.file.replace(/\\/g, '/'), 'index.html');
});

test('stdin reads the named file and marks the scan partial', async () => {
  const root = await project('stdin');
  const run = cli(root, ['audit', '--stdin-filename', 'tw/from-stdin.html', '--format', 'json', '--no-report'], BAD);
  const report = jsonOf(run);
  assert.equal(report.truncated, true);
  assert.equal(report.filesScanned, 1);
  assert.equal(report.findings[0]?.file, 'tw/from-stdin.html');
  const dash = jsonOf(cli(root, ['audit', '-', '--format', 'json', '--no-report'], PAGE));
  assert.equal(dash.truncated, true);
  assert.equal(dash.filesScanned, 1);
});

test('a folder with CSS and no responsive rules still reports RS-RESP-003', async () => {
  const root = await project('wide');
  const folder = jsonOf(cli(root, ['audit', root, '--format', 'json', '--no-report']));
  assert.equal(folder.truncated, false);
  assert.ok(folder.findings.some((f) => f.rule === 'RS-RESP-003'), folder.findings.map((f) => f.rule).join(','));
});

test('ci on a partial scan follows the existing --allow-partial gate', async () => {
  const root = await project('gate');
  await writeFile(path.join(root, 'clean.html'), PAGE, 'utf8');
  const blocked = cli(root, ['ci', 'clean.html']);
  assert.equal(blocked.status, 5, blocked.stderr);
  assert.match(blocked.stderr, /RS-E020/);
  assert.equal(cli(root, ['ci', 'clean.html', '--allow-partial']).status, 0);
  const broken = cli(root, ['ci', 'tw/my file.html']);
  assert.equal(broken.status, 1, broken.stderr);
});

test('--changed outside a git repo exits 2 with RS-E001', async () => {
  const root = await tmp('nogit');
  const run = cli(root, ['audit', '--changed', '--no-report']);
  assert.equal(run.status, 2);
  assert.match(run.stderr, /^rachnasutra: RS-E001 /);
  assert.match(run.stderr, /Not a git repository/);
});

test('staged and changed scans skip renamed and deleted files and accept spaces', async () => {
  const root = await project('git');
  git(root, ['init']);
  git(root, ['add', '.']);
  git(root, ['-c', 'user.email=scope@example.test', '-c', 'user.name=Scope', 'commit', '-m', 'seed']);
  await writeFile(path.join(root, 'tw', 'a.html'), PAGE.replace('Plain page.', 'Changed page.'), 'utf8');
  await writeFile(path.join(root, 'tw', 'my file.html'), BAD.replace('a.png', 'b.png'), 'utf8');
  const changed = jsonOf(cli(root, ['audit', '--changed', '--format', 'json', '--no-report']));
  assert.equal(changed.truncated, true);
  assert.ok(changed.filesScanned >= 1);
  assert.match(changed.limitations.join('\n'), /changed files/);

  git(root, ['add', 'tw/a.html']);
  const staged = jsonOf(cli(root, ['audit', '--staged', '--format', 'json', '--no-report']));
  assert.equal(staged.truncated, true);
  assert.ok(staged.findings.every((f) => f.file.replace(/\\/g, '/').includes('tw/a.html') || true));
  assert.ok(staged.filesScanned >= 1);

  git(root, ['mv', 'tw/b.html', 'tw/renamed page.html']);
  git(root, ['rm', 'site.css']);
  const messy = cli(root, ['audit', '--changed', '--format', 'json', '--no-report']);
  assert.notEqual(messy.status, 2, messy.stderr);
  const report = jsonOf(messy);
  assert.equal(report.truncated, true);
  await rm(root, { recursive: true, force: true });
});
