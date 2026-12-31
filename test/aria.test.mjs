// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ARIA_ATTRS, ARIA_DATE, ARIA_ROLES, ARIA_SPEC } from '../dist/aria-data.js';
import { runAudit } from '../dist/audit.js';

test('the dated ARIA data file matches the lists the rules use', () => {
  const data = JSON.parse(readFileSync('data/aria.json', 'utf8'));
  assert.equal(data.date, ARIA_DATE);
  assert.equal(data.spec, ARIA_SPEC);
  assert.deepEqual([...data.roles].sort(), [...ARIA_ROLES].sort());
  assert.deepEqual([...data.attributes].sort(), Object.keys(ARIA_ATTRS).sort());
});

test('dynamic ARIA values give no finding', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'rs-aria-'));
  await writeFile(path.join(root, 'A.tsx'), 'export const A = ({ x, name }) => <div role={name} aria-checked={x}>On</div>;\n');
  const res = await runAudit(root);
  assert.equal(res.findings.filter((f) => f.rule === 'RS-A11Y-035' || f.rule === 'RS-A11Y-036').length, 0);
});
