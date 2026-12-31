import { createHash } from 'node:crypto';
import { promises as fs, readFileSync } from 'node:fs';
import path from 'node:path';
import { packageRoot } from './adapters.js';
import { redact } from './redact.js';
import { blankComments, blankInertTemplates, indentedToCss, jsonErrorOffset, lineColumn, looksLikeJsx, spanAt, stripMdxCode } from './syntax.js';
import { exists, readText, walk, clearTextCache } from './fsutil.js';
import { checkI18n, I18N_META } from './i18n-check.js';
import { normalizeFramework } from './frameworks.js';
import { OPT_IN_RULES, designQualityOn } from './design-quality.js';
import { PRESETS, resolveConfig } from './presets.js';
import { CODE_EXT, MARKUP_EXT, RULE_CATALOG, STYLE_EXT, runRules, type Directive, type Doc, type RawHit } from './rules.js';
import { inspectTokens } from './tokens.js';
import type { AuditConfig, AuditResult, Corpus, CoverageEntry, Finding, Severity, SourceFile } from './types.js';

export const SEVERITY_ORDER: Severity[] = ['critical', 'high', 'medium', 'low', 'info'];

const JS_EXT = new Set(['.js', '.mjs', '.cjs']);
const SERVER_TAG_EXT = new Set(['.php', '.erb', '.ejs', '.cshtml']);

const CSS_IN_JS = /\b(?:styled(?:\.[A-Za-z0-9]+|\([^()]*\))(?:\.attrs\((?:[^()]|\([^()]{0,500}\)){0,2000}\))?|css|createGlobalStyle|injectGlobal|keyframes)(?:<(?:[^`<>]|<[^`<>]*>)*>)?`/g;

/** Index of the closing backtick of a template starting at `from`, plus the `${...}` ranges inside it. */
function scanTemplate(text: string, from: number, nested = 0): { end: number; holes: [number, number][] } {
  const holes: [number, number][] = [];
  for (let i = from; i < text.length; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === '`') return { end: i, holes };
    else if (text[i] === '$' && text[i + 1] === '{') {
      // shortcut: braces inside quoted strings in an interpolation are counted too; parse JS if that ever matters
      const open = i;
      let depth = 0;
      for (i += 1; i < text.length; i++) {
        if (text[i] === '`') {
          // a hostile file can nest templates thousands deep, or leave one open
          const inner = nested < 50 ? scanTemplate(text, i + 1, nested + 1).end : -1;
          if (inner < 0) return { end: -1, holes };
          i = inner;
        } else if (text[i] === '{') depth++;
        else if (text[i] === '}' && --depth === 0) break;
      }
      holes.push([open, i + 1]);
    }
  }
  return { end: -1, holes };
}

/**
 * Pull CSS out of styled-components, emotion and the css`` helper. The result has the same length and line
 * breaks as the source, with everything that is not CSS blanked, so findings point at the true line.
 * Object styles and other CSS-in-JS shapes are left alone.
 */
export function extractCssInJs(text: string): string {
  let out: string[] | undefined;
  for (const m of text.matchAll(CSS_IN_JS)) {
    const start = m.index + m[0].length;
    const { end, holes } = scanTemplate(text, start);
    if (end < 0 || !text.slice(start, end).trim()) continue;
    out ??= text.replace(/[^\r\n]/g, ' ').split('');
    for (let i = start; i < end; i++) out[i] = text[i];
    for (const [a, b] of holes) for (let i = a; i < b; i++) if (text[i] !== '\n' && text[i] !== '\r') out[i] = 'X';
    if (m[0].startsWith('keyframes')) {
      // "keyframes`" and "@keyframes" are both ten characters, so the motion rules see an ordinary at-rule
      for (let i = 0; i < 10; i++) out[m.index + i] = '@keyframes'[i];
      continue;
    }
    const own = out.slice(start, end).join('');
    if (!own.includes('{')) {
      // flat declarations need a selector: it goes into the blanked characters before and after the body
      out[start - 2] = 'x';
      out[start - 1] = '{';
      out[end] = '}';
    }
  }
  return out ? out.join('') : '';
}
export const CONFIG_FILE = 'rachnasutra.config.json';

