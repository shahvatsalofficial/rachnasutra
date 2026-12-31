// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { check } from '../scripts/check-aieo.mjs';
import { renderRobots, scoreVisibility } from '../scripts/aieo.mjs';
import { HTML, at, node, read, write } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';

test('AIEO files pass clean', () => {
  assert.ok(CHECKS.includes('check:aieo'));
  assert.deepEqual(check(), []);
  assert.equal(node(['scripts/check-aieo.mjs']).status, 0);
});

test('a missing Markdown mirror exits 1', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-aieo-'));
  try {
    for (const f of ['data', 'docs', 'bench', 'package.json', 'CHANGELOG.md', 'README.md', 'AGENTS.md', 'llms.txt', 'llms-full.txt', 'server.json', 'documents/rachnasutra']) {
      cpSync(at(f), at(f, root), { recursive: true });
    }
    unlinkSync(at(`${HTML}/index.md`, root));
    const out = node(['scripts/check-aieo.mjs', '--root', root]);
    assert.equal(out.status, 1);
    assert.match(out.stderr, /missing Markdown mirror index\.md/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('visibility scoring and robots rules are deterministic', () => {
  const faq = [{ id: 'offline', question: 'Does it work offline?', answer: 'Yes.', detail: '' }];
  const v = scoreVisibility(['Does it work offline?', 'Quantum bananas?'], faq, '2026-01-01');
  assert.equal(v.answered, 1);
  assert.equal(v.results[0].faq, 'offline');
  assert.equal(v.results[1].answered, false);
  const r = renderRobots({ bots: [{ agent: 'X', rule: 'Disallow' }] }, 'https://e.test/');
  assert.match(r, /User-agent: X\nDisallow: \//);
  assert.equal(read('data/buyer-questions.json').includes('What is RachnaSutra?'), true);
});
