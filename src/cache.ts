// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

interface CacheRow { size: number; mtimeMs: number; hash: string }
interface CacheFile { files: Record<string, CacheRow> }

export interface CacheResult { files: number; hashed: number; reused: number; ms: number }

function inside(root: string, file: string): string {
  const abs = path.resolve(root, file);
  const base = path.resolve(root);
  if (abs !== base && !abs.startsWith(base + path.sep)) throw new Error('Cache path escapes root.');
  return abs;
}

async function listFiles(dir: string, root: string, out: string[]): Promise<void> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.rachnasutra') continue;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) await listFiles(abs, root, out);
    else if (entry.isFile()) out.push(path.relative(root, abs).split(path.sep).join('/'));
  }
}

/** Content-hash cache. A second call reuses hashes when size and mtime match and does not read those bodies. */
export async function auditCache(root: string, opts: { cacheFile?: string } = {}): Promise<CacheResult> {
  const start = Date.now();
  const cachePath = inside(root, opts.cacheFile ?? path.join('.rachnasutra', 'content-cache.json'));
  const previous = JSON.parse(await fs.readFile(cachePath, 'utf8').catch(() => '{"files":{}}')) as CacheFile;
  const rels: string[] = [];
  await listFiles(path.resolve(root), path.resolve(root), rels);
  rels.sort();
  const next: Record<string, CacheRow> = {};
  let hashed = 0;
  let reused = 0;
  const queue = [...rels];
  let cursor = 0;
  const workers = Array.from({ length: Math.min(32, queue.length) }, async () => {
    while (cursor < queue.length) {
      const rel = queue[cursor++];
      const abs = inside(root, rel);
      const stat = await fs.stat(abs);
      const old = previous.files?.[rel];
      if (old && old.size === stat.size && old.mtimeMs === stat.mtimeMs) {
        next[rel] = old;
        reused++;
        continue;
      }
      const body = await fs.readFile(abs);
      next[rel] = { size: stat.size, mtimeMs: stat.mtimeMs, hash: createHash('sha256').update(body).digest('hex') };
      hashed++;
    }
  });
  await Promise.all(workers);
  const same = hashed === 0 && Object.keys(previous.files ?? {}).length === rels.length;
  if (!same) {
    await fs.mkdir(path.dirname(cachePath), { recursive: true });
    await fs.writeFile(cachePath, JSON.stringify({ files: next }), 'utf8');
  }
  return { files: rels.length, hashed, reused, ms: Date.now() - start };
}

/** Paths whose size or mtime differ from the cache, plus paths the cache has never seen. Does not hash bodies. */
export async function changedPaths(root: string): Promise<string[]> {
  const cachePath = inside(root, path.join('.rachnasutra', 'content-cache.json'));
  const previous = JSON.parse(await fs.readFile(cachePath, 'utf8').catch(() => '{"files":{}}')) as CacheFile;
  const rels: string[] = [];
  await listFiles(path.resolve(root), path.resolve(root), rels);
  const changed: string[] = [];
  for (const rel of rels) {
    const stat = await fs.stat(inside(root, rel));
    const old = previous.files?.[rel];
    if (!old || old.size !== stat.size || old.mtimeMs !== stat.mtimeMs) changed.push(rel);
  }
  return changed.sort();
}

export function filterChanged(allRelative: string[], changedRelative: string[]): string[] {
  const changed = new Set(changedRelative.map((p) => p.split(path.sep).join('/')));
  return allRelative.filter((file) => changed.has(file.split(path.sep).join('/'))).sort();
}

export function rollup(packages: { name: string; findings: number; high: number }[]): { name: string; findings: number; high: number }[] {
  return [...packages].sort((a, b) => b.high - a.high || a.name.localeCompare(b.name));
}
