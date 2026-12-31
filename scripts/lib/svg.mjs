// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Themed SVG diagrams and bar charts. No scripts, fonts or network.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const LIGHT = '--bg:#fbfaf7;--card:#ffffff;--fg:#1c1a17;--muted:#5b564f;--line:#bdb5a8;--brand:#8a3b12;--brand2:#f8e6da;--blue:#0b5cad;--blue2:#e4eefa;--green:#1d6b3f;--green2:#e2f3e9;--amber:#7a5200;--amber2:#fbf0d0;--red:#9a1f1f;--red2:#fbe4e4;--grid:#e7e2d8';
const DARK = '--bg:#12100e;--card:#1b1815;--fg:#f2eee7;--muted:#bdb5a8;--line:#575045;--brand:#f0a070;--brand2:#3a2417;--blue:#8fc0f0;--blue2:#14283d;--green:#8fd6a8;--green2:#16301f;--amber:#f0d070;--amber2:#33290d;--red:#ff9a9a;--red2:#3b1717;--grid:#2c2822';
const RULES_CSS = `text{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;fill:var(--fg)}
.h{font-size:22px;font-weight:700}.t{font-size:15px;font-weight:700}.s{font-size:12.5px;fill:var(--muted)}.m{font-family:ui-monospace,Consolas,"Liberation Mono",monospace;font-size:12.5px}
.n{font-size:12px;font-weight:700;fill:#fff}.ax{font-size:12px;fill:var(--muted)}.lbl{font-size:12px;font-weight:600;fill:var(--muted)}`;
// theme: 'auto' follows the viewer's OS (used by GitHub and direct links); 'light' and 'dark' are fixed (used by the docs site toggle)
const styleFor = (theme) => `<style>
${theme === 'auto' ? `:root{${LIGHT}}
@media (prefers-color-scheme:dark){:root{${DARK}}}` : `:root{${theme === 'dark' ? DARK : LIGHT}}`}
${RULES_CSS}
</style>
<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--muted)"/></marker></defs>`;

export const TONES = {
  brand: ['var(--brand)', 'var(--brand2)'],
  blue: ['var(--blue)', 'var(--blue2)'],
  green: ['var(--green)', 'var(--green2)'],
  amber: ['var(--amber)', 'var(--amber2)'],
  red: ['var(--red)', 'var(--red2)'],
  plain: ['var(--line)', 'var(--card)'],
};

export class Svg {
  constructor(w, h, title, desc) {
    this.w = w; this.h = h; this.title = title; this.desc = desc; this.parts = [];
  }
  add(s) { this.parts.push(s); return this; }
  text(x, y, str, cls = 't', anchor = 'start') { return this.add(`<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${esc(str)}</text>`); }
  heading(str, sub) {
    this.text(24, 36, str, 'h');
    if (sub) this.text(24, 58, sub, 's');
    return this;
  }
  node(x, y, w, h, { tone = 'plain', title, sub = [], mono = false, num }) {
    const [stroke, fill] = TONES[tone];
    this.add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`);
    const lines = (Array.isArray(sub) ? sub : [sub]).filter(Boolean);
    const total = 1 + lines.length;
    const lh = 19;
    let ty = y + h / 2 - ((total - 1) * lh) / 2 + 5;
    this.text(x + w / 2, ty, title, mono ? 't m' : 't', 'middle');
    lines.forEach((l, i) => this.text(x + w / 2, ty + lh * (i + 1), l, mono ? 's m' : 's', 'middle'));
    if (num !== undefined) {
      this.add(`<circle cx="${x + 4}" cy="${y + 4}" r="12" fill="${stroke}"/>`);
      this.text(x + 4, y + 8.5, String(num), 'n', 'middle');
    }
    return this;
  }
  diamond(cx, cy, w, h, { tone = 'amber', lines }) {
    const [stroke, fill] = TONES[tone];
    this.add(`<polygon points="${cx},${cy - h / 2} ${cx + w / 2},${cy} ${cx},${cy + h / 2} ${cx - w / 2},${cy}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`);
    const lh = 17;
    lines.forEach((l, i) => this.text(cx, cy - ((lines.length - 1) * lh) / 2 + i * lh + 4, l, 't', 'middle'));
    return this;
  }
  arrow(points, { label, dashed = false, lx, ly } = {}) {
    const d = points.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
    this.add(`<path d="${d}" fill="none" stroke="var(--muted)" stroke-width="1.8" ${dashed ? 'stroke-dasharray="6 5"' : ''} marker-end="url(#ah)"/>`);
    if (label) {
      const a = points[0]; const b = points[points.length - 1];
      this.text(lx ?? (a[0] + b[0]) / 2, ly ?? (a[1] + b[1]) / 2 - 7, label, 'lbl', 'middle');
    }
    return this;
  }
  line(x1, y1, x2, y2, cls = '') { return this.add(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--grid)" stroke-width="1" ${cls}/>`); }
  rect(x, y, w, h, fill, rx = 4) { return this.add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`); }
  render(theme = 'auto') {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" role="img" aria-labelledby="t d">
<title id="t">${esc(this.title)}</title>
<desc id="d">${esc(this.desc)}</desc>
${styleFor(theme)}
<rect width="${this.w}" height="${this.h}" fill="var(--bg)"/>
${this.parts.join('\n')}
</svg>
`;
  }
  files(name) {
    return { [name]: this.render('auto'), [name.replace(/\.svg$/, '.light.svg')]: this.render('light'), [name.replace(/\.svg$/, '.dark.svg')]: this.render('dark') };
  }
}

export function barChart({ title, desc, heading, sub, rows, series, max = 100, width = 1040, labelW = 330, unit = '%', ticks = [0, 25, 50, 75, 100] }) {
  const rowH = 20 + series.length * 18;
  const h = 130 + rows.length * rowH;
  const s = new Svg(width, h, title, desc);
  s.heading(heading, sub);
  const x0 = labelW + 24; const x1 = width - 90; const span = x1 - x0;
  ticks.forEach((t) => {
    const x = x0 + (t / max) * span;
    s.line(x, 90, x, h - 44);
    s.text(x, h - 26, `${t}${unit}`, 'ax', 'middle');
  });
  series.forEach((se, i) => {
    s.rect(24 + i * 190, 70, 14, 14, se.color, 3);
    s.text(44 + i * 190, 82, se.name, 'ax');
  });
  rows.forEach((r, ri) => {
    const y = 98 + ri * rowH;
    s.text(24, y + 20 + (series.length - 1) * 8, r.label.length > 46 ? `${r.label.slice(0, 45)}...` : r.label, 's');
    series.forEach((se, si) => {
      const v = r.values[si];
      const by = y + si * 18;
      if (v === null || v === undefined) { s.text(x0 + 6, by + 13, 'n/a', 'ax'); return; }
      s.rect(x0, by + 2, Math.max(2, (v / max) * span), 13, se.color, 3);
      s.text(x0 + (v / max) * span + 8, by + 14, `${Math.round(v)}${unit}`, 'ax');
    });
  });
  return s;
}
