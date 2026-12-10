// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

/** Draft accessibility conformance report (ACR, VPAT-style). The tool never says "Supports": only a named person can, in a sign-off file. */
import { redact } from './redact.js';
import type { AuditResult, Finding } from './types.js';
import { buildMatrix, MAPPING_NOTE, WCAG_22, type MatrixRow } from './wcag.js';

export const ACR_STATUSES = ['Supports', 'Partially Supports', 'Does Not Support', 'Not Applicable', 'Not Evaluated'] as const;
export type AcrStatus = (typeof ACR_STATUSES)[number];

export const ACR_BANNER = 'DRAFT. Needs human review. This is not a conformance claim and not legal advice.';
export const ACR_LEGAL = 'This draft is not a VPAT and not a claim that any product conforms to WCAG, EN 301 549, Section 508, the ADA, or any other law. A named person must review it before anyone relies on it.';

export interface Signoff {
  status: AcrStatus;
  by: string;
  date: string;
  remarks?: string;
}

export interface AcrEvidence {
  label: string;
  href?: string;
}

export interface AcrRow extends MatrixRow {
  status: AcrStatus;
  remarks: string;
  evidence: AcrEvidence[];
  signedBy?: string;
}

/** The sign-off file is written by hand, so every field is checked. */
export function parseSignoff(text: string): Map<string, Signoff> {
  const raw = JSON.parse(text) as unknown;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Sign-off file must be an object keyed by criterion number, for example "1.1.1".');
  const out = new Map<string, Signoff>();
  for (const [num, v] of Object.entries(raw as Record<string, Partial<Signoff> | null>)) {
    if (!WCAG_22.some((c) => c.num === num)) throw new Error(`Sign-off: unknown WCAG 2.2 A or AA criterion "${num}".`);
    if (!v || !ACR_STATUSES.includes(v.status as AcrStatus)) throw new Error(`Sign-off ${num}: status must be one of ${ACR_STATUSES.join(', ')}.`);
    if (typeof v.by !== 'string' || !v.by.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(String(v.date))) throw new Error(`Sign-off ${num}: "by" (a name) and "date" (YYYY-MM-DD) are required.`);
    out.set(num, { status: v.status as AcrStatus, by: v.by.trim(), date: String(v.date), remarks: typeof v.remarks === 'string' ? v.remarks : undefined });
  }
  return out;
}

const MAX_EVIDENCE = 5;
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,80}$/;
const evidenceFor = (f: Finding): AcrEvidence => {
  const label = `${f.id} ${f.file}${f.line ? `:${f.line}` : ''}`;
  return SAFE_ID.test(f.id) ? { label, href: `latest.html#${f.id}` } : { label };
};

export function buildAcr(res: AuditResult, signoff: Map<string, Signoff> = new Map(), disabled: string[] = []): AcrRow[] {
  return buildMatrix({ disabled, findings: res.findings }).map((row) => {
    const hits = res.findings.filter((f) => row.rules.includes(f.rule));
    const confirmed = hits.filter((f) => f.status === 'confirmed');
    const toReview = hits.length - confirmed.length;
    const shown = [...confirmed, ...hits.filter((f) => f.status !== 'confirmed')].slice(0, MAX_EVIDENCE);
    const evidence: AcrEvidence[] = [...shown.map(evidenceFor), ...(hits.length > shown.length ? [{ label: `and ${hits.length - shown.length} more in the audit report`, href: 'latest.html' }] : [])];
    const s = signoff.get(row.num);
    const notes: string[] = [];
    let status: AcrStatus = 'Not Evaluated';
    if (s) {
      status = s.status;
      if (s.remarks) notes.push(s.remarks);
      if (confirmed.length && (s.status === 'Supports' || s.status === 'Not Applicable')) notes.push(`Check this: the audit found ${confirmed.length} confirmed problem(s) but the sign-off says ${s.status}.`);
    } else if (row.state === 'Manual') {
      notes.push('No automated check. Test by hand.');
    } else {
      if (confirmed.length) status = 'Partially Supports';
      notes.push(confirmed.length ? `${confirmed.length} confirmed problem(s) found.` : row.rules.length ? 'Static checks found nothing confirmed. They cannot prove the criterion.' : 'No automated check. Test by hand.');
    }
    if (toReview) notes.push(`${toReview} item(s) need review.`);
    return { ...row, status, remarks: notes.join(' '), evidence, ...(s ? { signedBy: `${s.by}, ${s.date}` } : {}) };
  });
}

const cell = (s: string): string => s.replace(/[\\`*_[\]()!|<>]/g, '\\$&').replace(/[@#]/g, '$&&#8203;').replace(/[\r\n]+/g, ' ');

export function evidenceMarkdown(items: AcrEvidence[]): string {
  if (!items.length) return '-';
  return items.map((item) => item.href ? `[${cell(item.label)}](${item.href})` : cell(item.label)).join('<br>');
}

export function acrSummary(rows: AcrRow[]): string {
  return ACR_STATUSES.map((s) => `${s} ${rows.filter((r) => r.status === s).length}`).join(', ');
}

export function renderAcrMarkdown(rows: AcrRow[], res: AuditResult): string {
  return redact([
    '# Accessibility Conformance Report (draft)', '',
    `**${ACR_BANNER}**`, '',
    ACR_LEGAL, '',
    `Standard: WCAG 2.2 level A and AA. Date: ${res.generatedAt}. Tool: ${res.tool.name} ${res.tool.version}, static source checks only.`,
    ...(res.truncated ? ['The scan stopped at a limit. Some files were not checked.'] : []),
    `Summary: ${acrSummary(rows)}.`, '',
    '| Criterion | Level | Status | Remarks | Evidence | Signed off |',
    '|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.num} ${r.name} | ${r.level} | ${r.status} | ${cell(r.remarks)} | ${evidenceMarkdown(r.evidence)} | ${r.signedBy ? cell(r.signedBy) : '-'} |`),
    '', MAPPING_NOTE, '',
  ].join('\n'));
}
