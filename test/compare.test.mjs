// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { jobsFor } from '../bench/browser-tools.mjs';
import { PAGE, blocks, charts, claims, show } from '../bench/compare-docs.mjs';
import { FILE, changed, closure, listed, ourFormats } from '../bench/compare.mjs';
import { newer } from '../bench/competitor-versions.mjs';
import { checkClaim, checkData } from '../scripts/check-compare.mjs';
import { HTML, node, read, readJson, write } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';

const c = readJson(FILE);
const ctx = { mapping: readJson('bench/mapping.json'), pin: readJson('bench/cases/pin.json'), tools: readJson('bench/tools/package.json').dependencies, version: readJson('package.json').version };

function cli(edit) {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-compare-'));
  try {
    const files = new Set([FILE, 'bench/mapping.json', 'bench/cases/pin.json', 'bench/tools/package.json', 'package.json', `${HTML}/30-comparison.html`, ...blocks(c).map((b) => b[0]), ...Object.keys(charts(c))]);
    for (const f of files) write(f, read(f), root);
    edit(root);
    return node(['scripts/check-compare.mjs', '--root', root]);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test('the comparison check passes clean and fails on planted edits', () => {
  assert.ok(CHECKS.includes('check:compare'));
  const ok = cli(() => {});
  assert.equal(ok.status, 0, ok.stderr);
  const edited = cli((r) => write(PAGE, read(PAGE, r).replace(/\| \d+% \|/, '| 99% |'), r));
  assert.equal(edited.status, 1);
  assert.match(edited.stderr, /compare differs/);
  const typed = cli((r) => write(PAGE, `${read(PAGE, r)}\nIt finds 90% of issues.\n`, r));
  assert.match(typed.stderr, /hand-typed number/);
  const boast = cli((r) => write(PAGE, `${read(PAGE, r)}\nRachnaSutra is the best.\n`, r));
  assert.match(boast.stderr, /unmeasured claim/);
});

test('every value has a source and date and listed tools are not scored', () => {
  assert.deepEqual(checkData(c, ctx), []);
  const bad = structuredClone(c);
  bad.tools[0].metrics.precision.source = '';
  bad.tools.find((t) => t.kind !== 'local').metrics.recall.value = 0.5;
  const errs = checkData(bad, ctx);
  assert.ok(errs.some((e) => e.includes('no source or date')));
  assert.ok(errs.some((e) => e.includes('must not be scored')));
  assert.ok(checkData(c, { ...ctx, version: '9.9.9' }).length);
  assert.equal(show('precision', listed({ id: 'x', name: 'X', kind: 'hosted', source: 'https://x.test' }, '2026-12-30').metrics.precision.value), 'not measured');
});

test('claims need measured values', () => {
  const all = claims(c);
  assert.ok(all.some((x) => x.side === 'us') && all.some((x) => x.side === 'them'));
  for (const cl of all) assert.deepEqual(checkClaim(c, cl), []);
  const cl = all[0];
  assert.match(checkClaim(c, { ...cl, metric: 'needsNetwork' })[0], /no measured value/);
  assert.match(checkClaim(c, { ...cl, us: cl.us + 1 })[0], /does not match/);
  assert.match(checkClaim(c, { ...cl, side: cl.side === 'us' ? 'them' : 'us' })[0], /wrong way/);
});

test('helpers for the comparison run', () => {
  const lock = readJson('bench/tools/package-lock.json');
  assert.deepEqual(closure(lock, 'axe-core'), ['node_modules/axe-core']);
  assert.ok(closure(lock, 'pa11y').length > 5);
  assert.ok(ourFormats().includes('sarif'));
  assert.throws(() => ourFormats(''));
  const jobs = [0, 1].flatMap((i) => jobsFor([{ act: 'a' }], [{ act: 'a', id: 1 }, { act: 'a', id: 2 }, { act: 'b', id: 3 }], i, 2));
  assert.equal(jobs.length, 2);
  assert.equal(changed(c, { ...c, date: '2030-01-01' }), false);
  assert.equal(changed(c, { ...c, version: '9.9.9' }), true);
  assert.deepEqual(newer({ a: '1.0.0' }, { a: '1.0.0' }), []);
  assert.equal(newer({ a: '1.0.0' }, { a: '2.0.0' }).length, 1);
  assert.match(read('.github/workflows/bench.yml'), /report\.mjs competitors bench\/competitor-versions\.mjs/);
});
