// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
/** Patches for the few findings that have exactly one safe fix. Everything else stays a proposal in `plan-fixes`. */
import { promises as fs } from 'node:fs';
import { runAudit } from './audit.js';
import { safeJoin } from './fsutil.js';
import type { AuditResult, Finding } from './types.js';
import { matchByFingerprint } from './verify.js';

const JSX = /\.(?:jsx|tsx|js|mjs|cjs|mdx)$/i;

/** Change the lines of one finding. Lines keep their endings. Returns false when the shape is not the expected one. */
type Fixer = (lines: string[], at: number, file: string) => boolean;

/** Apply `change` to the first line of the tag starting at `at` that it alters. */
function inTag(lines: string[], at: number, change: (line: string) => string): boolean {
  for (let i = at; i < Math.min(lines.length, at + 20); i++) {
    const next = change(lines[i]);
    if (next !== lines[i]) {
      lines[i] = next;
      return true;
    }
    if (/(?<!=)>/.test(lines[i])) break;
  }
  return false;
}

/** Drop the zoom blockers from a viewport content value. */
const allowZoom = (content: string): string =>
  content.split(',').filter((part) => {
    const [key, value] = part.split('=').map((s) => s.trim().toLowerCase());
    return !(key === 'user-scalable' && (value === 'no' || value === '0')) && !(key === 'maximum-scale' && parseFloat(value) < 2);
  }).join(',').trim();

