// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

/** Small source conversions that keep line numbers, so findings still point at the real line. */

const blank = (s: string): string => s.replace(/[^\r\n]/g, ' ');

const MARKUP_COMMENT_EXT = new Set(['.html', '.htm', '.jsx', '.tsx', '.vue', '.svelte', '.astro', '.ejs', '.hbs', '.handlebars', '.njk', '.liquid', '.twig', '.erb', '.cshtml', '.razor', '.php', '.mdx']);
const STYLE_COMMENT_EXT = new Set(['.css', '.scss', '.sass', '.styl', '.less', '.pcss', '.postcss']);
const JS_COMMENT_EXT = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mdx', '.astro']);
const SLASH_LINE_EXT = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.mdx', '.astro', '.scss', '.sass', '.styl', '.less']);

const keepBreaks = (text: string, from: number, to: number, out: string[]): void => {
  for (let i = from; i < to; i++) out[i] = text[i] === '\n' || text[i] === '\r' ? text[i] : ' ';
};

/**
 * Blank comment text in place. Length and line breaks stay the same, so later findings keep the real line.
 * Strings are skipped, so `"http://x"` and `"/*"` do not hide the code after them.
 */
export function blankComments(text: string, ext: string): string {
  const markup = MARKUP_COMMENT_EXT.has(ext);
  const style = STYLE_COMMENT_EXT.has(ext);
  const js = JS_COMMENT_EXT.has(ext);
  const slashLine = SLASH_LINE_EXT.has(ext);
  if (!markup && !style && !js) return text;
  const out = text.split('');
  const n = text.length;
  let i = 0;
  while (i < n) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '"' || c === "'" || ((js || markup) && c === '`')) {
      const q = c;
      i++;
      while (i < n) {
        if (text[i] === '\\') { i += 2; continue; }
        if (text[i] === q) { i++; break; }
        if (q !== '`' && (text[i] === '\n' || text[i] === '\r')) break;
        i++;
      }
      continue;
    }
    if (markup && text.startsWith('<!--', i)) {
      const end = text.indexOf('-->', i + 4);
      const stop = end < 0 ? n : end + 3;
      keepBreaks(text, i, stop, out);
      i = stop;
      continue;
    }
    if ((markup || js) && c === '{' && next === '/' && text[i + 2] === '*') {
      const end = text.indexOf('*/', i + 3);
      let stop = end < 0 ? n : end + 2;
      if (end >= 0 && text[stop] === '}') stop++;
      keepBreaks(text, i, stop, out);
      i = stop;
      continue;
    }
    if ((style || js || markup) && c === '/' && next === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? n : end + 2;
      keepBreaks(text, i, stop, out);
      i = stop;
      continue;
    }
    if (slashLine && c === '/' && next === '/') {
      let stop = i + 2;
      while (stop < n && text[stop] !== '\n' && text[stop] !== '\r') stop++;
      keepBreaks(text, i, stop, out);
      i = stop;
      continue;
    }
    i++;
  }
  return out.join('');
}

/** Native HTML `<template>` content is inert until cloned. Vue and Angular templates are not blanked here. */
export function blankInertTemplates(text: string): string {
  const out = text.split('');
  const open = /<template\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = open.exec(text))) {
    const innerStart = m.index + m[0].length;
    let depth = 1;
    const tag = /<\/?template\b[^>]*>/gi;
    tag.lastIndex = innerStart;
    let close: RegExpExecArray | null;
    let innerEnd = text.length;
    while ((close = tag.exec(text))) {
      if (close[0][1] === '/') depth--;
      else depth++;
      if (depth === 0) { innerEnd = close.index; break; }
    }
    keepBreaks(text, innerStart, innerEnd, out);
    open.lastIndex = innerEnd;
  }
  return out.join('');
}

const STRINGS_AND_COMMENTS = /'(?:\\.|[^'\\\r\n])*'?|"(?:\\.|[^"\\\r\n])*"?|`(?:\\.|[^`\\])*`?|\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$(?![\s\S]))/g;

