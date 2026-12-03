// Command-line spelling and help, partial and capped scans, and the secret canary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const GOOD = path.join(REPO, 'fixtures', 'good-ui');
const BROKEN = path.join(REPO, 'fixtures', 'intentionally-broken-ui');
const SCRATCH = mkdtempSync(path.join(tmpdir(), 'rachnasutra-acc-'));
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd: SCRATCH });
const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));
async function put(root, rel, content) {
  const abs = path.join(root, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, content, 'utf8');
}

test('every value flag works as "--flag value" and "--flag=value"', async () => {
  const dir = await tmp('flags');
  const report = path.join(dir, 'r', 'latest.json');
  const base = path.join(dir, 'base.json');
  assert.equal(cli('audit', BROKEN, '--out', path.join(dir, 'r')).status, 0);
  assert.equal(cli('baseline', BROKEN, '--baseline', base).status, 0);
  const cases = {
    out: [['audit', GOOD], path.join(dir, 'o'), 0],
    format: [['audit', GOOD], 'json', 0],
    'fail-on': [['audit', BROKEN, '--no-report'], 'high', 1],
    baseline: [['ci', BROKEN], base, 0],
    report: [['plan-fixes', '--no-report'], report, 0],
    mode: [['audit', GOOD, '--no-report'], 'static', 0],
    host: [['skills', 'install', '--dry-run', '--target', dir], 'claude', 0],
    target: [['skills', 'install', '--dry-run', '--host', 'claude'], dir, 0],
  };
  for (const [flag, [args, value, status]] of Object.entries(cases)) {
    for (const spelled of [[`--${flag}`, value], [`--${flag}=${value}`]]) {
      const r = cli(...args, ...spelled);
      assert.equal(r.status, status, `${spelled.join(' ')}: ${r.stderr}`);
    }
  }
});

test('typos get a suggestion, planned flags say so, commands have their own help', () => {
  const typo = cli('audit', GOOD, '--fail-onn=high');
  assert.equal(typo.status, 2);
  assert.match(typo.stderr, /Did you mean --fail-on\?/);
  assert.doesNotMatch(cli('audit', GOOD, '--zzzzzz').stderr, /Did you mean/);
  for (const flag of ['viewport', 'base-url', 'profile', 'level']) {
    const r = cli('audit', GOOD, `--${flag}=x`);
    assert.equal(r.status, 2);
    assert.match(r.stderr, new RegExp(`--${flag} is not implemented`));
  }
  for (const cmd of ['init', 'doctor', 'hosts', 'skills', 'install', 'uninstall', 'audit', 'accessibility', 'ci', 'baseline', 'export', 'design-system', 'plan-fixes', 'verify', 'history', 'config', 'visual']) {
    const r = cli(cmd, '--help');
    assert.equal(r.status, 0, cmd);
    assert.match(r.stdout, new RegExp(`^Usage: rachnasutra ${cmd}`), cmd);
    assert.doesNotMatch(r.stdout, /undefined/, cmd);
  }
  assert.match(cli('help', 'ci').stdout, /^Usage: rachnasutra ci/);
  assert.equal(cli('bogus', '--help').status, 2);
  assert.equal(cli('baseline', GOOD, '--no-excerpts').status, 2);
});

test('a partial scan is stated everywhere and only passes with --allow-partial', async () => {
  const r = await tmp('part');
  await put(r, 'a.css', 'a{margin:0}');
  await put(r, 'b.css', 'a{margin:0}');
  await put(r, 'rachnasutra.config.json', '{"maxFiles":1,"timeBudgetMs":60000}');
  const out = path.join(await tmp('part-out'), 'r');
  const gated = cli('ci', r, '--format', 'json,md,html,sarif', '--out', out);
  assert.equal(gated.status, 5);
  assert.match(gated.stdout, /Partial scan:/);
  for (const f of ['latest.json', 'latest.md', 'latest.html', 'latest.sarif']) assert.match(await readFile(path.join(out, f), 'utf8'), /Partial scan:/, f);
  assert.match(await readFile(path.join(out, 'latest.md'), 'utf8'), /\| scan completeness \| partial \|/);
  assert.equal(cli('ci', r, '--allow-partial').status, 0);
  assert.equal(cli('baseline', r, '--dry-run').status, 5);
  await put(r, 'rachnasutra.config.json', '{"timeBudgetMs":0}');
  assert.equal(cli('ci', r).status, 2);
});