let version: string | undefined;

/** package.json is the only place the version is written. */
export function toolVersion(): string {
  version ??= (JSON.parse(readFileSync(path.join(packageRoot(), 'package.json'), 'utf8')) as { version: string }).version;
  return version;
}

/** A user mistake (bad path or config), reported as a usage error instead of a crash. */
export class UsageError extends Error {
  constructor(message: string, readonly code: 'RS-E001' | 'RS-E002' | 'RS-E003' = 'RS-E001') {
    super(message);
  }
}

export async function loadConfig(root: string): Promise<AuditConfig> {
  const p = path.join(root, CONFIG_FILE);
  const def: AuditConfig = { exclude: [], disableRules: [] };
  if (!(await exists(p))) return def;
  const parsed = await readConfigJson(p);
  const errs = validateConfig(parsed);
  if (errs.length) throw new UsageError(`${CONFIG_FILE} invalid: ${errs.join('; ')}`, 'RS-E002');
  const body = parsed as Partial<AuditConfig> & { extends?: string | string[] };
  const next: AuditConfig = { ...def, ...body };
  if (body.extends && body.failOn === undefined) {
    const resolved = await resolveConfig({ extends: body.extends });
    next.failOn = resolved.failOn as AuditConfig['failOn'];
  }
  return next;
}

/** Parse the config file; a mistake is reported with file, line and column. */
export async function readConfigJson(p: string): Promise<unknown> {
  let text: string;
  try {
    text = (await fs.readFile(p, 'utf8')).replace(/^\uFEFF/, '');
  } catch (e) {
    throw new UsageError(`${p} is not readable JSON: ${(e as Error).message}`, 'RS-E002');
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    const { line, column } = lineColumn(text, jsonErrorOffset(text));
    throw new UsageError(`${p}:${line}:${column} is not readable JSON: unexpected text at line ${line}, column ${column}.`, 'RS-E002');
  }
}

export function validateConfig(o: unknown): string[] {
  const errs: string[] = [];
  if (!o || typeof o !== 'object' || Array.isArray(o)) return ['config must be an object'];
  const c = o as Record<string, unknown>;
  const known = new Set(['exclude', 'disableRules', 'failOn', 'maxFiles', 'maxFileBytes', 'maxTotalBytes', 'timeBudgetMs', 'fileTimeLimitMs', 'imageBudgetKb', 'baseline', '$schema', 'extends', 'plugins', 'components', 'overrides']);
  for (const k of Object.keys(c)) if (!known.has(k)) errs.push(`unknown key "${k}"`);
  for (const k of ['exclude', 'disableRules']) {
    if (c[k] !== undefined && !(Array.isArray(c[k]) && (c[k] as unknown[]).every((x) => typeof x === 'string'))) errs.push(`${k} must be a string array`);
  }
  if (c.baseline !== undefined && !(typeof c.baseline === 'string' && c.baseline)) errs.push('baseline must be a file path');
  if (c.failOn !== undefined && c.failOn !== 'confirmed-critical' && !SEVERITY_ORDER.includes(c.failOn as Severity)) errs.push('failOn must be confirmed-critical|critical|high|medium|low|info');
  for (const k of ['maxFiles', 'maxFileBytes', 'maxTotalBytes', 'timeBudgetMs', 'fileTimeLimitMs', 'imageBudgetKb']) {
    if (c[k] !== undefined && !(typeof c[k] === 'number' && (c[k] as number) > 0)) errs.push(`${k} must be a positive number`);
  }
  if (Array.isArray(c.disableRules)) {
    const ids = new Set(RULE_CATALOG.map((r) => r.id));
    for (const r of c.disableRules as string[]) if (!ids.has(r)) errs.push(`unknown rule "${r}"`);
  }
  const presetNames = typeof c.extends === 'string' ? [c.extends] : Array.isArray(c.extends) ? c.extends : undefined;
  if (c.extends !== undefined && !presetNames) errs.push('extends must be a preset name or a list of names');
  if (presetNames) {
    if (!presetNames.every((name) => typeof name === 'string')) errs.push('extends must be a preset name or a list of names');
    else for (const name of presetNames) if (!Object.hasOwn(PRESETS, name)) errs.push(`unknown preset "${name}"`);
  }
  if (c.plugins !== undefined && !(Array.isArray(c.plugins) && (c.plugins as unknown[]).every((x) => typeof x === 'string'))) errs.push('plugins must be a list of file paths');
  if (c.components !== undefined && (!c.components || typeof c.components !== 'object' || Array.isArray(c.components))) errs.push('components must be an object of names');
  if (c.overrides !== undefined && !Array.isArray(c.overrides)) errs.push('overrides must be a list');
  return errs;
}

