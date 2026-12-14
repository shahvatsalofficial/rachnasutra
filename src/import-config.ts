// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { promises as fs } from 'node:fs';
import path from 'node:path';

/** Local JSON only. Script configs are named and not executed. Addresses are not opened. */
export const MAX_IMPORT_BYTES = 1_048_576;
export const MAX_IMPORT_URLS = 200;
export const IMPORT_SCHEMA = './node_modules/rachnasutra/schemas/config.schema.json';
export const PA11Y_FILES = ['.pa11yci.json', '.pa11yci', 'pa11yci.json'] as const;
export const AXE_FILES = ['axe.json', '.axe.json', '.axerc'] as const;
export const LIGHTHOUSE_FILES = ['lighthouserc.json', '.lighthouserc.json'] as const;
export const SCRIPT_FILES = ['lighthouserc.js', 'lighthouserc.cjs', '.lighthouserc.js', '.lighthouserc.cjs', '.pa11yci.js', 'pa11yci.js', 'axe.config.js'] as const;

/** Same check in axe or HTML CodeSniffer, and the RachnaSutra rule that covers it. */
export const RULE_MAP: Readonly<Record<string, string>> = {
  'image-alt': 'RS-A11Y-001',
  H37: 'RS-A11Y-001',
  'html-has-lang': 'RS-A11Y-002',
  H57: 'RS-A11Y-002',
  'meta-viewport': 'RS-A11Y-003',
  'button-name': 'RS-A11Y-004',
  'link-name': 'RS-A11Y-004',
  label: 'RS-A11Y-005',
  tabindex: 'RS-A11Y-006',
  'document-title': 'RS-A11Y-008',
  'heading-order': 'RS-A11Y-009',
  'color-contrast': 'RS-A11Y-013',
  'target-size': 'RS-A11Y-014',
  'landmark-one-main': 'RS-A11Y-015',
  'duplicate-id': 'RS-A11Y-016',
  'duplicate-id-active': 'RS-A11Y-016',
  'duplicate-id-aria': 'RS-A11Y-016',
  'frame-title': 'RS-A11Y-017',
  H64: 'RS-A11Y-017',
  bypass: 'RS-A11Y-018',
  'autocomplete-valid': 'RS-A11Y-019',
  'empty-heading': 'RS-A11Y-020',
};

const SEVERITY = new Set(['notice', 'warning', 'error']);

export interface NamedText {
  name: string;
  text: string;
}

export interface ImportSources {
  pa11y?: NamedText;
  axe?: NamedText;
  lighthouse?: NamedText;
  existing?: string;
  scriptsSkipped?: string[];
}

export interface MappedIgnore {
  source: string;
  from: string;
  to: string;
}

export interface ImportPlan {
  configText: string;
  config: Record<string, unknown>;
  level: 'A' | 'AA' | 'AAA' | null;
  levels: string[];
  standards: string[];
  mapped: MappedIgnore[];
  unmapped: string[];
  urls: string[];
  urlsTruncated: boolean;
  lighthouseMinScore: number | null;
  scriptsSkipped: string[];
  sources: string[];
  report: string;
  changed: boolean;
}

