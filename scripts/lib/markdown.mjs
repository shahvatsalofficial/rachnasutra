// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// The Markdown renderer for the docs site. No dependencies.
import { parseFaq } from '../faq.mjs';
import { REPO } from './check.mjs';

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slug = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function inline(text, ctx) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => {
    codes.push(`<code>${esc(c)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = esc(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    let h = href.replace(/&amp;/g, '&');
    const external = /^https?:/.test(h);
    if (!external && !h.startsWith('#')) {
      const m = /^([^#]*)(#.*)?$/.exec(h);
      let p = m[1];
      if (p.endsWith('.md') && !p.startsWith('../')) p = p.replace(/\.md$/, '.html');
      else if (p.startsWith('../../')) p = `${REPO}/blob/main/${p.replace(/^(\.\.\/)+/, '')}`;
      h = p + (m[2] ?? '');
    }
    return `<a href="${esc(h)}"${external || h.startsWith(REPO) ? ' rel="noopener"' : ''}>${label}</a>`;
  });
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[+i]);
}

function figureHtml(src, alt, cap) {
  const svg = /\.svg$/.test(src) && !/\.(light|dark)\.svg$/.test(src);
  const imgs = svg
    ? `<img class="t-light" src="${esc(src.replace(/\.svg$/, '.light.svg'))}" alt="${esc(alt)}" width="800" height="360" loading="lazy" decoding="async"><img class="t-dark" src="${esc(src.replace(/\.svg$/, '.dark.svg'))}" alt="${esc(alt)}" width="800" height="360" loading="lazy" decoding="async">`
    : `<img src="${esc(src)}" alt="${esc(alt)}" width="800" height="360" loading="lazy" decoding="async">`;
  return `<figure class="shot"><a href="${esc(src)}" class="zoom" aria-label="Enlarge: ${esc(alt)}">${imgs}</a>${cap ? `<figcaption>${inline(cap)}</figcaption>` : ''}<span class="hint">Tap or click to enlarge</span></figure>`;
}

const plain = (s) => String(s).replace(/<[^>]+>/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim();

/** Unique region name for a docs table. Same heading and columns get a counter. */
export function tableLabel(heading, head, used) {
  const cols = head.map(plain).filter(Boolean).join(', ');
  const base = heading && cols ? `${heading}: ${cols}` : heading || cols || 'Table';
  const n = (used.get(base) ?? 0) + 1;
  used.set(base, n);
  return n === 1 ? base : `${base} (${n})`;
}

export function convert(md) {
  const lines = md.replace(/\r\n/g, '\n').replace(/^<!-- \/?gen:[\w-]+ -->$/gm, '').split('\n');
  const out = [];
  const toc = [];
  const used = new Map();
  let heading = '';
  let i = 0;
  const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre class="code" data-lang="${esc(lang)}"><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }
    if (/^<(svg|div|figure|details|section|table)\b/.test(line)) {
      const buf = [];
      while (i < lines.length && lines[i].trim() !== '') buf.push(lines[i++]);
      out.push(buf.join('\n'));
      continue;
    }
    const img = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$/.exec(line);
    if (img) {
      const [, alt, src, cap] = img;
      out.push(figureHtml(src, alt, cap));
      i++;
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const id = slug(h[2]);
      if (level === 2 || level === 3) toc.push({ level, id, text: h[2].replace(/`/g, '') });
      heading = plain(h[2]);
      out.push(`<h${level} id="${id}">${inline(h[2])}${level > 1 ? `<a class="anchor" href="#${id}" aria-label="Link to this section">#</a>` : ''}</h${level}>`);
      i++;
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push(`<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(tableLabel(heading, head, used))}"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, k) => (k === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      const text = buf.join(' ');
      const note = /^\*\*(Note|Warning|Important|Tip)[:.]?\*\*/i.exec(text);
      out.push(`<blockquote class="${note ? `callout callout-${note[1].toLowerCase()}` : ''}">${inline(text)}</blockquote>`);
      continue;
    }
    const li = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (li) {
      const items = [];
      const ordered = /\d+\./.test(li[2]);
      while (i < lines.length) {
        const m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
        if (m) {
          items.push({ indent: m[1].length, text: m[3] });
          i++;
        } else if (/^\s{2,}\S/.test(lines[i]) && items.length) {
          items[items.length - 1].text += ` ${lines[i].trim()}`;
          i++;
        } else break;
      }
      const render = (list, depth) => {
        let html = '';
        let n = 0;
        while (n < list.length) {
          const item = list[n];
          const kids = [];
          let m = n + 1;
          while (m < list.length && list[m].indent > item.indent) kids.push(list[m++]);
          html += `<li>${inline(item.text)}${kids.length ? render(kids, depth + 1) : ''}</li>`;
          n = m;
        }
        return `<${ordered && depth === 0 ? 'ol' : 'ul'}>${html}</${ordered && depth === 0 ? 'ol' : 'ul'}>`;
      };
      out.push(render(items, 0));
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|>\s?|!\[|\s*([-*]|\d+\.)\s|<(svg|div|figure|details|section|table)\b)/.test(lines[i]) && !(lines[i].includes('|') && lines[i + 1] && isTableSep(lines[i + 1]))) buf.push(lines[i++]);
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return { html: out.join('\n'), toc };
}

// Each question becomes a <details> accordion. CSS handles open motion; no JS required.
// Prefer id before class. Sync tests match id in any attribute order (see plain-language.test.mjs).
export function faqDetails(md) {
  const [head, rest] = md.replace(/\r\n/g, '\n').split(/^## Frequently asked questions$/m);
  const blocks = parseFaq(md).map((f) => `<details id="${slug(f.question)}" class="faq-item"><summary>${inline(f.question)}</summary><div class="faq-a"><div><p>${inline(f.answer)}</p></div></div></details>`);
  const after = /^## /m.exec(rest);
  // One contiguous HTML block (no blank lines) so convert() keeps the accordion intact.
  return `${head}## Frequently asked questions\n\n<div class="faq-list">\n${blocks.join('\n')}\n</div>\n\n${after ? rest.slice(after.index) : ''}`;
}

export const stripMarkers = (md) => md.replace(/\r\n/g, '\n').replace(/^<!-- \/?gen:[\w-]+ -->\n/gm, '');
export const renderPage = (file, md) => convert(file.startsWith('14-') ? faqDetails(md) : md);
