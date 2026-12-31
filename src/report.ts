import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { SEVERITY_ORDER } from './audit.js';
import { packageRoot } from './adapters.js';
import { ACR_BANNER, ACR_LEGAL, acrSummary, type AcrRow } from './acr.js';
import { redact } from './redact.js';
import { MAPPING_NOTE } from './wcag.js';
import { helpMarkdown } from './rule-help.js';
import { RULE_CATALOG } from './rules.js';
import type { CompareItem } from './compare-report.js';
import type { AuditResult, Finding, TokenInventory } from './types.js';

export const escHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Brand SVG from the package. Ids are prefixed so two marks on one page do not clash. */
function brandSvg(file: string, prefix: string): string {
  const raw = readFileSync(path.join(packageRoot(), 'assets', file), 'utf8').replace(/\s+/g, ' ').trim();
  return raw
    .replace(/\bid="t"/g, `id="${prefix}-title"`)
    .replace(/aria-labelledby="t"/g, `aria-labelledby="${prefix}-title"`)
    .replace(/\bid="mmk"/g, `id="${prefix}-mask"`)
    .replace(/url\(#mmk\)/g, `url(#${prefix}-mask)`);
}

const LOGO_COLOR = brandSvg('logo.svg', 'logo-color');
const LOGO_MONO = brandSvg('logo-mark-mono.svg', 'logo-mono');
const FAVICON_HREF = `data:image/svg+xml,${encodeURIComponent(readFileSync(path.join(packageRoot(), 'assets', 'favicon.svg'), 'utf8'))}`;

/** Escape text for a Markdown table cell or inline span. */
/** A relative URI: each path segment percent-encoded. A lone surrogate in a Windows name cannot be encoded as is. */
const fileUri = (file: string): string => file.split('/').map((s) => encodeURIComponent(s.replace(/\p{Surrogate}/gu, '\uFFFD'))).join('/');

const escMd = (s: string): string => s.replace(/(\\*)\|/g, '$1$1\\|').replace(/[\r\n]+/g, ' ').replace(/`/g, "'");

/** Text outside a code span: repository text must not become HTML or a remote image where the report is rendered. */
const mdText = (s: string): string => escMd(s).replace(/</g, '&lt;').replace(/!\[/g, '!\\[');

/** Said by every audit report. */
export const PARTIAL_NOTICE = 'Automated checks cover only a part of WCAG. Manual review is needed.';

/** Changes whenever a rule is added, removed or re-graded. */
export const RULE_SET = createHash('sha256').update(JSON.stringify(RULE_CATALOG)).digest('hex').slice(0, 8);

function aboutReport(r: AuditResult): string[] {
  const skipped = r.coverage.filter((c) => c.state === 'not-run').map((c) => c.category);
  const partial = r.coverage.filter((c) => c.state === 'partial').map((c) => c.category);
  return [
    `Tool: ${r.tool.name} ${r.tool.version}. Rule set: ${RULE_CATALOG.length} rules (${RULE_SET}). Date: ${r.generatedAt}.`,
    `Not checked: ${skipped.join(', ') || 'no whole area'}.`,
    `Checked only in part: ${partial.join(', ') || 'none'}.`,
    PARTIAL_NOTICE,
  ];
}

const LIGHT = 'color-scheme:light;--bg:#fbfaf8;--fg:#1d1b19;--muted:#5b564f;--card:#fff;--line:#d9d4cc;--accent:#8a3b12;--hit:#fbeee4;--crit:#8f1d1d;--high:#a1400b;--med:#7a5a00;--low:#245c3a;--info:#33506b';
const DARK = 'color-scheme:dark;--bg:#141210;--fg:#f2eee8;--muted:#b8b0a5;--card:#1d1a17;--line:#3a352f;--accent:#f0a070;--hit:#3a2a1f;--crit:#ff9a9a;--high:#ffb27a;--med:#f0d070;--low:#8fd6a8;--info:#9cc4e8';
const STATUSES = ['confirmed', 'review-required'];
const THEMES = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['mix', 'Mix']];

// Themes and filters are CSS only (:has). Search and copy use one inline script. The choice is not remembered after a reload.
const PAGE_CSS = `:root{${LIGHT}}
@media (prefers-color-scheme:dark){:root{${DARK}}}
:root:has(#t-light:checked),:root:has(#t-mix:checked){${LIGHT}}
:root:has(#t-dark:checked),:root:has(#t-mix:checked) .top{${DARK}}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main,.top>div{max-width:70rem;margin:0 auto;padding:0 1rem}main{padding-bottom:4rem}
.top{background:var(--bg);color:var(--fg);border-bottom:1px solid var(--line);padding:1.2rem 0 .8rem}
h1{font-size:1.75rem;margin:.2rem 0}h2{margin-top:2.2rem;font-size:1.25rem;border-bottom:1px solid var(--line);padding-bottom:.3rem}
fieldset{border:0;padding:0;margin:.6rem 0 0;display:flex;flex-wrap:wrap;gap:.4rem;align-items:center}legend{float:left;font-weight:600;margin-right:.4rem}
fieldset label{display:inline-flex;align-items:center;gap:.35rem;border:1px solid var(--line);background:var(--card);border-radius:2rem;padding:.25rem .75rem;cursor:pointer}
fieldset label:has(:checked){border-color:var(--accent)}input{accent-color:var(--accent)}
.muted{color:var(--muted)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(8rem,1fr));gap:.75rem}
.stat{background:var(--card);border:1px solid var(--line);border-radius:.6rem;padding:.7rem}.stat b{display:block;font-size:1.5rem}
.tablewrap{overflow-x:auto}table{border-collapse:collapse;width:100%;background:var(--card)}th,td{border:1px solid var(--line);padding:.45rem .6rem;text-align:left;vertical-align:top}
.tablewrap:focus-visible,button:focus-visible,summary:focus-visible,input[type=search]:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.search{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:.6rem 0}input[type=search]{flex:1;min-width:12rem;padding:.4rem .6rem;border:1px solid var(--line);border-radius:.4rem;background:var(--card);color:var(--fg)}
button.copy{border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:.4rem;padding:.15rem .5rem;cursor:pointer}
details.filegroup,details.tablebox{margin:.8rem 0}details.card>summary{cursor:pointer}
.f th{white-space:nowrap}.sev{font-weight:600}.sev-critical{color:var(--crit)}.sev-high{color:var(--high)}.sev-medium{color:var(--med)}.sev-low{color:var(--low)}.sev-info{color:var(--info)}
.card{background:var(--card);border:1px solid var(--line);border-radius:.6rem;padding:.8rem 1rem;margin:.8rem 0}.card h3{margin:.1rem 0 .4rem;font-size:1.05rem}
.note{background:var(--card);border:1px solid var(--line);border-radius:.6rem;padding:.8rem 1rem}
.ctx{border:1px solid var(--line);border-radius:.4rem;padding:.3rem 0;white-space:normal}.ctx>span{display:flex;gap:.8rem;padding:0 .6rem;white-space:pre-wrap}.ctx i{font-style:normal;color:var(--muted);min-width:3ch;text-align:right}.ctx>.hit{background:var(--hit);font-weight:600}
.brandline{display:flex;align-items:center;gap:.75rem}.brandline svg{width:2rem;height:2rem;display:block}.logo-mono{display:none}
dt{font-weight:600;margin-top:.5rem}dd{margin:0}code,pre{font-family:ui-monospace,Consolas,monospace;font-size:.88em;white-space:pre-wrap;overflow-wrap:anywhere}pre{margin:.2rem 0}
a{color:var(--accent)}a:focus-visible,input:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
${[...SEVERITY_ORDER.map((s) => `s-${s}`), ...STATUSES.map((s) => `st-${s}`)].map((c) => `body:has(#f-${c}:not(:checked)) .f.${c}{display:none}`).join('\n')}
@media print{:root,:root .top{${LIGHT.replace(/;|$/g, '!important$&')}}
.logo-color{display:none!important}.logo-mono{display:block!important}
fieldset,.filter-note,.search,button.copy{display:none}tr.f.f{display:table-row!important}details.f.f,article.f.f{display:block!important}
details>*{display:block!important}details.card>summary,details.filegroup>summary,details.tablebox>summary{display:list-item!important}
body{font-size:11pt}main,.top>div{max-width:none}.card,tr,.ctx{break-inside:avoid}h2,h3{break-after:avoid}.ctx>.hit{print-color-adjust:exact}}`;

function page(title: string, body: string, script = ''): string {
  const themes = THEMES.map(([id, label]) => `<label><input type="radio" name="theme" id="t-${id}"${id === 'auto' ? ' checked' : ''}> ${label}</label>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)}</title>
<link rel="icon" href="${FAVICON_HREF}">
<style>
${PAGE_CSS}
</style>
</head>
<body>
<header class="top"><div>
<div class="brandline"><span class="logo-color">${LOGO_COLOR}</span><span class="logo-mono">${LOGO_MONO}</span><h1>${escHtml(title)}</h1></div>
<fieldset><legend>Theme</legend>${themes}</fieldset>
</div></header>
<main>
${body}
</main>
${script ? `<script>${script}</script>` : ''}
</body>
</html>
`;
}

/** Inline only. Search and copy stay on this file. No network. */
const REPORT_JS = `(function(){var q=document.getElementById("q");function apply(){var s=(q&&q.value||"").toLowerCase();document.querySelectorAll("[data-find]").forEach(function(el){var hay=(el.getAttribute("data-find")||"").toLowerCase();el.hidden=Boolean(s)&&hay.indexOf(s)<0;});}if(q)q.addEventListener("input",apply);document.querySelectorAll("[data-copy]").forEach(function(btn){btn.addEventListener("click",function(ev){ev.preventDefault();ev.stopPropagation();var t=btn.getAttribute("data-copy")||"";if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t);else{var i=document.createElement("textarea");i.value=t;document.body.appendChild(i);i.select();document.execCommand("copy");i.remove();}});});})();`;

function contextBlock(e: Finding['evidence'][number]): string {
  if (!e.context) return e.excerpt ? ` <pre>${escHtml(e.excerpt)}</pre>` : '';
  const { start, lines } = e.context;
  return ` <code class="ctx" style="display:block">${lines.map((l, i) => `<span${start + i === e.line ? ' class="hit"' : ''}><i>${start + i}</i>${escHtml(l) || ' '}</span>`).join('')}</code>`;
}

/** Checkboxes that hide rows and cards. Only values present in this report get one. */
function filterBar(findings: Finding[]): string {
  const group = (legend: string, prefix: string, values: string[]): string =>
    `<fieldset><legend>${legend}</legend>${values.map((v) => `<label><input type="checkbox" id="f-${prefix}-${v}" checked> ${v} (${findings.filter((f) => (prefix === 's' ? f.severity : f.status) === v).length})</label>`).join('')}</fieldset>`;
  return `${group('Severity', 's', SEVERITY_ORDER.filter((s) => findings.some((f) => f.severity === s)))}
${group('Status', 'st', STATUSES.filter((s) => findings.some((f) => f.status === s)))}
<p class="muted filter-note">Filters hide findings in the table and details on this page. Counts and printouts include everything.</p>`;
}

const HOW_TO_READ_MD = [
  '## How to read this',
  '',
  '- **Confirmed** means the tool saw this in the file. Fix it.',
  '- **Review required** means a person should check. It may be fine.',
  '- Start with **Fix these first**. The list after that is everything else.',
  '- This is a static review. It is not a WCAG certificate and it has no quality score.',
  '',
];

const HOW_TO_READ_HTML = `<h2>How to read this</h2>
<ul>
<li><strong>Confirmed</strong> means the tool saw this in the file. Fix it.</li>
<li><strong>Review required</strong> means a person should check. It may be fine.</li>
<li>Start with <strong>Fix these first</strong>. The table lists every finding.</li>
<li>This is a static review. It is not a WCAG certificate and it has no quality score.</li>
</ul>`;

const loc = (f: Finding): string => `${f.file}${f.line ? `:${f.line}${f.column ? `:${f.column}` : ''}` : ''}`;
const effortLabel = (sev: string): string => (sev === 'low' || sev === 'info' ? 'S (under an hour)' : 'S-M (up to a few hours)');

export function summarize(r: AuditResult): { bySeverity: Record<string, number>; byCategory: Record<string, number>; confirmed: number; reviewRequired: number } {
  const bySeverity: Record<string, number> = Object.fromEntries(SEVERITY_ORDER.map((s) => [s, 0]));
  const byCategory: Record<string, number> = {};
  for (const f of r.findings) {
    bySeverity[f.severity]++;
    byCategory[f.category] = (byCategory[f.category] ?? 0) + 1;
  }
  return {
    bySeverity,
    byCategory,
    confirmed: r.findings.filter((f) => f.status === 'confirmed').length,
    reviewRequired: r.findings.filter((f) => f.status === 'review-required').length,
  };
}


/** The few findings worth doing first: confirmed ones, already sorted most severe first. */
const topFixes = (r: AuditResult): Finding[] => r.findings.filter((f) => f.status === 'confirmed').slice(0, 5);

export function renderJson(r: AuditResult): string {
  return JSON.stringify({ ...r, summary: summarize(r) }, null, 2);
}

export function renderMarkdown(r: AuditResult): string {
  const s = summarize(r);
  const lines: string[] = [];
  lines.push('# RachnaSutra AI - UI/UX audit report', '');
  lines.push(`- Generated: ${r.generatedAt}`);
  lines.push(`- Mode: ${r.mode} (read-only, no network, no model)`);
  lines.push(`- Root: \`${escMd(r.root)}\``);
  lines.push(`- Files scanned: ${r.filesScanned} (${Object.entries(r.fileTypes).map(([k, v]) => `${k}: ${v}`).join(', ') || 'none'})`);
  lines.push(`- Tool: ${r.tool.name} ${r.tool.version}`, '');
  lines.push('## Executive summary', '');
  lines.push(`${r.findings.length} finding(s): ${SEVERITY_ORDER.map((k) => `${s.bySeverity[k]} ${k}`).join(', ')}.`);
  lines.push(`${s.confirmed} confirmed by deterministic pattern or measurement; ${s.reviewRequired} need human or runtime review.`, '');
  lines.push('This is a static review. It does not certify WCAG conformance and gives no quality score, because large areas were not evaluated (see Coverage).', '');
  lines.push(...HOW_TO_READ_MD);
  lines.push('## Fix these first', '');
  const first = topFixes(r);
  if (!first.length) lines.push('No confirmed findings. Review the items marked review-required, and complete the manual tests listed under Limitations.', '');
  first.forEach((f, i) => lines.push(`${i + 1}. **${mdText(f.title)}** at \`${escMd(loc(f))}\`. ${mdText(f.recommended_fix)}`));
  if (first.length) lines.push('');
  lines.push('## Coverage', '', '| Area | State | Detail |', '|---|---|---|');
  for (const c of r.coverage) lines.push(`| ${mdText(c.category)} | ${c.state} | ${mdText(c.detail)} |`);
  lines.push('', '## Findings', '');
  if (!r.findings.length) lines.push('No findings from the static rules. This does not mean the UI is accessible or well designed.', '');
  for (const f of r.findings) {
    lines.push(`### ${f.id} - ${mdText(f.title)}`, '');
    lines.push(`- Rule: ${f.rule} | Category: ${f.category} | Severity: **${f.severity}** | Confidence: ${f.confidence} | Status: ${f.status}`);
    if (f.criterion) lines.push(`- Criterion: ${mdText(f.criterion)}`);
    lines.push(`- Location: \`${escMd(loc(f))}\``);
    for (const e of f.evidence) if (e.excerpt) lines.push(`- Evidence: \`${escMd(e.excerpt)}\``);
    lines.push(`- User impact: ${mdText(f.user_impact)}`);
    lines.push(`- Fix: ${mdText(f.recommended_fix)}`);
    lines.push(`- Verify: ${mdText(f.verification)}`);
    lines.push(`- Limitations: ${mdText(f.limitations)}`, '');
  }
  lines.push('## Design token inventory', '');
  lines.push(`CSS custom properties: ${r.tokens.cssVariables}. Literal colour share: ${Math.round(r.tokens.hardcodedColorRatio * 100)}%.`, '');
  lines.push('## Limitations', '', ...r.limitations.map((l) => `- ${l}`), '');
  lines.push('## About this report', '', ...aboutReport(r).map((l) => `- ${mdText(l)}`), '');
  return redact(lines.join('\n'));
}

