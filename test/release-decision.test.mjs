// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pack } from '../scripts/check-action.mjs';
import { followUps } from '../scripts/after-gate.mjs';
import { releasePlan, RELEASE_ASSETS } from '../scripts/auto-release.mjs';
import { workflows } from '../scripts/check-repo-settings.mjs';
import { docsSection, node, read, readJson } from '../scripts/lib/check.mjs';
import { changelogSection, decide, gateDecision } from '../scripts/release-decision.mjs';
import { failureIssue, verifySpec } from '../scripts/verify-published.mjs';

const fx = (n) => `test/fixtures/release/${n}.json`;
const run = (n, ...more) => node(['scripts/release-decision.mjs', '--fixture', fx(n), ...more]).status;

test('release decision publishes only the clean case', () => {
  assert.equal(run('clean'), 0);
  assert.equal(run('manual-main'), 0);
  for (const n of ['red-gate', 'missing-gate', 'wrong-branch', 'tag-mismatch', 'existing-version', 'no-changelog']) assert.equal(run(n), 1, n);
  assert.equal(run('does-not-exist'), 1);
  const clean = readJson(fx('clean'));
  assert.ok(decide({ ...clean, published: undefined }).length);
  assert.ok(gateDecision({ ...clean, gate: { ...clean.gate, head_sha: 'b'.repeat(40) } }).length);
  assert.equal(run('clean', '--gate-only'), 0);
  assert.equal(run('red-gate', '--gate-only'), 1);
});

test('auto release tags a new version once', () => {
  const clean = readJson(fx('clean'));
  assert.deepEqual(releasePlan(clean, false), { action: 'release', tag: 'v0.21.0', notes: 'What changed for me: the audit report now names the file and line.\n\n- A change.' });
  assert.equal(releasePlan(clean, true).action, 'stop');
  assert.equal(releasePlan(readJson(fx('existing-version')), true).action, 'none');
  assert.equal(releasePlan(readJson(fx('red-gate')), false).action, 'stop');
  const sha = 'c'.repeat(40);
  assert.deepEqual(followUps({ event: 'push', ref: 'refs/heads/main', sha }).map((f) => f[0]).slice(0, 2), ['pages.yml', 'release.yml']);
  assert.deepEqual(followUps({ event: 'push', ref: 'refs/heads/other', sha }), []);
});

test('publish and Pages workflows call the decision first', () => {
  const wf = workflows();
  const steps = wf['publish.yml'].jobs.publish.steps.map((s) => s.run ?? '');
  const d = steps.indexOf('node scripts/release-decision.mjs');
  assert.ok(d >= 0 && d < steps.indexOf('npm publish --access public'));
  assert.equal(wf['publish.yml'].jobs.publish.permissions['id-token'], 'write');
  assert.doesNotMatch(read('.github/workflows/publish.yml'), /secrets\./);
  assert.deepEqual(Object.keys(wf['pages.yml'].on), ['workflow_dispatch']);
  assert.ok(wf['pages.yml'].jobs.upload.steps.some((s) => s.run === 'node scripts/release-decision.mjs --gate-only'));
  assert.equal(wf['ci.yml'].jobs['after-gate'].needs, 'ci-gate');
  assert.ok(changelogSection(read('CHANGELOG.md'), readJson('package.json').version));
});

test('post-publish verification and its failure issue', () => {
  const base = mkdtempSync(path.join(tmpdir(), 'rs-verify-'));
  try {
    const t = pack(base);
    const { version } = readJson('package.json');
    assert.equal(verifySpec(t, version, ['--offline']), null);
    assert.match(verifySpec(t, '9.9.9', ['--offline']), /expected 9\.9\.9/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
  assert.match(failureIssue('0.21.0', 'x').body, /npm deprecate rachnasutra@0\.21\.0/);
});

test('README and the docs explain how a release happens', () => {
  assert.deepEqual(docsSection('How a release happens', '11-deployment-and-ci.md', ['ci-gate', 'publish.yml']), []);
});

test('the release signs the extension and uploads the provenance with it', () => {
  const wf = workflows()['release.yml'];
  assert.equal(wf.jobs.release.permissions['id-token'], 'write');
  assert.equal(wf.jobs.release.permissions.attestations, 'write');
  const steps = wf.jobs.release.steps;
  const sign = steps.findIndex((s) => /attest-build-provenance@[0-9a-f]{40}/.test(s.uses ?? ''));
  assert.ok(sign >= 0 && sign < steps.findIndex((s) => /auto-release\.mjs/.test(s.run ?? '')));
  assert.equal(steps[sign].with['subject-path'], 'rachnasutra-vscode.vsix');
  assert.ok(RELEASE_ASSETS.includes('rachnasutra-vscode.vsix.intoto.jsonl'));
});
