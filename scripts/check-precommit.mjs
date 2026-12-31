// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// pre-commit hook patterns must match the CLI extension list. try-repo on planted files.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, at, flag, main, read } from './lib/check.mjs';
import { hookYaml, supportedExt } from './build-precommit.mjs';

export const PRE_COMMIT_PIN = '4.0.1';

export function hookFiles(text) {
  const m = /files:\s*\\\.\((.+)\)\$/.exec(text);
  return m ? m[1].split('|').map((e) => `.${e}`).sort() : [];
}

export async function checkManifest(root = ROOT) {
  const errors = [];
  const yaml = read('.pre-commit-hooks.yaml', root);
  const want = await supportedExt(root);
  const got = hookFiles(yaml);
  if (JSON.stringify(got) !== JSON.stringify(want)) errors.push(`hook files ${got.join(',')} differ from CLI ${want.join(',')}`);
  if (yaml !== hookYaml(want)) errors.push('.pre-commit-hooks.yaml is stale');
  const readme = read('README.md', root);
  if (!readme.includes('id: rachnasutra')) errors.push('README misses hook id rachnasutra');
  if (!readme.includes('repo: https://github.com/shahvatsalofficial/rachnasutra')) errors.push('README misses pre-commit repo');
  return errors;
}

function precommitBin() {
  const py = spawnSync(process.platform === 'win32' ? 'python' : 'python3', ['-m', 'pre_commit', '--version'], { encoding: 'utf8', windowsHide: true });
  if (py.status === 0) return { name: process.platform === 'win32' ? 'python' : 'python3', version: (py.stdout || '').trim(), module: true };
  const names = process.platform === 'win32' ? ['pre-commit.exe', 'pre-commit'] : ['pre-commit'];
  for (const name of names) {
    const probe = spawnSync(name, ['--version'], { encoding: 'utf8', windowsHide: true });
    if (probe.status === 0) return { name, version: (probe.stdout || '').trim() };
  }
  return null;
}

function runPrecommit(bin, args, cwd) {
  const argv = bin.module ? ['-m', 'pre_commit', ...args] : args;
  return spawnSync(bin.name, argv, {
    encoding: 'utf8',
    cwd,
    windowsHide: true,
    timeout: 90000,
    shell: false,
    env: {
      ...process.env,
      PRE_COMMIT_HOME: path.join(ROOT, '.pre-commit-home'),
      TMP: path.join(ROOT, '.pre-commit-home'),
      TEMP: path.join(ROOT, '.pre-commit-home'),
      TMPDIR: path.join(ROOT, '.pre-commit-home'),
    },
  });
}

export function tryRepo(root = ROOT) {
  const bin = precommitBin();
  if (!bin) return ['NOT_RUN: pre-commit is not installed'];
  if (!bin.version.includes(PRE_COMMIT_PIN)) return [`NOT_RUN: pre-commit ${bin.version} is not pin ${PRE_COMMIT_PIN}`];
  mkdirSync(path.join(ROOT, '.pre-commit-home'), { recursive: true });
  const hookRepo = mkdtempSync(path.join(root, 'scratch-precommit-hook-'));
  const dir = mkdtempSync(path.join(root, 'scratch-precommit-'));
  try {
    mkdirSync(path.join(hookRepo, 'hooks'));
    writeFileSync(path.join(hookRepo, '.pre-commit-hooks.yaml'), read('.pre-commit-hooks.yaml', root));
    writeFileSync(path.join(hookRepo, 'hooks', 'pre-commit.mjs'), read('hooks/pre-commit.mjs', root));
    cpSync(at('dist', root), path.join(hookRepo, 'dist'), { recursive: true });
    cpSync(at('assets', root), path.join(hookRepo, 'assets'), { recursive: true });
    writeFileSync(path.join(hookRepo, 'package.json'), `${JSON.stringify({
      name: 'rachnasutra',
      version: '0.21.0',
      type: 'module',
      bin: { 'rachnasutra-hook': 'hooks/pre-commit.mjs' },
      files: ['dist', 'hooks', 'assets', '.pre-commit-hooks.yaml'],
    }, null, 2)}\n`);
    spawnSync('git', ['init'], { cwd: hookRepo, encoding: 'utf8' });
    spawnSync('git', ['add', '.'], { cwd: hookRepo, encoding: 'utf8' });
    const committed = spawnSync('git', ['-c', 'user.email=hook@example.invalid', '-c', 'user.name=hook', 'commit', '-m', 'hook'], { cwd: hookRepo, encoding: 'utf8' });
    if (committed.status !== 0) return [`hook repo commit failed: ${(committed.stderr || committed.stdout || '').slice(0, 300)}`];
    mkdirSync(path.join(dir, 'src'));
    writeFileSync(path.join(dir, 'src', 'bad.html'), '<html><body><img src="x.png"></body></html>\n');
    writeFileSync(path.join(dir, 'src', 'good.html'), '<!doctype html><html lang="en"><head><title>Good</title><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main><h1>Good</h1><img src="x.png" alt="A red square"></main></body></html>\n');
    spawnSync('git', ['init'], { cwd: dir, encoding: 'utf8' });
    spawnSync('git', ['add', '.'], { cwd: dir, encoding: 'utf8' });
    const bad = runPrecommit(bin, ['try-repo', hookRepo, 'rachnasutra', '--files', 'src/bad.html'], dir);
    const good = runPrecommit(bin, ['try-repo', hookRepo, 'rachnasutra', '--files', 'src/good.html'], dir);
    const errors = [];
    const badOut = `${bad.stdout || ''}${bad.stderr || ''}`;
    const goodOut = `${good.stdout || ''}${good.stderr || ''}`;
    if (bad.status === 0 || !/Failed|exit code/i.test(badOut)) errors.push(`planted-bad try-repo exit ${bad.status}: ${badOut.slice(0, 800)}`);
    if (good.status !== 0 || !/Passed/i.test(goodOut)) errors.push(`clean try-repo exit ${good.status}: ${goodOut.slice(0, 800)}`);
    return errors;
  } finally {
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* git lock */ }
    try { rmSync(hookRepo, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* git lock */ }
  }
}

main(import.meta.url, 'check-precommit', async () => {
  const errors = await checkManifest();
  if (flag('--planted-bad')) {
    const yaml = read('.pre-commit-hooks.yaml');
    return hookFiles(yaml.replace('html|', '')).join() === (await supportedExt()).join() ? ['planted hook pattern'] : ['planted hook pattern mismatch'];
  }
  if (flag('--planted-only')) {
    const yaml = read('.pre-commit-hooks.yaml');
    return hookFiles(yaml.replace('html|', '')).join() === (await supportedExt()).join() ? ['planted hook pattern'] : [];
  }
  if (flag('--offline-only')) return errors;
  const live = tryRepo();
  if (live.some((e) => e.startsWith('NOT_RUN'))) {
    console.log(live[0]);
    return [...errors, ...live];
  }
  return [...errors, ...live];
});