function asObject(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${name} must be a JSON object`);
  return value as Record<string, unknown>;
}

function parseJson(name: string, text: string): Record<string, unknown> {
  if (Buffer.byteLength(text) > MAX_IMPORT_BYTES) throw new Error(`${name} is larger than ${MAX_IMPORT_BYTES} bytes`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new Error(`${name} is not JSON`);
  }
  return asObject(parsed, name);
}

/** WCAG2AAA is checked before WCAG2AA. Section 508 is not a WCAG level. */
export function wcagLevel(token: string): 'A' | 'AA' | 'AAA' | null {
  const t = token.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  if (t === 'wcag2aaa' || t === 'wcag21aaa' || t === 'wcag22aaa') return 'AAA';
  if (t === 'wcag2aa' || t === 'wcag21aa' || t === 'wcag22aa') return 'AA';
  if (t === 'wcag2a' || t === 'wcag21a' || t === 'wcag22a') return 'A';
  return null;
}

function mapIgnore(token: string): { kind: 'severity' | 'rule' | 'unmapped'; to?: string } {
  const raw = token.trim();
  if (!raw) return { kind: 'unmapped' };
  if (SEVERITY.has(raw.toLowerCase())) return { kind: 'severity' };
  if (Object.hasOwn(RULE_MAP, raw)) return { kind: 'rule', to: RULE_MAP[raw] };
  const tech = raw.match(/(?:^|\.)(H37|H57|H64)(?:\.|$)/);
  if (tech && Object.hasOwn(RULE_MAP, tech[1])) return { kind: 'rule', to: RULE_MAP[tech[1]] };
  return { kind: 'unmapped' };
}

function pushUrl(urls: string[], value: unknown): void {
  if (typeof value === 'string' && value.trim()) urls.push(value.trim());
  else if (value && typeof value === 'object' && !Array.isArray(value)) {
    const url = (value as Record<string, unknown>).url;
    if (typeof url === 'string' && url.trim()) urls.push(url.trim());
  }
}

function stringsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return [];
}

function collectLevel(token: string, levels: Set<'A' | 'AA' | 'AAA'>, standards: string[]): void {
  const level = wcagLevel(token);
  if (level) levels.add(level);
  else if (token.trim().toLowerCase().replace(/[^a-z0-9]/g, '') === 'section508') standards.push('Section508');
}

function noteIgnore(source: string, token: string, mapped: MappedIgnore[], unmapped: string[]): void {
  const hit = mapIgnore(token);
  if (hit.kind === 'rule' && hit.to) mapped.push({ source, from: token.trim(), to: hit.to });
  else if (hit.kind === 'unmapped' && token.trim()) unmapped.push(`${source}: ${token.trim()}`);
}

function axeDisabled(rules: unknown, source: string, mapped: MappedIgnore[], unmapped: string[]): void {
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) return;
  for (const [id, value] of Object.entries(rules as Record<string, unknown>)) {
    const off = value === false || (value && typeof value === 'object' && !Array.isArray(value) && (value as Record<string, unknown>).enabled === false);
    if (off) noteIgnore(source, id, mapped, unmapped);
  }
}

function assertionOff(value: unknown): boolean {
  return value === 'off' || (Array.isArray(value) && value[0] === 'off');
}

function minScoreOf(value: unknown): number | null {
  if (!Array.isArray(value) || !value[1] || typeof value[1] !== 'object') return null;
  const score = (value[1] as Record<string, unknown>).minScore;
  return typeof score === 'number' ? score : null;
}

function strictest(levels: Set<'A' | 'AA' | 'AAA'>): 'A' | 'AA' | 'AAA' | null {
  if (levels.has('AAA')) return 'AAA';
  if (levels.has('AA')) return 'AA';
  if (levels.has('A')) return 'A';
  return null;
}

function renderReport(plan: Omit<ImportPlan, 'report' | 'config' | 'changed'>): string {
  const level = plan.level ?? 'none';
  const mapped = plan.mapped.length ? plan.mapped.map((row) => `| ${row.source} | ${row.from} | ${row.to} |`).join('\n') : '| — | — | — |';
  const urls = plan.urls.length ? plan.urls.map((url) => `- ${url}`).join('\n') : '- none';
  const unmapped = plan.unmapped.length ? plan.unmapped.map((row) => `- ${row}`).join('\n') : '- none';
  const scripts = plan.scriptsSkipped.length ? plan.scriptsSkipped.map((name) => `- ${name}`).join('\n') : '- none';
  const score = plan.lighthouseMinScore === null ? 'none' : String(plan.lighthouseMinScore);
  return [
    '# Config import',
    '',
    'RachnaSutra reads local files. It does not open the addresses below.',
    '',
    `| Source | WCAG level | Lighthouse min score |`,
    `| --- | --- | --- |`,
    `| ${plan.sources.join(', ') || 'none'} | ${level} | ${score} |`,
    '',
    plan.level === 'AAA' ? 'AAA was requested. The config file has no level field, so AAA is recorded here only.' : 'Level A or AA sets failOn to high. The audit still runs every rule that is not in disableRules.',
    plan.standards.length ? `Also named: ${plan.standards.join(', ')}. That name is not a WCAG level.` : '',
    '',
    '| Source | Ignored rule | RachnaSutra rule |',
    '| --- | --- | --- |',
    mapped,
    '',
    '## Addresses (not opened)',
    '',
    urls,
    plan.urlsTruncated ? `\nThe list stops at ${MAX_IMPORT_URLS} addresses.\n` : '',
    '## Not mapped',
    '',
    unmapped,
    '',
    '## Scripts left unread',
    '',
    scripts,
    '',
    '## rachnasutra.config.json',
    '',
    '```json',
    plan.configText.trimEnd(),
    '```',
    '',
  ].join('\n');
}

