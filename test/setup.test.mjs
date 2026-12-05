// First run: init proposes, writes only when asked, never replaces; doctor finds real problems.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { applySetup, planSetup } from '../dist/setup.js';

const CLI = path.resolve('dist/cli.js');
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });
const project = (files = {}) => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-s-'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), text);
  }
  return dir;
};
const PKG = '{\r\n\t"name": "x",\r\n\t"dependencies": { "next": "1", "react": "1" }\r\n}\r\n';

test('init detects the project, writes nothing by default, and asks before --apply', () => {
  const dir = project({ 'package.json': PKG, 'pnpm-lock.yaml': '' });
  const plain = cli('init', dir, '--ci');
  assert.equal(plain.status, 0, plain.stderr);
  assert.match(plain.stdout, /Framework: Next\.js\. Package manager: pnpm\. CI: none detected\./);
  assert.match(plain.stdout, /Nothing was written/);
  const noTty = cli('init', dir, '--apply');
  assert.equal(noTty.status, 2);
  assert.match(noTty.stderr, /needs confirmation/);
  assert.equal(cli('init', dir, '--apply', '--yes', '--dry-run').status, 0);
  assert.deepEqual(readdirSync(dir).sort(), ['package.json', 'pnpm-lock.yaml']);
});

test('init --apply writes a valid config, a script in the file\'s own style and a workflow, once', () => {
  const dir = project({ 'package.json': PKG });
  const r = cli('init', dir, '--apply', '--yes', '--ci');
  assert.equal(r.status, 0, r.stderr);
  const pkg = readFileSync(path.join(dir, 'package.json'), 'utf8');
  assert.ok(pkg.includes('\r\n\t"scripts": {\r\n\t\t"audit:ui": "rachnasutra ci ."'));
  assert.ok(pkg.endsWith('}\r\n') && !/[^\r]\n/.test(pkg));
  assert.equal(cli('config', 'validate', dir).status, 0);
  assert.match(readFileSync(path.join(dir, '.github/workflows/rachnasutra.yml'), 'utf8'), /rachnasutra ci \./);
  const again = cli('init', dir, '--apply', '--yes', '--ci');
  assert.match(again.stdout, /nothing to add/);
});

test('init keeps what is there: own script, own config, broken package.json, other CI', async () => {
  const dir = project({ 'package.json': '{"scripts":{"audit:ui":"mine"}}', 'rachnasutra.config.json': '{}', '.gitlab-ci.yml': '' });
  const plan = await planSetup(dir, true);
  assert.deepEqual(plan.changes, []);
  assert.ok(plan.notes.some((n) => n.includes('27-ci-recipes')));
  for (const bad of ['{ not json', '[]', '{"scripts":"x"}']) {
    const p = await planSetup(project({ 'package.json': bad }), false);
    assert.deepEqual(p.changes.map((c) => c.file), ['rachnasutra.config.json'], bad);
  }
  const late = project();
  const first = await planSetup(late, false);
  writeFileSync(path.join(late, 'rachnasutra.config.json'), 'mine');
  await assert.rejects(applySetup(late, first.changes), /EEXIST/);
});

test('init does not write through a link that leaves the project', async (t) => {
  const outside = project();
  const dir = project();
  try {
    symlinkSync(outside, path.join(dir, '.github'), 'junction');
  } catch {
    return t.skip('links are not allowed here');
  }
  const plan = await planSetup(dir, true);
  assert.ok(!plan.changes.some((c) => c.file.startsWith('.github')));
  assert.ok(!existsSync(path.join(outside, 'workflows')));
});

test('doctor fails on a bad config with a fix, and leaves no probe folder behind', () => {
  const dir = project({ 'rachnasutra.config.json': '{"bogus":1}' });
  const r = cli('doctor', dir);
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /FAIL config:[\s\S]*fix: Run: rachnasutra config validate/);
  assert.match(r.stdout, /OK {3}writable/);
  assert.match(r.stdout, /NOTE network/);
  assert.deepEqual(readdirSync(dir), ['rachnasutra.config.json']);
});
