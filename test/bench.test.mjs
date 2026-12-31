// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PAGE, blocks, charts } from '../bench/docs.mjs';
import { loadCases, regressions, score, tally, empty } from '../bench/lib.mjs';
import { refresh } from '../bench/refresh.mjs';
import { changed, runInputs } from '../bench/run.mjs';
import { checkDocs, checkResults, checkTools } from '../scripts/check-bench.mjs';
import { branchName } from '../scripts/lib/bot-pr.mjs';
import { HTML, json, node, read, readJson, write } from '../scripts/lib/check.mjs';
import { parseYaml, triggers } from '../scripts/lib/yaml.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';

const results = readJson('bench/results.json');
const mapping = readJson('bench/mapping.json');

function copyRoot() {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-benchcheck-'));
  const files = ['bench/results.json', 'bench/results.md', 'bench/mapping.json', 'bench/cases/pin.json', 'bench/cases/act.json', 'bench/tools/package.json', 'bench/tools/package-lock.json', 'package.json', 'llms.txt', `${HTML}/16-validation-and-benchmarks.html`, ...blocks(results).map((b) => b[0]), ...Object.keys(charts(results))];
  for (const f of files) write(f, read(f), root);
  return root;
}

function cli(edit) {
  const root = copyRoot();
  try { edit(root); return node(['scripts/check-bench.mjs', '--root', root]); } finally { rmSync(root, { recursive: true, force: true }); }
}

test('the benchmark check is wired and the clean repository passes', () => {
  assert.ok(CHECKS.includes('check:bench'));
  assert.match(readJson('package.json').scripts.bench, /bench\/run\.mjs/);
  const out = cli(() => {});
  assert.equal(out.status, 0, out.stderr);
});

test('a hand-edited number or a fallen score exits 1', () => {
  const edited = cli((r) => write('README.md', read('README.md', r).replace(/\| (\d+)% \//, '| 99% /'), r));
  assert.equal(edited.status, 1);
  assert.match(edited.stderr, /README\.md: benchmark numbers differ/);
  const inflated = structuredClone(results);
  inflated.seen.total.recall = 1;
  const fell = cli((r) => write('bench/results.json', json(inflated), r));
  assert.equal(fell.status, 1);
  assert.match(fell.stderr, /seen total: recall fell/);
  const tampered = cli((r) => write('bench/cases/act.json', `${read('bench/cases/act.json', r)} `, r));
  assert.equal(tampered.status, 1);
  assert.match(tampered.stderr, /NOT_RUN benchmark cases checksum/);
});

test('older results need a visible measured-on label', () => {
  const root = copyRoot();
  try {
    assert.deepEqual(checkDocs(results, '9.0.0', root), []);
    write(PAGE, read(PAGE, root).replace(`Measured on version ${results.version}`, 'Measured'), root);
    assert.ok(checkDocs(results, '9.0.0', root).some((e) => e.includes('older results need the label')));
    write('README.md', `${read('README.md', root)}\nACT precision is 90%\n`, root);
    assert.ok(checkDocs(results, results.version, root).some((e) => e.includes('hand-written')));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('every rule is listed and the held-out corpus is separate', () => {
  assert.deepEqual(checkResults(results, mapping), []);
  const missing = { ...results, rules: results.rules.slice(1) };
  assert.match(checkResults(missing, mapping)[0], /not listed/);
  const bare = structuredClone(results);
  delete bare.rules.find((x) => x.status === 'not measured').reason;
  assert.match(checkResults(bare, mapping)[0], /needs an ACT id or a reason/);
  const overlap = { ...mapping, heldOut: [...mapping.heldOut, mapping.seen[0]] };
  assert.ok(checkResults(results, overlap).some((e) => e.includes('also in the seen corpus')));
  assert.ok(checkResults({ ...results, commit: '' }, mapping).includes('results: no commit'));
  const { cases } = loadCases();
  const ids = new Set([...mapping.seen, ...mapping.heldOut].map((m) => m.act));
  assert.ok(cases.every((c) => ids.has(c.act)));
});

test('tools are pinned and inputs are validated', () => {
  const pkg = readJson('bench/tools/package.json');
  const lock = readJson('bench/tools/package-lock.json');
  assert.deepEqual(checkTools(results, pkg, lock), []);
  assert.ok(checkTools(results, { dependencies: { ...pkg.dependencies, 'axe-core': '^4.0.0' } }, lock).length >= 2);
  assert.deepEqual(runInputs(['--date', '2026-12-30']), { date: '2026-12-30', dir: 'bench', ifChanged: false });
  assert.throws(() => runInputs(['--date', 'today']));
  assert.throws(() => runInputs(['--out', '../x']));
  assert.equal(score(tally(empty(), 'failed', true)).recall, 1);
});

test('regressions are found', () => {
  const f = readJson('test/fixtures/bench/regression.json');
  assert.deepEqual(regressions('x', f.before, f.same), []);
  assert.deepEqual(regressions('x', f.before, f.better), []);
  assert.match(regressions('x', f.before, f.precisionFall)[0], /precision fell/);
  assert.match(regressions('x', f.before, f.recallFall)[0], /recall fell/);
  assert.match(regressions('x', f.before, { ...f.same, rows: [] })[0], /missing/);
});

test('the scheduled workflow opens a pull request only on change', () => {
  const wf = parseYaml(read('.github/workflows/bench.yml'));
  assert.deepEqual(triggers(wf).sort(), ['schedule', 'workflow_dispatch']);
  assert.match(read('.github/workflows/bench.yml'), /report\.mjs act-cases bench\/fetch-cases\.mjs/);
  assert.equal(changed(results, { ...results, date: '2030-01-01', commit: 'a'.repeat(40) }), false);
  assert.equal(changed(results, { ...results, version: '9.9.9' }), true);
  const ok = () => ({ status: 0, stdout: '', stderr: '' });
  let opened = 0;
  const open = () => { opened++; return 'url'; };
  assert.equal(refresh({ run: ok, files: () => [], open }), null);
  assert.equal(refresh({ run: ok, files: () => [{ path: 'bench/results.json' }], open }), 'url');
  assert.equal(opened, 1);
  assert.throws(() => refresh({ run: () => ({ status: 1, stdout: '', stderr: 'x' }) }));
  assert.equal(branchName('bench', 'b'.repeat(40)), `bot/bench-${'b'.repeat(12)}`);
});
