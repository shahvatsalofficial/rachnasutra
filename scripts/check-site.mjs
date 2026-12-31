// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Checks the built docs site: menu, changelog, links and anchors, HTML against
// Markdown, wording on menu pages, no third-party loads and page weight.
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { DOCS, HTML, ROOT, at, has, main, read, rootArg, unesc, words } from './lib/check.mjs';
import { renderPage, stripMarkers } from './lib/markdown.mjs';
import { CHANGELOG_PAGE, MENU, THEMES, changelogPage, liveUrl } from './site.mjs';

export const BUDGET = 300 * 1024;
export const MAX_AVERAGE = 25;
export const MAX_SENTENCE = 60;
export const BANNED = /\b(leverag\w*|utili[sz]e\w*|seamless\w*|paradigm\w*|facilitat\w*|cutting-edge|best-in-class|world-class|revolutionary|game-chang\w*|synerg\w*)\b/i;
const REMOTE = /<(?:script|img|iframe|source|video|audio|embed|object)\b[^<>]*\s(?:src|srcset|data)\s*=\s*["']?(?:https?:)?\/\/|<link\b(?![^<>]*rel=["'](?:canonical|alternate))[^<>]*\shref\s*=\s*["']?(?:https?:)?\/\/|@import[^;]{0,200}\/\/|url\(\s*["']?(?:https?:)?\/\//i;
const TRACKER = /googletagmanager|google-analytics|gtag\(|dataLayer|plausible\.io|clarity\.ms|hotjar|segment\.(?:io|com)|mixpanel|matomo|sendBeacon|document\.cookie/i;

export const pages = (root = ROOT) => readdirSync(at(HTML, root)).filter((f) => f.endsWith('.html')).sort();
export const article = (html) => {
  const a = html.indexOf('<article>\n');
  const b = html.lastIndexOf('\n</article>');
  return a < 0 || b < a ? null : html.slice(a + 10, b);
};
const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => unesc(m[1])));

export function checkMenu(name, html) {
  const navs = [...html.matchAll(/<nav id="topnav"[^>]*>([\s\S]*?)<\/nav>/g)];
  if (navs.length !== 1) return [`${name}: ${navs.length} site menus`];
  const got = [...navs[0][1].matchAll(/<a href="([^"]+)"[^>]*>([^<]*)<\/a>/g)].map((m) => `${unesc(m[2])}=${m[1]}`);
  const want = MENU.map(([l, h]) => `${l}=${h}`);
  const errors = got.join('|') === want.join('|') ? [] : [`${name}: menu is ${got.join(', ')}`];
  for (const t of THEMES) if (!html.includes(`<option value="${t}">`)) errors.push(`${name}: no ${t} theme`);
  return errors;
}

export function checkLinks(name, html, load) {
  const errors = [];
  for (const [, raw] of html.matchAll(/<(?:a|link|img|script|source)\b[^>]*?\s(?:href|src)="([^"]*)"/g)) {
    const href = unesc(raw);
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) continue;
    const [p, hash] = href.split('#');
    const file = decodeURI(p.split('?')[0]);
    const target = file ? path.posix.normalize(file) : name;
    const body = load(target);
    if (body === null) { errors.push(`${name}: broken link ${href}`); continue; }
    if (hash && target.endsWith('.html') && !ids(body).has(decodeURIComponent(hash))) errors.push(`${name}: broken anchor ${href}`);
  }
  return [...new Set(errors)];
}

