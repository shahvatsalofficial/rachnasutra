import { createContext, Script } from 'node:vm';
import { composite, contrastRatio, parseColor, type Rgb } from './color.js';
import { TW_COLOR } from './tw-color.js';
import { excerpt } from './redact.js';
import { DESIGN_QUALITY_RULES, designQualityHits } from './design-quality.js';
import { EXTRA_RULES, extraHits } from './rules-pack.js';
import { spanAt } from './syntax.js';
import type { Category, Confidence, Evidence, Severity, SourceFile } from './types.js';

export interface RawHit {
  suppressedReason?: string;
  rule: string;
  category: Category;
  title: string;
  severity: Severity;
  confidence: Confidence;
  file: string;
  line?: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
  evidence: Evidence[];
  criterion?: string;
  user_impact: string;
  recommended_fix: string;
  verification: string;
  limitations: string;
}

export interface RuleDoc {
  id: string;
  title: string;
  category: Category;
  severity: Severity;
  criterion?: string;
}

export interface Doc {
  file: SourceFile;
  text: string;
  kind: 'markup' | 'style' | 'other';
  isHtmlDoc: boolean;
  /** Original file text when `text` was rewritten (same line breaks). Excerpts come from here. */
  source?: string;
}

export const MARKUP_EXT = new Set(['.html', '.htm', '.jsx', '.tsx', '.vue', '.svelte', '.astro', '.ejs', '.hbs', '.handlebars', '.njk', '.liquid', '.twig', '.erb', '.cshtml', '.razor', '.php', '.mdx']);
export const STYLE_EXT = new Set(['.css', '.scss', '.sass', '.styl', '.less', '.pcss', '.postcss']);
export const CODE_EXT = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
/** Extensions the CLI reads. The pre-commit hook file pattern uses this same list. */
export const SUPPORTED_EXT = [...new Set([...MARKUP_EXT, ...STYLE_EXT, ...CODE_EXT])].sort();

const MAX_HITS_PER_RULE_PER_FILE = 15;

/** Per-file lookups, built once. Without them every hit rescans the file and large files take quadratic time. */
let memoText: string | undefined;
const memo = new Map<string, number[]>();
let lineMemo: { text: string; lines: string[] } | undefined;

/** Sorted start offsets of every match of a global regex in the text. */
function positions(text: string, re: RegExp): number[] {
  if (text !== memoText) {
    memo.clear();
    memoText = text;
  }
  const key = `${re.source}/${re.flags}`;
  let at = memo.get(key);
  if (!at) memo.set(key, (at = Array.from(text.matchAll(re), (m) => m.index)));
  return at;
}