const findHay = (f: Finding): string => `${f.file} ${f.rule} ${f.title} ${f.id} ${loc(f)}`;

function findingCard(f: Finding): string {
  return `<details class="card f s-${f.severity} st-${f.status}" data-find="${escHtml(findHay(f))}">
<summary><span id="h-${escHtml(f.id)}">${escHtml(f.id)} &mdash; ${escHtml(f.title)}</span> <code>${escHtml(loc(f))}</code></summary>
<p><button type="button" class="copy" data-copy="${escHtml(loc(f))}">Copy ${escHtml(loc(f))}</button></p>
<dl>
<dt>Severity / confidence / status</dt><dd>${f.severity} / ${f.confidence} / ${f.status}</dd>
${f.criterion ? `<dt>Criterion</dt><dd>${escHtml(f.criterion)}</dd>` : ''}
<dt>Evidence</dt><dd>${f.evidence.map((e) => `<code>${escHtml(e.path)}${e.line ? `:${e.line}${e.column ? `:${e.column}` : ''}` : ''}</code>${contextBlock(e)}`).join('')}</dd>
<dt>User impact</dt><dd>${escHtml(f.user_impact)}</dd>
<dt>Recommended fix</dt><dd>${escHtml(f.recommended_fix)}</dd>
<dt>Verification</dt><dd>${escHtml(f.verification)}</dd>
<dt>Limitations</dt><dd>${escHtml(f.limitations)}</dd>
</dl></details>`;
}