const fingerprint = (h: RawHit): string =>
  createHash('sha256').update(`${h.rule}|${h.file}|${h.evidence[0]?.excerpt ?? h.title}`).digest('hex').slice(0, 12);

export interface AuditOptions {
  config?: AuditConfig;
  /** Restrict to categories (e.g. accessibility). */
  categories?: string[];
  /** Report every hit. Needed with a baseline, or fixing one hit would reveal a hidden one as new. */
  uncapped?: boolean;
  /** When set, only these relative paths are read. Other files stay on disk and are not audited. */
  only?: ReadonlySet<string>;
  /** File, stdin, changed or staged scan. Project-wide rules stay off. */
  partial?: boolean;
  partialReason?: string;
  /** Audit this text as one file. Used by --stdin-filename. */
  stdin?: { name: string; text: string };
  /** When false, do not apply .gitignore rules. */
  gitignore?: boolean;
}

/** Two redacted lines either side of each finding, for the HTML report. */
function addContext(findings: Finding[], docs: Doc[]): void {
  const files = new Map<string, string[]>();
  for (const d of docs) {
    const text = d.source ?? d.text;
    // key material spans lines that the line-based redaction cannot recognise, so such files get no context
    if (!text.includes('PRIVATE KEY-----')) files.set(d.file.rel, text.split(/\r?\n/));
  }
  for (const f of findings) {
    for (const e of f.evidence) {
      const lines = files.get(e.path);
      if (!lines || !e.line) continue;
      const start = Math.max(1, e.line - 2);
      e.context = { start, lines: lines.slice(start - 1, e.line + 2).map((l) => redact(l.slice(0, 4000).trimEnd()).slice(0, 160)) };
    }
  }
}

/** An id stays the same between runs: it comes from the fingerprint, numbered when two findings share one. */
export function assignIds(findings: Finding[]): void {
  const seen = new Map<string, number>();
  for (const f of findings) {
    const short = f.fingerprint.slice(0, 8);
    const n = (seen.get(short) ?? 0) + 1;
    seen.set(short, n);
    f.id = n > 1 ? `RS-${short}-${n}` : `RS-${short}`;
  }
}

