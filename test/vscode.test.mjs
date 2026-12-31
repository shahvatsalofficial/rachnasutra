// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { applySafeFix } from '../dist/fix.js';
import { runAudit } from '../dist/audit.js';
import { packVsix, VSIX_BUDGET } from '../scripts/pack-vscode.mjs';
import { cliKeys, compare, keys } from '../scripts/check-vscode.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('safe fixer rewrites a zoom-blocking viewport', async () => {
  const text = '<meta name="viewport" content="width=device-width, user-scalable=no">\n';
  const audit = await runAudit(REPO, { partial: true, stdin: { name: 'page.html', text } });
  const hit = audit.findings.find((f) => f.rule === 'RS-A11Y-003');
  assert.ok(hit);
  const next = applySafeFix(text, hit);
  assert.ok(next);
  assert.doesNotMatch(next, /user-scalable\s*=\s*no/i);
});

test('packed vsix stays under the byte budget and the engine matches the CLI', async () => {
  const packed = packVsix(REPO, path.join(REPO, 'scratch-vscode.vsix'));
  try {
    assert.ok(packed.bytes < VSIX_BUDGET, `${packed.bytes}`);
    const broken = await cliKeys('fixtures/intentionally-broken-ui/index.html');
    assert.ok(broken.some((k) => k.startsWith('RS-A11Y-001|')));
    const vue = await cliKeys('fixtures/rule-corpus/RS-A11Y-001/must-find--vue-template-img/Card.vue');
    assert.ok(vue.some((k) => k.startsWith('RS-A11Y-001|')));
    const clean = await cliKeys('fixtures/good-ui/index.html');
    const report = {
      [path.join(REPO, 'fixtures/intentionally-broken-ui/index.html')]: broken.map((k) => {
        const [rule, line] = k.split('|');
        return { rule, line: Number(line) };
      }),
      [path.join(REPO, 'fixtures/good-ui/index.html')]: clean.map((k) => {
        const [rule, line] = k.split('|');
        return { rule, line: Number(line) };
      }),
      [path.join(REPO, 'fixtures/rule-corpus/RS-A11Y-001/must-find--vue-template-img/Card.vue')]: vue.map((k) => {
        const [rule, line] = k.split('|');
        return { rule, line: Number(line) };
      }),
      [path.join(REPO, 'fixtures/rule-corpus/RS-A11Y-007/must-find--vue-click/Card.vue')]: (await cliKeys('fixtures/rule-corpus/RS-A11Y-007/must-find--vue-click/Card.vue')).map((k) => {
        const [rule, line] = k.split('|');
        return { rule, line: Number(line) };
      }),
    };
    assert.deepEqual(await compare(report), []);
    const planted = structuredClone(report);
    planted[path.join(REPO, 'fixtures/intentionally-broken-ui/index.html')].push({ rule: 'RS-A11Y-001', line: 9999 });
    assert.ok((await compare(planted)).length);
    assert.deepEqual(keys([{ rule: 'RS-A11Y-001', line: 2 }, { rule: 'RS-A11Y-003', line: 1 }]), ['RS-A11Y-001|2', 'RS-A11Y-003|1']);
  } finally {
    rmSync(path.join(REPO, 'scratch-vscode.vsix'), { force: true });
  }
});

test('extension sources make no network call', async () => {
  const guardDir = await mkdtemp(path.join(tmpdir(), 'rs-vscode-off-'));
  const guard = path.join(guardDir, 'guard.mjs');
  await writeFile(guard, `
import net from 'node:net';
import dns from 'node:dns';
const stop = (what) => () => { process.stderr.write('NETWORK ' + what + '\\n'); process.exit(97); };
net.Socket.prototype.connect = stop('connect');
dns.lookup = stop('lookup');
dns.promises.lookup = stop('lookup');
globalThis.fetch = stop('fetch');
`);
  const probe = path.join(guardDir, 'probe.mjs');
  await writeFile(probe, `
import { runAudit } from ${JSON.stringify(pathToFileURL(path.join(REPO, 'dist/audit.js')).href)};
import { readFileSync } from 'node:fs';
const text = readFileSync(${JSON.stringify(path.join(REPO, 'fixtures/intentionally-broken-ui/index.html'))}, 'utf8');
await runAudit(${JSON.stringify(REPO)}, { partial: true, stdin: { name: 'index.html', text } });
`);
  const run = spawnSync(process.execPath, ['--import', pathToFileURL(guard).href, probe], { encoding: 'utf8' });
  assert.notEqual(run.status, 97, run.stderr);
  assert.equal(run.status, 0, run.stderr);
  for (const rel of ['editors/vscode/extension.js', 'editors/vscode/test/suite.js']) {
    assert.doesNotMatch(await readFile(path.join(REPO, rel), 'utf8'), /from ['"](?:node:)?(?:http2?|https|net|tls|dns)['"]|\bfetch\(/);
  }
});
