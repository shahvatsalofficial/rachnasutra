// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { RULE_CATALOG } from '../dist/rules.js';
import { COUNT_FILES, DIAGRAMS, HEADINGS, PAGE, diagrams, facts, syncCount } from '../scripts/architecture.mjs';
import { checkModules } from '../scripts/check-architecture.mjs';
import { judgePage } from '../scripts/check-browser.mjs';
import { HTML, list, node, read, section, write } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';

function cli(edit) {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-arch-'));
  try {
    const files = [PAGE, 'data/architecture.json', `${HTML}/03-architecture.html`, ...COUNT_FILES, ...list('src'), ...Object.keys(diagrams(facts())), ...DIAGRAMS.flatMap((d) => ['light', 'dark'].map((t) => `${HTML}/diagrams/${d.replace('.svg', `.${t}.svg`)}`))];
    for (const f of files) write(f, read(f), root);
    for (const d of new Set(list('skills').map((f) => f.split('/')[1]))) write(`skills/${d}/SKILL.md`, '', root);
    edit(root);
    return node(['scripts/check-architecture.mjs', '--root', root]);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test('the architecture page has every required heading', () => {
  assert.ok(CHECKS.includes('check:architecture'));
  for (const h of HEADINGS) assert.notEqual(section(read(PAGE), h), null, h);
  assert.equal(facts().rules, RULE_CATALOG.length);
  assert.equal(syncCount('It has 12 rules. Yes, for 14 rules', 60), 'It has 60 rules. Yes, for 14 rules');
});

test('the architecture check passes clean and fails on planted problems', () => {
  const ok = cli(() => {});
  assert.equal(ok.status, 0, ok.stderr);
  const added = cli((r) => write('src/new.ts', 'export {};\n', r));
  assert.equal(added.status, 1);
  assert.match(added.stderr, /src\/new\.ts: missing from the module table/);
  const heading = cli((r) => write(PAGE, read(PAGE, r).replace('## MCP server', '## Other'), r));
  assert.match(heading.stderr, /missing "MCP server"/);
  assert.deepEqual(checkModules(['src/a.ts'], { 'a.ts': ['x', 'y'] }, '`src/a.ts`'), []);
  assert.ok(checkModules([], { 'b.ts': ['x', 'y'] }, '`src/b.ts`').length === 2);
  assert.equal(judgePage('p', { h1: 1, main: true, overflow: 0, brokenImages: 0, wideDiagrams: 1, violations: [] }).length, 1);
});
