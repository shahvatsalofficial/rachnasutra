// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface I18nFinding {
  rule: string;
  line: number;
  index: number;
  title: string;
}

interface Hit {
  rule: string;
  index: number;
  title: string;
}

/** Trimmed text longer than this, next to a fixed px width, is RS-I18N-003. */
const LONG_TEXT = 40;
/** A width declaration and a long text node count as the same element inside this window. */
const NEAR_CHARS = 300;

const REPORT_KEYS = ['title', 'notChecked', 'resolved', 'new', 'remaining'] as const;

const ENGLISH: Record<string, string> = {
  title: 'Report',
  notChecked: 'Not checked',
  resolved: 'Resolved',
  new: 'New',
  remaining: 'Remaining',
};

const PHYSICAL: { source: string; label: string }[] = [
  { source: '(?<![\\w-])margin-left(?![\\w-])', label: 'margin-left' },
  { source: '(?<![\\w-])margin-right(?![\\w-])', label: 'margin-right' },
  { source: '(?<![\\w-])padding-left(?![\\w-])', label: 'padding-left' },
  { source: '(?<![\\w-])padding-right(?![\\w-])', label: 'padding-right' },
  { source: '(?<![\\w-])text-align\\s*:\\s*left(?![\\w-])', label: 'text-align:left' },
  { source: '(?<![\\w-])text-align\\s*:\\s*right(?![\\w-])', label: 'text-align:right' },
];

function lineAt(text: string, index: number): number {
  let line = 1;
  const end = Math.max(0, Math.min(index, text.length));
  for (let i = 0; i < end; i++) if (text.charCodeAt(i) === 10) line += 1;
  return line;
}

function mixedScripts(text: string): boolean {
  return /[A-Za-z]{2,}/.test(text) && /[\u0900-\u097F\u0A80-\u0AFF]/.test(text);
}

function collectLang(text: string, hits: Hit[]): void {
  const open = /<html\b([^>]*)>/i.exec(text);
  if (!open) return;
  if (/\blang\s*=/i.test(open[1] ?? '')) return;
  const after = text.slice(open.index + open[0].length);
  const descendantLang = /\blang\s*=/i.test(after);
  if (!descendantLang && !mixedScripts(text)) return;
  hits.push({ rule: 'RS-I18N-001', index: open.index, title: 'html element is missing a lang attribute' });
}

function rtlDocument(text: string): boolean {
  return /\bdir\s*=\s*["']rtl["']/i.test(text) || /\bdirection\s*:\s*rtl\b/i.test(text);
}

function collectPhysical(text: string, hits: Hit[]): void {
  if (!rtlDocument(text)) return;
  for (const prop of PHYSICAL) {
    for (const match of text.matchAll(new RegExp(prop.source, 'gi'))) {
      hits.push({
        rule: 'RS-I18N-002',
        index: match.index,
        title: `Physical CSS property ${prop.label} in an RTL document`,
      });
    }
  }
}

function collectFixedWidth(text: string, hits: Hit[]): void {
  const nodes: number[] = [];
  for (const match of text.matchAll(/>([^<>]+)</g)) {
    const raw = match[1] ?? '';
    if (raw.trim().length > LONG_TEXT) nodes.push(match.index + 1);
  }
  if (nodes.length === 0) return;
  for (const match of text.matchAll(/(?<![\w-])width\s*:\s*\d+px\b/gi)) {
    const near = nodes.some((node) => Math.abs(node - match.index) <= NEAR_CHARS);
    if (!near) continue;
    hits.push({ rule: 'RS-I18N-003', index: match.index, title: 'Fixed px width beside text longer than 40 characters' });
  }
}

function collectAlt(text: string, hits: Hit[]): void {
  for (const tag of text.matchAll(/<img\b[^>]*>/gi)) {
    const alt = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag[0]);
    if (!alt) continue;
    const value = (alt[1] ?? alt[2] ?? '').trim();
    const words = value.split(/\s+/).filter((word) => word.length > 0);
    if (words.length < 8 || /:\/\/|\|/.test(value)) continue;
    hits.push({ rule: 'RS-I18N-004', index: tag.index, title: 'Image alt reads as a long sentence' });
  }
}

