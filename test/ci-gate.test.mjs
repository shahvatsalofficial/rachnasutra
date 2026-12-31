// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, plan } from '../scripts/apply-ruleset.mjs';
import { brokenLinks, judgePage } from '../scripts/check-browser.mjs';
import { checkFiles, gateCoverage, policy, tagPolicy, wanted, workflows } from '../scripts/check-repo-settings.mjs';
import { REQUIRED, gate } from '../scripts/ci-gate.mjs';
import { docsSection, node, read, readJson } from '../scripts/lib/check.mjs';
import { summarize } from '../scripts/lib/report.mjs';
import { parseYaml } from '../scripts/lib/yaml.mjs';
import { runAll } from '../scripts/run-checks.mjs';

const green = () => Object.fromEntries(REQUIRED.map((j) => [j, { result: 'success' }]));
const fx = (n) => `test/fixtures/rulesets/${n}.json`;

test('ci-gate passes only when every needed job passed', () => {
  assert.deepEqual(gate(green(), 'pull_request'), []);
  for (const result of ['failure', 'cancelled', 'skipped']) assert.equal(gate({ ...green(), test: { result } }, 'pull_request').length, 1, result);
  const skipped = { ...green(), 'dependency-review': { result: 'skipped' } };
  assert.deepEqual(gate(skipped, 'push'), []);
  assert.equal(gate(skipped, 'pull_request').length, 1);
  const missing = green();
  delete missing.docker;
  assert.match(gate(missing, 'push')[0], /docker/);
  assert.match(gate({}, 'push')[0], /NOT_RUN/);
  const run = (needs) => node(['scripts/ci-gate.mjs', '--event', 'pull_request'], { env: { ...process.env, NEEDS: JSON.stringify(needs) } }).status;
  assert.equal(run(green()), 0);
  assert.equal(run({ ...green(), coverage: { result: 'failure' } }), 1);
});

test('every pull request job is needed by ci-gate', () => {
  const wf = workflows();
  assert.deepEqual(gateCoverage(wf), []);
  const extra = structuredClone(wf);
  extra['ci.yml'].jobs.extra = {};
  assert.match(gateCoverage(extra)[0], /extra/);
  const other = { ...wf, 'other.yml': { on: 'pull_request', jobs: { x: {} } } };
  assert.match(gateCoverage(other)[0], /other\.yml/);
  const filtered = structuredClone(wf);
  filtered['ci.yml'].on.pull_request = { paths: ['src/**'] };
  assert.match(gateCoverage(filtered)[0], /path filter/);
});

test('ruleset files meet the policy and drift is caught', () => {
  assert.deepEqual(checkFiles(), []);
  assert.equal(node(['scripts/check-repo-settings.mjs', '--live', fx('matching')]).status, 0);
  for (const n of ['missing-ci-gate', 'force-push', 'approvals']) {
    assert.equal(node(['scripts/check-repo-settings.mjs', '--live', fx(n)]).status, 1, n);
    assert.ok(policy(readJson(fx(n))[0]).length, n);
  }
  const tags = structuredClone(wanted()[1]);
  tags.rules = [];
  assert.ok(tagPolicy(tags).length);
});

test('apply-ruleset is a dry run unless --apply is given', () => {
  const before = read(fx('approvals'));
  const out = node(['scripts/apply-ruleset.mjs', '--live', fx('approvals')]);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /dry run: PUT/);
  assert.equal(read(fx('approvals')), before);
  assert.equal(node(['scripts/apply-ruleset.mjs', '--apply', '--live', fx('approvals')]).status, 1);
  const steps = plan(wanted(), []);
  assert.deepEqual(steps.map((s) => s.method), ['POST', 'POST']);
  const written = [];
  assert.equal(apply(steps, (s) => written.push(s.body.name)), 2);
  assert.deepEqual(written, ['main', 'release-tags']);
});

test('the live settings check is scheduled and report only', () => {
  const wf = workflows()['repo-settings.yml'];
  assert.deepEqual(Object.keys(wf.on), ['schedule', 'workflow_dispatch']);
  assert.match(summarize('x', 1, 'NOT_RUN y'), /NOT_RUN/);
  assert.match(summarize('x', 0, 'ok'), /PASS/);
  assert.equal(node(['scripts/lib/report.mjs', 'x', '-e', 'process.exit(1)']).status, 0);
});

test('check runner, YAML reader and browser judge fail on bad input', () => {
  assert.deepEqual(runAll(['a'], { a: 'x' }, () => ({ status: 0 })), []);
  assert.equal(runAll(['a'], { a: 'x' }, () => ({ status: 1, stderr: 'no' })).length, 1);
  assert.match(runAll(['b'], {}, () => ({ status: 0 }))[0], /NOT_RUN/);
  assert.throws(() => parseYaml('a: &x 1'), /unsupported/);
  assert.throws(() => parseYaml('a: 1\na: 2'), /duplicate/);
  const ok = { h1: 1, main: true, overflow: 0, brokenImages: 0, violations: [] };
  assert.deepEqual(judgePage('p', ok), []);
  assert.equal(judgePage('p', { ...ok, overflow: 20, violations: ['x'] }).length, 2);
  assert.deepEqual(brokenLinks(), []);
});

test('README and the docs explain how the repo protects itself', () => {
  assert.deepEqual(docsSection('How this repo protects itself', '11-deployment-and-ci.md', ['ci-gate']), []);
});

test('follow-up workflows start only for the right event', async () => {
  const { followUps } = await import('../scripts/after-gate.mjs');
  assert.deepEqual(followUps({ event: 'pull_request', author: 'dependabot[bot]', pr: '7' }), [['dependabot-automerge.yml', { pr: '7' }]]);
  assert.deepEqual(followUps({ event: 'pull_request', author: 'someone', pr: '7' }), []);
});