/** Plain .js files count as markup only when they clearly contain JSX. HTML inside strings does not count. */
export function looksLikeJsx(source: string): boolean {
  // Closing quotes are optional so one unclosed quote is scanned once; such a match is kept as it was.
  const text = source.replace(STRINGS_AND_COMMENTS, (m) => (/^["'`]/.test(m) && (m.length < 2 || m[m.length - 1] !== m[0]) ? m : '""'));
  return /(?:\breturn|=>|[(=?:&|])\s*(?:\(\s*)?<(?:>|[A-Za-z][\w.:-]*[\s/>])/.test(text) && /<\/[A-Za-z][\w.:-]*>|<\/>|\/>/.test(text);
}

/** Code samples in MDX are examples, not the page. */
export const stripMdxCode = (text: string): string => text.replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1[ \t]*$|`[^`\r\n]*`/gm, blank);

/**
 * Indented Sass and Stylus to brace syntax, one output line per input line.
 * shortcut: selectors continued over several lines and mixin calls are read loosely; use the compiled CSS if that matters.
 */
export function indentedToCss(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.split('//')[0].trimEnd());
  const indent = (l: string): number => l.length - l.trimStart().length;
  const open: number[] = [];
  const out = lines.map(() => '');
  let last = -1;
  const close = (depth: number): void => {
    while (open.length && depth <= open[open.length - 1]) {
      out[last] += '}';
      open.pop();
    }
  };
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const depth = indent(lines[i]);
    close(depth);
    let j = i + 1;
    while (j < lines.length && !lines[j].trim()) j++;
    if (j < lines.length && indent(lines[j]) > depth) {
      out[i] = `${lines[i]}{`;
      open.push(depth);
    } else {
      const decl = /^(\s*)([\w-]+)(?:\s*:\s*|\s+)(\S.*?);?$/.exec(lines[i]);
      out[i] = decl ? `${decl[1]}${decl[2]}: ${decl[3]};` : lines[i];
    }
    last = i;
  }
  if (last >= 0) close(-1);
  return out.join('\n');
}

/** Offset of the first thing that makes a text invalid JSON, or the text length when it just ends early. */
export function jsonErrorOffset(text: string): number {
  let i = 0;
  const space = (): void => {
    while (/\s/.test(text[i] ?? '')) i++;
  };
  const token = (re: RegExp): boolean => {
    re.lastIndex = i;
    const m = re.exec(text);
    if (m) i += m[0].length;
    return Boolean(m);
  };
  const string = (): boolean => token(/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y);
  const value = (): boolean => {
    space();
    const first = text[i];
    if (first !== '{' && first !== '[') return string() || token(/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y);
    const end = first === '{' ? '}' : ']';
    i++;
    space();
    if (text[i] === end) return ++i > 0;
    for (;;) {
      if (first === '{') {
        space();
        if (!string()) return false;
        space();
        if (text[i] !== ':') return false;
        i++;
      }
      if (!value()) return false;
      space();
      if (text[i] === end) return ++i > 0;
      if (text[i] !== ',') return false;
      i++;
    }
  };
  if (value()) space();
  return i;
}

let lineCacheText = '';
let lineCacheStarts: number[] = [0];

/** Newline offsets for one text. Cached so a file with many hits stays linear. */
function lineStarts(text: string): number[] {
  if (text === lineCacheText) return lineCacheStarts;
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  lineCacheText = text;
  lineCacheStarts = starts;
  return starts;
}

/** 1-based line and column of an offset. */
export function lineColumn(text: string, offset: number): { line: number; column: number } {
  const starts = lineStarts(text);
  const at = Math.max(0, Math.min(offset, text.length));
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= at) lo = mid;
    else hi = mid - 1;
  }
  return { line: lo + 1, column: at - starts[lo] + 1 };
}

/** Start and exclusive end of a hit. A tag runs through its closing `>`. */
export function spanAt(text: string, index: number, length?: number): { line: number; column: number; endLine: number; endColumn: number } {
  const start = lineColumn(text, Math.max(0, index));
  const len = length ?? (text[index] === '<' ? Math.max(1, (text.indexOf('>', index) < 0 ? index + 1 : text.indexOf('>', index) + 1) - index) : 1);
  const end = lineColumn(text, Math.min(text.length, Math.max(0, index) + len));
  return { line: start.line, column: start.column, endLine: end.line, endColumn: end.column };
}
