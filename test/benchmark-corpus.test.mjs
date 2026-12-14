// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { judgeCheck, summarise, toolHit } from '../dist/benchmark.js';
import { runAudit } from '../dist/audit.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORPUS = path.join(REPO, 'fixtures', 'benchmark-corpus');
const CLI = path.join(REPO, 'dist', 'cli.js');

test('a miss is a planted check the tool left silent', () => {
  assert.equal(toolHit(['WCAG2AA.Principle1.Guideline1_1.1_1_1.H37.2'], 'H37'), true);
  assert.equal(toolHit(['image-alt'], 'image-alt'), true);
  assert.equal(toolHit(null, 'image-alt'), null);
  const checks = [judgeCheck(
    { id: 'image-name', ours: 'RS-A11Y-001', axe: 'image-alt', lighthouse: 'image-alt', pa11y: 'H37' },
    ['RS-A11Y-001'],
    [],
    null,
    ['WCAG2AA.Principle1.Guideline1_1.1_1_1.H37'],
  )];
  assert.equal(checks[0].ours, true);
  assert.equal(checks[0].axe, false);
  assert.equal(checks[0].lighthouse, null);
  assert.equal(checks[0].pa11y, true);
  const summary = summarise([{ file: 'missing-alt.html', checks }]);
  assert.deepEqual(summary.axe.misses, ['missing-alt.html: image-name']);
  assert.equal(summary.lighthouse.notRun, 1);
  assert.equal(summary.ours.caught, 1);
});

test('the planted pages trip the mapped RachnaSutra rules', async () => {
  const manifest = JSON.parse(readFileSync(path.join(CORPUS, 'corpus.json'), 'utf8'));
  const audit = await runAudit(CORPUS);
  for (const page of manifest.pages) {
    const rules = audit.findings.filter((finding) => finding.file.split('\\').join('/') === page.file).map((finding) => finding.rule);
    for (const check of page.checks) assert.ok(rules.includes(check.ours), `${page.file} ${check.ours}`);
  }
});

test('benchmark prints the corpus without opening a socket', () => {
  const out = spawnSync(process.execPath, [CLI, 'benchmark'], { encoding: 'utf8', cwd: REPO });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /missing-alt.html/);
  assert.match(out.stdout, /## Misses/);
  const source = readFileSync(path.join(REPO, 'src', 'benchmark.ts'), 'utf8');
  assert.doesNotMatch(source, /node:(http|https|net|dns)/);
});

test('the saved live run caught every planted check', async () => {
  const saved = JSON.parse(readFileSync(path.join(REPO, 'benchmarks', 'results', 'corpus.json'), 'utf8'));
  for (const name of ['axe', 'lighthouse', 'pa11y']) assert.equal(saved.tools[name].ran, true, name);
  const audit = await runAudit(CORPUS);
  for (const page of saved.pages) {
    const rules = audit.findings.filter((finding) => finding.file.split('\\').join('/') === page.file).map((finding) => finding.rule).sort();
    assert.deepEqual(rules, [...page.oursRules].sort(), page.file);
    for (const check of page.checks) {
      assert.equal(check.ours, true, page.file);
      assert.equal(check.axe, true, page.file);
      assert.equal(check.lighthouse, true, page.file);
      assert.equal(check.pa11y, true, page.file);
    }
  }
});

test('the benchmark workflow is pinned and does not install other tools', () => {
  const workflow = readFileSync(path.join(REPO, '.github', 'workflows', 'benchmark-corpus.yml'), 'utf8');
  const example = readFileSync(path.join(REPO, 'examples', 'benchmark-corpus.yml'), 'utf8');
  for (const text of [workflow, example]) {
    assert.match(text, /node dist\/cli\.js benchmark > benchmarks\/results\/corpus\.md/);
    assert.match(text, /actions\/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1/);
    assert.match(text, /^permissions: \{\}$/m);
    assert.doesNotMatch(text, /npm install/);
  }
  assert.match(workflow, /actions\/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9/);
  assert.match(workflow, /cron: '41 6 \* \* 1'/);
});
