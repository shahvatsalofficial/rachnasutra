// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSafeBump, needsWorkflowToken, reviewDependabotDiff } from '../scripts/dependabot-automerge.mjs';

test('patch and ordinary minor bumps are safe, major and 0.x minor are not', () => {
  assert.equal(isSafeBump('1.65.2', '1.66.0'), true);
  assert.equal(isSafeBump('26.6.11', '26.6.12'), true);
  assert.equal(isSafeBump('13.7.0', '14.0.0'), false);
  assert.equal(isSafeBump('0.1.0', '0.2.0'), false);
  assert.equal(isSafeBump('0.0.70', '0.0.71'), true);
});

test('a lockfile minor bump is allowed and a source file is not', () => {
  const diff = [
    'diff --git a/package-lock.json b/package-lock.json',
    '--- a/package-lock.json',
    '+++ b/package-lock.json',
    '-      "version": "1.65.2",',
    '+      "version": "1.66.0",',
    '-      "resolved": "https://registry.npmjs.org/playwright/-/playwright-1.65.2.tgz",',
    '+      "resolved": "https://registry.npmjs.org/playwright/-/playwright-1.66.0.tgz",',
    '-      "integrity": "sha512-old",',
    '+      "integrity": "sha512-new",',
  ].join('\n');
  assert.equal(reviewDependabotDiff(['package-lock.json'], diff).ok, true);
  assert.equal(reviewDependabotDiff(['src/cli.ts'], diff).ok, false);
});

test('a major lockfile bump and a workflow major bump stay manual', () => {
  const major = [
    '+++ b/package-lock.json',
    '-      "version": "13.8.0",',
    '+      "version": "14.0.0",',
  ].join('\n');
  assert.match(reviewDependabotDiff(['package-lock.json'], major).reason, /unsafe bump/);
  const workflow = [
    '+++ b/.github/workflows/codeql.yml',
    '-      - uses: github/codeql-action/init@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v4.39.6',
    '+      - uses: github/codeql-action/init@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb # v5.0.0',
  ].join('\n');
  assert.equal(reviewDependabotDiff(['.github/workflows/codeql.yml'], workflow).ok, false);
});

test('a pinned action patch is allowed', () => {
  const workflow = [
    '+++ b/.github/workflows/codeql.yml',
    '-      - uses: github/codeql-action/init@aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa # v4.39.5',
    '+      - uses: github/codeql-action/init@bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb # v4.39.6',
  ].join('\n');
  assert.equal(reviewDependabotDiff(['.github/workflows/codeql.yml'], workflow).ok, true);
  assert.equal(needsWorkflowToken(['.github/workflows/codeql.yml']), true);
  assert.equal(needsWorkflowToken(['package-lock.json']), false);
});