function groupedFindings(findings: Finding[]): string {
  const byFile = new Map<string, Finding[]>();
  for (const f of findings) byFile.set(f.file, [...(byFile.get(f.file) ?? []), f]);
  return [...byFile].map(([file, list]) => `<details class="filegroup" open data-find="${escHtml(file)}">
<summary>${escHtml(file)} (${list.length})</summary>
${list.map(findingCard).join('\n')}
</details>`).join('\n');
}

export function renderHtml(r: AuditResult): string {
  const s = summarize(r);
  const rows = r.findings
    .map((f) => `<tr id="${escHtml(f.id)}" class="f s-${f.severity} st-${f.status}" data-find="${escHtml(findHay(f))}"><th scope="row"><a href="#h-${escHtml(f.id)}">${escHtml(f.id)}</a></th><td><span class="sev sev-${f.severity}">${f.severity}</span></td><td>${escHtml(f.rule)}</td><td>${escHtml(f.title)}</td><td><code>${escHtml(loc(f))}</code></td><td>${f.status}</td></tr>`)
    .join('\n');
  const cov = r.coverage.map((c) => `<tr><th scope="row">${escHtml(c.category)}</th><td>${c.state}</td><td>${escHtml(c.detail)}</td></tr>`).join('\n');
  return redact(page('RachnaSutra AI audit report', `<p class="muted">Static mode &middot; read-only &middot; ${escHtml(r.generatedAt)} &middot; ${escHtml(r.tool.name)} ${escHtml(r.tool.version)}</p>
<h2>Summary</h2>
<div class="grid" role="list">
${SEVERITY_ORDER.map((k) => `<div class="stat" role="listitem"><b>${s.bySeverity[k]}</b>${k}</div>`).join('\n')}
<div class="stat" role="listitem"><b>${s.confirmed}</b>confirmed</div>
<div class="stat" role="listitem"><b>${s.reviewRequired}</b>review required</div>
</div>
<p>${r.findings.length} finding(s) across ${r.filesScanned} scanned file(s). This static review does not certify WCAG conformance and gives no quality score because large areas were not evaluated.</p>
<p>It did not run a screen reader. It did not judge whether the words are good. It did not open a browser unless you asked for browser mode. This is not a conformance claim and it is not a score.</p>
<h2>Fix these first</h2>
${topFixes(r).length ? `<ol id="fix-first">${topFixes(r).map((f) => `<li><strong>${escHtml(f.title)}</strong> at <code>${escHtml(loc(f))}</code>. ${escHtml(f.recommended_fix)}</li>`).join('')}</ol>` : '<p>No confirmed findings. Review the items marked review-required and complete the manual tests listed under Limitations.</p>'}
<h2>Findings</h2>
${r.findings.length ? `<div class="search"><label for="q">Search findings</label><input id="q" type="search" autocomplete="off" placeholder="File, rule or text"></div>
<noscript><p class="muted">Search and copy need script. Every finding is still listed below.</p></noscript>
${filterBar(r.findings)}
${groupedFindings(r.findings)}
<details class="tablebox"><summary>All findings table</summary>
<div class="tablewrap" tabindex="0"><table><caption class="muted">All findings, most severe first</caption><thead><tr><th scope="col">ID</th><th scope="col">Severity</th><th scope="col">Rule</th><th scope="col">Title</th><th scope="col">Location</th><th scope="col">Status</th></tr></thead><tbody>
${rows}
</tbody></table></div></details>` : '<p>No findings from the static rules. This does not mean the UI is accessible or well designed.</p>'}
<h2>Coverage</h2>
<div class="tablewrap" tabindex="0"><table><caption class="muted">What was and was not evaluated</caption><thead><tr><th scope="col">Area</th><th scope="col">State</th><th scope="col">Detail</th></tr></thead><tbody>
${cov}
</tbody></table></div>
<h2>What this audit did NOT check</h2>
<p>It did not run a screen reader. It did not judge whether the words are good. It did not open a browser unless you asked for browser mode. Skipped files and timed-out files are listed when that happened. This is not a conformance claim and it is not a score.</p>
<details><summary>How to read this</summary>
${HOW_TO_READ_HTML.replace('<h2>How to read this</h2>', '')}
</details>
<h2>Limitations</h2>
<ul>${r.limitations.map((l) => `<li>${escHtml(l)}</li>`).join('')}</ul>
<footer><h2>About this report</h2>
<ul>${aboutReport(r).map((l) => `<li>${escHtml(l)}</li>`).join('')}</ul></footer>`, REPORT_JS));
}

