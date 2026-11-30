import { createHash } from 'node:crypto';
import path from 'node:path';
import type { AuditResult } from './types.js';

/** The same file always gets the same name, so two reports can still be compared. */
const placeholder = (file: string): string => `file-${createHash('sha256').update(file).digest('hex').slice(0, 8)}${path.extname(file)}`;

/**
 * Replace the project root and every file path the report names. Source excerpts can still mention
 * paths (an image src, an import); combine with --no-excerpts to drop them.
 */
export function redactPaths(r: AuditResult): void {
  const all = [...r.findings, ...(r.suppressed ?? [])];
  const names = [...new Set([...all.flatMap((f) => [f.file, ...f.evidence.map((e) => e.path)]), ...(r.capped ?? []).map((c) => c.file), ...(r.suppressionWarnings ?? []).map((w) => w.file)])]
    .sort((a, b) => b.length - a.length);
  const root = r.root;
  const hide = (text: string): string =>
    names.reduce((t, n) => t.replaceAll(n, placeholder(n)), text.replaceAll(root + path.sep, '').replaceAll(process.cwd() + path.sep, '').replaceAll(root, '[redacted]'));
  for (const f of all) {
    f.title = hide(f.title);
    f.file = placeholder(f.file);
    for (const e of f.evidence) e.path = placeholder(e.path);
  }
  for (const c of r.capped ?? []) c.file = placeholder(c.file);
  for (const w of r.suppressionWarnings ?? []) w.file = placeholder(w.file);
  r.limitations = r.limitations.map((l) => (l.startsWith('Skipped folders:') ? `Skipped folders: ${r.skippedFolders?.length ?? 0} (names hidden).` : hide(l)));
  delete r.skippedFolders;
  for (const c of r.coverage) c.detail = hide(c.detail);
  r.root = '[redacted]';
}
