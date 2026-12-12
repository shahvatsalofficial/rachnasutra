// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { compareReports } from '../dist/compare-report.js';
import { bundleEntries, shrinkAround, zipStore } from '../dist/bundle.js';
import { groupFindings, parseCodeowners, renderOwnersCsv } from '../dist/owners.js';
import { migrateConfig } from '../dist/migrate.js';
import { audit, toolVersion } from '../dist/index.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));
const cli = (cwd, args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd });

const finding = (extra) => ({ fingerprint: extra.fingerprint, rule: 'RS-A11Y-001', severity: 'high', file: 'src/a.html', line: 2, title: 'Image has no name', ...extra });

test('compare lists resolved, new and remaining, and can hide paths', () => {
  const before = { findings: [finding({ fingerprint: 'aaa' }), finding({ fingerprint: 'bbb', file: 'src/b.html' })] };
  const after = { findings: [finding({ fingerprint: 'bbb', file: 'src/b.html' }), finding({ fingerprint: 'ccc', file: 'src/c.html', severity: 'low' })] };
  const open = compareReports(before, after, false);
  assert.deepEqual(open.items.map((i) => i.kind).sort(), ['new', 'remaining', 'resolved']);
  const hidden = compareReports(before, after, true);
  assert.equal(hidden.items.some((i) => i.file.includes('src/')), false);
  assert.equal(hidden.hash.length, 64);
});

test('support bundle lists its files, redacts a secret and is a zip', () => {
  const entries = bundleEntries({ version: '0.0.0', node: 'v22.0.0', platform: 'win32', arch: 'x64', configText: '{"token":"ghp_abcdefghijklmnopqrstuvwxyz0123456789"}' });
  assert.deepEqual(entries.map((e) => e.name), ['manifest.json', 'config.json', 'file-list.txt']);
  const config = entries.find((e) => e.name === 'config.json').data.toString();
  assert.doesNotMatch(config, /ghp_/);
  const zip = zipStore(entries);
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.ok(zip.includes(Buffer.from('manifest.json')));
});

test('shrink keeps a window around the named line', () => {
  const text = Array.from({ length: 30 }, (_, i) => `L${i + 1}`).join('\n');
  const slice = shrinkAround(text, 20, 1);
  assert.match(slice, /L19\nL20\nL21\n/);
  assert.doesNotMatch(slice, /L1\n/);
});

test('CODEOWNERS last match wins and the csv does not start a formula', () => {
  const rules = parseCodeowners('* @a\nsrc/ @b\n');
  const rows = groupFindings([{ owner: '', rule: 'R', severity: 'high', file: 'src/a.html', line: 1, title: '=cmd' }], rules);
  assert.equal(rows[0].owner, '@b');
  assert.match(renderOwnersCsv(rows), /"'=cmd"/);
});

test('migrate adds the schema pointer and leaves a config that already has one', () => {
  const first = migrateConfig('{}\n');
  assert.equal(first.changed, true);
  assert.match(first.next, /schemas\/config\.schema\.json/);
  assert.match(first.diff, /\+ {2}"\$schema"/);
  const second = migrateConfig(first.next);
  assert.equal(second.changed, false);
});

test('the node api audits a folder', async () => {
  const root = await tmp('api');
  await mkdir(root, { recursive: true });
  await writeFile(path.join(root, 'index.html'), '<html lang="en"><head><title>t</title></head><body><main><img src="a.png"></main></body></html>');
  const result = await audit(root);
  assert.ok(result.findings.length > 0);
  assert.equal(toolVersion(), JSON.parse(await readFile(path.join(REPO, 'package.json'), 'utf8')).version);
});

test('cjs wrapper exposes audit', async () => {
  const require = createRequire(import.meta.url);
  const api = require(path.join(REPO, 'cjs', 'index.cjs'));
  assert.equal(typeof api.audit, 'function');
  assert.equal(typeof api.verify, 'function');
  assert.equal(typeof api.planFixes, 'function');
});

test('compare, history budget, owners, migrate and support-bundle run', async () => {
  const root = await tmp('cli15');
  const before = { findings: [finding({ fingerprint: 'aaa' })] };
  const after = { findings: [] };
  await writeFile(path.join(root, 'before.json'), JSON.stringify({ generatedAt: '2026-01-02T00:00:00.000Z', findings: before.findings }));
  await writeFile(path.join(root, 'after.json'), JSON.stringify({ generatedAt: '2026-01-01T00:00:00.000Z', findings: after.findings }));
  const compared = cli(root, ['compare', 'before.json', 'after.json', '--out', path.join(root, 'out')]);
  assert.equal(compared.status, 0, compared.stderr);
  const html = await readFile(path.join(root, 'out', 'compare.html'), 'utf8');
  assert.match(html, /id="t-mix"/);
  assert.match(html, /Content hash/);
  assert.match(await readFile(path.join(root, 'out', 'compare.md'), 'utf8'), /resolved/);
  const history = cli(root, ['history', root, '--budget', '0']);
  assert.equal(history.status, 1, history.stderr);
  const badge = JSON.parse(await readFile(path.join(root, 'badge.json'), 'utf8'));
  assert.equal(badge.schemaVersion, 1);
  assert.match(await readFile(path.join(root, 'history-summary.md'), 'utf8'), /Executive summary/);
  await writeFile(path.join(root, 'CODEOWNERS'), '* @ada\n');
  await writeFile(path.join(root, 'report.json'), JSON.stringify({ findings: [finding({ fingerprint: 'aaa', title: 'Image has no name' })] }));
  const owners = cli(root, ['owners', '--report', path.join(root, 'report.json'), '--out', path.join(root, 'own'), root]);
  assert.equal(owners.status, 0, owners.stderr);
  assert.match(await readFile(path.join(root, 'own', 'owners.md'), 'utf8'), /@ada/);
  await writeFile(path.join(root, 'rachnasutra.config.json'), '{}\n');
  const migrated = cli(root, ['migrate', root, '--apply', '--yes']);
  assert.equal(migrated.status, 0, migrated.stderr);
  assert.match(await readFile(path.join(root, 'rachnasutra.config.json'), 'utf8'), /\$schema/);
  const bundle = cli(root, ['support-bundle', root, '--yes', '--debug', '--out', path.join(root, 'bundle.zip')]);
  assert.equal(bundle.status, 0, bundle.stderr);
  assert.match(bundle.stdout, /manifest\.json/);
  const zip = await readFile(path.join(root, 'bundle.zip'));
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.match(await readFile(path.join(root, 'rachnasutra-debug.log'), 'utf8'), /version /);
  await writeFile(path.join(root, 'page.html'), 'one\ntwo\nthree\n');
  const repro = cli(root, ['repro', path.join(root, 'page.html'), '--line', '2']);
  assert.equal(repro.status, 0, repro.stderr);
  assert.match(repro.stdout, /two/);
});