export interface VerifyView {
  baselineTotal: number;
  currentTotal: number;
  resolved: Finding[];
  remaining: Finding[];
  introduced: Finding[];
  notRechecked?: number;
}

function findingBullet(f: Finding): string {
  return `- ${f.id} [${f.severity}/${f.status}] ${f.rule} \`${escMd(loc(f))}\` - ${mdText(f.title)}`;
}

function findingItem(f: Finding): string {
  return `<li><a href="#${escHtml(f.id)}">${escHtml(f.id)}</a> <span class="sev sev-${f.severity}">${f.severity}</span> ${escHtml(f.status)} ${escHtml(f.rule)} <code>${escHtml(loc(f))}</code> — ${escHtml(f.title)}</li>`;
}

export function renderFixPlanMarkdown(findings: Finding[]): string {
  const order = [...findings].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
  const lines = [
    '# RachnaSutra AI - fix plan',
    '',
    'Proposal only. No source files were changed.',
    '',
    'Work top to bottom. **Confirmed** items are safe to act on. **Review required** items need a person to look first. After the edits, run `rachnasutra verify --report <baseline.json>`.',
    '',
    '## Steps',
    '',
  ];
  if (!order.length) lines.push('No findings in the baseline report.', '');
  order.forEach((f, i) => {
    lines.push(`### ${i + 1}. ${mdText(f.title)}`, '');
    lines.push(`- ID: ${f.id} | Severity: **${f.severity}** | Status: ${f.status} | Effort: ${effortLabel(f.severity)}`);
    lines.push(`- Location: \`${escMd(loc(f))}\``);
    lines.push(`- Fix: ${mdText(f.recommended_fix)}`);
    lines.push(`- Check: ${mdText(f.verification)}`, '');
  });
  lines.push('Effort labels are rough assumptions, not estimates from your codebase.', '');
  return redact(lines.join('\n'));
}

