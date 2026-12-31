// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Opt-in design-quality rules. Off unless the design-quality preset is on.

import { excerpt } from './redact.js';
import { spanAt } from './syntax.js';
import type { PackDoc, PackHit, PackRule } from './rules-pack.js';

export const DESIGN_QUALITY_PRESET = 'design-quality';

export const DESIGN_QUALITY_RULES: PackRule[] = [
  { id: 'RS-DQ-004', title: 'Transition animates every property', category: 'visual', severity: 'low' },
  { id: 'RS-DQ-005', title: 'Bounce or overshoot easing on UI motion', category: 'motion', severity: 'low' },
  { id: 'RS-DQ-006', title: 'Gradient clipped to text', category: 'visual', severity: 'low' },
  { id: 'RS-DQ-007', title: 'Card nested inside another card', category: 'visual', severity: 'low' },
  { id: 'RS-DQ-008', title: 'Letter spacing is very wide', category: 'visual', severity: 'low' },
  { id: 'RS-DQ-009', title: 'Too many font families', category: 'visual', severity: 'low' },
  { id: 'RS-DQ-010', title: 'Hard-coded colour beside a design token', category: 'design-system', severity: 'low' },
];

export const OPT_IN_RULES = new Set(DESIGN_QUALITY_RULES.map((r) => r.id));

const GENERIC_FONT = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong', 'inherit', 'initial', 'unset', 'revert']);

const lineText = (text: string, line: number): string => text.split(/\r?\n/)[line - 1] ?? '';

function hit(doc: PackDoc, index: number, base: Omit<PackHit, 'file' | 'line' | 'evidence'>): PackHit {
  const span = spanAt(doc.text, index);
  const raw = lineText(doc.text, span.line).slice(0, 400);
  return { ...base, file: doc.rel, ...span, evidence: [{ path: doc.rel, ...span, excerpt: excerpt(raw) }] };
}

function bounce(value: string): boolean {
  const m = /cubic-bezier\(\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*,\s*([+-]?\d*\.?\d+)\s*\)/i.exec(value);
  if (!m) return false;
  const y1 = Number(m[2]);
  const y2 = Number(m[4]);
  return y1 < 0 || y1 > 1 || y2 < 0 || y2 > 1;
}

function wideSpacing(value: string): boolean {
  const em = /^([+-]?\d*\.?\d+)em$/i.exec(value.trim());
  if (em) return Number(em[1]) >= 0.2;
  const px = /^([+-]?\d*\.?\d+)px$/i.exec(value.trim());
  return Boolean(px && Number(px[1]) >= 4);
}