export async function runAudit(rootArg: string, opts: AuditOptions = {}): Promise<AuditResult> {
  const root = path.resolve(rootArg);
  clearTextCache();
  const config = opts.config ?? (await loadConfig(root));
  const emptySkip = { ignoredDirs: 0, tooLarge: 0, binary: 0, symlinks: 0, overBudget: 0, excluded: 0, unreadable: 0, gitignore: 0 };
  let corpus: Corpus;
  if (opts.stdin) {
    corpus = { root, files: [], assets: [], skipped: emptySkip, skippedDirs: [], truncated: false };
  } else if (opts.partial && opts.only) {
    const files: SourceFile[] = [];
    const skipped = { ...emptySkip };
    for (const rel of opts.only) {
      const abs = path.resolve(root, rel);
      const stat = await fs.lstat(abs).catch(() => null);
      if (!stat) continue;
      if (stat.isSymbolicLink()) { skipped.symlinks++; continue; }
      if (!stat.isFile()) continue;
      files.push({ rel: rel.split('\\').join('/'), abs, size: stat.size, ext: path.extname(rel).toLowerCase() });
    }
    corpus = { root, files, assets: [], skipped, skippedDirs: [], truncated: false };
  } else {
    corpus = await walk(root, { exclude: config.exclude, maxFiles: config.maxFiles, maxFileBytes: config.maxFileBytes, maxTotalBytes: config.maxTotalBytes, timeBudgetMs: config.timeBudgetMs, gitignore: opts.gitignore });
  }

  const docs: Doc[] = [];
  const fileTypes: Record<string, number> = {};
  if (opts.stdin) {
    const name = opts.stdin.name.split('\\').join('/');
    const ext = path.extname(name).toLowerCase() || '.html';
    const file = { rel: name, abs: path.join(root, name), size: Buffer.byteLength(opts.stdin.text), ext };
    const text = opts.stdin.text;
    const prepared = normalizeFramework(text, ext) ?? text;
    const isMarkup = MARKUP_EXT.has(ext) || (JS_EXT.has(ext) && looksLikeJsx(text));
    const isStyle = STYLE_EXT.has(ext);
    if (isMarkup || isStyle) {
      fileTypes[ext] = 1;
      const scanned = ext === '.mdx' ? stripMdxCode(prepared) : ext === '.sass' || ext === '.styl' ? indentedToCss(prepared) : prepared;
      const uncommented = blankComments(scanned, ext);
      const visible = ext === '.html' || ext === '.htm' ? blankInertTemplates(uncommented) : uncommented;
      docs.push({ file, text: visible, source: text, kind: isMarkup ? 'markup' : 'style', isHtmlDoc: ext === '.html' || ext === '.htm' });
    }
    const extracted = extractCssInJs(text);
    if (extracted && CODE_EXT.has(ext)) {
      docs.push({ file, text: blankComments(extracted, '.css'), source: text, kind: 'style', isHtmlDoc: false });
    }
  }
  for (const f of corpus.files) {
    if (opts.only && !opts.only.has(f.rel.split('\\').join('/'))) continue;
    let isMarkup = MARKUP_EXT.has(f.ext);
    const isStyle = STYLE_EXT.has(f.ext);
    if (!isMarkup && !isStyle && !CODE_EXT.has(f.ext)) continue;
    const text = await readText(f);
    if (text === null) continue;
    const prepared = normalizeFramework(text, f.ext) ?? text;
    isMarkup ||= JS_EXT.has(f.ext) && looksLikeJsx(text);
    if (isMarkup || isStyle) {
      fileTypes[f.ext] = (fileTypes[f.ext] ?? 0) + 1;
      // server tags (<?php ?>, <% %>) become same-length filler so their ">" cannot cut an HTML tag short
      const scanned = SERVER_TAG_EXT.has(f.ext) ? prepared.replace(/<[?%][\s\S]*?[?%]>/g, (x) => x.replace(/[^\r\n]/g, 'T'))
        : f.ext === '.mdx' ? stripMdxCode(prepared)
          : f.ext === '.sass' || f.ext === '.styl' ? indentedToCss(prepared) : prepared;
      const uncommented = blankComments(scanned, f.ext);
      const visible = f.ext === '.html' || f.ext === '.htm' ? blankInertTemplates(uncommented) : uncommented;
      docs.push({ file: f, text: visible, source: text, kind: isMarkup ? 'markup' : 'style', isHtmlDoc: f.ext === '.html' || f.ext === '.htm' });
    }
    const extracted = extractCssInJs(text);
    if (extracted && CODE_EXT.has(f.ext)) {
      docs.push({ file: f, text: blankComments(extracted, '.css'), source: text, kind: 'style', isHtmlDoc: false });
    }
  }

  const silenced: RawHit[] = [];
  const overflow: RawHit[] = [];
  const directives: Directive[] = [];
  const wanted = (h: RawHit): boolean => !config.disableRules.includes(h.rule) && (!opts.categories || opts.categories.includes(h.category)) && (!OPT_IN_RULES.has(h.rule) || designQualityOn(config.extends));
  const unmeasured: string[] = [];
  const timedOut = new Set<string>();
  const raw = runRules({
    docs, assets: corpus.assets, imageBudgetBytes: (config.imageBudgetKb ?? 500) * 1024,
    maxPerRule: opts.uncapped ? Infinity : undefined, suppressed: silenced, overflow, directives, unmeasured, timedOut, fileTimeLimitMs: config.fileTimeLimitMs,
    projectWide: !opts.partial,
  }).filter(wanted);

  const i18nSeen = new Set<string>();
  for (const doc of docs) {
    for (const hit of checkI18n(doc.source ?? doc.text, doc.file.rel)) {
      const key = `${hit.rule}|${doc.file.rel}|${hit.line}|${hit.index}`;
      if (i18nSeen.has(key)) continue;
      i18nSeen.add(key);
      const meta = I18N_META[hit.rule];
      if (!meta) continue;
      const span = spanAt(doc.source ?? doc.text, hit.index);
      const next: RawHit = {
        rule: hit.rule, category: meta.category, title: hit.title, severity: meta.severity, confidence: 'medium',
        file: doc.file.rel, ...span, evidence: [{ path: doc.file.rel, ...span }],
        criterion: meta.criterion, user_impact: meta.user_impact, recommended_fix: meta.recommended_fix,
        verification: meta.verification, limitations: meta.limitations,
      };
      if (wanted(next)) raw.push(next);
    }
  }

  raw.sort((a, b) =>
    SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity) ||
    a.rule.localeCompare(b.rule) || a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0));

  const seen = new Set<string>();
  const findings: Finding[] = [];
  for (const h of raw) {
    const fp = fingerprint(h);
    const key = `${fp}|${h.line ?? 0}|${h.column ?? 0}`;
    if (seen.has(key)) continue;
    seen.add(key);
    findings.push({
      id: '',
      ...h,
      title: redact(h.title),
      platform: 'web',
      status: h.confidence === 'high' ? 'confirmed' : 'review-required',
      fingerprint: fp,
    } as Finding);
  }

  const suppressed = silenced.filter(wanted).map((h) => ({
    id: '',
    ...h,
    title: redact(h.title),
    ...(h.suppressedReason ? { suppressedReason: redact(h.suppressedReason) } : {}),
    platform: 'web',
    status: h.confidence === 'high' ? 'confirmed' : 'review-required',
    fingerprint: fingerprint(h),
  }) as Finding);

  assignIds([...findings, ...suppressed]);
  addContext(findings, docs);

  const left = new Map<string, { rule: string; file: string; more: number }>();
  for (const h of overflow.filter(wanted)) {
    const key = `${h.rule}|${h.file}`;
    const entry = left.get(key) ?? { rule: h.rule, file: h.file, more: 0 };
    entry.more++;
    left.set(key, entry);
  }
  const capped = [...left.values()];

  const markupN = docs.filter((d) => d.kind === 'markup').length;
  const styleN = docs.filter((d) => d.kind === 'style').length;
  const rulesIn = (cat: string): number => RULE_CATALOG.filter((r) => r.category === cat).length;
  const coverage: CoverageEntry[] = [
    { category: 'accessibility (static)', state: markupN + styleN ? 'partial' : 'not-applicable', checks: rulesIn('accessibility'),
      detail: `Source patterns and measured literal colour contrast only.${unmeasured.length ? ` ${unmeasured.length} colour pair(s) could not be measured.` : ''} Keyboard, screen-reader and axe runtime checks were not run.` },
    { category: 'responsive (static)', state: markupN + styleN ? 'partial' : 'not-applicable', checks: rulesIn('responsive'),
      detail: 'Viewport meta, fixed widths and responsive CSS presence. No viewport was rendered.' },
    { category: 'design system', state: styleN || markupN ? 'partial' : 'not-applicable', checks: rulesIn('design-system'),
      detail: 'Token inventory from literal CSS values; no Figma, Storybook or component API inspection.' },
    { category: 'content', state: markupN ? 'partial' : 'not-applicable', checks: rulesIn('content') + rulesIn('trust'),
      detail: 'Link text, placeholder copy and urgency wording only. No tone or localisation review.' },
    { category: 'performance (static)', state: markupN || corpus.assets.length ? 'partial' : 'not-applicable', checks: rulesIn('performance'),
      detail: 'Image dimensions and asset size only. Core Web Vitals were not measured.' },
    { category: 'motion', state: styleN || markupN ? 'partial' : 'not-applicable', checks: rulesIn('motion'),
      detail: 'CSS reduced-motion handling only.' },
    { category: 'browser runtime', state: 'not-run', checks: 0, detail: 'Not available in this version. Requires an authorized browser audit.' },
    { category: 'visual review', state: 'not-run', checks: 0, detail: 'Needs screenshots and a vision-capable host. No screenshot was taken.' },
    { category: 'screen-reader and keyboard testing', state: 'not-run', checks: 0, detail: 'Manual testing required.' },
    { category: 'Core Web Vitals (lab and field)', state: 'not-run', checks: 0, detail: 'No measurement taken.' },
  ];

  const notes: string[] = [];
  const gaps = [
    ...(opts.partial ? [`this scan covered only ${opts.partialReason ?? 'part of the project'}. Project-wide rules were not run`] : []),
    ...(corpus.truncated ? ['the file or time limit was reached'] : []),
    ...(timedOut.size ? [`rules timed out on ${[...timedOut].slice(0, 10).join(', ')}`] : []),
    ...(corpus.skipped.unreadable ? [`${corpus.skipped.unreadable} file(s) or folder(s) could not be read`] : []),
  ];
  if (gaps.length) {
    const detail = `Partial scan: ${gaps.join(' and ')}. Files that were not read have no findings here.`;
    notes.push(detail);
    coverage.unshift({ category: 'scan completeness', state: 'partial', checks: 0, detail });
  }
  if (capped.length) {
    const shown = capped.slice(0, 20).map((c) => `${c.rule} in ${c.file} +${c.more} more`).join('; ');
    notes.push(`Not listed: ${capped.reduce((n, c) => n + c.more, 0)} finding(s) over the limit per rule and file. ${shown}${capped.length > 20 ? '; and others (see "capped" in JSON)' : ''}.`);
  }

  // a comment for a rule that did not run this time cannot be called unused
  const ran = (id: string): boolean => !config.disableRules.includes(id) && (!opts.categories || RULE_CATALOG.some((r) => r.id === id && opts.categories?.includes(r.category))) && (!OPT_IN_RULES.has(id) || designQualityOn(config.extends));
  const suppressionWarnings = directives
    .filter((d) => d.problem || (!d.used && ran(d.rule)))
    .map((d) => ({ file: d.file, line: d.at, message: d.problem ? `${d.rule}: ${d.problem}, so nothing is silenced` : `${d.rule}: unused, no finding matches` }));
  for (const w of suppressionWarnings.slice(0, 20)) notes.push(`Suppression: ${w.file}:${w.line} ${w.message}.`);
  if (suppressionWarnings.length > 20) notes.push(`Suppression: ${suppressionWarnings.length - 20} more warning(s) under "suppressionWarnings" in JSON.`);
  for (const f of suppressed.slice(0, 50)) notes.push(`Silenced: ${f.rule} ${f.file}:${f.line} (reason: ${f.suppressedReason})`);
  const folders = corpus.skippedDirs;
  if (folders.length) notes.push(`Skipped folders: ${folders.slice(0, 20).join(', ')}${folders.length > 20 ? ` (+${folders.length - 20} more)` : ''}.`);

  const tokens = inspectTokens(docs.filter((d) => d.kind === 'style' || d.kind === 'markup'));

  return {
    schemaVersion: '1.1.0',
    tool: { name: 'rachnasutra', version: toolVersion() },
    generatedAt: new Date().toISOString(),
    root,
    mode: 'static',
    ...(opts.categories ? { categories: opts.categories } : {}),
    filesScanned: docs.length,
    fileTypes,
    skipped: corpus.skipped,
    truncated: Boolean(opts.partial) || corpus.truncated || timedOut.size > 0,
    findings,
    ...(suppressed.length ? { suppressed } : {}),
    ...(capped.length ? { capped } : {}),
    ...(suppressionWarnings.length ? { suppressionWarnings } : {}),
    ...(folders.length ? { skippedFolders: folders } : {}),
    coverage,
    tokens,
    limitations: [
      ...notes,
      ...(suppressed.length ? [`${suppressed.length} finding(s) were silenced by rachnasutra-disable comments. The JSON report lists them under "suppressed".`] : []),
      'Static analysis reads source text only. Nothing was rendered, executed or sent over a network.',
      'Findings are review aids. Automated checks cannot establish WCAG conformance; manual testing is required.',
      'CSS frameworks, CSS-in-JS and runtime-injected markup are only partly visible.',
      'No numeric quality score is given because category coverage is partial.',
    ],
  };
}