export function renderFixPlanHtml(findings: Finding[]): string {
  const order = [...findings].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
  const cards = order.map((f, i) => `<article class="card" id="${escHtml(f.id)}">
<h3>${i + 1}. ${escHtml(f.title)}</h3>
<p><span class="sev sev-${f.severity}">${f.severity}</span> · ${f.status} · ${escHtml(f.id)} · effort ${escHtml(effortLabel(f.severity))}</p>
<p>Location: <code>${escHtml(loc(f))}</code></p>
<p><strong>Fix.</strong> ${escHtml(f.recommended_fix)}</p>
<p><strong>Check.</strong> ${escHtml(f.verification)}</p>
</article>`).join('\n');
  return redact(page('RachnaSutra AI fix plan', `<p class="note">Proposal only. No source files were changed. Work top to bottom. <strong>Confirmed</strong> items are safe to act on. <strong>Review required</strong> items need a person to look first.</p>
<h2>Steps</h2>
${order.length ? cards : '<p>No findings in the baseline report.</p>'}
<p class="muted">Effort labels are rough assumptions, not estimates from your codebase. After the edits, run <code>rachnasutra verify --report &lt;baseline.json&gt;</code>.</p>`));
}

function evidenceHtml(items: AcrRow['evidence']): string {
  if (!items.length) return '-';
  return items.map((item) => item.href ? `<a href="${escHtml(item.href)}">${escHtml(item.label)}</a>` : escHtml(item.label)).join('<br>');
}

