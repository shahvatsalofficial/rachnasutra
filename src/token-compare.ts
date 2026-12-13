// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { createHash } from 'node:crypto';
import path from 'node:path';
import { parseColor, contrastRatio, type Rgb } from './color.js';
import { readText, walk } from './fsutil.js';

export interface DesignToken {
  name: string;
  type: 'color' | 'dimension' | 'font' | 'other';
  value: string;
  theme: string;
}

export interface TokenCompare {
  themes: string[];
  missingFromTokens: { kind: string; value: string; count: number }[];
  unusedTokens: { name: string; value: string; theme: string }[];
  nearMisses: { value: string; token: string; tokenValue: string; distance: number }[];
  pairs: { theme: string; a: string; b: string; ratio: number }[];
  swatches: { name: string; value: string; theme: string }[];
  note: string;
}

const THEME_NAMES = new Set(['light', 'dark', 'high-contrast', 'hc']);

function tokenType(type: string | undefined, value: string): DesignToken['type'] {
  const t = (type ?? '').toLowerCase();
  if (t.includes('color') || t.includes('colour') || parseColor(value)) return 'color';
  if (t.includes('font')) return 'font';
  if (t.includes('dimension') || t.includes('spacing') || /^[\d.]+(px|rem|em|%)$/.test(value)) return 'dimension';
  return 'other';
}

function walkDtcg(node: unknown, name: string[], theme: string, out: DesignToken[]): void {
  if (!node || typeof node !== 'object') return;
  const rec = node as Record<string, unknown>;
  if (typeof rec.$value === 'string' || typeof rec.$value === 'number') {
    const value = String(rec.$value);
    out.push({ name: name.join('.'), type: tokenType(typeof rec.$type === 'string' ? rec.$type : undefined, value), value, theme });
    return;
  }
  for (const [key, child] of Object.entries(rec)) {
    if (key.startsWith('$')) continue;
    const nextTheme = THEME_NAMES.has(key) ? (key === 'hc' ? 'high-contrast' : key) : theme;
    walkDtcg(child, [...name, key], nextTheme, out);
  }
}

function walkFigma(json: Record<string, unknown>, out: DesignToken[]): boolean {
  const variables = json.variables;
  if (!Array.isArray(variables)) return false;
  const modes = new Map<string, string>();
  if (Array.isArray(json.modes)) {
    for (const mode of json.modes) {
      if (!mode || typeof mode !== 'object') continue;
      const m = mode as Record<string, unknown>;
      if (typeof m.id === 'string' && typeof m.name === 'string') modes.set(m.id, m.name);
    }
  }
  for (const variable of variables) {
    if (!variable || typeof variable !== 'object') continue;
    const v = variable as Record<string, unknown>;
    const name = typeof v.name === 'string' ? v.name : 'token';
    const values = (v.resolvedValuesByMode ?? v.valuesByMode) as Record<string, unknown> | undefined;
    if (!values || typeof values !== 'object') continue;
    for (const [modeId, raw] of Object.entries(values)) {
      const value = typeof raw === 'string' || typeof raw === 'number' ? String(raw) : (raw && typeof raw === 'object' && '$value' in raw ? String((raw as { $value: unknown }).$value) : '');
      if (!value) continue;
      const modeName = (modes.get(modeId) ?? modeId).toLowerCase();
      const theme = modeName.includes('dark') ? 'dark' : modeName.includes('contrast') ? 'high-contrast' : modeName.includes('light') ? 'light' : 'default';
      out.push({ name, type: tokenType(typeof v.type === 'string' ? v.type : undefined, value), value, theme });
    }
  }
  return out.length > 0;
}

/** Read a DTCG file or a Figma Variables export. File contents only. */
export function parseTokenFile(text: string): DesignToken[] {
  const json = JSON.parse(text) as unknown;
  if (!json || typeof json !== 'object') throw new Error('Token file must be a JSON object.');
  const out: DesignToken[] = [];
  if (!walkFigma(json as Record<string, unknown>, out)) walkDtcg(json, [], 'default', out);
  return out;
}

