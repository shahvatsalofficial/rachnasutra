// Output modes, error codes and shell completion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { ERROR_CODES } from '../dist/errors.js';
import { completionScript, SHELLS } from '../dist/completion.js';
import { commandFlags } from '../dist/help.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const GOOD = path.join(REPO, 'fixtures', 'good-ui');
const BROKEN = path.join(REPO, 'fixtures', 'intentionally-broken-ui');
const SCRATCH = mkdtempSync(path.join(tmpdir(), 'rachnasutra-out-'));
const cli = (args, env = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd: SCRATCH, env: { ...process.env, ...env } });

test('output has no colour or cursor codes, even when colour is forced', () => {
  const runs = [['--help'], ['audit', BROKEN, '--no-report'], ['doctor', GOOD], ['audit', '--nope']];
  for (const args of runs) {
    const r = cli(args, { FORCE_COLOR: '1', NO_COLOR: '' });
    assert.doesNotMatch(r.stdout + r.stderr, /\u001b/, args.join(' '));
  }
});

test('--quiet prints no summary, but data and errors still print and the exit code is kept', () => {
  const loud = cli(['audit', BROKEN, '--no-report']);
  assert.match(loud.stdout, /finding\(s\)/);
  const quiet = cli(['audit', BROKEN, '--no-report', '--quiet']);
  assert.equal(quiet.stdout, '');
  assert.equal(quiet.status, loud.status);
  assert.equal(cli(['ci', BROKEN, '--quiet', '--fail-on', 'high']).status, 1);
  assert.match(cli(['audit', BROKEN, '--json', '--quiet']).stdout, /"schemaVersion"/);
  const bad = cli(['audit', BROKEN, '--quiet', '--format=nope']);
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /RS-E001/);
  const wrong = cli(['doctor', '--quiet']);
  assert.equal(wrong.status, 2);
  assert.match(wrong.stderr, /--quiet does not apply to doctor/);
});

test('every error line starts with a documented code, and the page documents every code', () => {
  assert.match(cli(['audit', '--nope']).stderr, /^rachnasutra: RS-E001 /);
  assert.match(cli(['audit', path.join(SCRATCH, 'missing')]).stderr, /^rachnasutra: RS-E001 /);
  assert.match(cli(['audit', GOOD, '--baseline', path.join(SCRATCH, 'none.json')]).stderr, /^rachnasutra: RS-E003 /);
  assert.match(cli(['verify', '--report', path.join(SCRATCH, 'none.json'), GOOD]).stderr, /RS-E040/);
  const empty = mkdtempSync(path.join(tmpdir(), 'rachnasutra-empty-'));
  const gate = cli(['ci', empty]);
  assert.equal(gate.status, 5);
  assert.match(gate.stderr, /RS-E030/);
  assert.match(gate.stderr, /RS-E020/);
  const page = readFileSync(path.join(REPO, 'documents', 'rachnasutra', '22-errors-and-exit-codes.md'), 'utf8');
  const documented = [...page.matchAll(/^### (RS-E\d{3}):/gm)].map((m) => m[1]);
  assert.deepEqual(documented.sort(), Object.keys(ERROR_CODES).sort());
});

test('a bad config file is RS-E002 with its line and column', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rachnasutra-cfg-'));
  spawnSync(process.execPath, ['-e', `require('fs').writeFileSync(${JSON.stringify(path.join(dir, 'rachnasutra.config.json'))}, '{"exclude": [}')`]);
  const r = cli(['audit', dir, '--no-report']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^rachnasutra: RS-E002 .*rachnasutra\.config\.json:1:/);
});

test('completion covers every command and flag for every shell, and rejects others', () => {
  const table = commandFlags();
  for (const shell of SHELLS) {
    const r = cli(['completion', shell]);
    assert.equal(r.status, 0, shell);
    for (const [command, flags] of Object.entries(table)) {
      assert.ok(r.stdout.includes(command), `${shell}: ${command}`);
      for (const f of flags) assert.ok(r.stdout.includes(f), `${shell}: ${command} --${f}`);
    }
  }
  assert.equal(cli(['completion']).status, 2);
  assert.equal(cli(['completion', 'tcsh']).status, 2);
  assert.equal(completionScript('tcsh'), undefined);
  assert.ok(table.completion && table.audit.includes('quiet'));
});

test('the bash script completes commands and flags in a real bash', { skip: spawnSync('bash', ['-c', 'true']).status !== 0 }, () => {
  const script = cli(['completion', 'bash']).stdout;
  const ask = (words, index) => spawnSync('bash', ['-c', `${script}\nCOMP_WORDS=(${words}); COMP_CWORD=${index}; _rachnasutra; echo "\${COMPREPLY[@]}"`], { encoding: 'utf8' }).stdout.trim();
  assert.equal(ask('rachnasutra au', 1), 'audit');
  assert.match(ask('rachnasutra audit --qu', 2), /^--quiet$/);
  assert.match(ask('rachnasutra completion ""', 2), /^--verbose --help$|^$/);
});

test('a backslash before a pipe cannot open a new cell in a Markdown report', async () => {
  const { runAudit } = await import('../dist/audit.js');
  const { renderMarkdown } = await import('../dist/report.js');
  const res = await runAudit(GOOD);
  const bs = String.fromCharCode(92);
  res.coverage[0].detail = `zz a${bs}|b ${bs}${bs}|c |d`;
  const row = renderMarkdown(res).split(String.fromCharCode(10)).find((l) => l.includes('zz a'));
  assert.ok(row?.startsWith('| '), 'the detail is in a table row');
  // a pipe splits cells only when an even number of backslashes stands before it
  let cells = 0;
  for (let i = 0; i < row.length; i++) {
    if (row[i] !== '|') continue;
    let n = 0;
    while (row[i - 1 - n] === bs) n++;
    if (n % 2 === 0) cells++;
  }
  assert.equal(cells, 4, row);
});