test('findings over the per-file limit are counted in the summary and every report', async () => {
  const r = await tmp('cap');
  await put(r, 'App.jsx', '<img src="a.png">\n'.repeat(18));
  const out = path.join(await tmp('cap-out'), 'r');
  const run = cli('audit', r, '--format', 'json,md,html,sarif', '--out', out);
  assert.match(run.stdout, /Not listed: \d+ finding\(s\).*RS-A11Y-001 in App\.jsx \+3 more/);
  for (const f of ['latest.json', 'latest.md', 'latest.html', 'latest.sarif']) assert.match(await readFile(path.join(out, f), 'utf8'), /\+3 more/, f);
  const json = JSON.parse(await readFile(path.join(out, 'latest.json'), 'utf8'));
  assert.equal(json.capped.find((c) => c.rule === 'RS-A11Y-001').more, 3);
  const empty = await tmp('none');
  assert.match(cli('audit', empty, '--no-report').stderr, /RS-E030 Warning: no supported file/);
});

async function everyFile(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    out.push(...(e.isDirectory() ? await everyFile(p) : [p]));
  }
  return out;
}

test('canary: no secret and, in privacy mode, no path or source reaches any output', async () => {
  const k = (n) => `Zq8vN3kLp0Xs7Rt${n}`;
  const jwt = `eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NSJ9.${k('J')}`;
  const secrets = [k('A'), k('B'), k('C'), k('D'), k('E'), k('F'), k('G'), k('H'), jwt, `sk_live_${k('S')}`, 'AKIAABCDEFGHIJKLMNOP', 'MIIBVwIBADANBgkqhkiG9w0BAQEF', k('M'), k('N')];
  const r = await tmp('canary');
  await put(r, 'client-acme/App.jsx', [
    `const c = { "password": "${k('A')}" };`, `<img src="a.png" data-api-key="${k('B')}">`,
    `<img src="b.png" apiKey={"${k('C')}"}>`, `<img src="c.png" token={\`${k('D')}\`}>`,
    `<img src="postgres://admin:${k('E')}@db.local/app">`, `<img src="/x?access_token=${k('F')}">`,
    `<img title="Bearer ${k('G')}" src="d.png">`,
    `<img data-a="Server=db;User Id=sa;Password=${k('M')};" data-b="Pwd=${k('N')};Server=db" src="g.png">`, `<a href="/y">click here</a> {/* ${jwt} sk_live_${k('S')} AKIAABCDEFGHIJKLMNOP */}`, '',
  ].join('\n'));
  await put(r, 'client-acme/page.astro', `---\npassword: ${k('H')}\n---\n<img src="e.png">\n`);
  await put(r, 'client-acme/key.html', '<img src="f.png">\n<!-- -----BEGIN PRIVATE KEY-----\nMIIBVwIBADANBgkqhkiG9w0BAQEF\n-->\n');
  for (const flags of [[], ['--no-excerpts', '--redact-paths']]) {
    const out = await tmp('canary-out');
    const run = cli('audit', r, '--format', 'json,md,html,sarif', '--out', out, ...flags);
    assert.equal(run.status, 0, run.stderr);
    const report = path.join(out, 'latest.json');
    const extra = [
      cli('audit', r, '--json', ...flags), cli('export', r, ...flags), cli('verify', '--report', report, r),
      cli('plan-fixes', '--report', report), cli('design-system', 'inspect', r, '--out', out), cli('history', out), cli('audit', r, '--no-report', ...flags),
    ];
    const files = await everyFile(out);
    assert.ok(files.length >= 10, `${files.length} output files`);
    const texts = [run.stdout, ...extra.map((x) => x.stdout + x.stderr), ...await Promise.all(files.map((f) => readFile(f, 'utf8')))];
    for (const s of secrets) assert.ok(!texts.some((t) => t.includes(s)), `leaked ${s} ${flags.join(' ')}`);
    if (!flags.length) continue;
    const reports = await Promise.all(['latest.json', 'latest.md', 'latest.html', 'latest.sarif'].map((f) => readFile(path.join(out, f), 'utf8')));
    for (const t of reports) {
      for (const hidden of ['client-acme', 'App.jsx', path.basename(r)]) assert.ok(!t.includes(hidden), `path ${hidden}`);
      assert.match(t, /file-[0-9a-f]{8}\.jsx/);
    }
  }
});