function tally(values: Iterable<string>): Map<string, number> {
  const map = new Map<string, number>();
  for (const value of values) map.set(value, (map.get(value) ?? 0) + 1);
  return map;
}

function scanText(text: string): { colors: string[]; dimensions: string[]; fonts: string[] } {
  const colors = [...text.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)].map((m) => m[0].toLowerCase());
  const dimensions = [...text.matchAll(/(?:margin|padding|gap|font-size|border-radius)(?:-[a-z]+)?\s*:\s*([\d.]+(?:px|rem|em|%))/g)].map((m) => m[1]);
  const fonts = [...text.matchAll(/font-family\s*:\s*([^;}{]+)/g)].map((m) => m[1].trim());
  return { colors, dimensions, fonts };
}

function distance(a: Rgb, b: Rgb): number {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

/** Compare a token file with the colours, spacing and type in a project. No network. */
export async function compareTokens(root: string, tokenText: string): Promise<TokenCompare> {
  const tokens = parseTokenFile(tokenText);
  const corpus = await walk(root, { maxFiles: 5000, timeBudgetMs: 20000 });
  const usedColors: string[] = [];
  const usedDimensions: string[] = [];
  const usedFonts: string[] = [];
  for (const file of corpus.files) {
    const text = await readText(file);
    if (!text) continue;
    const hit = scanText(text);
    usedColors.push(...hit.colors);
    usedDimensions.push(...hit.dimensions);
    usedFonts.push(...hit.fonts);
  }
  const colorTokens = tokens.filter((t) => t.type === 'color' && parseColor(t.value));
  const colorValues = new Set(colorTokens.map((t) => t.value.toLowerCase()));
  const dimensionValues = new Set(tokens.filter((t) => t.type === 'dimension').map((t) => t.value));
  const fontValues = new Set(tokens.filter((t) => t.type === 'font').map((t) => t.value.toLowerCase()));
  const missing: { kind: string; value: string; count: number }[] = [];
  for (const [value, count] of tally(usedColors)) {
    if (!colorValues.has(value)) missing.push({ kind: 'color', value, count });
  }
  for (const [value, count] of tally(usedDimensions)) {
    if (!dimensionValues.has(value)) missing.push({ kind: 'dimension', value, count });
  }
  for (const [value, count] of tally(usedFonts)) {
    if (!fontValues.has(value.toLowerCase())) missing.push({ kind: 'font', value, count });
  }
  const usedAll = new Set([...usedColors, ...usedDimensions, ...usedFonts.map((f) => f.toLowerCase())]);
  const unusedTokens = tokens.filter((t) => !usedAll.has(t.value.toLowerCase())).map((t) => ({ name: t.name, value: t.value, theme: t.theme }));
  const nearMisses: TokenCompare['nearMisses'] = [];
  for (const value of new Set(usedColors)) {
    const rgb = parseColor(value);
    if (!rgb || colorValues.has(value)) continue;
    let best: { token: DesignToken; distance: number } | undefined;
    for (const token of colorTokens) {
      const other = parseColor(token.value);
      if (!other) continue;
      const d = distance(rgb, other);
      if (!best || d < best.distance) best = { token, distance: d };
    }
    if (best && best.distance > 0 && best.distance <= 48) {
      nearMisses.push({ value, token: best.token.name, tokenValue: best.token.value, distance: Math.round(best.distance) });
    }
  }
  const themes = [...new Set(tokens.map((t) => t.theme))].sort();
  const pairs: TokenCompare['pairs'] = [];
  for (const theme of themes) {
    const cols = colorTokens.filter((t) => t.theme === theme);
    const unique = [...new Map(cols.map((t) => [t.value.toLowerCase(), t])).values()];
    for (let i = 0; i < unique.length; i++) {
      for (let j = i + 1; j < unique.length; j++) {
        const a = parseColor(unique[i].value);
        const b = parseColor(unique[j].value);
        if (!a || !b) continue;
        pairs.push({ theme, a: unique[i].value, b: unique[j].value, ratio: Math.round(contrastRatio(a, b) * 100) / 100 });
      }
    }
  }
  const themeNote = themes.length === 1 && themes[0] === 'default'
    ? 'The token file has no light, dark, or high-contrast group. Pairs use the one set in the file.'
    : 'Pairs are grouped by the light, dark, or high-contrast group in the token file.';
  return {
    themes,
    missingFromTokens: missing.sort((a, b) => a.kind.localeCompare(b.kind) || b.count - a.count || a.value.localeCompare(b.value)),
    unusedTokens: unusedTokens.sort((a, b) => a.name.localeCompare(b.name)),
    nearMisses: nearMisses.sort((a, b) => a.distance - b.distance || a.value.localeCompare(b.value)),
    pairs,
    swatches: colorTokens.map((t) => ({ name: t.name, value: t.value, theme: t.theme })),
    note: `${themeNote} This is a file comparison. It is not a conformance claim.`,
  };
}

export function renderTokenCompareMarkdown(report: TokenCompare): string {
  const line = (rows: string[]): string => rows.join('\n');
  return line([
    '# Token compare',
    '',
    report.note,
    '',
    '## In code, not in the token file',
    '',
    report.missingFromTokens.length ? report.missingFromTokens.map((m) => `- ${m.kind} \`${m.value}\` × ${m.count}`).join('\n') : 'None.',
    '',
    '## Tokens not used in code',
    '',
    report.unusedTokens.length ? report.unusedTokens.map((t) => `- \`${t.name}\` ${t.value} (${t.theme})`).join('\n') : 'None.',
    '',
    '## Near misses',
    '',
    report.nearMisses.length ? report.nearMisses.map((n) => `- \`${n.value}\` is close to \`${n.token}\` (${n.tokenValue}), distance ${n.distance}.`).join('\n') : 'None.',
    '',
    '## Contrast pairs',
    '',
    report.pairs.length ? report.pairs.map((p) => `- ${p.theme}: \`${p.a}\` / \`${p.b}\` ratio ${p.ratio}`).join('\n') : 'None.',
    '',
  ]);
}

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));
}

