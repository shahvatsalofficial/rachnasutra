import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ignoredBy, readIgnoreFile, type IgnoreRule } from './gitignore.js';
import type { Asset, Corpus, SourceFile } from './types.js';

const IGNORED_DIRS = new Set([
  'node_modules', '.git', '.venv', 'venv', '__pycache__',
  '.next', '.nuxt', '.svelte-kit', '.idea', '.vscode', '.rachnasutra', 'rachnasutra-reports', 'graphify-out',
]);
/** Often generated, but also ordinary source folder names (src/reports, app/build). */
const OUTPUT_DIRS = new Set(['dist', 'build', 'out', 'target', 'vendor', 'coverage', 'reports']);
/** A folder holding one of these is a project root, so its output folders are generated ones. */
const PROJECT_MARKERS = new Set(['package.json', 'pom.xml', 'Cargo.toml', 'composer.json', 'go.mod', 'build.gradle', 'build.gradle.kts']);

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.svg']);
const BINARY_EXT = new Set([
  '.ico', '.pdf', '.zip', '.gz', '.tgz', '.tar', '.7z', '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.mp4', '.mov', '.webm', '.bin', '.lock', '.map', '.wasm', '.exe', '.dll',
]);

export interface WalkOptions {
  maxFiles?: number;
  maxFileBytes?: number;
  maxTotalBytes?: number;
  timeBudgetMs?: number;
  exclude?: string[];
  /** When false, keep the old skip list and do not apply nested .gitignore rules. */
  gitignore?: boolean;
}

const toPosix = (p: string): string => p.split(path.sep).join('/');

/** Resolve a path and make sure it stays inside root (defends against traversal). */
export function safeJoin(root: string, rel: string): string {
  const abs = path.resolve(root, rel);
  const r = path.resolve(root);
  if (abs !== r && !abs.startsWith(r + path.sep)) throw new Error(`Path escapes root: ${rel}`);
  return abs;
}

function matchesExclude(rel: string, patterns: string[]): boolean {
  return patterns.some((p) => {
    const clean = p.replace(/\\/g, '/').replace(/^(?:\.\/|\/)+/, '').replace(/(?<!\/)\/+$/, '');
    if (!clean.includes('*')) return rel === clean || rel.startsWith(`${clean}/`);
    const re = clean.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*');
    return new RegExp(`^${re}(?:/|$)`).test(rel);
  });
}

