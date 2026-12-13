// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { auditCache, filterChanged, rollup } from '../dist/cache.js';
import { detectWorkspaces } from '../dist/workspaces.js';

test('second cache run reuses every hash', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'rachnasutra-cache-'));
  await Promise.all(Array.from({ length: 5000 }, (_, i) => writeFile(path.join(root, `f${i}.css`), 'a{color:#111}\n')));
  const first = await auditCache(root);
  const second = await auditCache(root);
  console.log(`cache second run ${second.ms}ms files=${second.files} reused=${second.reused}`);
  assert.equal(first.files, 5000);
  assert.equal(second.reused, 5000);
  assert.equal(second.hashed, 0);
  assert.ok(second.ms < 30000, `second run took ${second.ms}ms`);
  assert.deepEqual(filterChanged(['a.css', 'b.css'], ['b.css']), ['b.css']);
  assert.deepEqual(rollup([{ name: 'b', findings: 1, high: 0 }, { name: 'a', findings: 2, high: 3 }]).map((p) => p.name), ['a', 'b']);
});

test('npm, pnpm and nx workspace roots are local files', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'rachnasutra-ws-'));
  await mkdir(path.join(root, 'packages', 'web'), { recursive: true });
  await mkdir(path.join(root, 'apps', 'site'), { recursive: true });
  await writeFile(path.join(root, 'package.json'), JSON.stringify({ workspaces: ['packages/*'], packageManager: 'yarn@4.0.0' }));
  await writeFile(path.join(root, 'packages', 'web', 'package.json'), JSON.stringify({ name: 'web' }));
  await writeFile(path.join(root, 'pnpm-workspace.yaml'), 'packages:\n  - "apps/*"\n');
  await writeFile(path.join(root, 'apps', 'site', 'package.json'), JSON.stringify({ name: 'site' }));
  await writeFile(path.join(root, 'nx.json'), '{}');
  await writeFile(path.join(root, 'apps', 'site', 'project.json'), '{}');
  const found = await detectWorkspaces(root);
  assert.match(found.manager, /pnpm/);
  assert.match(found.manager, /nx/);
  assert.ok(found.packages.some((p) => p.name === 'site'));
});
