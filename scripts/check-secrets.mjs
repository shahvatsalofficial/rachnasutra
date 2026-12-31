// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Scans the full git history with a pinned gitleaks and applies a reasoned allow list.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT, flag, main, readJson } from './lib/check.mjs';

export const ALLOWLIST = '.github/security/secret-allowlist.json';
const sha256 = (b) => createHash('sha256').update(b).digest('hex');

export function checkAllowlist(list) {
  const errors = [];
  if (!Array.isArray(list?.allow)) return ['allow list has no allow array'];
  for (const e of list.allow) {
    if (!e.file || !e.rule || !/^[0-9a-f]{64}$/.test(e.sha256 ?? '')) errors.push(`allow entry needs file, rule and sha256: ${e.file}`);
    if (typeof e.reason !== 'string' || e.reason.trim().length < 15) errors.push(`allow entry for ${e.file} needs a reason`);
  }
  return errors;
}

export function judge(findings, list) {
  const errors = checkAllowlist(list);
  if (errors.length) return errors;
  if (!Array.isArray(findings)) return ['NOT_RUN: no scan report'];
  for (const f of findings) {
    const h = f.SecretHash ?? sha256(f.Secret ?? '');
    if (!list.allow.some((e) => e.file === f.File && e.rule === f.RuleID && e.sha256 === h)) errors.push(`possible secret: ${f.RuleID} in ${f.File}:${f.StartLine} (${String(f.Commit).slice(0, 12)})`);
  }
  return errors;
}

function install(tool, dir) {
  const os = process.platform === 'win32' ? 'windows' : 'linux';
  const key = `${os}_x64`;
  const ext = os === 'windows' ? 'zip' : 'tar.gz';
  const name = `gitleaks_${tool.version}_${key}.${ext}`;
  const url = `https://github.com/gitleaks/gitleaks/releases/download/v${tool.version}/${name}`;
  const dl = spawnSync('curl', ['-fsSL', '--proto', '=https', '-o', name, url], { cwd: dir, encoding: 'utf8' });
  if (dl.status !== 0) throw new Error(`download failed: ${dl.stderr}`);
  if (sha256(readFileSync(path.join(dir, name))) !== tool.sha256[key]) throw new Error('gitleaks checksum mismatch');
  const t = spawnSync('tar', ['-xf', name], { cwd: dir, encoding: 'utf8' });
  if (t.status !== 0) throw new Error(`could not unpack gitleaks: ${t.stderr}`);
  return path.join(dir, os === 'windows' ? 'gitleaks.exe' : 'gitleaks');
}

main(import.meta.url, 'check-secrets', () => {
  const list = readJson(ALLOWLIST);
  const report = flag('--report');
  if (typeof report === 'string') return judge(JSON.parse(readFileSync(report, 'utf8')), list);
  const shallow = spawnSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  if (shallow !== 'false') return ['NOT_RUN: full history is needed'];
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-secrets-'));
  try {
    const given = flag('--gitleaks');
    const bin = typeof given === 'string' ? given : install(list.tool, dir);
    const out = path.join(dir, 'report.json');
    const run = spawnSync(bin, ['git', ROOT, '--log-opts=HEAD', '--no-banner', '--exit-code', '0', '--report-format', 'json', '--report-path', out], { encoding: 'utf8' });
    if (run.status !== 0) return [`NOT_RUN: gitleaks exited ${run.status}`];
    return judge(JSON.parse(readFileSync(out, 'utf8')), list);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
