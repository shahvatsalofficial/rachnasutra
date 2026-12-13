// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface WorkspacePackage { name: string; root: string }
export interface Workspaces { manager: string; packages: WorkspacePackage[] }

async function readJson(file: string): Promise<Record<string, unknown> | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function patternsOf(pkg: Record<string, unknown> | null): string[] {
  const workspaces = pkg?.workspaces;
  if (Array.isArray(workspaces)) return workspaces.filter((p): p is string => typeof p === 'string');
  if (workspaces && typeof workspaces === 'object' && Array.isArray((workspaces as { packages?: unknown }).packages)) {
    return (workspaces as { packages: unknown[] }).packages.filter((p): p is string => typeof p === 'string');
  }
  return [];
}

async function expand(root: string, pattern: string): Promise<string[]> {
  if (!pattern.includes('*')) return [pattern.replace(/\/$/, '')];
  const prefix = pattern.slice(0, pattern.indexOf('*')).replace(/\/$/, '');
  const dir = path.join(root, prefix);
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  return entries.filter((e) => e.isDirectory()).map((e) => path.posix.join(prefix.replace(/\\/g, '/'), e.name));
}

/** Local workspace roots for npm, pnpm, yarn and nx. No network. */
export async function detectWorkspaces(root: string): Promise<Workspaces> {
  const pkg = await readJson(path.join(root, 'package.json'));
  const pnpm = await fs.readFile(path.join(root, 'pnpm-workspace.yaml'), 'utf8').catch(() => '');
  const nx = await readJson(path.join(root, 'nx.json'));
  const patterns = patternsOf(pkg);
  const pnpmPatterns = [...pnpm.matchAll(/^\s*-\s*['"]?([^'"#\n]+)['"]?\s*$/gm)].map((m) => m[1].trim());
  const managers: string[] = [];
  if (patterns.length && pkg) managers.push('npm');
  if (pnpmPatterns.length) managers.push('pnpm');
  if (pkg && (pkg.packageManager as string | undefined)?.startsWith('yarn')) managers.push('yarn');
  if (nx) managers.push('nx');
  const globs = pnpmPatterns.length ? pnpmPatterns : patterns;
  const dirs = new Set<string>();
  for (const pattern of globs) for (const dir of await expand(root, pattern)) dirs.add(dir);
  if (nx) {
    const found: string[] = [];
    const visit = async (dir: string): Promise<void> => {
      const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
      for (const entry of entries) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        const abs = path.join(dir, entry.name);
        if (entry.isDirectory()) await visit(abs);
        else if (entry.name === 'project.json') found.push(path.dirname(abs));
      }
    };
    await visit(root);
    for (const dir of found) dirs.add(path.relative(root, dir).split(path.sep).join('/') || '.');
  }
  const packages: WorkspacePackage[] = [];
  for (const dir of [...dirs].sort()) {
    const meta = await readJson(path.join(root, dir, 'package.json'));
    packages.push({ name: typeof meta?.name === 'string' ? meta.name : dir, root: dir });
  }
  return { manager: managers.join('+') || 'none', packages };
}
