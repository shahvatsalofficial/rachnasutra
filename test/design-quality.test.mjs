// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAudit } from '../dist/audit.js';
import { OPT_IN_RULES } from '../dist/design-quality.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(REPO, 'dist', 'cli.js');

async function project(files) {
  const root = await mkdtemp(path.join(tmpdir(), 'rachnasutra-dq-'));
  for (const [rel, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await writeFile(path.join(root, rel), content, 'utf8');
  }
  return root;
}

test('default audit of the planted fixture matches the saved snapshot', async () => {
  const want = JSON.parse(await readFile(path.join(REPO, 'fixtures', 'default-audit-snapshot.json'), 'utf8'));
  const res = await runAudit(path.join(REPO, 'fixtures', 'intentionally-broken-ui'));
  const got = res.findings.map((f) => ({ rule: f.rule, file: f.file, line: f.line, fingerprint: f.fingerprint, severity: f.severity, status: f.status }));
  assert.deepEqual(got, want);
  assert.equal(got.some((f) => OPT_IN_RULES.has(f.rule)), false);
});

test('design-quality findings are low, review-required, and off by default', async () => {
  const root = await project({ 'a.css': 'button { transition: all 200ms ease; }' });
  const off = await runAudit(root);
  assert.equal(off.findings.filter((f) => f.rule === 'RS-DQ-004').length, 0);
  const on = await runAudit(root, { config: { exclude: [], disableRules: [], extends: 'design-quality' } });
  const hits = on.findings.filter((f) => f.rule === 'RS-DQ-004');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].severity, 'low');
  assert.equal(hits[0].status, 'review-required');
});

test('nested cards fire and sibling cards stay quiet', async () => {
  const nested = await project({ 'index.html': '<div class="card"><span>x</span><div class="card">Inner</div></div>' });
  const on = await runAudit(nested, { config: { exclude: [], disableRules: [], extends: 'design-quality' } });
  assert.equal(on.findings.filter((f) => f.rule === 'RS-DQ-007').length, 1);
  const siblings = await project({ 'index.html': '<div class="card">A</div><div class="card">B</div>' });
  const quiet = await runAudit(siblings, { config: { exclude: [], disableRules: [], extends: 'design-quality' } });
  assert.equal(quiet.findings.filter((f) => f.rule === 'RS-DQ-007').length, 0);
});

test('design-quality findings do not fail the default gate', async () => {
  const root = await project({
    'index.html': '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>T</title>\n</head>\n<body>\n<main>\n<h1>T</h1>\n</main>\n</body>\n</html>\n',
    'a.css': 'button { transition: all 200ms ease; }',
  });
  const quiet = spawnSync(process.execPath, [cli, 'ci', root, '--preset', 'design-quality', '--no-report'], { encoding: 'utf8' });
  assert.equal(quiet.status, 0, quiet.stderr || quiet.stdout);
  const raised = spawnSync(process.execPath, [cli, 'ci', root, '--preset', 'design-quality', '--fail-on', 'low', '--no-report'], { encoding: 'utf8' });
  assert.equal(raised.status, 1, raised.stderr || raised.stdout);
});