export function renderTokenCompareHtml(report: TokenCompare): string {
  const swatch = report.swatches.map((s) => `<li><span class="swatch" style="background:${esc(s.value)}"></span><code>${esc(s.name)}</code> ${esc(s.value)} <span>${esc(s.theme)}</span></li>`).join('');
  const rows = report.pairs.map((p) => `<tr><td>${esc(p.theme)}</td><td><code>${esc(p.a)}</code></td><td><code>${esc(p.b)}</code></td><td>${p.ratio}</td></tr>`).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Token compare</title>
<style>body{font:16px/1.5 sans-serif;margin:1rem;color:#1D1B19;background:#FBFAF8} .swatch{display:inline-block;width:1.5rem;height:1.5rem;border:1px solid #1D1B19;vertical-align:middle} ul{padding:0;list-style:none} li{margin:.25rem 0} .tablewrap{overflow-x:auto} table{border-collapse:collapse;width:100%} td,th{border:1px solid #1D1B19;padding:.25rem .5rem;text-align:left} @media (prefers-color-scheme:dark){body{color:#FBFAF8;background:#141210}}</style></head>
<body><h1>Token compare</h1><p>${esc(report.note)}</p><h2 id="swatches">Token swatches</h2><ul>${swatch || '<li>None.</li>'}</ul>
<h2>Contrast pairs</h2><div class="tablewrap"><table><thead><tr><th>Theme</th><th>A</th><th>B</th><th>Ratio</th></tr></thead><tbody>${rows || '<tr><td colspan="4">None.</td></tr>'}</tbody></table></div></body></html>`;
}

export function tokenReportHash(report: TokenCompare): string {
  return createHash('sha256').update(JSON.stringify(report)).digest('hex');
}

export function tokenFileInside(root: string, file: string): boolean {
  const abs = path.resolve(file);
  const base = path.resolve(root);
  return abs === base || abs.startsWith(base + path.sep);
}