/** Map pa11y-ci, axe and Lighthouse CI JSON into a RachnaSutra config. No network. */
export function importConfigs(sources: ImportSources): ImportPlan {
  const levels = new Set<'A' | 'AA' | 'AAA'>();
  const standards: string[] = [];
  const mapped: MappedIgnore[] = [];
  const unmapped: string[] = [];
  const urls: string[] = [];
  let lighthouseMinScore: number | null = null;
  let accessibilityOff = false;
  const found: string[] = [];

  if (sources.pa11y) {
    found.push(sources.pa11y.name);
    const body = parseJson(sources.pa11y.name, sources.pa11y.text);
    const defaults = body.defaults && typeof body.defaults === 'object' && !Array.isArray(body.defaults) ? body.defaults as Record<string, unknown> : {};
    for (const token of [defaults.standard, body.standard]) if (typeof token === 'string') collectLevel(token, levels, standards);
    for (const token of [...stringsOf(defaults.ignore), ...stringsOf(body.ignore)]) noteIgnore(sources.pa11y.name, token, mapped, unmapped);
    const list = Array.isArray(body.urls) ? body.urls : [];
    for (const item of list) {
      pushUrl(urls, item);
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        for (const token of stringsOf((item as Record<string, unknown>).ignore)) noteIgnore(sources.pa11y.name, token, mapped, unmapped);
      }
    }
  }

  if (sources.axe) {
    found.push(sources.axe.name);
    const body = parseJson(sources.axe.name, sources.axe.text);
    const runOnly = body.runOnly;
    const runTags = typeof runOnly === 'string' ? [runOnly] : Array.isArray(runOnly) ? stringsOf(runOnly) : runOnly && typeof runOnly === 'object' ? stringsOf((runOnly as Record<string, unknown>).values) : [];
    for (const token of [...stringsOf(body.tags), ...runTags]) collectLevel(token, levels, standards);
    axeDisabled(body.rules, sources.axe.name, mapped, unmapped);
    for (const token of stringsOf(body.disableRules)) noteIgnore(sources.axe.name, token, mapped, unmapped);
  }

  if (sources.lighthouse) {
    found.push(sources.lighthouse.name);
    const body = parseJson(sources.lighthouse.name, sources.lighthouse.text);
    const ci = body.ci && typeof body.ci === 'object' && !Array.isArray(body.ci) ? body.ci as Record<string, unknown> : {};
    const collect = ci.collect && typeof ci.collect === 'object' && !Array.isArray(ci.collect) ? ci.collect as Record<string, unknown> : {};
    if (Array.isArray(collect.url)) for (const item of collect.url) pushUrl(urls, item);
    else pushUrl(urls, collect.url);
    const assert = ci.assert && typeof ci.assert === 'object' && !Array.isArray(ci.assert) ? ci.assert as Record<string, unknown> : {};
    const assertions = assert.assertions && typeof assert.assertions === 'object' && !Array.isArray(assert.assertions) ? assert.assertions as Record<string, unknown> : {};
    const category = assertions['categories:accessibility'];
    lighthouseMinScore = minScoreOf(category);
    accessibilityOff = category !== undefined && assertionOff(category);
    if (accessibilityOff) unmapped.push(`${sources.lighthouse.name}: categories:accessibility off`);
    for (const [id, value] of Object.entries(assertions)) {
      if (id === 'categories:accessibility') continue;
      if (assertionOff(value)) noteIgnore(sources.lighthouse.name, id, mapped, unmapped);
    }
  }

  if (!found.length) throw new Error('No pa11y, axe, or Lighthouse JSON config was provided.');

  const uniqueUrls: string[] = [];
  for (const url of urls) if (!uniqueUrls.includes(url)) uniqueUrls.push(url);
  const urlsTruncated = uniqueUrls.length > MAX_IMPORT_URLS;
  const keptUrls = uniqueUrls.slice(0, MAX_IMPORT_URLS);
  const level = strictest(levels);
  const disableRules = [...new Set(mapped.map((row) => row.to))].sort();

  let existing: Record<string, unknown> | null = null;
  if (sources.existing !== undefined) existing = parseJson('rachnasutra.config.json', sources.existing);
  const config: Record<string, unknown> = existing ? { ...existing } : {};
  if (typeof config.$schema !== 'string') config.$schema = IMPORT_SCHEMA;
  if ((level === 'A' || level === 'AA') && config.failOn === undefined) config.failOn = 'high';
  else if (level === null && !accessibilityOff && lighthouseMinScore !== null && lighthouseMinScore >= 0.9 && config.failOn === undefined) config.failOn = 'high';
  const prior = Array.isArray(config.disableRules) ? config.disableRules.filter((item): item is string => typeof item === 'string') : [];
  const merged = [...new Set([...prior, ...disableRules])].sort();
  if (merged.length) config.disableRules = merged;
  const configText = `${JSON.stringify(config, null, 2)}\n`;
  const before = sources.existing === undefined ? '' : (sources.existing.endsWith('\n') ? sources.existing : `${sources.existing}\n`);
  const partial = {
    level,
    levels: [...levels].sort(),
    standards,
    mapped,
    unmapped,
    urls: keptUrls,
    urlsTruncated,
    lighthouseMinScore,
    scriptsSkipped: sources.scriptsSkipped ?? [],
    sources: found,
    configText,
  };
  return {
    ...partial,
    config,
    changed: configText !== before,
    report: renderReport(partial),
  };
}

