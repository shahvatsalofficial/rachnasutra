// Baseline file, ratchet and inline suppressions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { runAudit } from '../dist/audit.js';
import { compareToReport } from '../dist/verify.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');

const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));
const put = (root, rel, content) => writeFile(path.join(root, rel), content, 'utf8');
const alt = (list) => (list ?? []).filter((f) => f.rule === 'RS-A11Y-001').map((f) => f.line);

test('disable comments silence the named rule only, and are counted', async () => {
  const r = await tmp('sup');
  await put(r, 'App.jsx', [
    '{/* rachnasutra-disable-next-line RS-A11Y-001 -- decorative, reviewed */}',
    '<img src="a.png">',
    '<img src="b.png"> {/* rachnasutra-disable-line RS-A11Y-001 -- spacer */}',
    '<img src="c.png">',
    '<p>rachnasutra-disable-file RS-A11Y-001</p>',
    '// rachnasutra-disable-next-line',
    '<img src="d.png">',
    '',
  ].join('\n'));
  const res = await runAudit(r);
  assert.deepEqual(alt(res.findings), [4, 7], 'page text and a directive without a rule ID silence nothing');
  assert.deepEqual(alt(res.suppressed), [2, 3]);
  assert.ok(res.findings.some((f) => f.rule === 'RS-PERF-001' && f.line === 2), 'other rules still report');
  assert.ok(res.limitations.some((l) => /2 finding\(s\) were silenced/.test(l)));
  await put(r, 'App.jsx', '// rachnasutra-disable-file RS-A11Y-001, RS-PERF-001 -- fixtures\n<img src="a.png">\n');
  assert.deepEqual((await runAudit(r)).findings.filter((f) => /A11Y-001|PERF-001/.test(f.rule)), []);
});

test('verify does not call a silenced finding resolved', async () => {
  const r = await tmp('sup-verify');
  await put(r, 'a.html', '<img src="a.png">\n');
  const file = path.join(r, 'base.json');
  await writeFile(file, JSON.stringify(await runAudit(r)), 'utf8');
  await put(r, 'a.html', '<img src="a.png"> <!-- rachnasutra-disable-line RS-A11Y-001 -- reviewed -->\n');
  const { comparison } = await compareToReport(file, r);
  assert.equal(comparison.resolved.filter((f) => f.rule === 'RS-A11Y-001').length, 0);
});

test('baseline: gate counts new findings only, and the file only shrinks', async () => {
  const r = await tmp('base');
  const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd: r });
  const file = path.join(r, '.rachnasutra', 'baseline.json');
  const lines = (n) => Array.from({ length: n }, (_, i) => `<img src="${i}.png">`).join('\n');
  const count = async () => JSON.parse(await readFile(file, 'utf8')).entries.filter((e) => e.rule === 'RS-A11Y-001').length;

  await put(r, 'App.jsx', lines(18));
  assert.equal(cli('ci', r).status, 1);
  assert.equal(cli('ci', r, '--baseline', file).status, 2, 'a missing baseline is not a pass');
  assert.equal(cli('baseline', r, '--dry-run').status, 0);
  assert.ok(!existsSync(file));
  assert.equal(cli('baseline', r).status, 0);
  assert.equal(await count(), 18, 'not capped at 15');
  assert.equal(cli('ci', r, '--baseline', file).status, 0);

  // fixing one old problem and adding a new one still fails
  await put(r, 'App.jsx', `${lines(18).split('\n').slice(1).join('\n')}\n<img src="new.png">`);
  const gated = cli('ci', r, '--baseline', file, '--json');
  assert.equal(gated.status, 1);
  const added = JSON.parse(gated.stdout).findings.filter((f) => f.rule === 'RS-A11Y-001' && f.baselineState === 'new');
  assert.equal(added.length, 1);
  assert.match(added[0].evidence[0].excerpt, /new\.png/);

  const ratchet = cli('baseline', r);
  assert.match(ratchet.stdout, /were not added/);
  assert.equal(await count(), 17);
  assert.equal(cli('ci', r, '--baseline', file).status, 1);
  assert.equal(cli('baseline', r, '--force').status, 0);
  assert.equal(await count(), 18);

  await put(r, 'rachnasutra.config.json', '{"baseline":".rachnasutra/baseline.json"}');
  assert.equal(cli('ci', r).status, 0, 'config key applies the baseline');
  await put(r, '.rachnasutra/baseline.json', '{"entries":1}');
  assert.equal(cli('ci', r).status, 2);
  assert.equal(cli('baseline', r).status, 2, 'a broken file is not silently replaced');
});
