// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { RULES, check, checkTemplates } from '../scripts/check-delivery-rules.mjs';
import { DOCS, json, node, read, readJson, write } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';

function fixtureRoot(change = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-delivery-'));
  const rules = RULES.map((r) => `- ${r}`).join('\n');
  const files = {
    '.github/workflows/x.yml': read('test/fixtures/delivery/clean.yml'),
    '.github/CODEOWNERS': '* @owner @vatsalshah-ai\n',
    '.github/rulesets/main.json': read('.github/rulesets/main.json'),
    'README.md': 'macOS is not tested.\n',
    'docs/compatibility.md': '| macOS | not tested |\n',
    [`${DOCS}/26-support-matrix.md`]: '| macOS | not tested |\n',
    'CONTRIBUTING.md': `## Delivery rules\n\n${rules}\n`,
    '.github/PULL_REQUEST_TEMPLATE.md': rules,
    '.github/ISSUE_TEMPLATE/bug.yml': rules,
    ...change,
  };
  for (const [f, t] of Object.entries(files)) write(f, t, root);
  return root;
}

function run(change) {
  const root = fixtureRoot(change);
  try { return node(['scripts/check-delivery-rules.mjs', '--root', root]); } finally { rmSync(root, { recursive: true, force: true }); }
}

test('the repository follows the delivery rules', () => {
  assert.deepEqual(check(), []);
  assert.ok(CHECKS.includes('check:delivery'));
  assert.match(read('.github/workflows/ci.yml'), /npm run checks/);
});

test('each delivery rule has a planted-bad fixture', () => {
  assert.equal(run().status, 0);
  for (const n of ['macos', 'approval', 'flaky', 'timeout', 'unknown']) {
    const out = run({ '.github/workflows/x.yml': read(`test/fixtures/delivery/${n}.yml`) });
    assert.equal(out.status, 1, n);
    if (n === 'unknown') assert.match(out.stderr, /NOT_RUN/);
  }
  assert.equal(run({ '.github/CODEOWNERS': '* @owner\n' }).status, 1);
  const rs = readJson('.github/rulesets/main.json');
  rs.rules.find((r) => r.type === 'pull_request').parameters.require_code_owner_review = true;
  assert.equal(run({ '.github/rulesets/main.json': json(rs) }).status, 1);
  assert.equal(run({ 'README.md': 'Runs on Windows, macOS, Linux.\n' }).status, 1);
  assert.equal(checkTemplates({ 'x.md': '' }).length, RULES.length);
});