async function firstFile(dir: string, names: readonly string[]): Promise<NamedText | undefined> {
  for (const name of names) {
    const file = path.join(dir, name);
    let stat;
    try {
      stat = await fs.stat(file);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw e;
    }
    if (!stat.isFile()) continue;
    if (stat.size > MAX_IMPORT_BYTES) throw new Error(`${name} is larger than ${MAX_IMPORT_BYTES} bytes`);
    return { name, text: await fs.readFile(file, 'utf8') };
  }
  return undefined;
}

/** Read the first JSON config of each kind. Script files are listed and not executed. */
export async function readImportDir(dir: string): Promise<ImportSources> {
  const scriptsSkipped: string[] = [];
  for (const name of SCRIPT_FILES) {
    try {
      const stat = await fs.stat(path.join(dir, name));
      if (stat.isFile()) scriptsSkipped.push(name);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    }
  }
  const [pa11y, axe, lighthouse] = await Promise.all([
    firstFile(dir, PA11Y_FILES),
    firstFile(dir, AXE_FILES),
    firstFile(dir, LIGHTHOUSE_FILES),
  ]);
  if (!pa11y && !axe && !lighthouse) {
    if (scriptsSkipped.length) throw new Error(`Found ${scriptsSkipped.join(', ')} but script configs are not executed. Save JSON instead.`);
    throw new Error('No pa11y, axe, or Lighthouse JSON config in this folder.');
  }
  let existing: string | undefined;
  try {
    const stat = await fs.stat(path.join(dir, 'rachnasutra.config.json'));
    if (stat.isFile()) {
      if (stat.size > MAX_IMPORT_BYTES) throw new Error(`rachnasutra.config.json is larger than ${MAX_IMPORT_BYTES} bytes`);
      existing = await fs.readFile(path.join(dir, 'rachnasutra.config.json'), 'utf8');
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
  return { pa11y, axe, lighthouse, existing, scriptsSkipped };
}
