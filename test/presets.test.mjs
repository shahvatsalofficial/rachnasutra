// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PRESETS, loadPlugin, mapComponent, readTailwindColors, resolveConfig, resolveOverrides, resolveVars } from '../dist/presets.js';
import { validateConfig } from '../dist/audit.js';

test('presets, overrides, vars, tailwind text and component map', async () => {
  assert.equal(PRESETS.strict.failOn, 'low');
  assert.equal(PRESETS['wcag22-aa'].failOn, 'high');
  assert.ok(PRESETS['mobile-first'].rules.includes('RS-RESP-001'));
  const overridden = resolveOverrides('src/a.css', PRESETS['wcag22-aa'], [{ glob: '*.css', failOn: 'info' }]);
  assert.equal(overridden.failOn, 'info');
  assert.deepEqual(resolveVars(':root{--a:var(--b);--b:#fff}').find((r) => r.name === '--a').resolved, '#fff');
  assert.deepEqual(readTailwindColors('colors: { brand: "#1D4ED8" }'), [{ name: 'brand', value: '#1d4ed8' }]);
  assert.equal(mapComponent('Button', { Button: 'button' }), 'button');
  await assert.rejects(() => loadPlugin('../secret.mjs'));
  const dir = await mkdtemp(path.join(tmpdir(), 'rachnasutra-plugin-'));
  const file = path.join(dir, 'plugin.mjs');
  await writeFile(file, 'export const id = "note";\nexport const rules = [{ id: "RS-PLUGIN-001", title: "Note" }];\n');
  const loaded = await loadPlugin(file);
  assert.equal(loaded.id, 'note');
  const resolved = await resolveConfig({ extends: 'strict', plugins: [file], components: { Button: 'button' } });
  assert.equal(resolved.failOn, 'low');
  assert.equal(resolved.plugins[0].id, 'note');
  assert.deepEqual(validateConfig({ extends: 'strict' }), []);
  assert.ok(validateConfig({ extends: 'nope' }).some((line) => line.includes('unknown preset')));
});
