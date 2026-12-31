// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { findings } from '../scripts/audit-report.mjs';
import { allowed, checkFiles, checkLock } from '../scripts/check-licences.mjs';
import { workflows } from '../scripts/check-repo-settings.mjs';
import { ALLOWLIST, checkAllowlist, judge as secrets } from '../scripts/check-secrets.mjs';
import { judge as zizmor } from '../scripts/check-zizmor.mjs';
import { REQUIRED } from '../scripts/ci-gate.mjs';
import { docsSection, node, readJson } from '../scripts/lib/check.mjs';
import { WANTED, compare } from '../scripts/security-settings.mjs';

export const SECURITY_JOBS = ['dependency-review', 'zizmor', 'secret-scan', 'licences', 'codeql'];

function cli(script, flagName, data) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-sec-'));
  try {
    const f = path.join(dir, 'in.json');
    writeFileSync(f, JSON.stringify(data));
    return node([script, flagName, f]).status;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('secret scan honours a reasoned allow list', () => {
  const list = readJson(ALLOWLIST);
  assert.deepEqual(checkAllowlist(list), []);
  const e = list.allow[0];
  const known = { File: e.file, RuleID: e.rule, SecretHash: e.sha256, StartLine: 1, Commit: 'a'.repeat(40) };
  assert.deepEqual(secrets([known], list), []);
  assert.equal(cli('scripts/check-secrets.mjs', '--report', [known]), 0);
  assert.equal(cli('scripts/check-secrets.mjs', '--report', [{ ...known, SecretHash: createHash('sha256').update('other').digest('hex') }]), 1);
  assert.ok(checkAllowlist({ allow: [{ ...e, reason: '' }] }).length);
});

test('licence check rejects licences outside the allow list', () => {
  assert.deepEqual(checkLock(readJson('package-lock.json')), []);
  assert.equal(allowed('(GPL-3.0 OR MIT)', ['MIT']), true);
  assert.equal(allowed('MIT AND GPL-3.0', ['MIT']), false);
  const bad = { packages: { '': {}, 'node_modules/x': { license: 'GPL-3.0' } } };
  assert.equal(cli('scripts/check-licences.mjs', '--lock', bad), 1);
  assert.equal(cli('scripts/check-licences.mjs', '--lock', readJson('package-lock.json')), 0);
  assert.deepEqual(checkFiles(['a.js'], () => '// SPDX-License-Identifier: Apache-2.0\n'), []);
  assert.equal(checkFiles(['a.js'], () => '// SPDX-License-Identifier: GPL-3.0\n').length, 1);
});

test('zizmor fails only on high severity', () => {
  const sarif = (sev) => ({ runs: [{ results: [{ ruleId: 'zizmor/x', level: 'note', properties: { 'zizmor/severity': sev } }] }] });
  assert.equal(zizmor(sarif('Medium')).notes.length, 1);
  assert.equal(cli('scripts/check-zizmor.mjs', '--sarif', sarif('Medium')), 0);
  assert.equal(cli('scripts/check-zizmor.mjs', '--sarif', sarif('High')), 1);
  assert.match(zizmor({}).errors[0], /NOT_RUN/);
});

test('security settings and the scheduled audit', () => {
  assert.deepEqual(compare(WANTED), []);
  assert.equal(cli('scripts/security-settings.mjs', '--live', WANTED), 0);
  assert.equal(cli('scripts/security-settings.mjs', '--live', { ...WANTED, defaultToken: 'write' }), 1);
  assert.deepEqual(findings({ metadata: { vulnerabilities: { low: 2 } } }), []);
  assert.deepEqual(findings({ metadata: { vulnerabilities: { high: 1 } } }), ['1 high']);
  const wf = workflows();
  assert.equal(wf['security.yml'].on.pull_request, undefined);
  assert.ok(wf['security.yml'].on.schedule);
  assert.ok(wf['repo-settings.yml'].jobs.settings.steps.some((s) => s.run?.includes('security-settings.mjs')));
});

test('README and the docs list every security job', () => {
  for (const j of SECURITY_JOBS) assert.ok(REQUIRED.includes(j), j);
  assert.deepEqual(docsSection('Security checks', '08-security-and-privacy.md', SECURITY_JOBS.map((j) => `\`${j}\``)), []);
});
