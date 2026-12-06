// The shared workflow and its examples: pinned, least privilege, no input in a shell line, and the commands they run work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const CLI = path.resolve('dist/cli.js');
const BROKEN = path.resolve('fixtures/intentionally-broken-ui');
const REUSABLE = readFileSync('.github/workflows/reusable-rachnasutra.yml', 'utf8');
const EXAMPLES = ['github-code-scanning', 'github-reusable-call', 'github-weekly-audit'].map((n) => [n, readFileSync(`examples/${n}.yml`, 'utf8')]);

test('the reusable workflow declares typed inputs and outputs', () => {
  assert.match(REUSABLE, /^on:\n {2}workflow_call:/m);
  for (const [name, type] of [['path', 'string'], ['fail-on', 'string'], ['comment', 'boolean'], ['version', 'string'], ['node-version', 'string']]) {
    assert.match(REUSABLE, new RegExp(`^ {6}${name}:\n(?: {8}.+\n)*? {8}type: ${type}$`, 'm'), `input ${name}`);
  }
  for (const out of ['findings', 'exit-code', 'summary']) {
    assert.ok(REUSABLE.includes(['      ', out, ':'].join('')), `output ${out}`);
    assert.ok(REUSABLE.includes(['value: $', '{{ jobs.audit.outputs.', out, ' }}'].join('')), `output ${out} value`);
  }
});

test('every action is pinned to a commit and permissions start empty', () => {
  for (const [name, text] of [['reusable', REUSABLE], ...EXAMPLES]) {
    for (const [, ref] of text.matchAll(/^\s*(?:- )?uses: (\S+)/gm)) {
      if (ref.startsWith('shahvatsalofficial/rachnasutra/')) continue; // the shared workflow itself: the user picks a tag or SHA
      assert.match(ref, /@[0-9a-f]{40}$/, `${name}: ${ref}`);
    }
  }
  assert.match(REUSABLE, /^permissions: \{\}$/m);
  assert.match(readFileSync('examples/github-weekly-audit.yml', 'utf8'), /^permissions: \{\}$/m);
});

test('no workflow input or event text is written into a shell line or a script', () => {
  const runs = [...REUSABLE.matchAll(/run: \|\n((?: {10}.*\n|\n)+)/g)].map((m) => m[1]).join('\n');
  assert.ok(runs.length > 100);
  assert.doesNotMatch(runs, /\$\{\{/, 'run blocks read inputs through env, not by expression');
  const scripts = [REUSABLE, ...EXAMPLES.map(([, t]) => t)].flatMap((t) => [...t.matchAll(/script: \|\n((?: {12}.*\n)+)/g)].map((m) => m[1]));
  assert.equal(scripts.length, 2);
  for (const s of scripts) assert.doesNotMatch(s, /\$\{\{/);
});

test('the comment is edited in place, only for non-fork pull requests, and only our own bot comment is touched', () => {
  assert.match(REUSABLE, /inputs\.comment && github\.event_name == 'pull_request' && github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
  assert.match(REUSABLE, /c\.user\.type === 'Bot' && c\.body\.startsWith\(marker\)|c\.user\.type === 'Bot' && c\.body && c\.body\.startsWith\(marker\)/);
  assert.match(REUSABLE, /updateComment/);
  assert.match(REUSABLE, /rachnasutra-sticky-comment/);
});

test('the weekly example runs weekly and keeps one tracking issue', () => {
  const y = readFileSync('examples/github-weekly-audit.yml', 'utf8');
  assert.match(y, /cron: '\d+ \d+ \* \* [0-6]'/);
  assert.match(y, /issues: write/);
  assert.match(y, /listForRepo/);
});

test('the commands the shared workflow runs work on a broken project', () => {
  const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8' });
  const gate = run('ci', BROKEN, '--fail-on', 'confirmed-critical', '--format', 'json');
  assert.equal(gate.status, 1);
  const report = JSON.parse(gate.stdout);
  assert.ok(report.findings.filter((f) => f.baselineState !== 'unchanged').length > 0);
  const comment = run('export', BROKEN, '--format', 'pr-comment');
  assert.equal(comment.status, 0);
  assert.ok(comment.stdout.startsWith('<!-- rachnasutra-sticky-comment -->'));
});
