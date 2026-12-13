// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAudit } from '../dist/audit.js';
import { RULE_CATALOG } from '../dist/rules.js';

const demoDir = fileURLToPath(new URL('../examples/demo-app/', import.meta.url));

test('demo app lists 15 catalog findings and the audit reports those rules', async () => {
  const listed = JSON.parse(await readFile(new URL('../examples/demo-app/expected-findings.json', import.meta.url), 'utf8'));
  assert.equal(listed.length, 15);
  const catalog = new Set(RULE_CATALOG.map((rule) => rule.id));
  const wanted = new Set();
  for (const row of listed) {
    assert.equal(typeof row.id, 'string');
    assert.equal(typeof row.file, 'string');
    assert.equal(typeof row.rule, 'string');
    assert.equal(typeof row.title, 'string');
    assert.ok(catalog.has(row.rule), row.rule);
    assert.ok(!wanted.has(row.rule), `duplicate rule ${row.rule}`);
    wanted.add(row.rule);
    await access(path.join(demoDir, row.file));
  }
  assert.equal(wanted.size, 15);

  const report = await runAudit(demoDir);
  const found = new Set(report.findings.map((finding) => finding.rule));
  for (const rule of wanted) assert.ok(found.has(rule), `audit missed ${rule}`);
  const extra = [...found].filter((rule) => !wanted.has(rule));
  assert.deepEqual(extra, [], `unexpected rules: ${extra.join(', ')}`);
  for (const row of listed) {
    assert.ok(report.findings.some((finding) => finding.rule === row.rule && finding.file === row.file), `${row.rule} in ${row.file}`);
  }
});