/** How many sorted offsets are below the index. */
function countBelow(at: number[], index: number): number {
  let lo = 0;
  let hi = at.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (at[mid] < index) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Offset of the last match before the index, or -1. */
const lastBefore = (text: string, re: RegExp, index: number): number => {
  const at = positions(text, re);
  return at[countBelow(at, index) - 1] ?? -1;
};

export function lineAt(text: string, index: number): number {
  return countBelow(positions(text, /\n/g), index) + 1;
}

function lineText(text: string, line: number): string {
  if (lineMemo?.text !== text) lineMemo = { text, lines: text.split(/\r?\n/) };
  return lineMemo.lines[line - 1] ?? '';
}

// Open-ended repeats after a tag name are bounded: unbounded ones make a hostile file take quadratic time.
/** Attribute-aware tag matcher: tolerates `>` inside quoted values and JSX braces. */
const ATTRS = `((?:"[^"]*"|'[^']*'|\\{[^{}]*\\}|[^>"'{}]){0,500})`;
const tagRe = (names: string): RegExp => new RegExp(`<(${names})\\b${ATTRS}>`, 'g');

const hasAttr = (attrs: string, name: string): boolean => new RegExp(`(^|[\\s"'}])${name}\\s*(=|(?=[\\s/>]|$))`, 'i').test(attrs);
const attrVal = (attrs: string, name: string): string | undefined => {
  const m = new RegExp(`(?:^|[\\s"'}])${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{([^{}]*)\\})`, 'i').exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
};
const hasSpread = (attrs: string): boolean => /\{\s*\.\.\./.test(attrs);
/** Element is removed from the accessibility tree or not rendered, so name rules do not apply. */
const isHidden = (attrs: string): boolean =>
  /\baria-hidden\s*=\s*["']?true/i.test(attrs) || /(^|[\s"'])hidden(\s|=|$|\/)/i.test(attrs) || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attrs);
const VOID_TAG = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;
/** Ranges covered by a hidden, aria-hidden or display:none ancestor, including the ancestor tag. */
function hiddenRanges(text: string): [number, number][] {
  const ranges: [number, number][] = [];
  const stack: { name: string; hidden: boolean }[] = [];
  let openAt = -1;
  for (const m of text.matchAll(/<\/?([A-Za-z][\w:-]*)\b([^>]*)\/?>/g)) {
    const close = m[0].startsWith('</');
    const name = m[1];
    if (close) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].name.toLowerCase() !== name.toLowerCase()) continue;
        const wasHidden = stack[i].hidden;
        stack.length = i;
        if (wasHidden && !stack.some((s) => s.hidden) && openAt >= 0) {
          ranges.push([openAt, m.index + m[0].length]);
          openAt = -1;
        }
        break;
      }
      continue;
    }
    const parentHidden = stack.some((s) => s.hidden);
    const hidden = parentHidden || isHidden(m[2]);
    if (hidden && openAt < 0) openAt = m.index;
    if (VOID_TAG.test(name) || m[0].endsWith('/>')) {
      if (hidden && !parentHidden) {
        ranges.push([m.index, m.index + m[0].length]);
        if (!stack.some((s) => s.hidden)) openAt = -1;
      }
      continue;
    }
    stack.push({ name, hidden });
  }
  if (openAt >= 0) ranges.push([openAt, text.length]);
  return ranges;
}
const inHidden = (ranges: [number, number][], index: number): boolean => ranges.some(([a, b]) => index >= a && index < b);
const focusBase = (part: string): string => part.replace(/:focus-visible|:focus-within|:focus\b/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();
const visibleFocus = (body: string): boolean => {
  if (/box-shadow\s*:\s*(?!none\b)/i.test(body)) return true;
  const outline = /(?:^|[;\s])outline\s*:\s*([^;]+)/i.exec(body);
  if (outline && !/^(none|0)\b/i.test(outline[1].trim())) return true;
  return /outline-width\s*:\s*(?!0\b)\d/i.test(body);
};
const printOnly = (query: string): boolean => {
  const q = query.toLowerCase();
  return /\bprint\b/.test(q) && !/\bnot\s+print\b/.test(q) && !/\bscreen\b|\ball\b/.test(q);
};
function printRanges(css: string): [number, number][] {
  const out: [number, number][] = [];
  for (const m of css.matchAll(/@media\b([^{]+)\{/gi)) {
    if (!printOnly(m[1])) continue;
    let depth = 1;
    let i = m.index + m[0].length;
    for (; i < css.length && depth; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
    }
    out.push([m.index, i]);
  }
  return out;
}
const nonEmptyAttr = (attrs: string, name: string): boolean => {
  const v = attrVal(attrs, name);
  return v !== undefined && v.trim() !== '';
};
/** True when the index sits inside <pre>, <code>, a Jekyll highlight block or a Markdown fence (a code sample, not a document). */
function insideCode(t: string, index: number): boolean {
  const count = (re: RegExp): number => countBelow(positions(t, re), index);
  return count(/<(pre|code)\b/gi) > count(/<\/(pre|code)>/gi) || count(/\{%\s*highlight/g) > count(/\{%\s*endhighlight/g) || count(/```/g) % 2 === 1;
}
/** Template or runtime-localisation syntax means the final text or markup is not visible to a static scan. */
const TEMPLATED = /\{%|\{\{|<%|<\?|@include|@yield|@section|\$\{/;
/** Comments and preceding declarations can leak into the selector text of nested (SCSS) or minified CSS. */
function cleanSelector(raw: string): string {
  let s = raw.replace(/#\{[^}]*\}/g, 'X').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|\n)\s*\/\/[^\n]*/g, '\n');
  const cut = Math.max(s.lastIndexOf(';'), s.lastIndexOf('}'));
  if (cut >= 0) s = s.slice(cut + 1);
  return s.trim().replace(/\s+/g, ' ');
}
/** What a static scan can tell about the name an element's content provides. */
function contentName(inner: string): 'named' | 'unknown' | 'empty' | 'no-text' {
  if (TEMPLATED.test(inner) || /data-l10n|data-i18n|\bi18n\b|\bv-t\b/i.test(inner)) return 'unknown';
  if (/\{[^{}]*\}/.test(inner) || /<[A-Z][A-Za-z0-9.]*/.test(inner)) return 'unknown';
  const imgs = [...inner.matchAll(/<img\b([^>]{0,2000})>/gi)];
  if (imgs.some((m) => nonEmptyAttr(m[1], 'alt') || nonEmptyAttr(m[1], 'aria-label') || nonEmptyAttr(m[1], 'title'))) return 'named';
  if (/<svg\b[^>]{0,2000}aria-label\s*=\s*["'][^"']+["']/i.test(inner) || /<svg\b[\s\S]*?<title\b[^>]{0,2000}>\s*[^<\s]/i.test(inner)) return 'named';
  if (/\baria-label\s*=\s*["'][^"']+["']/i.test(inner)) return 'named';
  const text = inner.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]{0,2000}>/g, '').replace(/&nbsp;|\s/g, '');
  if (text) return 'named';
  return /<[a-z]/i.test(inner) ? 'no-text' : 'empty';
}

/** An unclosed block runs to the end of the file, so it is read once instead of once per opening tag. */
export const STYLE_BLOCK = /<style\b[^<>]{0,2000}>([\s\S]*?)(?:<\/style>|$(?![\s\S]))/gi;

/** Text between two elements that shows they can sit in different branches of one condition. */
const BRANCH = /\)\s*:\s*[(<]|>\s*:\s*[(<]|\{%-?\s*(?:else|elsif|elif|when)\b|\{\{\s*else\b|\{:else|@else|<%-?\s*(?:else|elsif)\b|<\?php\s+else|\bv-else(?:-if)?\b|\*ngIf|@case\b|\belse\s*[{(:]|\breturn\s*[(<]/;

export interface RuleCtx {
  docs: Doc[];
  assets: { rel: string; size: number }[];
  imageBudgetBytes: number;
  /** Findings reported per rule and file. */
  maxPerRule?: number;
  /** Receives hits over the per-file limit, so the report can say how many it left out. */
  overflow?: RawHit[];
  /** Receives findings silenced by a comment; they do not use up the per-file limit. */
  suppressed?: RawHit[];
  /** Receives every disable comment found, with whether it silenced anything. */
  directives?: Directive[];
  /** YYYY-MM-DD used to expire comments. */
  today?: string;
  /** Receives one entry per text colour pair that could not be measured. */
  unmeasured?: string[];
  /** Longest the rules may spend on one file. */
  fileTimeLimitMs?: number;
  /** Receives the files on which the rules were stopped. */
  timedOut?: Set<string>;
  /** When false, skip rules that need the whole project, such as RS-RESP-003. */
  projectWide?: boolean;
}

// the only use of vm: its timeout can stop a pattern that is already running. No file content is evaluated.
const sandbox: { work?: () => void } = {};
createContext(sandbox);
const CALL = new Script('work()');

const DIRECTIVE = /(?:<!--|\/\*|\/\/|\{#|\{\{!-{0,2}|<%#|^[ \t]*#)[ \t]*rachnasutra-disable-(next-line|line|file)[ \t]+((?:RS-[A-Z0-9]+-\d{3}[ \t,]*)+)(.*?)(?=--\}\}|-->|\*\/|#\}|%>|\r?$)/gm;

/** Removed from excerpts, so adding the comment does not change a finding's fingerprint. */
const SAME_LINE_DIRECTIVE = /[ \t]*(?:\{\/\*|<!--|\/\*|\/\/|\{#|\{\{!-{0,2}|<%#|#)[ \t]*rachnasutra-disable-line\b.*?(?:--\}\}|-->|\*\/\}?|#\}|%>|$)/g;

/** One rule named by one disable comment. */
export interface Directive {
  file: string;
  /** Line of the comment. */
  at: number;
  /** Line it silences; 0 means the whole file. */
  target: number;
  rule: string;
  reason?: string;
  /** Why it silences nothing. */
  problem?: string;
  used: boolean;
}

/** A rule ID and a reason after "--" are required; "until=YYYY-MM-DD" makes the comment expire. */
function suppressions(docs: Doc[], today: string): Map<string, Directive> {
  const out = new Map<string, Directive>();
  for (const d of docs) {
    const text = d.source ?? d.text;
    for (const m of text.matchAll(DIRECTIVE)) {
      // a comment shown as a code sample is documentation, not an instruction
      if (insideCode(text, m.index)) continue;
      const at = lineAt(text, m.index);
      const target = m[1] === 'file' ? 0 : m[1] === 'line' ? at : at + 1;
      const until = /\buntil=(\S+)/.exec(m[3])?.[1];
      const reason = /--\s*(.*)$/.exec(m[3].replace(/\buntil=\S+/, ''))?.[1].trim();
      let problem: string | undefined;
      if (!reason) problem = 'no reason after "--"';
      else if (until && (!/^\d{4}-\d{2}-\d{2}$/.test(until) || Number.isNaN(Date.parse(until)))) problem = `"until=${until}" is not a date`;
      else if (until && until < today) problem = `expired on ${until}`;
      for (const rule of m[2].match(/RS-[A-Z0-9]+-\d{3}/g) ?? []) {
        out.set(`${d.file.rel}|${rule}|${target}`, { file: d.file.rel, at, target, rule, reason, problem, used: false });
      }
    }
  }
  return out;
}


/** Cached, and cut before the patterns run: a long minified line with many hits must not be rescanned in full. */
let excerptMemo: { line: string; out: string } | undefined;
function lineExcerpt(line: string): string {
  if (excerptMemo?.line !== line) excerptMemo = { line, out: excerpt(line.slice(0, 4000).replace(SAME_LINE_DIRECTIVE, '')) };
  return excerptMemo.out;
}

/** A background that stays readable when blur and translucency are switched off. */
const SOLID_BACKGROUND = /(?:^|;)\s*background(?:-color)?\s*:\s*(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})(?![0-9a-f])|rgb\(\s*\d+[\s,]+\d+[\s,]+\d+\s*\)|white\b|black\b)/i;

/** Rules for reduced transparency, forced colours and focus hidden under a fixed bar. All need a person. */
function preferenceRules(blocks: { doc: Doc; text: string; offset: number }[], projectWide: boolean, push: (hit: RawHit) => void): void {
  const reducedTransparency = blocks.some((b) => /prefers-reduced-transparency/.test(b.text));
  const scrollOffset = blocks.some((b) => /scroll-(?:padding|margin)/.test(b.text));
  let bar: { doc: Doc; index: number } | undefined;
  for (const b of blocks) {
    for (const m of b.text.matchAll(/(?<![^{}])([^{}]+)\{([^{}]*)\}/g)) {
      const body = m[2];
      const at = (re: RegExp): number => b.offset + m.index + m[1].length + 1 + body.search(re);
      if (!reducedTransparency && /(?:^|[;\s-])backdrop-filter\s*:\s*(?!none)/i.test(body) && !SOLID_BACKGROUND.test(body)) {
        push(mk(b.doc, at(/backdrop-filter/i), {
          rule: 'RS-A11Y-042', category: 'accessibility', title: 'Blurred translucent background with no reduced-transparency or solid fallback', severity: 'low', confidence: 'medium',
          user_impact: 'People who turn transparency off, or have low vision, may not be able to read text over the blur.',
          recommended_fix: 'Add a solid background colour, or a @media (prefers-reduced-transparency: reduce) rule that removes the blur.',
          verification: 'Turn on reduced transparency in the OS and read the text on this surface.',
          limitations: 'The solid fallback may be set in another rule or by script.',
        }));
      }
      const shadowOnlyFocus = /:focus/.test(m[1]) && /(?:^|;)\s*box-shadow\s*:\s*(?!none)/i.test(body) && /(?:^|;)\s*outline\s*:\s*(?:none|0)\s*(?:!important\s*)?(?:;|$)/i.test(body) && !/(?:^|;)\s*border(?:-[a-z]+)?\s*:/i.test(body);
      if (shadowOnlyFocus || /forced-color-adjust\s*:\s*none/i.test(body)) {
        push(mk(b.doc, at(shadowOnlyFocus ? /box-shadow/i : /forced-color-adjust/i), {
          rule: 'RS-A11Y-043', category: 'accessibility', title: shadowOnlyFocus ? 'Focus is shown only by box-shadow' : 'forced-color-adjust: none overrides the user\'s colours', severity: 'medium', confidence: 'medium',
          criterion: 'WCAG 2.2: 2.4.7 Focus Visible',
          user_impact: 'In forced-colours mode shadows are removed and the chosen colours matter, so focus or content can disappear.',
          recommended_fix: shadowOnlyFocus ? 'Use outline: 2px solid transparent together with the shadow.' : 'Remove forced-color-adjust: none, or add styles for @media (forced-colors: active).',
          verification: 'Turn on a contrast theme in Windows and tab through the page.',
          limitations: 'Another rule may add a visible outline for the same element.',
        }));
      }
      if (!bar && /position\s*:\s*(?:sticky|fixed)/i.test(body)) {
        const top = /(?:^|;)\s*top\s*:\s*0/i.test(body);
        const bottom = /(?:^|;)\s*bottom\s*:\s*0/i.test(body);
        // both edges means a panel or overlay, not a bar
        if (top !== bottom) bar = { doc: b.doc, index: at(/position/i) };
      }
    }
  }
  if (projectWide && bar && !scrollOffset) {
    push(mk(bar.doc, bar.index, {
      rule: 'RS-A11Y-044', category: 'accessibility', title: 'Sticky or fixed bar with no scroll-padding', severity: 'low', confidence: 'medium',
      criterion: 'WCAG 2.2: 2.4.11 Focus Not Obscured (Minimum)',
      user_impact: 'A focused control can scroll underneath the bar, so keyboard users cannot see it.',
      recommended_fix: 'Set scroll-padding-top or scroll-padding-bottom on html to the height of the bar.',
      verification: 'Tab through a long page and check the focused control is never under the bar.',
      limitations: 'Scrolling may be offset by script.',
    }));
  }
}

function mk(
  doc: Doc,
  index: number,
  base: Omit<RawHit, 'file' | 'line' | 'evidence'>,
): RawHit {
  const span = spanAt(doc.text, index);
  return { ...base, file: doc.file.rel, ...span, evidence: [{ path: doc.file.rel, ...span, excerpt: lineExcerpt(lineText(doc.source ?? doc.text, span.line)) }] };
}

/**
 * Custom properties a static scan can trust: declared in :root, html or * with one value everywhere.
 * A name that a theme or media query redefines has no single value, so it stays unresolved.
 */
function rootVariables(blocks: { text: string }[]): Map<string, string> {
  const seen = new Map<string, Set<string>>();
  const everywhere = new Map<string, Set<string>>();
  for (const b of blocks) {
    for (const rule of b.text.matchAll(/(?<![^{}])([^{}]+)\{([^{}]*)\}/g)) {
      const root = /^(?::root|html|\*)(?:\s*,\s*(?::root|html|\*))*$/.test(cleanSelector(rule[1]));
      for (const d of rule[2].matchAll(/(?<![\w-])(--[\w-]{1,100})\s*:\s*([^;]{1,200})/g)) {
        for (const map of root ? [seen, everywhere] : [everywhere]) {
          if (!map.has(d[1])) map.set(d[1], new Set());
          map.get(d[1])?.add(d[2].trim().toLowerCase());
        }
      }
    }
  }
  return new Map([...seen].filter(([name]) => everywhere.get(name)?.size === 1).map(([name, v]) => [name, [...v][0]]));
}

/** Replace var(--x, fallback) with the known value or the fallback. */
function resolveVars(value: string, vars: Map<string, string>, depth = 0): string {
  if (depth > 5 || !value.includes('var(')) return value;
  const next = value.replace(/var\(\s*(--[\w-]{1,100})\s*(?:,\s*((?:[^()]|\([^()]{0,100}\)){0,200}))?\)/g,
    (all, name: string, fallback?: string) => vars.get(name) ?? fallback?.trim() ?? all);
  return next === value ? value : resolveVars(next, vars, depth + 1);
}

const PREPROC_SKIP = /^(?:media|import|charset|supports|keyframes|font-face|page|namespace|layer|container|use|forward|mixin|include|function|return|if|else|each|for|while)$/i;

/** Simple SCSS `$name` and Less `@name` colours declared in one stylesheet. A name with two values stays unresolved. */
function preprocVariables(text: string): Map<string, string> {
  const seen = new Map<string, Set<string>>();
  for (const m of text.matchAll(/(?:^|[;\s{])([$@][A-Za-z_][\w-]{0,99})\s*:\s*([^;{}]{1,200})/g)) {
    const name = m[1];
    if (name.startsWith('@') && PREPROC_SKIP.test(name.slice(1))) continue;
    const value = m[2].replace(/!\s*default/i, '').trim();
    if (!seen.has(name)) seen.set(name, new Set());
    seen.get(name)?.add(value.toLowerCase());
  }
  return new Map([...seen].filter(([, values]) => values.size === 1).map(([name, values]) => [name, [...values][0]]));
}

/** Replace `$name` and `@name` with the value declared in the same file. */
function resolvePreproc(value: string, vars: Map<string, string>, depth = 0): string {
  if (depth > 5 || !/[$@]/.test(value)) return value;
  const next = value.replace(/(?<![\w-])([$@][A-Za-z_][\w-]{0,99})\b/g, (all, name: string) => vars.get(name) ?? all);
  return next === value ? value : resolvePreproc(next, vars, depth + 1);
}

/** The colour a declaration value paints. The background shorthand may put other words after it. */
function colorValue(raw: string, vars: Map<string, string>, preproc?: Map<string, string>): Rgb | null {
  const resolved = preproc ? resolvePreproc(raw, preproc) : raw;
  const v = resolveVars(resolved.replace(/!\s*important/i, '').trim(), vars);
  return parseColor(v) ?? parseColor(/^(?:#[0-9a-fA-F]+|[a-zA-Z-]+\([^()]{0,100}\)|[a-zA-Z]+)(?=\s|$)/.exec(v)?.[0] ?? '');
}

/** Text over background, or null when either cannot be measured. See-through text is blended first. */
function textRatio(fg: string, bg: string, vars: Map<string, string>, preproc?: Map<string, string>): number | null {
  const f = colorValue(fg, vars, preproc);
  const g = colorValue(bg, vars, preproc);
  // what shows through a see-through background is unknown
  if (!f || !g || g.a !== undefined) return null;
  return contrastRatio(composite(f, g), g);
}

/** WCAG 1.4.3 exempts text of inactive controls. */
const isDisabled = (attrs: string): boolean => /(^|[\s"'}])disabled(?=[\s=/>]|$)|\baria-disabled\s*=\s*["'{]?\s*true/i.test(attrs);
/** The opening tag around an attribute. */
const tagAround = (t: string, index: number): string => {
  const start = t.lastIndexOf('<', index);
  return t.slice(Math.max(start, index - 2000), index) + t.slice(index, index + 500).split(/>(?=\s*(?:<|$))/)[0];
};
const DISABLED_SELECTOR = /:disabled|\[disabled|\[aria-disabled\s*=\s*["']?true|[.-](?:is-)?disabled\b/i;
const disabledSelector = (selector: string): boolean =>
  selector.split(',').every((part) => DISABLED_SELECTOR.test(part.replace(/:not\([^()]{0,100}\)/g, '')));

/** One Tailwind colour utility, with an optional `dark:` prefix. Opacity modifiers stay unresolved. */
function twUtility(cls: string, variant: '' | 'dark', prop: 'text' | 'bg'): string | undefined {
  const prefix = variant ? `${variant}:` : '';
  const hex = new RegExp(`(?:^|\\s)${prefix}${prop}-\\[(#[0-9a-fA-F]{3,6})\\]`).exec(cls);
  if (hex) return hex[1];
  const name = new RegExp(`(?:^|\\s)${prefix}${prop}-([a-z]+(?:-\\d{2,3})?)(?=\\s|$)`).exec(cls);
  if (!name || name[1].includes('/')) return undefined;
  return TW_COLOR[name[1]];
}

/** Tailwind arbitrary hex utilities and JSX style objects. Named palettes and the cascade are not resolved. */
function reportUtilityContrast(d: Doc, t: string, vars: Map<string, string>, push: (h: RawHit) => void, unmeasured: (what: string) => void): void {
  const judge = (index: number, fgRaw: string, bgRaw: string, where: string, theme?: string): void => {
    if (isDisabled(tagAround(t, index))) return;
    const ratio = textRatio(fgRaw, bgRaw, vars);
    if (ratio === null) return unmeasured(`${d.file.rel}:${lineAt(t, index)}`);
    if (ratio >= 4.5) return;
    const named = theme ? `${theme} theme: ` : '';
    push(mk(d, index, {
      rule: 'RS-A11Y-013', category: 'accessibility',
      title: `Text contrast ${ratio.toFixed(2)}:1 is below 4.5:1 (${named}${fgRaw} on ${bgRaw})`,
      severity: ratio < 3 ? 'high' : 'medium', confidence: 'medium',
      criterion: 'WCAG 2.2: 1.4.3 Contrast (Minimum)',
      user_impact: 'Low-vision users and anyone in bright light may be unable to read this text.',
      recommended_fix: 'Darken the text or lighten the background until the ratio is at least 4.5:1.',
      verification: 'Re-run the audit and check the rendered pair.',
      limitations: where,
    }));
  };
  for (const m of t.matchAll(/\b(?:class|className)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{`([^`]*)`\})/g)) {
    const cls = m[1] ?? m[2] ?? m[3] ?? '';
    const lightFg = twUtility(cls, '', 'text');
    const lightBg = twUtility(cls, '', 'bg');
    const hasDark = /(?:^|\s)dark:(?:text|bg)-/.test(cls);
    const darkFg = twUtility(cls, 'dark', 'text') ?? lightFg;
    const darkBg = twUtility(cls, 'dark', 'bg') ?? lightBg;
    const where = 'Tailwind utilities on one class string. Opacity modifiers, CSS variables and the cascade are not resolved.';
    if (lightFg && lightBg) judge(m.index, lightFg, lightBg, where, hasDark ? 'light' : undefined);
    if (hasDark && darkFg && darkBg) judge(m.index, darkFg, darkBg, where, 'dark');
    else if (hasDark && (lightFg || lightBg || twUtility(cls, 'dark', 'text') || twUtility(cls, 'dark', 'bg'))) {
      unmeasured(`${d.file.rel}:${lineAt(t, m.index)}`);
    }
  }
  for (const m of t.matchAll(/\b(?:style|css)=\{\{([\s\S]{0,2000}?)\}\}|\b(?:styled(?:\.\w+|\([^()]{0,500}\))|css)\(\{([^{}]*)\}\)/g)) {
    const body = m[1] ?? m[2];
    if (/\.\.\./.test(body)) continue;
    const fg = /(?:^|[,{])\s*color\s*:\s*['"]([^'"]+)['"]/.exec(body);
    const bg = /(?:^|[,{])\s*background(?:Color)?\s*:\s*['"]([^'"]+)['"]/.exec(body);
    if (fg && bg && !/textShadow|opacity|gradient/i.test(body)) {
      judge(m.index, fg[1], bg[1], 'Style object with two literal colours. Theme variables and spreads are not resolved.');
    }
  }
}

/** Run all deterministic rules. Output order is stable: caller sorts. */
export function runRules(ctx: RuleCtx): RawHit[] {
  const hits: RawHit[] = [];
  const counts = new Map<string, number>();
  const silenced = suppressions(ctx.docs, ctx.today ?? new Date().toISOString().slice(0, 10));
  ctx.directives?.push(...silenced.values());
  const push = (h: RawHit): void => {
    const comment = [silenced.get(`${h.file}|${h.rule}|${h.line}`), silenced.get(`${h.file}|${h.rule}|0`)].find((d) => d && !d.problem);
    if (comment) {
      comment.used = true;
      ctx.suppressed?.push({ ...h, suppressedReason: comment.reason });
      return;
    }
    const key = `${h.rule}|${h.file}`;
    const c = (counts.get(key) ?? 0) + 1;
    counts.set(key, c);
    if (c <= (ctx.maxPerRule ?? MAX_HITS_PER_RULE_PER_FILE)) hits.push(h);
    else ctx.overflow?.push(h);
  };

  const markup = ctx.docs.filter((d) => d.kind === 'markup');
  const unmeasured = (what: string): void => void ctx.unmeasured?.push(what);
  const guard = (file: string, work: () => void): void => {
    if (ctx.timedOut?.has(file)) return;
    sandbox.work = work;
    try {
      CALL.runInContext(sandbox, { timeout: ctx.fileTimeLimitMs ?? 10000 });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ERR_SCRIPT_EXECUTION_TIMEOUT') throw e;
      ctx.timedOut?.add(file);
    } finally {
      sandbox.work = undefined;
    }
  };
  const styleBlocks: { doc: Doc; text: string; offset: number; selector?: string }[] = [];
  for (const d of ctx.docs) {
    if (d.kind === 'style') styleBlocks.push({ doc: d, text: d.text, offset: 0 });
    if (d.kind === 'markup') {
      for (const m of d.text.matchAll(STYLE_BLOCK)) {
        styleBlocks.push({ doc: d, text: m[1], offset: m.index + m[0].indexOf(m[1]) });
      }
    }
  }

  const vars = rootVariables(styleBlocks);

  // ---- markup rules ----
  for (const d of markup) guard(d.file.rel, () => {
    const t = d.text;
    const hidden = hiddenRanges(t);

    for (const m of t.matchAll(tagRe('img'))) {
      if (hasSpread(m[2])) continue;
      const decorative = /\brole\s*=\s*["'](presentation|none)["']/i.test(m[2]);
      const named = nonEmptyAttr(m[2], 'aria-label') || nonEmptyAttr(m[2], 'aria-labelledby') || nonEmptyAttr(m[2], 'title');
      if (!hasAttr(m[2], 'alt') && !isHidden(m[2]) && !inHidden(hidden, m.index) && !decorative && !named) {
        push(mk(d, m.index, {
          rule: 'RS-A11Y-001', category: 'accessibility', title: 'Image has no alt attribute', severity: 'high', confidence: 'high',
          criterion: 'WCAG 2.2: 1.1.1 Non-text Content',
          user_impact: 'Screen-reader users hear the file name or nothing, and lose the information the image carries.',
          recommended_fix: 'Add a meaningful alt, or alt="" when the image is purely decorative.',
          verification: 'Re-run `rachnasutra accessibility`, then check the image with a screen reader.',
          limitations: 'Whether the alt text is meaningful needs human review.',
        }));
      }
      if (!hasSpread(m[2]) && (!hasAttr(m[2], 'width') || !hasAttr(m[2], 'height')) && !/aspect-ratio/.test(attrVal(m[2], 'style') ?? '')) {
        push(mk(d, m.index, {
          rule: 'RS-PERF-001', category: 'performance', title: 'Image has no explicit width and height', severity: 'low', confidence: 'medium',
          user_impact: 'Late-loading images can shift layout (Cumulative Layout Shift) while the page renders.',
          recommended_fix: 'Set width and height attributes (or CSS aspect-ratio) so the browser reserves space.',
          verification: 'Measure CLS in a lab run (Lighthouse) before and after; compare field data if available.',
          limitations: 'CSS elsewhere may already reserve the space; not measured at runtime.',
        }));
      }
    }

    for (const m of t.matchAll(tagRe('div|span|svg|i|figure'))) {
      if (!/\brole\s*=\s*["']img["']/i.test(m[2]) || hasSpread(m[2]) || isHidden(m[2]) || inHidden(hidden, m.index)) continue;
      const named = nonEmptyAttr(m[2], 'aria-label') || nonEmptyAttr(m[2], 'aria-labelledby') || nonEmptyAttr(m[2], 'title') || nonEmptyAttr(m[2], 'alt');
      const after = t.slice(m.index, m.index + 600);
      const close = after.search(new RegExp(`</${m[1]}>`, 'i'));
      const chunk = close > 0 ? after.slice(0, close) : after.slice(0, 200);
      const inner = contentName(chunk);
      if (!named && inner !== 'named' && inner !== 'unknown') {
        push(mk(d, m.index, {
          rule: 'RS-A11Y-001', category: 'accessibility', title: 'Element with role="img" has no accessible name', severity: 'high', confidence: 'high',
          criterion: 'WCAG 2.2: 1.1.1 Non-text Content',
          user_impact: 'A graphic exposed as an image is announced with no description.',
          recommended_fix: 'Add aria-label, or aria-hidden="true" when the graphic is decorative.',
          verification: 'Re-run the audit and check the accessibility tree.',
          limitations: 'A name computed from a distant aria-labelledby target is not resolved.',
        }));
      }
    }

    const ids = [...t.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].filter((m) => !insideCode(t, m.index) && !TEMPLATED.test(m[1]));
    const seenIds = new Map<string, number>();
    for (const m of ids) {
      const id = m[1];
      const prev = seenIds.get(id);
      if (prev !== undefined) {
        // only one branch of a condition renders, so a person has to decide
        const branched = !d.isHtmlDoc && BRANCH.test(t.slice(Math.max(prev, m.index - 2000), m.index));
        push(mk(d, m.index, {
          rule: 'RS-A11Y-016', category: 'accessibility', title: `Duplicate id "${id}"${branched ? ' (maybe in separate branches)' : ''}`, severity: branched ? 'low' : 'high', confidence: branched ? 'low' : 'high',
          criterion: 'WCAG 2.2: 4.1.1 Parsing (obsolete) and 1.3.1, 4.1.2',
          user_impact: 'Labels, skip links and aria-labelledby can point at the wrong element.',
          recommended_fix: 'Give every id in the file a unique value.',
          verification: 'Re-run the audit. In the browser, document.querySelectorAll("[id]") should not repeat a value in this file.',
          limitations: 'The same id in two files can still collide after a template include. Only this file is checked.',
        }));
      } else seenIds.set(id, m.index);
    }

    for (const m of t.matchAll(tagRe('iframe'))) {
      if (hasSpread(m[2]) || isHidden(m[2]) || inHidden(hidden, m.index)) continue;
      if (!nonEmptyAttr(m[2], 'title') && !nonEmptyAttr(m[2], 'aria-label') && !nonEmptyAttr(m[2], 'aria-labelledby')) {
        push(mk(d, m.index, {
          rule: 'RS-A11Y-017', category: 'accessibility', title: 'Frame has no title', severity: 'high', confidence: 'high',
          criterion: 'WCAG 2.2: 2.4.1 Bypass Blocks, 4.1.2 Name, Role, Value',
          user_impact: 'Screen-reader users hear an unnamed frame and cannot tell whether to enter it.',
          recommended_fix: 'Add a title that says what the frame contains, for example title="Payment form".',
          verification: 'Re-run the audit and listen to the frame in a screen reader.',
          limitations: 'A title set by script after load is not visible here.',
        }));
      }
    }

    if (d.isHtmlDoc && /<nav\b/i.test(t) && !insideCode(t, t.search(/<nav\b/i)) && !/href\s*=\s*["']#[^"']+["']/.test(t)) {
      push(mk(d, Math.max(0, t.search(/<nav\b/i)), {
        rule: 'RS-A11Y-018', category: 'accessibility', title: 'Navigation with no skip link', severity: 'medium', confidence: 'medium',
        criterion: 'WCAG 2.2: 2.4.1 Bypass Blocks',
        user_impact: 'Keyboard users must tab through the whole navigation on every page.',
        recommended_fix: 'Add a skip link as the first focusable control, for example <a href="#main">Skip to content</a>, and a matching id on <main>.',
        verification: 'Tab once from the top of the page. The skip link should appear and move focus to the main content.',
        limitations: 'A skip link in a shared layout file is not visible in this file. Any in-page href counts as a possible skip target.',
      }));
    }

    for (const m of t.matchAll(tagRe('input'))) {
      if (hasSpread(m[2]) || isHidden(m[2])) continue;
      const type = (attrVal(m[2], 'type') ?? 'text').toLowerCase();
      if (!['email', 'tel'].includes(type)) continue;
      if (hasAttr(m[2], 'autocomplete')) continue;
      push(mk(d, m.index, {
        rule: 'RS-A11Y-019', category: 'accessibility', title: `${type} field has no autocomplete attribute`, severity: 'medium', confidence: 'medium',
        criterion: 'WCAG 2.2: 1.3.5 Identify Input Purpose',
        user_impact: 'Browsers and password managers cannot fill the field, and users retype personal data.',
        recommended_fix: type === 'email' ? 'Add autocomplete="email".' : 'Add autocomplete="tel".',
        verification: 'Re-run the audit, then use the browser autofill menu on the field.',
        limitations: 'Only type=email and type=tel are checked. Other personal fields need a human look.',
      }));
    }

    for (const m of t.matchAll(/<h([1-6])\b([^>]{0,2000})>([\s\S]{0,2000}?)<\/h\1>/gi)) {
      if (insideCode(t, m.index) || hasSpread(m[2])) continue;
      const name = contentName(m[3]);
      if (name === 'empty' || name === 'no-text') {
        push(mk(d, m.index, {
          rule: 'RS-A11Y-020', category: 'accessibility', title: `Heading h${m[1]} has no text`, severity: 'medium', confidence: 'medium',
          criterion: 'WCAG 2.2: 1.3.1 Info and Relationships, 2.4.6 Headings and Labels',
          user_impact: 'The heading outline contains an empty entry, so navigation by heading fails.',
          recommended_fix: 'Put the visible heading text inside the element, or remove the heading.',
          verification: 'Re-run the audit and open the browser heading outline.',
          limitations: 'Text injected by script or a child component is not visible.',
        }));
      }
    }

    for (const m of t.matchAll(/<(?!html\b)([a-zA-Z][\w:-]*)\b([^<>]{0,2000}?)\slang\s*=\s*(["'])\s*\3/gi)) {
      if (insideCode(t, m.index)) continue;
      push(mk(d, m.index, {
        rule: 'RS-A11Y-022', category: 'accessibility', title: `<${m[1]}> has an empty lang attribute`, severity: 'medium', confidence: 'high',
        criterion: 'WCAG 2.2: 3.1.2 Language of Parts',
        user_impact: 'Assistive technology may pronounce that passage with the wrong language.',
        recommended_fix: 'Set lang to a real language tag, such as lang="fr", or remove the attribute.',
        verification: 'Re-run the audit.',
        limitations: 'The page language (the html element) is rule RS-A11Y-002. This rule only flags an empty lang on other elements.',
      }));
    }

    reportUtilityContrast(d, t, vars, push, unmeasured);

    if (d.isHtmlDoc) {
      for (const m of t.matchAll(/<html\b([^>]{0,2000})>/gi)) {
        if (insideCode(t, m.index)) continue;
        if (!hasAttr(m[1], 'lang') || attrVal(m[1], 'lang')?.trim() === '') {
          push(mk(d, m.index, {
            rule: 'RS-A11Y-002', category: 'accessibility', title: 'Document has no lang attribute', severity: 'medium', confidence: 'high',
            criterion: 'WCAG 2.2: 3.1.1 Language of Page',
            user_impact: 'Screen readers may pronounce content with the wrong language rules.',
            recommended_fix: 'Add lang to the <html> element, for example <html lang="en">.',
            verification: 'Re-run the audit; confirm with a screen reader that pronunciation is correct.',
            limitations: 'None for the missing attribute; the right language code is a content decision.',
          }));
        }
      }
      const htmlTag = [...t.matchAll(/<html\b/gi)].find((x) => !insideCode(t, x.index));
      const shell = Boolean(htmlTag) || /<!doctype html/i.test(t) || /<head\b/i.test(t);
      const bodyAt = t.search(/<body\b/i);
      const headEnd = t.search(/<\/head>/i);
      const headRegion = t.slice(0, headEnd >= 0 ? headEnd : bodyAt >= 0 ? bodyAt : t.length);
      const templatedHead = TEMPLATED.test(headRegion);
      if (shell && !templatedHead && !/<title\b[^>]{0,2000}>\s*[^<\s][\s\S]{0,2000}?<\/title>/i.test(headRegion)) {
        const idx = Math.max(0, t.search(/<head\b|<html\b/i));
        push(mk(d, idx, {
          rule: 'RS-A11Y-008', category: 'accessibility', title: 'Document has no title', severity: 'medium', confidence: 'high',
          criterion: 'WCAG 2.2: 2.4.2 Page Titled',
          user_impact: 'Users cannot tell tabs, history entries or search results apart.',
          recommended_fix: 'Add a unique, descriptive <title> in <head>.',
          verification: 'Re-run the audit and check the browser tab.',
          limitations: 'A title may be set at runtime by a script.',
        }));
      }
      if (/<head\b/i.test(t) && !templatedHead && !/<meta\b[^>]{0,2000}name\s*=\s*["']viewport["']/i.test(t)) {
        const idx = Math.max(0, t.search(/<head\b/i));
        push(mk(d, idx, {
          rule: 'RS-RESP-001', category: 'responsive', title: 'No viewport meta tag', severity: 'medium', confidence: 'high',
          criterion: 'WCAG 2.2: 1.4.10 Reflow',
          user_impact: 'Mobile browsers render a zoomed-out desktop layout; text and targets become tiny.',
          recommended_fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.',
          verification: 'Open the page at 390x844 in a browser and confirm the layout reflows.',
          limitations: 'A framework layout may inject the tag at build time.',
        }));
      }
      const bodyTemplated = bodyAt >= 0 && /\{\{\s*content|\{%\s*(block|include|yield)|<slot|\{children\}|<%=?\s*yield|@yield|\{\{\{?\s*(body|yield)/.test(t.slice(bodyAt));
      if (shell && bodyAt >= 0 && !bodyTemplated && !/<main\b|role\s*=\s*["']main["']/i.test(t)) {
        push(mk(d, Math.max(0, t.search(/<body\b/i)), {
          rule: 'RS-A11Y-015', category: 'accessibility', title: 'No main landmark', severity: 'low', confidence: 'medium',
          criterion: 'WCAG 2.2: 1.3.1 Info and Relationships, 2.4.1 Bypass Blocks',
          user_impact: 'Keyboard and screen-reader users cannot jump straight to the primary content.',
          recommended_fix: 'Wrap the primary content in <main> and add a skip link if there is repeated navigation.',
          verification: 'Check landmarks with a screen-reader landmark list or the browser accessibility tree.',
          limitations: 'A shared layout file may provide <main> for this page.',
        }));
      }
      // heading order
      const heads = [...t.matchAll(/<h([1-6])\b/gi)].map((m) => ({ level: +m[1], index: m.index }));
      for (let i = 1; i < heads.length; i++) {
        if (heads[i].level - heads[i - 1].level > 1) {
          push(mk(d, heads[i].index, {
            rule: 'RS-A11Y-009', category: 'accessibility', title: `Heading level skips from h${heads[i - 1].level} to h${heads[i].level}`, severity: 'low', confidence: 'medium',
            criterion: 'WCAG 2.2: 1.3.1 Info and Relationships',
            user_impact: 'Heading navigation implies a broken outline; users may miss that sections are related.',
            recommended_fix: 'Use sequential heading levels, and style headings with CSS rather than by level.',
            verification: 'Inspect the heading outline in the browser accessibility tree.',
            limitations: 'Heading order across included partials is not visible to a single-file scan.',
          }));
        }
      }
    }

    for (const m of t.matchAll(/<meta\b([^>]{0,2000})>/gi)) {
      if (!/name\s*=\s*["']viewport["']/i.test(m[1])) continue;
      const content = /content\s*=\s*["']([^"']*)["']/i.exec(m[1])?.[1] ?? '';
      const maxScale = /maximum-scale\s*=\s*([\d.]+)/i.exec(content);
      if (/user-scalable\s*=\s*(no|0)/i.test(content) || (maxScale && parseFloat(maxScale[1]) < 2)) {
        push(mk(d, m.index, {
          rule: 'RS-A11Y-003', category: 'accessibility', title: 'Viewport meta disables or limits zoom', severity: 'high', confidence: 'high',
          criterion: 'WCAG 2.2: 1.4.4 Resize Text',
          user_impact: 'Low-vision users cannot pinch-zoom to read text.',
          recommended_fix: 'Remove user-scalable=no and any maximum-scale below 2 from the viewport meta.',
          verification: 'Pinch-zoom the page on a real device or emulator.',
          limitations: 'None for the declared value.',
        }));
      }
    }

    const labelledIds = new Set([...t.matchAll(/<label\b[^>]{0,2000}\b(?:for|htmlFor)\s*=\s*["']([^"']+)["']/gi)].map((x) => x[1]));
    for (const m of t.matchAll(/<button\b([^>]{0,2000})>([\s\S]{0,2000}?)<\/button>/gi)) {
      if (labelledIds.has(attrVal(m[1], 'id') ?? '\u0000') || hasSpread(m[1]) || isHidden(m[1]) || inHidden(hidden, m.index) || nonEmptyAttr(m[1], 'aria-label') || nonEmptyAttr(m[1], 'aria-labelledby') || nonEmptyAttr(m[1], 'title')) continue;
      const cn = contentName(m[2]);
      if (cn === 'named' || cn === 'unknown') continue;
      push(mk(d, m.index, {
        rule: 'RS-A11Y-004', category: 'accessibility', title: 'Button has no accessible name', severity: 'high', confidence: cn === 'empty' ? 'high' : 'medium',
        criterion: 'WCAG 2.2: 4.1.2 Name, Role, Value',
        user_impact: 'Screen-reader users hear only "button" and cannot tell what it does.',
        recommended_fix: 'Add visible text or an aria-label describing the action.',
        verification: 'Re-run the audit; check the accessible name in the browser accessibility tree.',
        limitations: 'Content injected at runtime would not be seen by static analysis.',
      }));
    }
    for (const m of t.matchAll(/<a\b([^>]{0,2000})>([\s\S]{0,2000}?)<\/a>/gi)) {
      if (!hasAttr(m[1], 'href') || hasSpread(m[1]) || isHidden(m[1]) || inHidden(hidden, m.index) || nonEmptyAttr(m[1], 'aria-label') || nonEmptyAttr(m[1], 'aria-labelledby') || nonEmptyAttr(m[1], 'title')) continue;
      const cn = contentName(m[2]);
      if (cn === 'named' || cn === 'unknown') continue;
      push(mk(d, m.index, {
        rule: 'RS-A11Y-004', category: 'accessibility', title: 'Link has no accessible name', severity: 'high', confidence: cn === 'empty' ? 'high' : 'medium',
        criterion: 'WCAG 2.2: 2.4.4 Link Purpose, 4.1.2 Name, Role, Value',
        user_impact: 'Screen-reader users hear only "link" and cannot tell where it goes.',
        recommended_fix: 'Add link text or an aria-label.',
        verification: 'Re-run the audit; check the accessible name in the browser accessibility tree.',
        limitations: 'Content injected at runtime would not be seen by static analysis.',
      }));
    }

    // vague link text
    for (const m of t.matchAll(/<a\b[^>]{0,2000}>\s*([^<>{}]{1,30}?)\s*<\/a>/gi)) {
      if (/^(click here|here|read more|more|link|learn more)$/i.test(m[1].trim()) && !/aria-label/i.test(m[0])) {
        push(mk(d, m.index, {
          rule: 'RS-CONT-001', category: 'content', title: `Vague link text "${m[1].trim()}"`, severity: 'low', confidence: 'high',
          criterion: 'WCAG 2.2: 2.4.4 Link Purpose (In Context)',
          user_impact: 'Links listed out of context (screen-reader link lists) are indistinguishable.',
          recommended_fix: 'Describe the destination in the link text, for example "Read the pricing guide".',
          verification: 'Re-run the audit; review the page link list.',
          limitations: 'Surrounding context may make the purpose clear to sighted users.',
        }));
      }
    }

    // form controls without labels
    const bare = (v: string): string => v.trim().replace(/^(["'`])(.*)\1$/, '$2');
    const labelFor = new Set([...t.matchAll(/<label\b[^>]{0,2000}?\b(?:for|htmlFor)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{(`[^`]*`|[^{}]*)\})/gi)].map((m) => bare(m[1] ?? m[2] ?? m[3])));
    for (const m of t.matchAll(tagRe('input|select|textarea'))) {
      const a = m[2];
      const type = (attrVal(a, 'type') ?? 'text').toLowerCase();
      if (m[1].toLowerCase() === 'input' && ['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) continue;
      if (hasSpread(a) || isHidden(a) || inHidden(hidden, m.index) || nonEmptyAttr(a, 'aria-label') || nonEmptyAttr(a, 'aria-labelledby') || nonEmptyAttr(a, 'title')) continue;
      const id = attrVal(a, 'id');
      // an id built by a template literal holds braces, which attrVal cannot read
      const key = id ?? /\bid\s*=\s*\{(`[^`]*`)\}/.exec(a)?.[1];
      if (key && labelFor.has(bare(key))) continue;
      if (lastBefore(t, /<[Ll]abel/g, m.index) > lastBefore(t, /<\/[Ll]abel/g, m.index)) continue;
      // a control nested in a button or summary is named by that element's content
      if (lastBefore(t, /<(?:button|summary)/g, m.index) > lastBefore(t, /<\/(?:button|summary)/g, m.index)) continue;
      push(mk(d, m.index, {
        rule: 'RS-A11Y-005', category: 'accessibility', title: 'Form control has no programmatic label', severity: 'high', confidence: 'medium',
        criterion: 'WCAG 2.2: 1.3.1 Info and Relationships, 3.3.2 Labels or Instructions, 4.1.2',
        user_impact: 'Screen-reader and voice-control users cannot identify the field; a placeholder alone disappears on input.',
        recommended_fix: 'Associate a visible <label for> (or wrap the control), or add aria-label when no visible label is possible.',
        verification: 'Click the label to focus the field; check the accessible name in the accessibility tree.',
        limitations: 'Labels supplied by a component wrapper or at runtime are not visible to a static scan.',
      }));
    }

    for (const m of t.matchAll(/\btabindex\s*=\s*["']?([1-9]\d*)["']?/gi)) {
      push(mk(d, m.index, {
        rule: 'RS-A11Y-006', category: 'accessibility', title: 'Positive tabindex overrides natural focus order', severity: 'medium', confidence: 'high',
        criterion: 'WCAG 2.2: 2.4.3 Focus Order',
        user_impact: 'Keyboard users tab through elements in a surprising order.',
        recommended_fix: 'Use tabindex="0" or "-1" only, and fix the DOM order instead.',
        verification: 'Tab through the page and confirm the order matches the visual order.',
        limitations: 'None for the declared value.',
      }));
    }

    for (const m of t.matchAll(tagRe('div|span|li|p|td|section'))) {
      const a = m[2];
      if (/\bonclick\s*=|\bonClick\s*=|@click(?:\.[\w-]+)*\s*=|\bv-on:click(?:\.[\w-]+)*\s*=|\(click\)\s*=/.test(a) && !hasAttr(a, 'role') && !hasAttr(a, 'tabindex') && !hasAttr(a, 'tabIndex')) {
        push(mk(d, m.index, {
          rule: 'RS-A11Y-007', category: 'accessibility', title: `Click handler on non-interactive <${m[1]}> without role or tabindex`, severity: 'high', confidence: 'high',
          criterion: 'WCAG 2.2: 2.1.1 Keyboard, 4.1.2 Name, Role, Value',
          user_impact: 'Keyboard and assistive-technology users cannot reach or activate the control.',
          recommended_fix: 'Use a real <button> (or <a href>); if impossible, add role, tabindex="0" and key handlers.',
          verification: 'Operate the control with Tab, Enter and Space only.',
          limitations: 'Delegated key handlers elsewhere are not visible to a static scan.',
        }));
      }
    }

    for (const m of t.matchAll(tagRe('video|audio'))) {
      if (hasAttr(m[2], 'autoplay') || hasAttr(m[2], 'autoPlay')) {
        if (!hasAttr(m[2], 'muted') && !hasAttr(m[2], 'controls')) {
          push(mk(d, m.index, {
            rule: 'RS-A11Y-012', category: 'accessibility', title: 'Media autoplays without muted or controls', severity: 'medium', confidence: 'medium',
            criterion: 'WCAG 2.2: 1.4.2 Audio Control',
            user_impact: 'Unexpected audio interferes with screen readers and cannot be stopped.',
            recommended_fix: 'Remove autoplay, or mute it and provide visible controls.',
            verification: 'Load the page with a screen reader running.',
            limitations: 'Whether the media has an audio track, or plays for under 3 seconds, cannot be seen statically. Browsers may also block autoplay.',
          }));
        }
      }
    }

    // text-based content and trust rules (visible text approximation)
    const lorem = /lorem ipsum|dolor sit amet/i.exec(t);
    if (lorem) {
      push(mk(d, lorem.index, {
        rule: 'RS-CONT-002', category: 'content', title: 'Placeholder text present', severity: 'low', confidence: 'high',
        user_impact: 'Unfinished copy can ship and erodes trust.',
        recommended_fix: 'Replace with real content.',
        verification: 'Search the built site for placeholder text.',
        limitations: 'May be an intentional fixture or story.',
      }));
    }
    for (const m of t.matchAll(/only\s+\d+\s+(left|remaining)|act now|hurry[, !]|limited[- ]time offer|(?<!\d)\d+\s+people (are )?(viewing|watching)/gi)) {
      push(mk(d, m.index, {
        rule: 'RS-TRUST-001', category: 'trust', title: 'Urgency or scarcity wording needs review', severity: 'info', confidence: 'low',
        user_impact: 'False scarcity or urgency is a dark pattern that manipulates users.',
        recommended_fix: 'Confirm the claim is true and sourced from real data; otherwise remove it.',
        verification: 'Human review of the data source behind the claim.',
        limitations: 'Wording alone does not prove the claim is false.',
      }));
    }
  });

  // ---- style rules ----
  const reducedMotion = styleBlocks.some((b) => /prefers-reduced-motion/.test(b.text));
  const hasFocusStyle = styleBlocks.some((b) => /:focus-visible/.test(b.text));
  const focusReplacement = new Set<string>();
  for (const b of styleBlocks) {
    for (const m of b.text.replace(/#\{[^{}]*\}/g, (x) => 'X'.repeat(x.length)).matchAll(/(?<![^{}])([^{}]+)\{([^{}]*)\}/g)) {
      const selector = cleanSelector(m[1]);
      if (!visibleFocus(m[2])) continue;
      for (const part of selector.split(',')) {
        if (/:focus-visible|:focus\b/.test(part)) focusReplacement.add(focusBase(part));
      }
    }
  }
  let firstMotion: { doc: Doc; index: number } | undefined;
  let firstHover: { doc: Doc; index: number } | undefined;
  let anyFocus = false;
  let anyResponsive = false;
  let anyStyle = false;
  const colors = new Map<string, number>();
  let cssVars = 0;

  for (const b of styleBlocks) guard(b.doc.file.rel, () => {
    anyStyle = true;
    const base = b.offset;
    const abs = (i: number): number => base + i;
    const doc: Doc = { ...b.doc };
    // lineAt uses the whole file text, so offset is applied to the file index.
    const hit = (i: number, h: Omit<RawHit, 'file' | 'line' | 'evidence'>): void => push(mk(doc, abs(i), h));

    if (/@media|@container|clamp\(|auto-fit|auto-fill|flex-wrap/.test(b.text)) anyResponsive = true;
    if (/:focus/.test(b.text)) anyFocus = true;
    const printed = printRanges(b.text);
    if (!firstHover) {
      const m = /:hover/.exec(b.text);
      if (m) firstHover = { doc: b.doc, index: abs(m.index) };
    }
    if (!firstMotion) {
      const m = /(^|[\s;{])(animation|transition)(-[a-z]+)?\s*:|@keyframes/.exec(b.text);
      if (m) firstMotion = { doc: b.doc, index: abs(m.index) };
    }
    cssVars += (b.text.match(/(?<![\w-])--[a-z0-9-]+\s*:/gi) ?? []).length;
    for (const m of b.text.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)) {
      const k = m[0].toLowerCase();
      colors.set(k, (colors.get(k) ?? 0) + 1);
    }
    const preproc = preprocVariables(b.text);

    // SCSS interpolation (#{...}) contains braces; blank it out with same-length filler so offsets stay valid
    for (const m of b.text.replace(/#\{[^{}]*\}/g, (x) => 'X'.repeat(x.length)).matchAll(/(?<![^{}])([^{}]+)\{([^{}]*)\}/g)) {
      const selector = cleanSelector(m[1]);
      const body = m[2];
      const bodyAt = m.index + m[0].indexOf('{') + 1;
      if (/^@/.test(selector) && !/^@media|^@supports|^@container/.test(selector)) continue;

      // contrast
      const fg = /(?:^|[;\s])color\s*:\s*([^;]{1,200})/.exec(body);
      const bg = /(?:^|[;\s])background(?:-color)?\s*:\s*([^;]{1,200})/.exec(body);
      if (fg && bg && !disabledSelector(selector)) {
        const ratio = /text-shadow|opacity|gradient|filter|mix-blend|background-image/i.test(body) ? null : textRatio(fg[1], bg[1], vars, preproc);
        if (ratio === null) unmeasured(`${b.doc.file.rel}: ${selector.slice(0, 40)}`);
        else {
          const shown = (v: string): string => v.replace(/!\s*important/i, '').trim();
          const fs = /font-size\s*:\s*(\d+(?:\.\d+)?)px/.exec(body);
          const bold = /font-weight\s*:\s*(bold|[6-9]00)/.test(body);
          const size = fs ? parseFloat(fs[1]) : 16;
          const large = size >= 24 || (bold && size >= 18.66);
          const need = large ? 3 : 4.5;
          if (ratio < need) {
            const theme = /[$@][A-Za-z_]/.test(`${fg[1]} ${bg[1]}`) ? (b.doc.file.ext === '.less' ? 'less' : 'scss') : '';
            const named = theme ? `${theme} theme: ` : '';
            hit(bodyAt + body.search(/color\s*:/), {
              rule: 'RS-A11Y-013', category: 'accessibility',
              title: `Text contrast ${ratio.toFixed(2)}:1 is below ${need}:1 (${named}${shown(fg[1])} on ${shown(bg[1])})`,
              severity: ratio < 3 ? 'high' : 'medium', confidence: inHidden(printed, bodyAt) ? 'medium' : 'high',
              criterion: 'WCAG 2.2: 1.4.3 Contrast (Minimum)',
              user_impact: 'Low-vision users and anyone in bright light may be unable to read this text.',
              recommended_fix: `Darken the text or lighten the background until the ratio is at least ${need}:1.`,
              verification: 'Re-run the audit; spot-check the rendered colour pair with a contrast tool.',
              limitations: inHidden(printed, bodyAt) ? 'This pair is inside @media print, so screen contrast is not confirmed.' : 'Measured from the declarations in one rule, with custom properties that have a single value on :root. Cascade, opacity, gradients and images are not resolved.',
            });
          }
        }
      }

      const borderPaint = /(?:^|[;\s])border-color\s*:\s*(#[0-9a-fA-F]{3,6}\b|white|black|red|gray|grey|silver)\b|border\s*:\s*[^;{}]{0,200}?\s(#[0-9a-fA-F]{3,6}\b|white|black|red|gray|grey|silver)\b/.exec(body);
      if (bg && borderPaint && !disabledSelector(selector) && /button|input|select|textarea|(^|[\s.#])a($|[\s:.,])|btn/i.test(selector) && !/text-shadow|opacity|gradient|filter|mix-blend/i.test(body)) {
        const edge = parseColor(borderPaint[1] ?? borderPaint[2]);
        const fill = colorValue(bg[1], vars, preproc);
        if (edge && fill && fill.a === undefined) {
          const ratio = contrastRatio(composite(edge, fill), fill);
          if (ratio < 3) {
            hit(bodyAt + body.search(/border/), {
              rule: 'RS-A11Y-021', category: 'accessibility',
              title: `Control border contrast ${ratio.toFixed(2)}:1 is below 3:1`,
              severity: 'medium', confidence: 'medium',
              criterion: 'WCAG 2.2: 1.4.11 Non-text Contrast',
              user_impact: 'The edge of the control can disappear against the background for low-vision users.',
              recommended_fix: 'Darken the border or change the background until the ratio is at least 3:1.',
              verification: 'Re-run the audit and check the rendered control with a contrast tool.',
              limitations: 'Only a literal border and background in the same rule are measured. Focus rings and icons are not.',
            });
          }
        }
      }

      // focus outline removal
      if (/outline\s*:\s*(none|0)\b|outline-width\s*:\s*0/.test(body) && !/:focus-visible/.test(selector) && !/:not\(:focus/.test(selector)
        && (/:focus/.test(selector) || !/:active|:hover|:disabled|::|:before|:after/.test(selector))) {
        const replaced = /box-shadow\s*:\s*(?!none)/.test(body) || /border(-color)?\s*:/.test(body) && /:focus/.test(selector)
          || selector.split(',').every((part) => focusReplacement.has(focusBase(part)));
        if (!replaced) {
          hit(bodyAt + body.search(/outline/), {
            rule: 'RS-A11Y-010', category: 'accessibility', title: `Focus indicator removed (${selector.slice(0, 50)})`,
            severity: 'high', confidence: hasFocusStyle ? 'medium' : 'high',
            criterion: 'WCAG 2.2: 2.4.7 Focus Visible',
            user_impact: 'Keyboard users cannot see where focus is.',
            recommended_fix: 'Keep the default outline or provide a clearly visible :focus-visible style with 3:1 contrast.',
            verification: 'Tab through the control and confirm a visible indicator.',
            limitations: 'A replacement style in another rule or file may exist.',
          });
        }
      }

      // fixed width
      const w = /(?:^|[;\s])width\s*:\s*(\d{3,4})px/.exec(body);
      if (w && +w[1] >= 600 && !/max-width/.test(body) && !/^@/.test(selector)) {
        hit(bodyAt + body.indexOf(w[0]), {
          rule: 'RS-RESP-002', category: 'responsive', title: `Fixed width ${w[1]}px can overflow narrow viewports`, severity: 'medium', confidence: 'medium',
          criterion: 'WCAG 2.2: 1.4.10 Reflow',
          user_impact: 'On a 320px-wide screen this forces horizontal scrolling.',
          recommended_fix: 'Use max-width with width: 100%, or relative units, and let content reflow.',
          verification: 'Render at 320x568 and confirm no horizontal scroll.',
          limitations: 'A parent container or media query may constrain the element; not rendered.',
        });
      }

      // tiny font
      const fz = /font-size\s*:\s*(\d+(?:\.\d+)?)px/.exec(body);
      if (fz && parseFloat(fz[1]) < 12) {
        hit(bodyAt + body.indexOf(fz[0]), {
          rule: 'RS-VIS-001', category: 'visual', title: `Very small text (${fz[1]}px)`, severity: 'low', confidence: 'high',
          criterion: 'WCAG 2.2: 1.4.4 Resize Text (readability)',
          user_impact: 'Small text is hard to read, especially on mobile and for low-vision users.',
          recommended_fix: 'Use at least 12px for supplementary text and 16px for body text; prefer rem units.',
          verification: 'View on a real phone at normal distance.',
          limitations: 'Context (legal footers, labels) may justify small text; this is a readability signal.',
        });
      }

      // small targets
      if (/button|btn|(^|[\s.#])a($|[\s:.,])|role=.?button/i.test(selector) && !/::?(before|after)|spacer|separator|divider|splitter/i.test(selector)) {
        const hh = /(?:^|[;\s])(?:height|min-height)\s*:\s*(\d+)px/.exec(body);
        const ww = /(?:^|[;\s])(?:width|min-width)\s*:\s*(\d+)px/.exec(body);
        const small = (hh && +hh[1] < 24) || (ww && +ww[1] < 24);
        if (small && (hh || ww)) {
          hit(bodyAt + body.search(/height|width/), {
            rule: 'RS-A11Y-014', category: 'accessibility', title: `Interactive target smaller than 24x24 CSS px (${selector.slice(0, 40)})`, severity: 'medium', confidence: 'low',
            criterion: 'WCAG 2.2: 2.5.8 Target Size (Minimum)',
            user_impact: 'Users with tremor or on touch screens may mis-tap.',
            recommended_fix: 'Make the target at least 24x24 CSS px (44x44 recommended for touch) or add spacing.',
            verification: 'Measure the rendered bounding box in a browser at the target viewport.',
            limitations: 'Padding may enlarge the real target; selector-name match is heuristic.',
          });
        }
      }
    }
  });

  preferenceRules(styleBlocks, ctx.projectWide !== false, push);

  const styleDocs = styleBlocks.length > 0;
  if (ctx.projectWide !== false && styleDocs && firstMotion && !reducedMotion) {
    push(mk(firstMotion.doc, firstMotion.index, {
      rule: 'RS-MOT-001', category: 'motion', title: 'Animations or transitions exist but no prefers-reduced-motion handling', severity: 'medium', confidence: 'high',
      criterion: 'WCAG 2.2: 2.3.3 Animation from Interactions (AAA, best practice)',
      user_impact: 'Users with vestibular disorders may be made unwell by motion they asked the OS to reduce.',
      recommended_fix: 'Wrap non-essential motion in @media (prefers-reduced-motion: no-preference) or disable it under reduce.',
      verification: 'Enable "reduce motion" in the OS and confirm motion stops.',
      limitations: 'Motion may be handled in JavaScript; only CSS was scanned.',
    }));
  }
  if (ctx.projectWide !== false && firstHover && !anyFocus) {
    push(mk(firstHover.doc, firstHover.index, {
      rule: 'RS-A11Y-011', category: 'accessibility', title: ':hover styles exist but no :focus or :focus-visible styles', severity: 'medium', confidence: 'medium',
      criterion: 'WCAG 2.2: 2.4.7 Focus Visible',
      user_impact: 'Keyboard users do not get the same feedback as mouse users.',
      recommended_fix: 'Mirror hover feedback on :focus-visible.',
      verification: 'Tab through the interface and compare feedback with hover.',
      limitations: 'Default browser focus rings may still apply.',
    }));
  }
  if (ctx.projectWide !== false && anyStyle && !anyResponsive && markup.length) {
    const d = styleBlocks[0].doc;
    push(mk(d, 0, {
      rule: 'RS-RESP-003', category: 'responsive', title: 'No responsive CSS found (media/container queries, clamp, grid auto-fit, flex-wrap)', severity: 'medium', confidence: 'medium',
      user_impact: 'Layouts may not adapt to phones, tablets or large displays.',
      recommended_fix: 'Adopt a mobile-first approach with media or container queries and fluid sizing.',
      verification: 'Render at 320, 390, 768, 1024 and 1440 widths and review each screenshot.',
      limitations: 'CSS frameworks (Tailwind, Bootstrap) supply responsive rules not visible in source CSS.',
    }));
  }
  if (ctx.projectWide !== false && anyStyle && cssVars === 0 && colors.size >= 12) {
    const d = styleBlocks[0].doc;
    push(mk(d, 0, {
      rule: 'RS-TOK-001', category: 'design-system', title: `${colors.size} distinct hard-coded colours and no CSS custom properties`, severity: 'low', confidence: 'medium',
      user_impact: 'Without tokens, themes (dark mode, high contrast) and brand changes are costly and inconsistent.',
      recommended_fix: 'Introduce colour, spacing and type tokens as CSS variables; run `rachnasutra design-system inspect` for an inventory.',
      verification: 'Re-run `design-system inspect` and compare hard-coded colour ratio.',
      limitations: 'Colours may be generated by a build tool or preprocessor variables.',
    }));
  }

  // inline style attribute contrast (markup)
  for (const d of markup) guard(d.file.rel, () => {
    for (const m of d.text.matchAll(/\bstyle\s*=\s*"([^"]*)"/gi)) {
      const body = m[1];
      const fg = /(?:^|;)\s*color\s*:\s*([^;]{1,200})/.exec(body);
      const bg = /(?:^|;)\s*background(?:-color)?\s*:\s*([^;]{1,200})/.exec(body);
      if (!fg || !bg || isDisabled(tagAround(d.text, m.index))) continue;
      const ratio = /text-shadow|opacity|gradient|filter|mix-blend|background-image/i.test(body) ? null : textRatio(fg[1], bg[1], vars);
      if (ratio === null) {
        unmeasured(`${d.file.rel}:${lineAt(d.text, m.index)}`);
        continue;
      }
      const fs = /font-size\s*:\s*(\d+(?:\.\d+)?)px/.exec(body);
      const bold = /font-weight\s*:\s*(bold|[6-9]00)/.test(body);
      const size = fs ? parseFloat(fs[1]) : 16;
      const large = size >= 24 || (bold && size >= 18.66);
      const need = large ? 3 : 4.5;
      if (ratio < need) {
        push(mk(d, m.index, {
          rule: 'RS-A11Y-013', category: 'accessibility', title: `Text contrast ${ratio.toFixed(2)}:1 is below ${need}:1 (${fg[1]} on ${bg[1]})`,
          severity: ratio < 3 ? 'high' : 'medium', confidence: 'high',
          criterion: 'WCAG 2.2: 1.4.3 Contrast (Minimum)',
          user_impact: 'Low-vision users and anyone in bright light may be unable to read this text.',
          recommended_fix: `Darken the text or lighten the background until the ratio is at least ${need}:1.`,
          verification: 'Re-run the audit; spot-check the rendered colour pair with a contrast tool.',
          limitations: 'Measured from literal inline declarations. The large-text exemption (3:1 for ≥24px or ≥18.66px bold) is applied to inline styles.',
        }));
      }
    }
  });

  for (const h of extraHits(ctx.docs.map((d) => ({ text: d.text, rel: d.file.rel, kind: d.kind })))) push(h);
  for (const d of ctx.docs) guard(d.file.rel, () => {
    for (const h of designQualityHits([{ text: d.text, rel: d.file.rel, kind: d.kind }])) push(h);
  });

  // oversized images
  for (const a of ctx.assets) {
    if (a.size > ctx.imageBudgetBytes) {
      hits.push({
        rule: 'RS-PERF-002', category: 'performance', title: `Image is ${(a.size / 1024).toFixed(0)} KB (budget ${(ctx.imageBudgetBytes / 1024).toFixed(0)} KB)`,
        severity: 'medium', confidence: 'high', file: a.rel,
        evidence: [{ path: a.rel, excerpt: `${a.size} bytes` }],
        user_impact: 'Large images slow loading on mobile networks and delay Largest Contentful Paint.',
        recommended_fix: 'Resize to the displayed size, serve AVIF/WebP, and use responsive srcset.',
        verification: 'Compare file size and LCP in a lab run before and after.',
        limitations: 'Size on disk only; whether the image is above the fold or lazily loaded is not known.',
      });
    }
  }

  return hits;
}

export const RULE_CATALOG: RuleDoc[] = [
  { id: 'RS-A11Y-001', title: 'Image has no alt attribute', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.1.1' },
  { id: 'RS-A11Y-002', title: 'Document has no lang attribute', category: 'accessibility', severity: 'medium', criterion: 'WCAG 3.1.1' },
  { id: 'RS-A11Y-003', title: 'Viewport meta disables zoom', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.4.4' },
  { id: 'RS-A11Y-004', title: 'Button or link has no accessible name', category: 'accessibility', severity: 'high', criterion: 'WCAG 4.1.2, 2.4.4' },
  { id: 'RS-A11Y-005', title: 'Form control has no programmatic label', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.3.1, 3.3.2, 4.1.2' },
  { id: 'RS-A11Y-006', title: 'Positive tabindex', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.4.3' },
  { id: 'RS-A11Y-007', title: 'Click handler on non-interactive element', category: 'accessibility', severity: 'high', criterion: 'WCAG 2.1.1, 4.1.2' },
  { id: 'RS-A11Y-008', title: 'Document has no title', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.4.2' },
  { id: 'RS-A11Y-009', title: 'Heading level skipped', category: 'accessibility', severity: 'low', criterion: 'WCAG 1.3.1' },
  { id: 'RS-A11Y-010', title: 'Focus indicator removed', category: 'accessibility', severity: 'high', criterion: 'WCAG 2.4.7' },
  { id: 'RS-A11Y-011', title: 'Hover styles without focus styles', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.4.7' },
  { id: 'RS-A11Y-012', title: 'Media autoplays without muted or controls', category: 'accessibility', severity: 'medium', criterion: 'WCAG 1.4.2' },
  { id: 'RS-A11Y-013', title: 'Text contrast below minimum (measured)', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.4.3' },
  { id: 'RS-A11Y-014', title: 'Interactive target below 24x24 CSS px', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.5.8' },
  { id: 'RS-A11Y-015', title: 'No main landmark', category: 'accessibility', severity: 'low', criterion: 'WCAG 1.3.1, 2.4.1' },
  { id: 'RS-A11Y-016', title: 'Duplicate id', category: 'accessibility', severity: 'high', criterion: 'WCAG 4.1.2, 1.3.1' },
  { id: 'RS-A11Y-017', title: 'Frame has no title', category: 'accessibility', severity: 'high', criterion: 'WCAG 4.1.2, 2.4.1' },
  { id: 'RS-A11Y-018', title: 'Navigation with no skip link', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.4.1' },
  { id: 'RS-A11Y-019', title: 'Email or telephone field has no autocomplete', category: 'accessibility', severity: 'medium', criterion: 'WCAG 1.3.5' },
  { id: 'RS-A11Y-020', title: 'Heading has no text', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.4.6, 1.3.1' },
  { id: 'RS-A11Y-021', title: 'Control border contrast below 3:1', category: 'accessibility', severity: 'medium', criterion: 'WCAG 1.4.11' },
  { id: 'RS-A11Y-022', title: 'Empty lang on a part of the page', category: 'accessibility', severity: 'medium', criterion: 'WCAG 3.1.2' },
  { id: 'RS-RESP-001', title: 'No viewport meta tag', category: 'responsive', severity: 'medium', criterion: 'WCAG 1.4.10' },
  { id: 'RS-RESP-002', title: 'Fixed width can overflow narrow viewports', category: 'responsive', severity: 'medium', criterion: 'WCAG 1.4.10' },
  { id: 'RS-A11Y-042', title: 'Blur with no reduced-transparency fallback', category: 'accessibility', severity: 'low' },
  { id: 'RS-A11Y-043', title: 'Lost in forced colours', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.4.7' },
  { id: 'RS-A11Y-044', title: 'Fixed bar may cover focus', category: 'accessibility', severity: 'low', criterion: 'WCAG 2.4.11' },
  { id: 'RS-RESP-003', title: 'No responsive CSS found', category: 'responsive', severity: 'medium' },
  { id: 'RS-VIS-001', title: 'Very small text', category: 'visual', severity: 'low' },
  { id: 'RS-PERF-001', title: 'Image without width and height', category: 'performance', severity: 'low' },
  { id: 'RS-PERF-002', title: 'Oversized image asset', category: 'performance', severity: 'medium' },
  { id: 'RS-MOT-001', title: 'No prefers-reduced-motion handling', category: 'motion', severity: 'medium', criterion: 'WCAG 2.3.3' },
  { id: 'RS-TOK-001', title: 'Hard-coded colours, no design tokens', category: 'design-system', severity: 'low' },
  { id: 'RS-CONT-001', title: 'Vague link text', category: 'content', severity: 'low', criterion: 'WCAG 2.4.4' },
  { id: 'RS-CONT-002', title: 'Placeholder text present', category: 'content', severity: 'low' },
  { id: 'RS-TRUST-001', title: 'Urgency or scarcity wording needs review', category: 'trust', severity: 'info' },
  { id: 'RS-I18N-001', title: 'Document has mixed language and no html lang', category: 'content', severity: 'medium', criterion: 'WCAG 3.1.1' },
  { id: 'RS-I18N-002', title: 'Physical left or right style in a right-to-left file', category: 'content', severity: 'medium', criterion: 'WCAG 1.3.2' },
  { id: 'RS-I18N-003', title: 'Fixed pixel width near long text', category: 'responsive', severity: 'low', criterion: 'WCAG 1.4.4' },
  { id: 'RS-I18N-004', title: 'Image alt is a sentence', category: 'content', severity: 'low', criterion: 'WCAG 1.1.1' },
  ...EXTRA_RULES,
  ...DESIGN_QUALITY_RULES,
];
