// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Headless VS Code diagnostics must match the CLI rule and line. No network in the scan.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, at, flag, main, read } from './lib/check.mjs';
import { packVsix, VSIX_BUDGET } from './pack-vscode.mjs';

const FIXTURES = [
  'fixtures/intentionally-broken-ui/index.html',
  'fixtures/good-ui/index.html',
  'fixtures/rule-corpus/RS-A11Y-001/must-find--vue-template-img/Card.vue',
  'fixtures/rule-corpus/RS-A11Y-007/must-find--vue-click/Card.vue',
];

const NET = /from ['"](?:node:)?(?:http2?|https|net|tls|dns|dgram)['"]|\bfetch\(|XMLHttpRequest/;

export function keys(rows) {
  return [...rows].map((r) => `${r.rule}|${r.line}`).sort();
}

export async function cliKeys(rel, root = ROOT) {
  const { runAudit } = await import(pathToFileURL(at('dist/audit.js', root)).href);
  const abs = at(rel, root);
  const text = readFileSync(abs, 'utf8');
  const result = await runAudit(path.dirname(abs), { partial: true, partialReason: 'stdin', stdin: { name: path.basename(abs), text } });
  return keys(result.findings.map((f) => ({ rule: f.rule, line: f.line ?? 0 })));
}

function vscodeExe() {
  if (process.env.VSCODE_EXEC && existsSync(process.env.VSCODE_EXEC)) return process.env.VSCODE_EXEC;
  if (process.platform === 'win32') {
    const local = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Microsoft VS Code', 'Code.exe');
    if (existsSync(local)) return local;
  }
  if (process.platform === 'linux') {
    for (const p of ['/usr/share/code/code', '/usr/bin/code']) if (existsSync(p)) return p;
  }
  return null;
}

async function ensureVscode() {
  const found = vscodeExe();
  if (found) return found;
  const { downloadAndUnzipVSCode } = await import('@vscode/test-electron');
  return downloadAndUnzipVSCode('1.96.4');
}

function scanNetwork(root = ROOT) {
  const errors = [];
  for (const rel of ['editors/vscode/extension.js', 'editors/vscode/test/suite.js']) {
    const text = read(rel, root);
    if (NET.test(text)) errors.push(`${rel}: network call`);
  }
  return errors;
}

async function runHeadless(exe, root = ROOT) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-vscode-'));
  const result = path.join(dir, 'diagnostics.json');
  const user = path.join(dir, 'user');
  const extDir = path.join(dir, 'ext');
  try {
    const { runTests } = await import('@vscode/test-electron');
    await runTests({
      vscodeExecutablePath: exe,
      extensionDevelopmentPath: at('editors/vscode', root),
      extensionTestsPath: at('editors/vscode/test/suite.js', root),
      launchArgs: [root, '--disable-extensions', '--disable-workspace-trust', '--disable-gpu', `--user-data-dir=${user}`, `--extensions-dir=${extDir}`],
      extensionTestsEnv: { RS_REPO: root, RS_RESULT: result },
    });
    if (!existsSync(result)) return { errors: ['headless VS Code wrote no diagnostics file'], report: null };
    return { errors: [], report: JSON.parse(readFileSync(result, 'utf8')) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function compare(report, root = ROOT) {
  const errors = [];
  for (const rel of FIXTURES) {
    const abs = at(rel, root);
    const got = keys(report[abs] ?? report[rel] ?? []);
    const want = await cliKeys(rel, root);
    if (got.join('\n') !== want.join('\n')) errors.push(`${rel}: editor ${got.join(', ') || '(none)'} cli ${want.join(', ') || '(none)'}`);
  }
  return errors;
}

main(import.meta.url, 'check-vscode', async () => {
  if (process.platform === 'linux' && !process.env.DISPLAY && !flag('--inside-xvfb')) {
    const xvfb = spawnSync('xvfb-run', ['-a', process.execPath, at('scripts/check-vscode.mjs'), '--inside-xvfb', ...process.argv.slice(2)], { stdio: 'inherit' });
    if (xvfb.error) return ['NOT_RUN: xvfb-run is missing'];
    return xvfb.status === 0 ? [] : ['check-vscode failed under xvfb-run'];
  }

  const packed = packVsix();
  const errors = [];
  if (packed.bytes > VSIX_BUDGET) errors.push(`vsix is ${packed.bytes} bytes, budget ${VSIX_BUDGET}`);
  errors.push(...scanNetwork());

  const plantedBad = Boolean(flag('--planted-bad'));
  const plantedOnly = Boolean(flag('--planted-only'));

  if (flag('--offline-only')) {
    if (plantedBad) return ['planted vscode mismatch'];
    return errors;
  }

  let exe;
  try { exe = await ensureVscode(); } catch (e) { return [...errors, `NOT_RUN: VS Code did not start: ${e.message}`]; }

  const ran = await runHeadless(exe);
  errors.push(...ran.errors);
  if (!ran.report) return errors;

  const mismatch = await compare(ran.report);
  const fake = structuredClone(ran.report);
  const first = Object.keys(fake)[0];
  fake[first] = [...(fake[first] ?? []), { rule: 'RS-A11Y-001', line: 9999 }];
  const planted = await compare(fake);
  if (plantedBad) return planted.length ? planted : ['planted vscode mismatch'];
  if (plantedOnly) return planted.length ? [] : ['planted vscode mismatch'];
  errors.push(...mismatch);
  if (!planted.length) errors.push('planted vscode mismatch');
  return errors;
});
