// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build, parseFlow } from '../scripts/build-flows.mjs';
import { ISSUES, LIMITS, check, checkSvg, checkUsage, cliFacts } from '../scripts/check-site-data.mjs';
import { judge } from '../scripts/gap-issues.mjs';
import { HTML, json, node, read, readJson, write } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';
import { INDEX, PAGE, index } from '../scripts/site-data.mjs';

function withRoot(edit, fn) {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-site-'));
  try {
    const idx = readJson(INDEX);
    const files = ['data/gaps.json', 'data/scenarios.json', INDEX, ISSUES, 'src/cli.ts', PAGE, `${HTML}/33-gaps-and-flows.html`, idx.faq, idx.benchmark, idx.compare, ...Object.keys(LIMITS), ...idx.flows.map((f) => f.source), ...Object.keys(build().files)];
    for (const f of files) write(f, read(f), root);
    edit(root);
    return fn(root);
  } finally { rmSync(root, { recursive: true, force: true }); }
}
const cli = (edit) => withRoot(edit, (r) => node(['scripts/check-site-data.mjs', '--root', r]));
const editJson = (f, change) => (r) => { const d = readJson(f, r); change(d); write(f, json(d), r); };

test('the site data pack passes clean', () => {
  assert.ok(CHECKS.includes('check:site-data'));
  const out = cli(() => {});
  assert.equal(out.status, 0, out.stderr);
  assert.equal(readJson(INDEX).benchmark, 'bench/results.json');
});

test('planted problems exit 1', () => {
  const cases = [
    [editJson('data/gaps.json', (d) => delete d.gaps[0].why), /missing why/],
    [editJson('data/gaps.json', (d) => { d.gaps[1].id = d.gaps[0].id; }), /duplicate id/],
    [editJson(INDEX, (d) => { d.faq = 'nope.json'; }), /nope\.json does not exist/],
    [editJson('data/gaps.json', (d) => { d.gaps[0].quote = 'Not in the file.'; }), /quote not found/],
    [(r) => write('ROADMAP.md', `${read('ROADMAP.md', r)}- A new limit.\n`, r), /limit has no gap entry/],
    [(r) => rmSync(path.join(r, 'flows', 'setup.mmd')), /flows\/setup\.mmd: missing/],
    [(r) => write('flows/setup.mmd', read('flows/setup.mmd', r).replace(/accTitle:.*/, ''), r), /no title/],
    [(r) => write('flows/setup.svg', `${read('flows/setup.svg', r)} `, r), /differs from a fresh build/],
    [(r) => write('flows/results.mmd', read('flows/results.mmd', r).replace('Exit code 5', 'Exit code 9'), r), /unknown exit code 9/],
    [editJson('data/scenarios.json', (d) => { d.scenarios[0].command = 'rachnasutra fly'; }), /unknown command fly/],
  ];
  for (const [edit, re] of cases) {
    const out = cli(edit);
    assert.equal(out.status, 1, String(re));
    assert.match(out.stderr, re);
  }
});

test('flow, svg and issue helpers', () => {
  assert.ok(parseFlow('flowchart TD\n  accTitle: a\n  accDescr: b\n  A["x"] --> B["https://x.test"]').errors.includes('script or external link'));
  assert.equal(checkSvg('x', '<svg viewBox="0 0 900 10"><script/></svg>').length, 4);
  const facts = cliFacts(read('src/cli.ts'));
  assert.deepEqual(checkUsage('x', 'rachnasutra audit exit code 0', facts), []);
  const gaps = readJson('data/gaps.json').gaps;
  const issues = readJson(ISSUES);
  assert.deepEqual(judge(gaps, issues), []);
  assert.equal(judge(gaps, []).length, gaps.length);
  const errs = withRoot(() => {}, (r) => check(r, () => ({ status: 7, stdout: '', stderr: '' })));
  assert.ok(errs.some((e) => e.includes('exit 7')));
  const empty = mkdtempSync(path.join(tmpdir(), 'rs-idx-'));
  try { assert.equal(index(empty).compare, 'NOT_AVAILABLE'); } finally { rmSync(empty, { recursive: true, force: true }); }
});
