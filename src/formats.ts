/** Report formats other CI systems read. No timestamps and no source excerpts: the same code gives the same bytes. */
import { SEVERITY_ORDER } from './audit.js';
import { PARTIAL_NOTICE, summarize } from './report.js';
import type { AuditResult, Finding, Severity } from './types.js';

const REPO = 'https://github.com/shahvatsalofficial/rachnasutra';

/** File names come from the repository: a control character must not start a new line or break a document. */
const oneLine = (s: string): string => s.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ');

const xml = (s: string): string =>
  oneLine(s).replace(/\p{Surrogate}|[\ufffe\uffff]/gu, '\ufffd')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const notices = (r: AuditResult): string[] => [
  ...r.limitations.filter((l) => l.startsWith('Partial scan:') || l.startsWith('Not listed:')),
  ...(r.filesScanned ? [] : ['No supported file was scanned.']),
];

const message = (f: Finding): string => `${f.title}. Fix: ${f.recommended_fix}`;

export function renderJunit(r: AuditResult): string {
  const failed = r.findings.filter((f) => f.baselineState !== 'unchanged').length;
  const empty = r.filesScanned ? 0 : 1;
  const cases = r.findings.map((f) => {
    const body = f.baselineState === 'unchanged'
      ? '<skipped message="accepted in the baseline"/>'
      : `<failure type="${f.severity}" message="${xml(f.title)}">${xml(`${f.file}:${f.line ?? 1} [${f.severity}/${f.status}] ${message(f)}`)}</failure>`;
    return `    <testcase classname="${xml(f.file)}" name="${xml(`${f.rule} line ${f.line ?? 1} (${f.id})`)}">${body}</testcase>`;
  });
  // CI systems read an empty suite as an error or as nothing at all, so say which of the two this is
  if (empty) cases.push('    <testcase classname="rachnasutra" name="scan"><error message="No supported file was scanned"/></testcase>');
  else if (!cases.length) cases.push('    <testcase classname="rachnasutra" name="no findings"/>');
  const counts = `tests="${cases.length}" failures="${failed}" errors="${empty}" skipped="${r.findings.length - failed}"`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuites name="rachnasutra" ${counts}>`,
    `  <testsuite name="rachnasutra" ${counts}>`,
    ...cases,
    `    <system-out>${xml([...notices(r), PARTIAL_NOTICE].join(' | '))}</system-out>`,
    '  </testsuite>',
    '</testsuites>',
  ].join('\n');
}

export function renderCheckstyle(r: AuditResult): string {
  const level: Record<Severity, string> = { critical: 'error', high: 'error', medium: 'warning', low: 'info', info: 'info' };
  const byFile = new Map<string, Finding[]>();
  for (const f of r.findings) byFile.set(f.file, [...(byFile.get(f.file) ?? []), f]);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<checkstyle version="8.0">',
    ...[...byFile].flatMap(([file, list]) => [
      `  <file name="${xml(file)}">`,
      ...list.map((f) => `    <error line="${f.line ?? 1}"${f.column ? ` column="${f.column}"` : ''} severity="${level[f.severity]}" message="${xml(message(f))}" source="rachnasutra.${f.rule}"/>`),
      '  </file>',
    ]),
    '</checkstyle>',
  ].join('\n');
}

/** GitLab Code Quality report: https://docs.gitlab.com/ci/testing/code_quality/#code-quality-report-format */
export function renderGitlab(r: AuditResult): string {
  const level: Record<Severity, string> = { critical: 'blocker', high: 'critical', medium: 'major', low: 'minor', info: 'info' };
  return JSON.stringify(r.findings.map((f) => ({
    description: message(f),
    check_name: f.rule,
    // the id, not the fingerprint: two findings can share a fingerprint and GitLab would show one
    fingerprint: f.id,
    severity: level[f.severity],
    location: { path: f.file, lines: { begin: f.line ?? 1 } },
  })), null, 2);
}

/** reviewdog Diagnostic Format, one JSON document. */
export function renderRdjson(r: AuditResult): string {
  const level: Record<Severity, string> = { critical: 'ERROR', high: 'ERROR', medium: 'WARNING', low: 'INFO', info: 'INFO' };
  return JSON.stringify({
    source: { name: 'rachnasutra', url: REPO },
    diagnostics: r.findings.map((f) => ({
      message: message(f),
      location: { path: f.file, range: { start: { line: f.line ?? 1, ...(f.column ? { column: f.column } : {}) }, ...(f.endLine || f.endColumn ? { end: { line: f.endLine ?? f.line ?? 1, ...(f.endColumn ? { column: f.endColumn } : {}) } } : {}) } },
      severity: level[f.severity],
      code: { value: f.rule },
    })),
  }, null, 2);
}

export function renderCsv(r: AuditResult): string {
  // a spreadsheet runs a cell that starts with one of these as a formula
  const cell = (s: string): string => `"${oneLine(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  const rows = [
    ['id', 'rule', 'severity', 'confidence', 'status', 'file', 'line', 'title', 'fix', 'baseline'],
    ...r.findings.map((f) => [f.id, f.rule, f.severity, f.confidence, f.status, f.file, String(f.line ?? 1), f.title, f.recommended_fix, f.baselineState ?? '']),
  ];
  return rows.map((row) => row.map(cell).join(',')).join('\r\n');
}