export const FIXERS: Record<string, Fixer> = {
  'RS-A11Y-003': (lines, at) => inTag(lines, at, (l) => l.replace(/(\bcontent\s*=\s*)(["'])([^"']*)\2/i, (_, head: string, q: string, v: string) => `${head}${q}${allowZoom(v)}${q}`)),
  'RS-A11Y-006': (lines, at) => {
    const next = lines[at]?.replace(/(\btabindex\s*=\s*)(["']?)[1-9]\d*\2/gi, '$1$20$2');
    if (next === undefined || next === lines[at]) return false;
    lines[at] = next;
    return true;
  },
  'RS-A11Y-019': (lines, at, file) => {
    // the tag starts on the finding line; its type may sit on a later one
    const tag = /<input\b(?:"[^"]*"|'[^']*'|\{[^{}]*\}|[^>"'{}])*>/g;
    const rest = lines.slice(at, at + 20).join('');
    for (const m of rest.matchAll(tag)) {
      if (m.index >= lines[at].length) break;
      const type = /\btype\s*=\s*["'](email|tel)["']/i.exec(m[0])?.[1].toLowerCase();
      if (!type || /\bautocomplete\s*=/i.test(m[0])) continue;
      const cut = m.index + '<input'.length;
      lines[at] = `${lines[at].slice(0, cut)} ${JSX.test(file) ? 'autoComplete' : 'autocomplete'}="${type}"${lines[at].slice(cut)}`;
      return true;
    }
    return false;
  },
  'RS-A11Y-022': (lines, at) => inTag(lines, at, (l) => l.replace(/\slang\s*=\s*(["'])\s*\1/i, '')),
  'RS-RESP-001': (lines, at) => {
    for (let i = at; i < Math.min(lines.length, at + 20); i++) {
      const head = /<head\b[^<>]*>/i.exec(lines[i]);
      if (!head) continue;
      const eol = /\r\n|\r|\n/.exec(lines.join(''))?.[0] ?? '\n';
      const indent = /^[ \t]*/.exec(lines[i])?.[0] ?? '';
      const cut = head.index + head[0].length;
      lines[i] = `${lines[i].slice(0, cut)}${eol}${indent}  <meta name="viewport" content="width=device-width, initial-scale=1">${/^\s*$/.test(lines[i].slice(cut)) ? '' : `${eol}${indent}  `}${lines[i].slice(cut)}`;
      return true;
    }
    return false;
  },
};

export interface FilePatch {
  file: string;
  before: string;
  after: string;
  /** Findings this patch addresses. */
  findings: Finding[];
  diff: string;
}

/** Lines with their endings, numbered as the audit numbers them: LF, CRLF or a lone CR. */
const splitLines = (text: string): string[] => text.split(/(?<=\n|\r(?!\n))/);

/** Unified diff of two versions in which line i of the old text became `after[i]` (possibly several lines). */
function unifiedDiff(file: string, before: string[], after: string[]): string {
  const changed = before.map((_, i) => i).filter((i) => before[i] !== after[i]);
  const hunks: [number, number][] = [];
  for (const i of changed) {
    const last = hunks[hunks.length - 1];
    if (last && i - last[1] <= 6) last[1] = i;
    else hunks.push([i, i]);
  }
  const line = (mark: string, text: string): string => (/[\r\n]$/.test(text) ? `${mark}${text}` : `${mark}${text}\n\\ No newline at end of file\n`);
  let added = 0;
  let out = `--- a/${file}\n+++ b/${file}\n`;
  for (const [first, last] of hunks) {
    const start = Math.max(0, first - 3);
    const end = Math.min(before.length, last + 4);
    let body = '';
    let newCount = 0;
    for (let i = start; i < end; i++) {
      if (before[i] === after[i]) {
        body += line(' ', before[i]);
        newCount++;
        continue;
      }
      body += line('-', before[i]);
      for (const part of splitLines(after[i])) {
        body += line('+', part);
        newCount++;
      }
    }
    out += `@@ -${start + 1},${end - start} +${start + 1 + added},${newCount} @@\n${body}`;
    added += newCount - (end - start);
  }
  return out;
}

/** One line per rule that was left for a person, with why it needs a choice. */
export function unfixedReasons(audit: AuditResult, patches: FilePatch[]): string[] {
  const fixed = new Set(patches.flatMap((p) => p.findings.map((f) => f.id)));
  const byRule = new Map<string, Finding[]>();
  for (const f of audit.findings) if (!fixed.has(f.id)) byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f]);
  return [...byRule].sort(([a], [b]) => a.localeCompare(b)).map(([rule, list]) => {
    const why = Object.hasOwn(FIXERS, rule) ? 'the code is not in the shape the safe patch handles' : 'needs a choice';
    return `${rule} (${list.length}) ${why}: ${list[0].recommended_fix}`;
  });
}

/** Apply one safe fixer to file text. Returns null when the rule has no safe fix or the shape does not match. */
export function applySafeFix(text: string, finding: Finding): string | null {
  const fixer = FIXERS[finding.rule];
  if (!fixer || !finding.line) return null;
  const lines = splitLines(text);
  const next = [...lines];
  if (!fixer(next, finding.line - 1, finding.file)) return null;
  return next.join('');
}

/** Plan the patches for a project. Reads only. */
export async function planFixes(root: string): Promise<{ audit: AuditResult; patches: FilePatch[] }> {
  const audit = await runAudit(root, { uncapped: true });
  const byFile = new Map<string, Finding[]>();
  for (const f of audit.findings) {
    if (Object.hasOwn(FIXERS, f.rule) && f.line) byFile.set(f.file, [...(byFile.get(f.file) ?? []), f]);
  }
  const patches: FilePatch[] = [];
  for (const [file, findings] of [...byFile].sort(([a], [b]) => a.localeCompare(b))) {
    const abs = safeJoin(root, file);
    // the walk skips links already; this guards against one created since
    if (!(await fs.lstat(abs)).isFile()) continue;
    const bytes = await fs.readFile(abs);
    const before = bytes.toString('utf8');
    // writing back a file that is not valid UTF-8 would damage it
    if (!Buffer.from(before, 'utf8').equals(bytes)) continue;
    const old = splitLines(before);
    const lines = [...old];
    // an inserted line lives inside its neighbour's entry, so line numbers stay valid
    const done = findings.filter((f) => FIXERS[f.rule](lines, (f.line as number) - 1, file));
    if (done.length) patches.push({ file, before, after: lines.join(''), findings: done, diff: unifiedDiff(file, old, lines) });
  }
  return { audit, patches };
}

/** Write the patches, then audit again and say what changed. */
export async function applyFixes(root: string, audit: AuditResult, patches: FilePatch[]): Promise<{ resolved: Finding[]; introduced: Finding[]; skipped: string[] }> {
  const skipped: string[] = [];
  for (const p of patches) {
    const abs = safeJoin(root, p.file);
    // the user may have saved the file while reading the diff
    if (!(await fs.lstat(abs)).isFile() || (await fs.readFile(abs, 'utf8')) !== p.before) skipped.push(p.file);
    else await fs.writeFile(abs, p.after, 'utf8');
  }
  const now = await runAudit(root, { uncapped: true });
  // a fixed line changes the fingerprint of its other findings, so compare rule by rule and line by line
  const key = (f: Finding): { fingerprint: string; line?: number } & { finding: Finding } => ({ fingerprint: `${f.rule}|${f.file}`, line: f.line, finding: f });
  const before = audit.findings.map(key);
  const after = now.findings.map(key);
  return {
    resolved: matchByFingerprint(before, after).unmatched.map((x) => x.finding),
    introduced: matchByFingerprint(after, before).unmatched.map((x) => x.finding),
    skipped,
  };
}