export const I18N_META: Record<string, {
  category: 'content' | 'responsive';
  severity: 'medium' | 'low';
  criterion: string;
  user_impact: string;
  recommended_fix: string;
  verification: string;
  limitations: string;
}> = {
  'RS-I18N-001': {
    category: 'content', severity: 'medium', criterion: 'WCAG 3.1.1',
    user_impact: 'A screen reader may pronounce mixed-language text in the wrong language.',
    recommended_fix: 'Set lang on the html element to the page language.',
    verification: 'Open the source and confirm html has lang.',
    limitations: 'The check does not know which language is the main one.',
  },
  'RS-I18N-002': {
    category: 'content', severity: 'medium', criterion: 'WCAG 1.3.2',
    user_impact: 'Physical left and right styles stay put when the page direction is right to left.',
    recommended_fix: 'Use margin-inline, padding-inline, and text-align start or end.',
    verification: 'Switch the page to dir=rtl and check spacing and alignment.',
    limitations: 'A physical property that is intentional in both directions is still reported.',
  },
  'RS-I18N-003': {
    category: 'responsive', severity: 'low', criterion: 'WCAG 1.4.4',
    user_impact: 'A fixed pixel width can clip text that grows about 30 percent in another language.',
    recommended_fix: 'Let the text wrap, or use a max-width instead of a fixed width.',
    verification: 'Lengthen the string and check it still fits at 320 pixels.',
    limitations: 'The check only looks nearby in the file. It does not render the page.',
  },
  'RS-I18N-004': {
    category: 'content', severity: 'low', criterion: 'WCAG 1.1.1',
    user_impact: 'A long alt often means the words are baked into the image and cannot be translated.',
    recommended_fix: 'Put the sentence in HTML text and keep the alt short, or empty if the image is decorative.',
    verification: 'Read the alt with a screen reader. A sentence should be real text, not only an image name.',
    limitations: 'A long alt can be a correct description of a complex image.',
  },
};

/** Static i18n checks. `file` is the path the caller is auditing; image bytes are skipped. */
export function checkI18n(text: string, file: string): I18nFinding[] {
  if (path.extname(file).toLowerCase() === '.png' || path.extname(file).toLowerCase() === '.jpg' || path.extname(file).toLowerCase() === '.jpeg' || path.extname(file).toLowerCase() === '.gif' || path.extname(file).toLowerCase() === '.webp') {
    return [];
  }
  const hits: Hit[] = [];
  collectLang(text, hits);
  collectPhysical(text, hits);
  collectFixedWidth(text, hits);
  collectAlt(text, hits);
  hits.sort((a, b) => a.index - b.index || a.rule.localeCompare(b.rule));
  return hits.map((hit) => ({ rule: hit.rule, line: lineAt(text, hit.index), index: hit.index, title: hit.title }));
}

function localePath(name: string): string {
  const here = import.meta.dirname || path.dirname(fileURLToPath(import.meta.url));
  return path.join(here, '..', 'locales', name);
}

function readLocale(name: string): Record<string, string> {
  const parsed = JSON.parse(readFileSync(localePath(name), 'utf8')) as unknown;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`Locale ${name} must be a JSON object`);
  }
  const record = parsed as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const key of REPORT_KEYS) {
    const value = record[key];
    if (typeof value !== 'string' || value.length === 0) throw new Error(`Locale ${name} is missing ${key}`);
    out[key] = value;
  }
  return out;
}

/** Report labels. English is inline. Gujarati and Hindi are read from repo `locales/`. */
export function reportStrings(lang: 'gu' | 'hi' | 'en'): Record<string, string> {
  if (lang === 'en') return { ...ENGLISH };
  return readLocale(lang === 'gu' ? 'report-gu.json' : 'report-hi.json');
}

/** Wrap markup in a document that sets dir=rtl and lang=gu when the fragment does not. */
export function rtlPreview(html: string): string {
  const hasDir = /\bdir\s*=\s*["']rtl["']/i.test(html);
  const hasLang = /\blang\s*=\s*["']gu["']/i.test(html);
  const attrs = `${hasDir ? '' : ' dir="rtl"'}${hasLang ? '' : ' lang="gu"'}`;
  return `<!DOCTYPE html>\n<html${attrs}>\n${html}\n</html>\n`;
}