export function renderAcrHtml(rows: AcrRow[], r: AuditResult): string {
  const body = rows.map((x) => `<tr><th scope="row">${escHtml(`${x.num} ${x.name}`)}</th><td>${x.level}</td><td>${x.status}</td><td>${escHtml(x.remarks)}</td><td>${evidenceHtml(x.evidence)}</td><td>${escHtml(x.signedBy ?? '-')}</td></tr>`).join('\n');
  return redact(page('Accessibility Conformance Report (draft)', `<p class="note"><strong>${escHtml(ACR_BANNER)}</strong></p>
<p>${escHtml(ACR_LEGAL)}</p>
<p class="muted">WCAG 2.2 level A and AA. ${escHtml(r.generatedAt)}. ${escHtml(r.tool.name)} ${escHtml(r.tool.version)}, static source checks only.${r.truncated ? ' The scan stopped at a limit. Some files were not checked.' : ''}</p>
<p>Summary: ${acrSummary(rows)}.</p>
<div class="tablewrap" tabindex="0"><table><thead><tr><th>Criterion</th><th>Level</th><th>Status</th><th>Remarks</th><th>Evidence</th><th>Signed off</th></tr></thead><tbody>
${body}
</tbody></table></div>
<p class="muted">${MAPPING_NOTE}</p>`));
}

export function renderVerifyMarkdown(c: VerifyView): string {
  const block = (title: string, items: Finding[]): string[] => [ `## ${title}`, '', ...(items.length ? items.map(findingBullet) : ['None.']), '' ];
  return redact([
    '# RachnaSutra AI - fix verification',
    '',
    `Baseline: ${c.baselineTotal} finding(s). Now: ${c.currentTotal}.`,
    '',
    `- Resolved: ${c.resolved.length}`,
    `- Still open: ${c.remaining.length}`,
    `- New findings: ${c.introduced.length}`,
    ...(c.notRechecked ? [`- Browser findings not re-checked: ${c.notRechecked}`] : []),
    '',
    c.introduced.length
      ? 'New findings appeared. Treat this as a regression and review them before shipping.'
      : 'No new findings. Static rules did not see a regression.',
    '',
    ...block('Resolved', c.resolved),
    ...block('Still open', c.remaining),
    ...block('New findings', c.introduced),
    'This is a static re-check only. Keyboard, screen-reader and visual checks are still needed.',
    '',
  ].join('\n'));
}

export function renderVerifyHtml(c: VerifyView): string {
  const section = (title: string, items: Finding[]): string => `<h2>${title}</h2>${items.length ? `<ul>${items.map(findingItem).join('')}</ul>` : '<p>None.</p>'}`;
  return redact(page('RachnaSutra AI fix verification', `<div class="grid" role="list">
<div class="stat" role="listitem"><b>${c.baselineTotal}</b>baseline</div>
<div class="stat" role="listitem"><b>${c.currentTotal}</b>now</div>
<div class="stat" role="listitem"><b>${c.resolved.length}</b>resolved</div>
<div class="stat" role="listitem"><b>${c.remaining.length}</b>still open</div>
<div class="stat" role="listitem"><b>${c.introduced.length}</b>new</div>
</div>
${c.notRechecked ? `<p class="muted">Browser findings not re-checked: ${c.notRechecked}.</p>` : ''}
<p class="note">${c.introduced.length ? 'New findings appeared. Treat this as a regression and review them before shipping.' : 'No new findings. Static rules did not see a regression.'}</p>
${section('Resolved', c.resolved)}
${section('Still open', c.remaining)}
${section('New findings', c.introduced)}
<p class="muted">This is a static re-check only. Keyboard, screen-reader and visual checks are still needed.</p>`));
}

function countTable(title: string, rows: { value: string; count: number }[]): string {
  if (!rows.length) return `## ${title}\n\nNone found.\n`;
  return `## ${title}\n\n| Value | Count |\n|---|---:|\n${rows.map((row) => `| \`${escMd(row.value)}\` | ${row.count} |`).join('\n')}\n`;
}

export function renderTokensMarkdown(t: TokenInventory): string {
  return redact([
    '# RachnaSutra AI - design token inventory',
    '',
    'What the styles use most often. Use this to decide what to turn into shared tokens.',
    '',
    `- CSS custom properties: ${t.cssVariables}`,
    `- Literal colour share (colours written as values, not \`var()\`): ${Math.round(t.hardcodedColorRatio * 100)}%`,
    '',
    'A high literal-colour share means colours are copied as raw values instead of tokens.',
    '',
    countTable('Colours', t.colors),
    countTable('Font sizes', t.fontSizes),
    countTable('Spacing', t.spacing),
    countTable('Radii', t.radii),
  ].join('\n'));
}

