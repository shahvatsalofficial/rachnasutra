// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

export interface OwnerRule {
  pattern: string;
  owners: string[];
}

export interface OwnedFinding {
  owner: string;
  rule: string;
  severity: string;
  file: string;
  line?: number;
  title: string;
}

const RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };

/** Last matching rule wins, which is how CODEOWNERS is read. */
export function parseCodeowners(text: string): OwnerRule[] {
  const rules: OwnerRule[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    rules.push({ pattern: parts[0], owners: parts.slice(1) });
  }
  return rules;
}

function matches(pattern: string, file: string): boolean {
  const p = pattern.replace(/^\//, '');
  if (p === '*') return true;
  if (p.startsWith('*.')) return file.endsWith(p.slice(1));
  const dir = p.replace(/\/\*$/, '').replace(/\/$/, '');
  return file === dir || file.startsWith(`${dir}/`);
}

export function ownerFor(file: string, rules: OwnerRule[]): string {
  let owner = '(unassigned)';
  for (const rule of rules) if (matches(rule.pattern, file)) owner = rule.owners.join(' ');
  return owner;
}

export function groupFindings(findings: OwnedFinding[], rules: OwnerRule[]): OwnedFinding[] {
  return findings
    .map((f) => ({ ...f, owner: ownerFor(f.file, rules) }))
    .sort((a, b) => (RANK[a.severity] ?? 9) - (RANK[b.severity] ?? 9) || a.owner.localeCompare(b.owner) || a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0));
}

const csvCell = (s: string): string => {
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function renderOwnersMarkdown(rows: OwnedFinding[]): string {
  const owners = [...new Set(rows.map((r) => r.owner))];
  const lines = ['# Findings by owner', '', 'Offline list. Import it yourself. Nothing is sent.', ''];
  for (const owner of owners) {
    const mine = rows.filter((r) => r.owner === owner);
    lines.push(`## ${owner}`, '', `${mine.length} finding(s), highest severity first.`, '');
    for (const r of mine) lines.push(`- ${r.severity} ${r.rule} ${r.file}${r.line ? `:${r.line}` : ''} ${r.title}`);
    lines.push('');
  }
  return lines.join('\n');
}

/** Jira can import this CSV. The tool does not call Jira. */
export function renderOwnersCsv(rows: OwnedFinding[]): string {
  const head = 'Summary,Description,Priority,Assignee';
  const body = rows.map((r) => [r.title || r.rule, `${r.rule} ${r.file}${r.line ? `:${r.line}` : ''}`, r.severity, r.owner].map(csvCell).join(','));
  return [head, ...body, ''].join('\n');
}

export function renderGithubIssues(rows: OwnedFinding[]): string {
  return ['# GitHub issues to file by hand', '', 'One block per finding. Create the issues yourself. This file is not uploaded.', '',
    ...rows.flatMap((r) => [`## ${r.title || r.rule}`, '', `- Owner: ${r.owner}`, `- Rule: ${r.rule}`, `- Severity: ${r.severity}`, `- Place: ${r.file}${r.line ? `:${r.line}` : ''}`, '']),
  ].join('\n');
}
