// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Builds narrow SVG flow diagrams and numbered text versions from flows/*.mmd.
import { DOCS, esc, main, read, write } from './lib/check.mjs';

export const FLOWS = ['how-it-works', 'architecture', 'setup', 'ci-use', 'results'];
export const WIDTH = 360;
const THEMES = {
  light: { bg: '#fbfaf7', card: '#ffffff', fg: '#1c1a17', muted: '#5b564f', brand: '#8a3b12' },
  dark: { bg: '#12100e', card: '#1b1815', fg: '#f2eee7', muted: '#bdb5a8', brand: '#f0a070' },
};

export function parseFlow(text) {
  const errors = [];
  const nodes = new Map();
  const edges = [];
  let title = '';
  let desc = '';
  const lines = text.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('%%'));
  if (lines.shift() !== 'flowchart TD') errors.push('must start with flowchart TD');
  const node = (s) => {
    const m = /^([A-Z]\w*)(?:\["([^"\]]+)"\])?$/.exec(s.trim());
    if (!m) { errors.push(`bad node ${s}`); return null; }
    if (m[2]) nodes.set(m[1], m[2]);
    else if (!nodes.has(m[1])) errors.push(`unknown node ${m[1]}`);
    return m[1];
  };
  for (const l of lines) {
    if (l.startsWith('accTitle:')) { title = l.slice(9).trim(); continue; }
    if (l.startsWith('accDescr:')) { desc = l.slice(9).trim(); continue; }
    const parts = l.split('-->');
    if (parts.length !== 2) { errors.push(`bad line ${l}`); continue; }
    const [a, b] = parts.map(node);
    if (a && b) edges.push([a, b]);
  }
  if (!title) errors.push('no title');
  if (!desc) errors.push('no desc');
  if (!nodes.size) errors.push('no steps');
  if (/<script|javascript:|https?:|\/\/|\bclick\b|</i.test(text)) errors.push('script or external link');
  return { title, desc, nodes: [...nodes].map(([id, label]) => ({ id, label })), edges, errors };
}

function wrap(s, n = 34) {
  const out = [];
  let line = '';
  for (const w of s.split(/\s+/)) {
    if (line && (line + ' ' + w).length > n) { out.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  if (line) out.push(line);
  return out;
}

const parents = (f, id) => f.edges.filter((e) => e[1] === id).map((e) => f.nodes.findIndex((n) => n.id === e[0]) + 1);

export function svg(f, theme) {
  const c = THEMES[theme];
  const parts = [];
  let y = 20;
  for (const l of wrap(f.title, 30)) { y += 20; parts.push(`<text x="16" y="${y}" font-size="17" font-weight="700" fill="${c.fg}">${esc(l)}</text>`); }
  y += 16;
  f.nodes.forEach((n, i) => {
    const from = parents(f, n.id);
    const lines = wrap(n.label);
    const note = from.length && from[0] !== i ? `after step ${from.join(', ')}` : '';
    const h = 20 + lines.length * 18 + (note ? 16 : 0);
    if (i) parts.push(`<line x1="36" y1="${y - 14}" x2="36" y2="${y}" stroke="${c.muted}" stroke-width="2"/>`);
    parts.push(`<rect x="12" y="${y}" width="${WIDTH - 24}" height="${h}" rx="10" fill="${c.card}" stroke="${c.brand}" stroke-width="1.5"/>`);
    parts.push(`<text x="36" y="${y + 25}" font-size="14" font-weight="700" text-anchor="middle" fill="${c.brand}">${i + 1}</text>`);
    lines.forEach((l, k) => parts.push(`<text x="58" y="${y + 25 + k * 18}" font-size="14" fill="${c.fg}">${esc(l)}</text>`));
    if (note) parts.push(`<text x="58" y="${y + 23 + lines.length * 18}" font-size="12" fill="${c.muted}">${esc(note)}</text>`);
    y += h + 14;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${y}" width="${WIDTH}" height="${y}" role="img" aria-labelledby="t d" font-family="system-ui, sans-serif">\n<title id="t">${esc(f.title)}</title>\n<desc id="d">${esc(f.desc)}</desc>\n<rect width="${WIDTH}" height="${y}" fill="${c.bg}"/>\n${parts.join('\n')}\n</svg>\n`;
}

export function textVersion(f) {
  return f.nodes.map((n, i) => { const p = parents(f, n.id); return `${i + 1}. ${n.label}${p.length && p[0] !== i ? ` (after step ${p.join(', ')})` : ''}`; }).join('\n');
}

export function build(root) {
  const files = {};
  const flows = [];
  for (const name of FLOWS) {
    const f = parseFlow(read(`flows/${name}.mmd`, root));
    if (f.errors.length) throw new Error(`flows/${name}.mmd: ${f.errors.join('; ')}`);
    flows.push({ name, ...f });
    const light = svg(f, 'light');
    files[`flows/${name}.svg`] = light;
    files[`flows/${name}.txt`] = `${f.title}\n\n${f.desc}\n\n${textVersion(f)}\n`;
    files[`${DOCS}/diagrams/flow-${name}.svg`] = light;
    files[`${DOCS}/diagrams/flow-${name}.light.svg`] = light;
    files[`${DOCS}/diagrams/flow-${name}.dark.svg`] = svg(f, 'dark');
  }
  return { files, flows };
}

main(import.meta.url, 'build-flows', () => { for (const [f, b] of Object.entries(build().files)) write(f, b); return []; });