/** Bounded, symlink-safe repository walk. Never follows symlinks. */
export async function walk(root: string, opts: WalkOptions = {}): Promise<Corpus> {
  const maxFiles = opts.maxFiles ?? 5000;
  const maxFileBytes = opts.maxFileBytes ?? 512 * 1024;
  const timeBudgetMs = opts.timeBudgetMs ?? 15000;
  const maxTotalBytes = opts.maxTotalBytes ?? 100 * 1024 * 1024;
  let totalBytes = 0;
  const lines = async (name: string): Promise<string[]> =>
    (await fs.readFile(path.join(path.resolve(root), name), 'utf8').catch(() => '')).split(/\r\n|\r|\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const exclude = [...(opts.exclude ?? []), ...(await lines('.rachnasutraignore'))];
  // plain folder names from the root .gitignore mark an output folder as generated wherever it sits
  const gitignored = new Set((await lines('.gitignore')).map((l) => /^\/?([\w.-]+)\/?$/.exec(l)?.[1]).filter(Boolean));
  const skippedDirs: string[] = [];
  const start = Date.now();
  const files: SourceFile[] = [];
  const assets: Asset[] = [];
  const skipped = { ignoredDirs: 0, tooLarge: 0, binary: 0, symlinks: 0, overBudget: 0, excluded: 0, unreadable: 0, gitignore: 0 };
  const useGitignore = opts.gitignore !== false;
  const rootRules: IgnoreRule[] = useGitignore ? await readIgnoreFile(path.resolve(root), '') : [];
  let truncated = false;
  const absRoot = path.resolve(root);

  async function countIgnored(dir: string): Promise<number> {
    let n = 0;
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const e of entries) {
      if (e.isSymbolicLink() || e.name === '.git') continue;
      if (e.isDirectory()) n += await countIgnored(path.join(dir, e.name));
      else if (e.isFile()) n++;
    }
    return n;
  }

  async function visit(dir: string, rules: IgnoreRule[]): Promise<void> {
    if (truncated) return;
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      skipped.unreadable++;
      return;
    }
    const projectRoot = dir === absRoot || entries.some((e) => PROJECT_MARKERS.has(e.name));
    const local = useGitignore && dir !== absRoot
      ? [...rules, ...(await readIgnoreFile(dir, toPosix(path.relative(absRoot, dir))))]
      : rules;
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      if (Date.now() - start > timeBudgetMs || files.length >= maxFiles) {
        truncated = true;
        skipped.overBudget++;
        return;
      }
      const abs = path.join(dir, e.name);
      const rel = toPosix(path.relative(absRoot, abs));
      if (e.isSymbolicLink()) {
        skipped.symlinks++;
        continue;
      }
      if (matchesExclude(rel, exclude)) {
        if (e.isDirectory()) skippedDirs.push(rel);
        skipped.excluded++;
        continue;
      }
      if (useGitignore && ignoredBy(rel, e.isDirectory(), local)) {
        skipped.gitignore += e.isDirectory() ? await countIgnored(abs) : 1;
        if (e.isDirectory()) skippedDirs.push(rel);
        continue;
      }
      if (e.isDirectory()) {
        if (IGNORED_DIRS.has(e.name) || (OUTPUT_DIRS.has(e.name) && (projectRoot || gitignored.has(e.name)))) {
          skippedDirs.push(rel);
          skipped.ignoredDirs++;
          continue;
        }
        await visit(abs, local);
        continue;
      }
      if (!e.isFile()) continue;
      const ext = path.extname(e.name).toLowerCase();
      let size = 0;
      try {
        size = (await fs.stat(abs)).size;
      } catch {
        skipped.unreadable++;
        continue;
      }
      if (IMAGE_EXT.has(ext)) assets.push({ rel, size });
      if (BINARY_EXT.has(ext) || (IMAGE_EXT.has(ext) && ext !== '.svg')) {
        skipped.binary++;
        continue;
      }
      if (size > maxFileBytes) {
        skipped.tooLarge++;
        continue;
      }
      if (totalBytes + size > maxTotalBytes) {
        truncated = true;
        skipped.overBudget++;
        return;
      }
      totalBytes += size;
      files.push({ rel, abs, size, ext });
    }
  }

  await visit(absRoot, rootRules);
  return { root: absRoot, files, assets, skipped, skippedDirs, truncated };
}

const textCache = new Map<string, string | null>();

/** UTF-8, or UTF-16 with a byte order mark. A lone CR ends a line, as editors show it. Null for binary content. */
function decode(buf: Buffer): string | null {
  const bom = buf.length > 1 ? buf.readUInt16BE(0) : 0;
  let text: string;
  if (bom === 0xfffe || bom === 0xfeff) {
    const body = Buffer.from(buf.subarray(2, buf.length - (buf.length % 2)));
    text = (bom === 0xfeff ? body.swap16() : body).toString('utf16le');
  } else {
    if (buf.includes(0)) return null;
    text = buf.toString('utf8');
  }
  return text.replace(/\r(?!\n)/g, '\n');
}

/** Read a file as text. Returns null for binary content (NUL byte) or read errors. */
export async function readText(file: SourceFile): Promise<string | null> {
  if (textCache.has(file.abs)) return textCache.get(file.abs)!;
  let out: string | null = null;
  try {
    out = decode(await fs.readFile(file.abs));
  } catch {
    out = null;
  }
  textCache.set(file.abs, out);
  return out;
}

export function clearTextCache(): void {
  textCache.clear();
}

export async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}