/** A few plain lines to paste into a chat or a ticket. */
export function renderSummary(r: AuditResult): string {
  const s = summarize(r);
  const open = r.findings.filter((f) => f.baselineState !== 'unchanged');
  return [
    `RachnaSutra: ${r.findings.length} finding(s) in ${r.filesScanned} file(s): ${SEVERITY_ORDER.map((x) => `${s.bySeverity[x]} ${x}`).join(', ')}.`,
    ...(r.findings.length > open.length ? [`${open.length} new, ${r.findings.length - open.length} already in the baseline.`] : []),
    ...open.slice(0, 5).map((f) => `- ${f.severity} ${f.rule} ${oneLine(f.file)}:${f.line ?? 1} ${f.title}`),
    ...(open.length > 5 ? [`- and ${open.length - 5} more`] : []),
    ...notices(r).map(oneLine),
    PARTIAL_NOTICE,
  ].join('\n');
}

/** First line of the pull request comment. The workflow finds its own comment by this line and edits it in place. */
export const STICKY_MARKER = '<!-- rachnasutra-sticky-comment -->';
const COMMENT_LIMIT = 3500;

/** Repository text must not turn into a link, a mention, an issue reference, HTML or a table break. */
const md = (s: string): string =>
  oneLine(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/[\\`*_~|[\]()!]/g, '\\$&').replace(/[@#]/g, '$&&#8203;');

/** One short pull request comment in plain words. The caller adds the link to the full report. */
export function renderPrComment(r: AuditResult): string {
  const s = summarize(r);
  const open = r.findings.filter((f) => f.baselineState !== 'unchanged');
  const files = `${r.filesScanned} file${r.filesScanned === 1 ? '' : 's'}`;
  const lines = [STICKY_MARKER, `## RachnaSutra AI: ${open.length ? `${open.length} problem${open.length === 1 ? '' : 's'} to look at` : 'no new problems'}`, ''];
  if (open.length) {
    lines.push('| Severity | Count |', '|---|---|', ...SEVERITY_ORDER.filter((x) => s.bySeverity[x]).map((x) => `| ${x} | ${s.bySeverity[x]} |`), '');
    lines.push('| Where | Problem |', '|---|---|', ...open.slice(0, 5).map((f) => `| \`${oneLine(f.file).replace(/`/g, "'")}:${f.line ?? 1}\` | ${md(f.title)} |`));
    if (open.length > 5) lines.push(`| | and ${open.length - 5} more in the full report |`);
    lines.push('');
  }
  lines.push(`Scanned ${files}.${r.findings.length > open.length ? ` ${r.findings.length - open.length} older problem(s) are accepted in the baseline.` : ''}`);
  for (const n of notices(r)) lines.push('', md(n));
  lines.push('', PARTIAL_NOTICE);
  const body = lines.join('\n');
  return body.length <= COMMENT_LIMIT ? body : `${body.slice(0, body.lastIndexOf('\n', COMMENT_LIMIT))}\n\n(Cut short. See the full report.)`;
}
