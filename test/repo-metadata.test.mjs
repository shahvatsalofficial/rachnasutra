// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, checkMeta, checkReadme, pngSize } from '../scripts/check-repo-metadata.mjs';
import { node, read, readJson } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';
import { decide } from '../scripts/release-decision.mjs';

test('repo metadata, README opening and social preview pass', () => {
  assert.ok(CHECKS.includes('check:repo-metadata'));
  assert.deepEqual(check(), []);
  assert.equal(node(['scripts/check-repo-metadata.mjs']).status, 0);
  assert.equal(node(['scripts/apply-repo-metadata.mjs']).status, 0);
  assert.deepEqual(pngSize(readFileSync('docs/brand/social-preview.png')), { width: 1280, height: 640 });
});

test('planted metadata problems are reported', () => {
  const meta = readJson('docs/seo/repo-metadata.json');
  assert.ok(checkMeta({ ...meta, description: 'short' }).length);
  assert.ok(checkMeta({ ...meta, description: 'A long enough description that never names the audit phrase or the offline word, but still fills the length.' }).length);
  assert.ok(checkMeta({ ...meta, homepage: 'https://example.test/' }).length);
  assert.ok(checkMeta({ ...meta, topics: meta.topics.slice(0, 3) }).length);
  assert.ok(checkReadme(read('README.md').replace('# RachnaSutra AI: UI/UX audit and accessibility audit', '# RachnaSutra AI')).length);
  assert.ok(checkReadme('# Only\n\nOne sentence.\n').length);
  const clean = readJson('test/fixtures/release/clean.json');
  assert.deepEqual(decide(clean), []);
  assert.ok(decide({ ...clean, changelog: '# Changelog\n\n## 0.21.0\n\n- A change.\n' }).some((e) => e.includes('What changed for me')));
});
