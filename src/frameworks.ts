// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

/** How far a framework template is understood. Honest labels for docs/status.md. */
export const FRAMEWORK_SUPPORT = [
  { id: 'html', level: 'Supported', note: 'Static HTML is the default scan.' },
  { id: 'jsx', level: 'Supported', note: 'JSX and TSX are scanned as markup. Spreads are not executed.' },
  { id: 'vue', level: 'Partial', note: 'The template and style blocks are kept. :alt and v-bind:alt become alt so a bound name is not reported as missing. Script blocks are not scanned as markup. @click and v-on:click count as click handlers.' },
  { id: 'svelte', level: 'Partial', note: '{#if} and {#each} wrappers are removed and the inner markup is kept. Style blocks are scanned. Expressions are not executed.' },
  { id: 'astro', level: 'Partial', note: 'The frontmatter fence is removed. The template is scanned as HTML.' },
  { id: 'angular', level: 'Partial', note: '*ngIf and *ngFor stay on the element. The element is still scanned. Bindings are not executed.' },
  { id: 'solid', level: 'Partial', note: 'Solid files are JSX. <Show> children are kept. The condition is not executed.' },
  { id: 'qwik', level: 'Partial', note: 'Qwik files are JSX. They are scanned like JSX.' },
] as const;

const ALT_BIND = /\s(?:v-bind:alt|:alt)\s*=\s*(?:"[^"]*"|'[^']*'|\{[^}]{0,500}\})/gi;

/** Turn a bound alt into a literal alt so "missing alt" is not a false alarm. */
function keepBoundAlt(text: string): string {
  return text.replace(ALT_BIND, ' alt="bound"');
}

/** Blank <script> blocks, keeping line breaks. One pass, so unclosed tags cannot stall it. */
function blankScripts(text: string): string {
  const open = /<script\b/gi;
  const close = /<\/script/gi;
  let out = '';
  let done = 0;
  for (let m = open.exec(text); m; m = open.exec(text)) {
    const startEnd = text.indexOf('>', open.lastIndex);
    if (startEnd < 0) break;
    close.lastIndex = startEnd + 1;
    if (!close.exec(text)) break;
    const end = text.indexOf('>', close.lastIndex);
    if (end < 0) break;
    out += text.slice(done, m.index) + text.slice(m.index, end + 1).replace(/[^\r\n]/g, ' ');
    done = open.lastIndex = end + 1;
  }
  return out + text.slice(done);
}

/**
 * Rewrite a framework file into HTML-like text for the static rules.
 * Returns null when the extension is not a framework this layer knows.
 * The original text stays on `source` for excerpts. Line breaks are kept.
 */
export function normalizeFramework(text: string, ext: string): string | null {
  if (ext === '.vue') {
    const noScript = blankScripts(text);
    return keepBoundAlt(noScript);
  }
  if (ext === '.svelte') {
    const noScript = blankScripts(text);
    return keepBoundAlt(noScript.replace(/\{[#/:][^}]{0,2000}\}/g, (block) => block.replace(/[^\r\n]/g, ' ')));
  }
  if (ext === '.astro') {
    return keepBoundAlt(text.replace(/^---[\s\S]*?---/, (block) => block.replace(/[^\r\n]/g, ' ')));
  }
  if (ext === '.html' || ext === '.htm') {
    return text;
  }
  return null;
}
