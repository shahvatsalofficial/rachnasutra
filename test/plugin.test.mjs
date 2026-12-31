// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { checkManifests, INSTALL, localInstall } from '../scripts/check-plugin.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('plugin manifests match the schema, skills and package version', () => {
  assert.deepEqual(checkManifests(REPO), []);
  assert.deepEqual(localInstall(REPO), []);
  const readme = readFileSync(path.join(REPO, 'README.md'), 'utf8');
  for (const cmd of INSTALL) assert.ok(readme.includes(cmd), cmd);
});

test('missing skill path or version drift fails the plugin check', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-plugin-bad-'));
  try {
    for (const rel of ['package.json', 'README.md', '.mcp.json', 'schemas', 'skills', '.claude-plugin']) {
      cpSync(path.join(REPO, rel), path.join(dir, rel), { recursive: true });
    }
    const plugin = JSON.parse(readFileSync(path.join(dir, '.claude-plugin', 'plugin.json'), 'utf8'));
    plugin.version = '0.0.0';
    plugin.skills = [...plugin.skills, './skills/missing-skill'];
    writeFileSync(path.join(dir, '.claude-plugin', 'plugin.json'), `${JSON.stringify(plugin, null, 2)}\n`);
    const errors = checkManifests(dir);
    assert.ok(errors.some((e) => /version/.test(e)));
    assert.ok(errors.some((e) => /missing skill path/.test(e)));
    const cli = spawnSync(process.execPath, [path.join(REPO, 'scripts', 'check-plugin.mjs'), '--root', dir, '--offline-only'], { encoding: 'utf8' });
    assert.equal(cli.status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
