// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';

import { runAudit } from '../dist/audit.js';
import { applyBaseline } from '../dist/baseline.js';
import { renderSarif } from '../dist/report.js';
import { renderCheckstyle, renderRdjson } from '../dist/formats.js';
import { validateReport } from '../dist/verify.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));

test('two images on one line get two different columns', async () => {
  const r = await tmp('cols');
  await writeFile(path.join(r, 'page.html'), '<!doctype html>\n<html lang="en"><head><title>T</title></head><body><main><img src="a.png"><img src="b.png"></main></body></html>\n', 'utf8');
  const res = await runAudit(r);
  const imgs = res.findings.filter((f) => f.rule === 'RS-A11Y-001');
  assert.equal(imgs.length, 2, imgs.map((f) => `${f.line}:${f.column}`).join(','));
  assert.ok(imgs[0].column >= 1 && imgs[1].column >= 1);
  assert.notEqual(imgs[0].column, imgs[1].column);
  assert.ok(imgs.every((f) => f.endLine >= f.line && f.endColumn >= 1));
  assert.deepEqual(validateReport(res), []);
  const sarif = renderSarif(res);
  const validate = new Ajv({ strict: false, allErrors: true }).compile(JSON.parse(readFileSync(path.join(REPO, 'test', 'schemas', 'sarif-2.1.0.json'), 'utf8')));
  assert.ok(validate(sarif), JSON.stringify(validate.errors?.slice(0, 3)));
  const regions = sarif.runs[0].results.filter((x) => x.ruleId === 'RS-A11Y-001').map((x) => x.locations[0].physicalLocation.region);
  assert.equal(regions.length, 2);
  assert.notEqual(regions[0].startColumn, regions[1].startColumn);
  assert.ok(regions.every((r) => r.endColumn > r.startColumn));
  assert.match(renderCheckstyle(res), /column="/);
  const rd = JSON.parse(renderRdjson(res));
  assert.ok(rd.diagnostics.some((d) => d.location.range.start.column >= 1 && d.location.range.end.column >= 1));
});

test('two identical images on one line share a fingerprint and keep two columns', async () => {
  const r = await tmp('samefp');
  await writeFile(path.join(r, 'page.html'), '<!doctype html>\n<html lang="en"><head><title>T</title></head><body><main><img src="a.png"><img src="a.png"></main></body></html>\n', 'utf8');
  const res = await runAudit(r);
  const imgs = res.findings.filter((f) => f.rule === 'RS-A11Y-001');
  assert.equal(imgs.length, 2);
  assert.equal(imgs[0].fingerprint, imgs[1].fingerprint);
  assert.notEqual(imgs[0].column, imgs[1].column);
});

test('an old baseline without columns still matches the same findings', async () => {
  const r = await tmp('oldbase');
  await writeFile(path.join(r, 'page.html'), '<img src="a.png">\n', 'utf8');
  const res = await runAudit(r);
  const old = {
    baselineVersion: 1,
    tool: 'rachnasutra 0.20.0',
    entries: res.findings.map(({ rule, category, file, line, fingerprint }) => ({ rule, category, file, line, fingerprint })),
  };
  applyBaseline(res, old);
  assert.ok(res.findings.length > 0);
  assert.ok(res.findings.every((f) => f.baselineState === 'unchanged'));
});

test('SARIF with columns still has a start line of at least 1', async () => {
  const run = spawnSync(process.execPath, [path.join(REPO, 'dist', 'cli.js'), 'audit', path.join(REPO, 'fixtures', 'intentionally-broken-ui'), '--format', 'sarif', '--no-report'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const sarif = JSON.parse(run.stdout);
  for (const result of sarif.runs[0].results) {
    const region = result.locations[0].physicalLocation.region;
    assert.ok(region.startLine >= 1);
    if (region.startColumn) assert.ok(region.startColumn >= 1);
  }
});
