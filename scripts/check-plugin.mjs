// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Validate Claude plugin manifests, skill paths, versions and README commands.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { ROOT, at, flag, main, read, readJson, rootArg } from './lib/check.mjs';
import { marketplaceManifest, mcpManifest, pluginManifest, skillPaths } from './build-plugin.mjs';

export const INSTALL = [
  'claude plugin marketplace add shahvatsalofficial/rachnasutra',
  'claude plugin install rachnasutra@rachnasutra',
];

function ajv() {
  return new Ajv2020({ allErrors: true, strict: false });
}

export function checkManifests(root = ROOT) {
  const errors = [];
  const plugin = readJson('.claude-plugin/plugin.json', root);
  const market = readJson('.claude-plugin/marketplace.json', root);
  const mcp = readJson('.mcp.json', root);
  const pkg = readJson('package.json', root);
  const validatePlugin = ajv().compile(readJson('schemas/claude-plugin.schema.json', root));
  const validateMarket = ajv().compile(readJson('schemas/claude-marketplace.schema.json', root));
  if (!validatePlugin(plugin)) errors.push(`plugin.json: ${validatePlugin.errors.map((e) => e.message).join('; ')}`);
  if (!validateMarket(market)) errors.push(`marketplace.json: ${validateMarket.errors.map((e) => e.message).join('; ')}`);
  if (plugin.version !== pkg.version) errors.push(`plugin version ${plugin.version} differs from package ${pkg.version}`);
  if (market.plugins[0]?.version !== pkg.version) errors.push(`marketplace version ${market.plugins[0]?.version} differs from package ${pkg.version}`);
  if (plugin.name !== market.plugins[0]?.name) errors.push('plugin name differs from marketplace plugin name');
  if (market.name !== plugin.name) errors.push('marketplace name differs from plugin name');
  const wantSkills = skillPaths(root);
  if (JSON.stringify(plugin.skills) !== JSON.stringify(wantSkills)) errors.push('plugin skill list differs from skills/');
  if (JSON.stringify(plugin) !== JSON.stringify(pluginManifest(root))) errors.push('plugin.json is stale');
  if (JSON.stringify(market) !== JSON.stringify(marketplaceManifest(root))) errors.push('marketplace.json is stale');
  if (JSON.stringify(mcp) !== JSON.stringify(mcpManifest())) errors.push('.mcp.json is stale');
  for (const rel of plugin.skills ?? []) {
    const skill = path.join(root, rel, 'SKILL.md');
    if (!existsSync(skill)) errors.push(`missing skill path ${rel}`);
  }
  const readme = read('README.md', root);
  for (const cmd of INSTALL) {
    if (!readme.includes(cmd)) errors.push(`README misses ${cmd}`);
  }
  if (!readme.includes(plugin.name) || !readme.includes(market.name)) errors.push('README misses manifest names');
  return errors;
}

function claudeBin() {
  const names = process.platform === 'win32' ? ['claude.cmd', 'claude'] : ['claude'];
  for (const name of names) {
    const probe = spawnSync(name, ['--version'], { encoding: 'utf8', windowsHide: true, shell: process.platform === 'win32' });
    if (probe.status === 0) return name;
  }
  return null;
}

export function localInstall(root = ROOT) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-plugin-'));
  try {
    cpSync(at('skills', root), path.join(dir, 'skills'), { recursive: true });
    cpSync(at('.claude-plugin', root), path.join(dir, '.claude-plugin'), { recursive: true });
    cpSync(at('.mcp.json', root), path.join(dir, '.mcp.json'));
    const skills = readdirSync(path.join(dir, 'skills')).filter((n) => existsSync(path.join(dir, 'skills', n, 'SKILL.md')));
    if (skills.length !== 13) return [`local install copied ${skills.length} skills`];
    if (!existsSync(path.join(dir, '.mcp.json'))) return ['local install missed .mcp.json'];
    return [];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function cliInstall(root = ROOT) {
  const bin = claudeBin();
  if (!bin) return ['NOT_RUN: Claude CLI cannot run offline because it is not installed'];
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-claude-'));
  const env = { ...process.env, CLAUDE_CONFIG_DIR: dir, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' };
  try {
    const run = (args, timeout) => spawnSync(bin, args, { encoding: 'utf8', env, cwd: root, windowsHide: true, timeout, shell: process.platform === 'win32' });
    const validate = run(['plugin', 'validate', '.'], 45000);
    if (validate.error?.code === 'ETIMEDOUT' || validate.status !== 0) return [`claude plugin validate failed: ${(validate.stderr || validate.stdout || validate.error?.message || '').trim().slice(0, 400)}`];
    const inst = run(['plugin', 'install', 'rachnasutra', '--marketplace', './', '-y', '-s', 'user', '--json'], 80000);
    if (inst.error?.code === 'ETIMEDOUT' || inst.status !== 0) return [`claude plugin install failed: ${(inst.stderr || inst.stdout || inst.error?.message || '').trim().slice(0, 400)}`];
    const list = run(['plugin', 'list'], 20000);
    if (list.error?.code === 'ETIMEDOUT') return ['claude plugin list timed out'];
    if (!`${list.stdout}\n${list.stderr}`.includes('rachnasutra')) return ['claude plugin list does not name rachnasutra'];
    return [];
  } finally {
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }); } catch { /* Claude may still hold a lock */ }
  }
}

main(import.meta.url, 'check-plugin', () => {
  const root = rootArg();
  if (flag('--planted-bad') || flag('--planted-only')) {
    const dir = mkdtempSync(path.join(tmpdir(), 'rs-plugin-plant-'));
    try {
      for (const rel of ['package.json', 'README.md', '.mcp.json', 'schemas', 'skills', '.claude-plugin']) {
        cpSync(at(rel, root), path.join(dir, rel), { recursive: true });
      }
      const plugin = readJson('.claude-plugin/plugin.json', dir);
      plugin.version = '0.0.0';
      plugin.skills = [...plugin.skills, './skills/missing-skill'];
      writeFileSync(path.join(dir, '.claude-plugin', 'plugin.json'), `${JSON.stringify(plugin, null, 2)}\n`);
      const planted = checkManifests(dir);
      if (flag('--planted-only')) return planted.length ? [] : ['planted plugin fault'];
      return planted.length ? planted : ['planted plugin fault'];
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  const errors = [...checkManifests(root), ...localInstall(root)];
  if (flag('--offline-only')) return errors;
  const live = cliInstall(root);
  if (live.some((e) => e.startsWith('NOT_RUN'))) {
    console.log(live[0]);
    return errors;
  }
  errors.push(...live);
  if (flag('--planted-only')) return ['planted-only needs --planted-bad'];
  return errors;
});