export function checkTracking(name, text) {
  const errors = [];
  if (REMOTE.test(text)) errors.push(`${name}: loads a third-party resource`);
  const code = name.endsWith('.html') ? [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n') : text;
  if (TRACKER.test(code)) errors.push(`${name}: contains tracking code`);
  return errors;
}

/** Bytes of the page plus every local stylesheet, script and manifest it loads. */
export function weight(name, html, size) {
  let total = Buffer.byteLength(html);
  for (const [, src] of html.matchAll(/<(?:script\b[^>]*\ssrc|link\b[^>]*rel="(?:stylesheet|manifest)"[^>]*\shref)="([^"]+)"/g)) total += size(src);
  return total;
}

export function sentences(md) {
  const out = [];
  let fence = false;
  for (const line of md.split('\n')) {
    if (line.startsWith('```')) { fence = !fence; continue; }
    if (fence || /^\s*(\||#|!\[|<)/.test(line) || !line.trim()) continue;
    const text = line.replace(/^\s*(?:[-*]|\d+\.|>)\s*/, '').replace(/ More: .*$/, '').replace(/`[^`]*`/g, 'code').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_]/g, '');
    for (const s of text.split(/(?<=[.!?])\s+/)) if (words(s).length > 2) out.push(s);
  }
  return out;
}

export function checkWording(name, md) {
  const list = sentences(md);
  if (!list.length) return [`${name}: no prose to check`];
  const errors = [];
  const sizes = list.map((s) => words(s).length);
  const avg = sizes.reduce((a, b) => a + b, 0) / sizes.length;
  if (avg > MAX_AVERAGE) errors.push(`${name}: average sentence is ${avg.toFixed(1)} words`);
  list.forEach((s, i) => { if (sizes[i] > MAX_SENTENCE) errors.push(`${name}: ${sizes[i]}-word sentence "${s.slice(0, 60)}"`); });
  const bad = BANNED.exec(list.join(' '));
  if (bad) errors.push(`${name}: banned word "${bad[0]}"`);
  return errors;
}

export function check(root = ROOT) {
  if (!has(HTML, root)) return ['NOT_RUN: docs site is not built'];
  const errors = [];
  const cache = new Map();
  const load = (f) => {
    if (f.startsWith('..') || !has(`${HTML}/${f}`, root)) return null;
    if (!f.endsWith('.html')) return '';
    if (!cache.has(f)) cache.set(f, read(`${HTML}/${f}`, root));
    return cache.get(f);
  };
  const size = (f) => (has(`${HTML}/${f}`, root) ? statSync(at(`${HTML}/${f}`, root)).size : 0);
  for (const [label, page] of MENU) if (!has(`${HTML}/${page}`, root)) errors.push(`menu page ${label} (${page}) is missing`);
  const changelog = changelogPage(read('CHANGELOG.md', root));
  if (!has(CHANGELOG_PAGE, root) || read(CHANGELOG_PAGE, root) !== changelog) errors.push(`${CHANGELOG_PAGE}: differs from CHANGELOG.md`);

  for (const f of ['docs.css', 'docs.js', 'search-index.js']) {
    if (!has(`${HTML}/${f}`, root)) errors.push(`${f}: missing`);
    else if (f !== 'search-index.js') errors.push(...checkTracking(f, read(`${HTML}/${f}`, root)));
  }
  for (const name of pages(root)) {
    const html = load(name);
    errors.push(...checkMenu(name, html), ...checkLinks(name, html, load), ...checkTracking(name, html));
    const w = weight(name, html, size);
    if (w >= BUDGET) errors.push(`${name}: ${w} bytes, budget ${BUDGET}`);
    if (/^\d\d-/.test(name)) {
      const src = `${DOCS}/${name.replace(/\.html$/, '.md')}`;
      if (!has(src, root)) errors.push(`${name}: no Markdown source`);
      else if (article(html) !== renderPage(path.posix.basename(src), stripMarkers(read(src, root))).html) errors.push(`${name}: HTML differs from ${src}`);
    }
  }
  for (const [, page] of MENU) {
    if (page === 'index.html') {
      const home = read(`${DOCS}/home.html`, root).replace(/<\/(p|h\d|li|div)>/g, '\n').replace(/<[^>]+>/g, ' ').split('\n').map((l) => unesc(l.replace(/\s+/g, ' ').trim())).filter(Boolean).join('\n');
      errors.push(...checkWording('home.html', home));
      continue;
    }
    const src = `${DOCS}/${page.replace(/\.html$/, '.md')}`;
    if (!has(src, root)) continue;
    let md = stripMarkers(read(src, root));
    // Older releases are history; the current release is what is checked.
    if (src === CHANGELOG_PAGE) md = md.split(/^(?=## \d)/m).slice(0, 2).join('');
    errors.push(...checkWording(src, md));
  }
  const readme = read('README.md', root);
  for (const [label, page] of MENU) if (!readme.includes(`(${liveUrl(page)})`)) errors.push(`README.md: no link to the live ${label} page`);
  return errors;
}

main(import.meta.url, 'check-site', () => check(rootArg()));
