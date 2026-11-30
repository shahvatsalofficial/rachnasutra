/** Small source conversions that keep line numbers, so findings still point at the real line. */

const blank = (s: string): string => s.replace(/[^\r\n]/g, ' ');

const STRINGS_AND_COMMENTS = /'(?:\\.|[^'\\\r\n])*'|"(?:\\.|[^"\\\r\n])*"|`(?:\\.|[^`\\])*`|\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$(?![\s\S]))/g;

/** Plain .js files count as markup only when they clearly contain JSX. HTML inside strings does not count. */
export function looksLikeJsx(source: string): boolean {
  const text = source.replace(STRINGS_AND_COMMENTS, '""');
  return /(?:\breturn|=>|[(=?:&|])\s*\(?\s*<(?:>|[A-Za-z][\w.:-]*[\s/>])/.test(text) && /<\/[A-Za-z][\w.:-]*>|<\/>|\/>/.test(text);
}

/** Code samples in MDX are examples, not the page. */
export const stripMdxCode = (text: string): string => text.replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1[ \t]*$|`[^`\r\n]*`/gm, blank);

/**
 * Indented Sass and Stylus to brace syntax, one output line per input line.
 * shortcut: selectors continued over several lines and mixin calls are read loosely; use the compiled CSS if that matters.
 */
export function indentedToCss(text: string): string {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\/\/.*$/, '').trimEnd());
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
      const decl = /^(\s*)([\w-]+)(?:\s*:\s*|\s+)(.+?);?$/.exec(lines[i]);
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

/** 1-based line and column of an offset. */
export function lineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset).split('\n');
  return { line: before.length, column: before[before.length - 1].length + 1 };
}