export function renderTokensHtml(t: TokenInventory): string {
  const table = (title: string, rows: { value: string; count: number }[]): string => {
    if (!rows.length) return `<h2>${escHtml(title)}</h2><p>None found.</p>`;
    return `<h2>${escHtml(title)}</h2><div class="tablewrap"><table><thead><tr><th scope="col">Value</th><th scope="col">Count</th></tr></thead><tbody>${rows.map((row) => `<tr><td><code>${escHtml(row.value)}</code></td><td>${row.count}</td></tr>`).join('')}</tbody></table></div>`;
  };
  return redact(page('RachnaSutra AI design token inventory', `<p>What the styles use most often. Use this to decide what to turn into shared tokens.</p>
<div class="grid" role="list">
<div class="stat" role="listitem"><b>${t.cssVariables}</b>CSS custom properties</div>
<div class="stat" role="listitem"><b>${Math.round(t.hardcodedColorRatio * 100)}%</b>literal colours</div>
</div>
<p class="note">A high literal-colour share means colours are copied as raw values instead of tokens.</p>
${table('Colours', t.colors)}
${table('Font sizes', t.fontSizes)}
${table('Spacing', t.spacing)}
${table('Radii', t.radii)}`));
}

/** Link to the rule's section on the docs site. The id matches the heading slug that scripts/build-docs.mjs makes. */
export const ruleHelpUri = (id: string, title: string): string =>
  `https://shahvatsalofficial.github.io/rachnasutra/06-audit-rules-reference.html#${`${id} ${title}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** Code Scanning shows `tags` next to the rule: the category, plus one `wcag<number>` tag per success criterion. */
export const ruleTags = (category: string, criterion?: string): string[] => {
  const wcag = [...new Set([...(criterion ?? '').matchAll(/\b(\d\.\d\.\d{1,2})\b/g)].map((m) => m[1].replace(/\./g, '')))];
  return [category, ...(wcag.length ? ['wcag', ...wcag.map((n) => `wcag${n}`)] : [])];
};

export function renderSarif(r: AuditResult): unknown {
  const notices = r.limitations.filter((l) => l.startsWith('Partial scan:') || l.startsWith('Not listed:'));
  const level = (s: string): string => (s === 'critical' || s === 'high' ? 'error' : s === 'medium' ? 'warning' : 'note');
  const used = new Set([...r.findings, ...(r.suppressed ?? [])].map((f) => f.rule));
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      properties: { ruleSet: RULE_SET, notice: PARTIAL_NOTICE },
      ...(notices.length ? { invocations: [{ executionSuccessful: true, toolExecutionNotifications: notices.map((text) => ({ level: 'warning', message: { text } })) }] } : {}),
      tool: {
        driver: {
          name: 'RachnaSutra AI',
          version: r.tool.version,
          informationUri: 'https://github.com/shahvatsalofficial/rachnasutra',
          rules: RULE_CATALOG.filter((x) => used.has(x.id)).map((x) => ({
            id: x.id,
            name: x.title.replace(/[^A-Za-z0-9]+/g, ' ').trim().split(' ').map((w) => w[0].toUpperCase() + w.slice(1)).join(''),
            shortDescription: { text: x.title },
            helpUri: ruleHelpUri(x.id, x.title),
            help: { text: helpMarkdown(x.id).replace(/\*\*/g, ''), markdown: helpMarkdown(x.id) },
            properties: { category: x.category, criterion: x.criterion, tags: ruleTags(x.category, x.criterion) },
          })),
        },
      },
      results: [...r.findings, ...(r.suppressed ?? [])].map((f: Finding) => ({
        ...(r.suppressed?.includes(f) ? { suppressions: [{ kind: 'inSource', ...(f.suppressedReason ? { justification: f.suppressedReason } : {}) }] } : {}),
        ruleId: f.rule,
        level: level(f.severity),
        message: { text: `${f.title}. Fix: ${f.recommended_fix}` },
        partialFingerprints: { rachnasutra: f.fingerprint },
        ...(f.baselineState ? { baselineState: f.baselineState } : {}),
        locations: [{ physicalLocation: { artifactLocation: { uri: fileUri(f.file) }, region: { startLine: f.line ?? 1, ...(f.column ? { startColumn: f.column } : {}), ...(f.endLine ? { endLine: f.endLine } : {}), ...(f.endColumn ? { endColumn: f.endColumn } : {}) } } }],
        properties: { confidence: f.confidence, status: f.status, id: f.id },
      })),
    }],
  };
}

export interface HistoryRow {
  file: string;
  generatedAt: string;
  total: number;
  high: number;
  byRule: { rule: string; count: number }[];
}