function namedFonts(text: string): string[] {
  const names = new Set<string>();
  for (const m of text.matchAll(/font-family\s*:\s*([^;}{]{1,400})/gi)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().replace(/^["']|["']$/g, '').toLowerCase();
      if (name && !GENERIC_FONT.has(name) && !name.startsWith('var(')) names.add(name);
    }
  }
  return [...names].sort();
}

function hardcodedBesideToken(text: string): number {
  // Bound the name and require a non-name character before `--`, so a file of dashes stays linear.
  if (!/(?<![\w-])--[a-zA-Z0-9-]{1,100}\s*:/.test(text)) return -1;
  const re = /(?:^|[;{\s])(?:color|background(?:-color)?|border(?:-color)?|outline-color|fill|stroke)\s*:\s*([^;}{]{1,400})/gi;
  for (const m of text.matchAll(re)) {
    if (/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(m[1]) && !/var\(/.test(m[1])) return m.index ?? 0;
  }
  return -1;
}

/** First nested card index, or -1. Tag scan is bounded so hostile markup stays linear. */
function nestedCardAt(text: string): number {
  const open: string[] = [];
  let first = -1;
  for (const m of text.matchAll(/<\/?([a-zA-Z][\w:-]*)\b[^>]{0,2000}>/g)) {
    const name = m[1].toLowerCase();
    if (m[0].startsWith('</')) {
      if (open.length && open[open.length - 1] === name) open.pop();
      continue;
    }
    if (!/\bclass\s*=\s*["'][^"']{0,300}\bcard\b/i.test(m[0])) continue;
    if (open.length) return first;
    first = m.index ?? 0;
    open.push(name);
  }
  return -1;
}

export function designQualityHits(docs: PackDoc[]): PackHit[] {
  const out: PackHit[] = [];
  for (const doc of docs) {
    const t = doc.text;
    for (const m of t.matchAll(/transition(?:-property)?\s*:\s*([^;}{]{1,400})/gi)) {
      if (/\ball\b/i.test(m[1])) {
        out.push(hit(doc, m.index ?? 0, {
          rule: 'RS-DQ-004', category: 'visual', title: 'Transition uses all, so every property animates', severity: 'low', confidence: 'medium',
          user_impact: 'Unexpected properties move, including layout, which can distract or hide a state change.',
          recommended_fix: 'Name the properties that should move, such as opacity or transform.',
          verification: 'Change the state and watch the control. Only the named properties should animate.',
          limitations: 'A transition set only by script is not seen.',
        }));
      }
    }
    for (const m of t.matchAll(/(?:transition-timing-function|animation-timing-function|transition|animation)\s*:\s*([^;}{]{1,400})/gi)) {
      if (bounce(m[1])) {
        out.push(hit(doc, m.index ?? 0, {
          rule: 'RS-DQ-005', category: 'motion', title: 'Easing overshoots, so the motion bounces', severity: 'low', confidence: 'medium',
          user_impact: 'Bounce motion can feel noisy and can bother people who are sensitive to movement.',
          recommended_fix: 'Use an ease curve whose control points stay between 0 and 1.',
          verification: 'Play the motion. It should settle without going past the end value.',
          limitations: 'A spring set only in script is not seen.',
        }));
      }
    }
    if (/(?:-webkit-)?background-clip\s*:\s*text/i.test(t) && /(?:linear|radial|conic)-gradient\(/i.test(t)) {
      const m = /(?:-webkit-)?background-clip\s*:\s*text/i.exec(t);
      out.push(hit(doc, m?.index ?? 0, {
        rule: 'RS-DQ-006', category: 'visual', title: 'A gradient is clipped to the text', severity: 'low', confidence: 'medium',
        user_impact: 'Gradient text often fails contrast on part of each letter and is hard to read.',
        recommended_fix: 'Use a solid text colour that meets contrast. Keep the gradient on a non-text surface.',
        verification: 'Read the heading. Every letter must stay readable against the background.',
        limitations: 'The rendered contrast of each letter is not measured.',
      }));
    }
    const nestedAt = nestedCardAt(t);
    if (nestedAt >= 0) {
      out.push(hit(doc, nestedAt, {
        rule: 'RS-DQ-007', category: 'visual', title: 'A card sits inside another card', severity: 'low', confidence: 'medium',
        user_impact: 'Nested cards add extra boxes and make the page look like a stack of panels.',
        recommended_fix: 'Keep one card surface. Use spacing or a heading for the inner group.',
        verification: 'Look at the page. One card should not contain another card.',
        limitations: 'A card class named only at runtime is not seen.',
      }));
    }
    for (const m of t.matchAll(/letter-spacing\s*:\s*([^;}{]{1,400})/gi)) {
      if (wideSpacing(m[1])) {
        out.push(hit(doc, m.index ?? 0, {
          rule: 'RS-DQ-008', category: 'visual', title: `Letter spacing ${m[1].trim()} is very wide`, severity: 'low', confidence: 'medium',
          user_impact: 'Very wide tracking makes words harder to read, especially for people with dyslexia.',
          recommended_fix: 'Keep letter spacing near the default, or only a small positive value on short labels.',
          verification: 'Read a sentence. Letters should not look stretched apart.',
          limitations: 'Tracking set only by a utility class in another file is not resolved.',
        }));
      }
    }
    const fonts = namedFonts(t);
    if (fonts.length > 3) {
      const m = /font-family\s*:/i.exec(t);
      out.push(hit(doc, m?.index ?? 0, {
        rule: 'RS-DQ-009', category: 'visual', title: `File uses ${fonts.length} font families`, severity: 'low', confidence: 'medium',
        user_impact: 'Many typefaces make the page look assembled from unrelated parts.',
        recommended_fix: 'Keep two or three families: one for text, one for headings, one for code if needed.',
        verification: 'List the font-family values. Named families should be three or fewer.',
        limitations: 'Fonts loaded only by a webfont link are not counted. Generic families are ignored.',
      }));
    }
    const colourAt = hardcodedBesideToken(t);
    if (colourAt >= 0) {
      out.push(hit(doc, colourAt, {
        rule: 'RS-DQ-010', category: 'design-system', title: 'Hard-coded colour sits beside a design token', severity: 'low', confidence: 'medium',
        user_impact: 'A literal colour next to tokens drifts when the theme changes.',
        recommended_fix: 'Replace the literal colour with the matching custom property.',
        verification: 'Change the token. Every related colour on the page should follow.',
        limitations: 'A colour that only exists in an image is not seen.',
      }));
    }
  }
  return out;
}

export function presetNames(extendsValue: string | string[] | undefined): string[] {
  if (!extendsValue) return [];
  return Array.isArray(extendsValue) ? extendsValue : [extendsValue];
}

export function designQualityOn(extendsValue: string | string[] | undefined): boolean {
  return presetNames(extendsValue).includes(DESIGN_QUALITY_PRESET);
}
