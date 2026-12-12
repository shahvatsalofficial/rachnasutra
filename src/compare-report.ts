// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { createHash } from 'node:crypto';

/** The fields `compare` reads from a saved audit JSON file. */
export interface SavedFinding {
  id?: string;
  fingerprint?: string;
  rule?: string;
  severity?: string;
  file?: string;
  line?: number;
  title?: string;
}

export interface SavedReport {
  generatedAt?: string;
  findings?: SavedFinding[];
}

export type CompareKind = 'resolved' | 'new' | 'remaining';

export interface CompareItem {
  kind: CompareKind;
  key: string;
  rule: string;
  file: string;
  line?: number;
  title: string;
  severity: string;
}

const cell = (s: string): string => s.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');

function keyOf(f: SavedFinding): string {
  if (f.fingerprint) return f.fingerprint;
  if (f.id) return f.id;
  return `${f.rule ?? ''}|${f.file ?? ''}|${f.line ?? ''}|${f.title ?? ''}`;
}

function hide(items: CompareItem[]): CompareItem[] {
  const names = new Map<string, string>();
  return items.map((item) => {
    let file = names.get(item.file);
    if (!file) {
      file = `file-${names.size + 1}`;
      names.set(item.file, file);
    }
    return { ...item, file };
  });
}

/** Resolved, new and remaining findings. The hash covers the comparison, not the source. */
export function compareReports(before: SavedReport, after: SavedReport, hidePaths = false): { items: CompareItem[]; hash: string } {
  const left = new Map<string, SavedFinding>();
  for (const f of before.findings ?? []) left.set(keyOf(f), f);
  const right = new Map<string, SavedFinding>();
  for (const f of after.findings ?? []) right.set(keyOf(f), f);
  const items: CompareItem[] = [];
  const add = (kind: CompareKind, f: SavedFinding, key: string): void => {
    items.push({
      kind,
      key,
      rule: f.rule ?? '',
      file: f.file ?? '',
      line: f.line,
      title: f.title ?? f.rule ?? key,
      severity: f.severity ?? '',
    });
  };
  for (const [key, f] of left) add(right.has(key) ? 'remaining' : 'resolved', f, key);
  for (const [key, f] of right) if (!left.has(key)) add('new', f, key);
  items.sort((a, b) => a.kind.localeCompare(b.kind) || a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0) || a.key.localeCompare(b.key));
  const shown = hidePaths ? hide(items) : items;
  const hash = createHash('sha256').update(JSON.stringify(shown)).digest('hex');
  return { items: shown, hash };
}

export function renderCompareMarkdown(beforeName: string, afterName: string, items: CompareItem[], hash: string): string {
  const count = (k: CompareKind): number => items.filter((i) => i.kind === k).length;
  const lines = [
    '# Audit comparison',
    '',
    'This compares two saved JSON reports. It is not a conformance claim.',
    '',
    `- Before: ${cell(beforeName)}`,
    `- After: ${cell(afterName)}`,
    `- Resolved: ${count('resolved')}. New: ${count('new')}. Remaining: ${count('remaining')}.`,
    '',
    '| Change | Rule | Severity | Location | Title |',
    '|---|---|---|---|---|',
    ...items.map((i) => `| ${i.kind} | ${cell(i.rule)} | ${cell(i.severity)} | ${cell(i.file)}${i.line ? `:${i.line}` : ''} | ${cell(i.title)} |`),
    '',
    `Content hash: \`${hash}\``,
    '',
  ];
  return lines.join('\n');
}