/** Counts only. This is not a rendered visual diff. */
export function renderHistoryMarkdown(rows: HistoryRow[]): string {
  const rules = [...new Set(rows.flatMap((r) => r.byRule.map((c) => c.rule)))].sort();
  const lines = [
    '# Audit history',
    '',
    'Each row is one saved JSON report. Counts are findings in that file. This is not a browser or screenshot comparison.',
    '',
    '| Report | Generated | Findings | High or critical |',
    '|---|---|---|---|',
    ...rows.map((r) => `| ${mdText(r.file)} | ${r.generatedAt} | ${r.total} | ${r.high} |`),
    '',
  ];
  if (rows.length >= 2) {
    const a = rows[rows.length - 2];
    const b = rows[rows.length - 1];
    lines.push(`Latest change: ${a.file} had ${a.total} findings, ${b.file} has ${b.total}.`, '');
  }
  if (rules.length) {
    lines.push('## Count by rule', '', '| Rule | ' + rows.map((r) => mdText(r.file)).join(' | ') + ' |', '|---|' + rows.map(() => '---').join('|') + '|');
    for (const rule of rules) {
      lines.push(`| ${mdText(rule)} | ${rows.map((r) => r.byRule.find((c) => c.rule === rule)?.count ?? 0).join(' | ')} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

export function historyBadge(rows: HistoryRow[]): { schemaVersion: 1; findings: number; high: number; trend: 'up' | 'down' | 'flat' } {
  const last = rows[rows.length - 1];
  const prev = rows.length >= 2 ? rows[rows.length - 2].total : last.total;
  const trend = last.total > prev ? 'up' : last.total < prev ? 'down' : 'flat';
  return { schemaVersion: 1, findings: last.total, high: last.high, trend };
}

export function renderHistorySummary(rows: HistoryRow[]): string {
  const last = rows[rows.length - 1];
  const prev = rows.length >= 2 ? rows[rows.length - 2] : undefined;
  const top = [...last.byRule].sort((a, b) => b.count - a.count || a.rule.localeCompare(b.rule)).slice(0, 5);
  return [
    '# Executive summary',
    '',
    `Latest report ${last.file} has ${last.total} findings, ${last.high} high or critical.`,
    prev ? `Previous report ${prev.file} had ${prev.total}.` : 'Only one report is saved, so there is no trend yet.',
    '',
    'Top rules in the latest report:',
    '',
    ...(top.length ? top.map((r) => `- ${r.rule}: ${r.count}`) : ['- none']),
    '',
  ].join('\n');
}

export function renderHistoryHtml(rows: HistoryRow[]): string {
  const body = rows.map((r) => `<tr><td>${escHtml(r.file)}</td><td>${escHtml(r.generatedAt)}</td><td>${r.total}</td><td>${r.high}</td></tr>`).join('');
  const rules = [...new Set(rows.flatMap((r) => r.byRule.map((c) => c.rule)))].sort();
  const max = Math.max(1, ...rows.flatMap((r) => r.byRule.map((c) => c.count)));
  const bars = rules.map((rule) => {
    const cells = rows.map((r) => {
      const n = r.byRule.find((c) => c.rule === rule)?.count ?? 0;
      return `<td>${n}</td><td><span style="display:inline-block;height:.7rem;width:${Math.round((n / max) * 100)}%;background:var(--accent)" title="${n}"></span></td>`;
    }).join('');
    return `<tr><th scope="row">${escHtml(rule)}</th>${cells}</tr>`;
  }).join('');
  const chart = rules.length ? `<h2>Count by rule</h2><table><thead><tr><th>Rule</th>${rows.map((r) => `<th colspan="2">${escHtml(r.file)}</th>`).join('')}</tr></thead><tbody>${bars}</tbody></table>` : '';
  return page('Audit history', `<p>Saved JSON reports only. No browser and no screenshot.</p><table><thead><tr><th>Report</th><th>Generated</th><th>Findings</th><th>High or critical</th></tr></thead><tbody>${body}</tbody></table>${chart}`);
}

export function renderCompareHtml(beforeName: string, afterName: string, items: CompareItem[], hash: string): string {
  const count = (k: CompareItem['kind']): number => items.filter((i) => i.kind === k).length;
  const rows = items.map((i) => `<tr><td>${escHtml(i.kind)}</td><td>${escHtml(i.rule)}</td><td>${escHtml(i.severity)}</td><td>${escHtml(i.file)}${i.line ? `:${i.line}` : ''}</td><td>${escHtml(i.title)}</td></tr>`).join('');
  return page('Audit comparison', `<p>Before ${escHtml(beforeName)}. After ${escHtml(afterName)}. Resolved ${count('resolved')}. New ${count('new')}. Remaining ${count('remaining')}.</p><p>This is not a conformance claim. Print uses the one-colour logo.</p><div class="tablewrap"><table><thead><tr><th>Change</th><th>Rule</th><th>Severity</th><th>Location</th><th>Title</th></tr></thead><tbody>${rows}</tbody></table></div><p>Content hash: <code>${escHtml(hash)}</code></p>`);
}
