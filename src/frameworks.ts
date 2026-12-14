// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

/** How far a framework template is understood. Honest labels for docs/status.md. */
export const FRAMEWORK_SUPPORT = [
  { id: 'html', level: 'Supported', note: 'Static HTML is the default scan.' },
  { id: 'jsx', level: 'Supported', note: 'JSX and TSX are scanned as markup. Spreads are not executed.' },
  { id: 'vue', level: 'Partial', note: 'The template is kept. :alt and v-bind:alt become alt so a bound name is not reported as missing. Script and style blocks are not scanned as markup.' },
  { id: 'svelte', level: 'Partial', note: '{#if} and {#each} wrappers are removed and the inner markup is kept. Expressions are not executed.' },
  { id: 'astro', level: 'Partial', note: 'The frontmatter fence is removed. The template is scanned as HTML.' },
  { id: 'angular', level: 'Partial', note: '*ngIf and *ngFor stay on the element. The element is still scanned. Bindings are not executed.' },
  { id: 'solid', level: 'Partial', note: 'Solid files are JSX. <Show> children are kept. The condition is not executed.' },
  { id: 'qwik', level: 'Partial', note: 'Qwik files are JSX. They are scanned like JSX.' },
] as const;

const ALT_BIND = /\s(?:v-bind:alt|:alt)\s*=\s*(?:"[^"]*"|'[^']*'|\{[^}]*\})/gi;

/** Turn a bound alt into a literal alt so "missing alt" is not a false alarm. */
function keepBoundAlt(text: string): string {
  return text.replace(ALT_BIND, ' alt="bound"');
}

/**
 * Rewrite a framework file into HTML-like text for the static rules.
 * Returns null when the extension is not a framework this layer knows.
 * The original text stays on `source` for excerpts. Line breaks are kept.
 */
export function normalizeFramework(text: string, ext: string): string | null {
  if (ext === '.vue') {
    const m = /<template\b[^>]*>([\s\S]*?)<\/template>/i.exec(text);
    const body = m ? m[1] : text;
    return keepBoundAlt(body);
  }
  if (ext === '.svelte') {
    const noScript = text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (block) => block.replace(/[^\r\n]/g, ' '));
    const noStyle = noScript.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (block) => block.replace(/[^\r\n]/g, ' '));
    return keepBoundAlt(noStyle.replace(/\{[#/:][^}]*\}/g, (block) => block.replace(/[^\r\n]/g, ' ')));
  }
  if (ext === '.astro') {
    return keepBoundAlt(text.replace(/^---[\s\S]*?---/, (block) => block.replace(/[^\r\n]/g, ' ')));
  }
  if (ext === '.html' || ext === '.htm') {
    return text;
  }
  return null;
}
