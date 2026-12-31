// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
/** Resolve a folder, one or more files, stdin, or a local git change list. No network. */

import { spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { UsageError } from './audit.js';

export interface ScanScope {
  root: string;
  only?: Set<string>;
  partial: boolean;
  reason?: string;
  stdin?: { name: string; text: string };
}

const toPosix = (p: string): string => p.split(path.sep).join('/');

function git(cwd: string, args: string[]): { status: number; stdout: string; stderr: string } {
  const out = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  return { status: out.status ?? 1, stdout: out.stdout ?? '', stderr: out.stderr ?? '' };
}

function gitRoot(cwd: string): string {
  const top = git(cwd, ['rev-parse', '--show-toplevel']);
  if (top.status !== 0) throw new UsageError('Not a git repository. --changed and --staged need a local git checkout.');
  return path.resolve(top.stdout.trim());
}

function gitNames(cwd: string, args: string[]): string[] {
  const out = git(cwd, ['-c', 'core.quotepath=false', ...args, '-z']);
  if (out.status !== 0) throw new UsageError(`git ${args.join(' ')} failed: ${out.stderr.trim() || 'unknown error'}`);
  return out.stdout.split('\0').map((l) => l.trim()).filter(Boolean);
}

function gitBase(value: string): string {
  if (!value || value.startsWith('-') || value.length > 200) throw new UsageError('--changed base is not a valid git ref.');
  return value;
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

async function existingFiles(root: string, rels: string[]): Promise<Set<string>> {
  const only = new Set<string>();
  for (const rel of rels) {
    const clean = toPosix(rel).replace(/^\.\//, '');
    if (!clean || clean.includes('..')) continue;
    const abs = path.resolve(root, clean);
    const base = path.resolve(root);
    if (abs !== base && !abs.startsWith(base + path.sep)) continue;
    const stat = await fs.stat(abs).catch(() => null);
    if (stat?.isFile()) only.add(clean);
  }
  return only;
}

/** Folder scans stay whole-project. Files, stdin, --changed and --staged are partial. */
export async function resolveScope(opts: {
  cwd: string;
  paths: string[];
  changed?: string | boolean;
  staged?: boolean;
  stdinName?: string;
}): Promise<ScanScope> {
  const cwd = path.resolve(opts.cwd);
  if (opts.stdinName || opts.paths[0] === '-') {
    if (opts.paths.some((p) => p !== '-')) throw new UsageError('Stdin scan takes no other path.');
    const name = (opts.stdinName ?? 'stdin.html').replace(/\\/g, '/');
    if (!name || name.includes('..') || path.isAbsolute(name)) throw new UsageError('--stdin-filename must be a relative file name.');
    return { root: cwd, partial: true, reason: 'stdin', stdin: { name, text: await readStdin() } };
  }
  if (opts.changed !== undefined || opts.staged) {
    if (opts.paths.length) throw new UsageError('--changed and --staged do not take file paths.');
    const root = gitRoot(cwd);
    const names = [
      ...(opts.staged ? gitNames(root, ['diff', '--name-only', '--cached', '--diff-filter=ACMR']) : []),
      ...(opts.changed !== undefined ? gitNames(root, ['diff', '--name-only', '--diff-filter=ACMR', typeof opts.changed === 'string' ? gitBase(opts.changed) : 'HEAD']) : []),
    ];
    return { root, only: await existingFiles(root, names), partial: true, reason: opts.staged && opts.changed !== undefined ? 'staged and changed files' : opts.staged ? 'staged files' : 'changed files' };
  }
  if (!opts.paths.length) return { root: cwd, partial: false };
  const stats = await Promise.all(opts.paths.map(async (p) => ({ p, abs: path.resolve(cwd, p), stat: await fs.stat(path.resolve(cwd, p)).catch(() => null) })));
  if (stats.every((s) => s.stat?.isDirectory())) {
    if (stats.length > 1) throw new UsageError('Pass one folder, or one or more files.');
    return { root: stats[0].abs, partial: false };
  }
  if (stats.some((s) => !s.stat)) throw new UsageError(`No such path: ${stats.find((s) => !s.stat)?.p}`);
  if (stats.some((s) => s.stat?.isDirectory())) throw new UsageError('Mix of files and folders is not supported. Pass one folder, or files only.');
  // Files under the current folder keep it as the root. Otherwise the root is the files' shared parent.
  const inside = (dir: string, file: string): boolean => {
    const rel = path.relative(dir, file);
    return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
  };
  let root = cwd;
  if (!stats.every((s) => inside(cwd, s.abs))) {
    root = path.dirname(stats[0].abs);
    while (!stats.every((s) => inside(root, s.abs))) {
      if (path.dirname(root) === root) throw new UsageError('Files must be on the same drive.');
      root = path.dirname(root);
    }
  }
  const only = new Set(stats.map((s) => toPosix(path.relative(root, s.abs))));
  return { root, only, partial: true, reason: 'selected files' };
}
