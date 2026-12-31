// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Checks the licences of development dependencies and of the packaged files.
import { readFileSync } from 'node:fs';
import { ROOT, at, flag, main, npm, packed, readJson } from './lib/check.mjs';

export const DEV_ALLOWED = ['MIT', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'BlueOak-1.0.0', 'CC0-1.0', 'MPL-2.0', 'Python-2.0', 'Unlicense', 'Zlib'];
export const PACKAGED_ALLOWED = ['Apache-2.0'];

/** True when an SPDX expression is satisfied by the allow list. */
export function allowed(expr, list) {
  if (typeof expr !== 'string' || !expr.trim()) return false;
  const clean = expr.replace(/[()]/g, ' ').trim();
  return clean.split(/\s+OR\s+/).some((alt) => alt.split(/\s+AND\s+/).every((id) => list.includes(id.trim())));
}

export function checkLock(lock, list = DEV_ALLOWED) {
  const entries = Object.entries(lock?.packages ?? {}).filter(([k]) => k);
  if (!entries.length) return ['NOT_RUN: lockfile has no packages'];
  return entries.filter(([, p]) => !allowed(p.license, list)).map(([k, p]) => `${k}: licence ${p.license ?? 'missing'} is not allowed`);
}

export function checkFiles(files, readFile, list = PACKAGED_ALLOWED) {
  const errors = [];
  for (const f of files) {
    if (!/\.(m?js|cjs|ts|json|md|ya?ml|html|css|txt)$/.test(f)) continue;
    const head = readFile(f).slice(0, 600);
    const m = /SPDX-License-Identifier:\s*([^\n*>]+?)\s*(?:-->|\*\/)?\s*$/m.exec(head);
    if (m && !allowed(m[1], list)) errors.push(`${f}: licence ${m[1]} is not allowed`);
  }
  return errors;
}

main(import.meta.url, 'check-licences', () => {
  const lock = flag('--lock');
  if (typeof lock === 'string') return checkLock(JSON.parse(readFileSync(lock, 'utf8')));
  const pkg = readJson('package.json');
  const errors = checkLock(readJson('package-lock.json'));
  if (!allowed(pkg.license, PACKAGED_ALLOWED)) errors.push(`package.json licence ${pkg.license}`);
  const out = npm(['pack', '--dry-run', '--ignore-scripts', '--json'], { cwd: ROOT });
  if (out.status !== 0) return [...errors, 'NOT_RUN: npm pack failed'];
  const files = packed(out.stdout).files.map((f) => f.path);
  if (!files.includes('LICENSE')) errors.push('LICENSE is not packaged');
  return [...errors, ...checkFiles(files, (f) => readFileSync(at(f), 'utf8'))];
});
