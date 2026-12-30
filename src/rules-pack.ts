// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { ARIA_ATTRS, ARIA_ROLES, ariaValueOk, isDynamic } from './aria-data.js';
import { excerpt } from './redact.js';
import type { Category, Confidence, Severity } from './types.js';

/** A catalogue row for one rule added after 0.17.0. */
export interface PackRule {
  id: string;
  title: string;
  category: Category;
  severity: Severity;
  criterion?: string;
}

export interface PackHit {
  rule: string;
  category: Category;
  title: string;
  severity: Severity;
  confidence: Confidence;
  file: string;
  line?: number;
  evidence: { path: string; line?: number; excerpt?: string }[];
  criterion?: string;
  user_impact: string;
  recommended_fix: string;
  verification: string;
  limitations: string;
}

export interface PackDoc {
  text: string;
  rel: string;
  kind: 'markup' | 'style' | 'other';
}

export const EXTRA_RULES: PackRule[] = [
  { id: 'RS-A11Y-023', title: 'Marquee element', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.2.2' },
  { id: 'RS-A11Y-024', title: 'Blinking text', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.2.2' },
  { id: 'RS-A11Y-025', title: 'Autofocus moves focus on load', category: 'accessibility', severity: 'low', criterion: 'WCAG 2.4.3' },
  { id: 'RS-A11Y-026', title: 'New window with no warning', category: 'accessibility', severity: 'low', criterion: 'WCAG 3.2.5' },
  { id: 'RS-A11Y-027', title: 'Data table has no header cell', category: 'accessibility', severity: 'medium', criterion: 'WCAG 1.3.1' },
  { id: 'RS-A11Y-028', title: 'Interactive control nested inside another', category: 'accessibility', severity: 'high', criterion: 'WCAG 4.1.2' },
  { id: 'RS-A11Y-029', title: 'Image input has no alt', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.1.1' },
  { id: 'RS-A11Y-030', title: 'aria-hidden on main content', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.3.1' },
  { id: 'RS-A11Y-031', title: 'Link does not go anywhere', category: 'accessibility', severity: 'medium', criterion: 'WCAG 2.1.1' },
  { id: 'RS-A11Y-032', title: 'Select has no label', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.3.1, 4.1.2' },
  { id: 'RS-A11Y-033', title: 'Fieldset has no legend', category: 'accessibility', severity: 'medium', criterion: 'WCAG 1.3.1' },
  { id: 'RS-A11Y-034', title: 'accesskey can steal a shortcut', category: 'accessibility', severity: 'low', criterion: 'WCAG 2.1.4' },
  { id: 'RS-A11Y-035', title: 'Invalid ARIA role', category: 'accessibility', severity: 'high', criterion: 'WCAG 4.1.2' },
  { id: 'RS-A11Y-036', title: 'Invalid ARIA attribute or value', category: 'accessibility', severity: 'high', criterion: 'WCAG 4.1.2' },
  { id: 'RS-A11Y-037', title: 'Focusable content inside aria-hidden', category: 'accessibility', severity: 'high', criterion: 'WCAG 4.1.2, 2.4.3' },
  { id: 'RS-A11Y-038', title: 'Label points at a missing id', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.3.1, 3.3.2' },
  { id: 'RS-A11Y-039', title: 'Video has no captions track', category: 'accessibility', severity: 'high', criterion: 'WCAG 1.2.2' },
  { id: 'RS-A11Y-040', title: 'Page refreshes or redirects on a timer', category: 'accessibility', severity: 'high', criterion: 'WCAG 2.2.1' },
  { id: 'RS-A11Y-041', title: 'List contains a child that is not a list item', category: 'accessibility', severity: 'medium', criterion: 'WCAG 1.3.1' },
  { id: 'RS-DQ-001', title: 'More than one h1', category: 'content', severity: 'low', criterion: 'WCAG 1.3.1' },
  { id: 'RS-DQ-002', title: 'Justified text', category: 'visual', severity: 'low', criterion: 'WCAG 1.4.8' },
  { id: 'RS-DQ-003', title: 'Font size in points', category: 'visual', severity: 'low', criterion: 'WCAG 1.4.4' },
  { id: 'RS-PERF-003', title: 'Parser-blocking script in the head', category: 'performance', severity: 'low' },
  { id: 'RS-PERF-004', title: 'Large data-URI image', category: 'performance', severity: 'medium' },
  { id: 'RS-RESP-004', title: 'Viewport width is a fixed pixel count', category: 'responsive', severity: 'medium', criterion: 'WCAG 1.4.10' },
  { id: 'RS-MOT-002', title: 'Infinite animation and no reduced-motion escape', category: 'motion', severity: 'medium', criterion: 'WCAG 2.3.3' },
  { id: 'RS-CONT-003', title: 'Image alt is a file name', category: 'content', severity: 'low', criterion: 'WCAG 1.1.1' },
];

const lineAt = (text: string, index: number): number => {
  let n = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
};

const lineText = (text: string, line: number): string => text.split(/\r?\n/)[line - 1] ?? '';

function hit(doc: PackDoc, index: number, base: Omit<PackHit, 'file' | 'line' | 'evidence'>): PackHit {
  const line = lineAt(doc.text, index);
  const raw = lineText(doc.text, line).slice(0, 400);
  return { ...base, file: doc.rel, line, evidence: [{ path: doc.rel, line, excerpt: excerpt(raw) }] };
}

const hasFor = (text: string, id: string): boolean => new RegExp(`\\bfor\\s*=\\s*["']${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`, 'i').test(text);

const attrOf = (attrs: string, name: string): string | undefined => {
  const m = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{([^{}]*)\\})`, 'i').exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
};

/** True when a ul or ol has a direct child that is not li, script or template. */
function brokenList(inner: string): boolean {
  let i = 0;
  while (i < inner.length) {
    if (/\s/.test(inner[i])) { i++; continue; }
    if (inner.startsWith('<!--', i)) { const end = inner.indexOf('-->', i + 4); i = end < 0 ? inner.length : end + 3; continue; }
    if (inner[i] !== '<') return true;
    const tag = /^<\/?([a-zA-Z][\w:-]*)\b[^>]*>/.exec(inner.slice(i));
    if (!tag) { i++; continue; }
    const name = tag[1].toLowerCase();
    const closing = inner[i + 1] === '/';
    if (!closing && name !== 'li' && name !== 'script' && name !== 'template') return true;
    i += tag[0].length;
    if (closing || /\/>$/.test(tag[0]) || name === 'br' || name === 'img' || name === 'input' || name === 'meta' || name === 'link') continue;
    let depth = 1;
    const open = new RegExp(`<${name}\\b`, 'gi');
    const close = new RegExp(`</${name}\\s*>`, 'gi');
    while (depth > 0 && i < inner.length) {
      open.lastIndex = i;
      close.lastIndex = i;
      const nextOpen = open.exec(inner);
      const nextClose = close.exec(inner);
      if (!nextClose) return false;
      if (nextOpen && nextOpen.index < nextClose.index) { depth++; i = nextOpen.index + nextOpen[0].length; }
      else { depth--; i = nextClose.index + nextClose[0].length; }
    }
  }
  return false;
}

/** Extra static checks. Each one is silent on the good-ui fixture. */
export function extraHits(docs: readonly PackDoc[]): PackHit[] {
  const out: PackHit[] = [];
  const push = (h: PackHit): void => {
    if (out.filter((x) => x.rule === h.rule && x.file === h.file).length < 15) out.push(h);
  };
  for (const doc of docs) {
    const t = doc.text;
    if (doc.kind === 'markup') {
      for (const m of t.matchAll(/<marquee\b/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-A11Y-023', category: 'accessibility', title: 'Marquee moves text on its own', severity: 'medium', confidence: 'high',
          criterion: 'WCAG 2.2.2',
          user_impact: 'Moving text is hard to read and can distract people who need a steady page.',
          recommended_fix: 'Remove the marquee. Put the text in a normal paragraph.',
          verification: 'Reload the page. The text must stay still.',
          limitations: 'Movement added by JavaScript is not seen here.',
        }));
      }
      for (const m of t.matchAll(/<blink\b|text-decoration\s*:\s*blink/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-A11Y-024', category: 'accessibility', title: 'Text is set to blink', severity: 'medium', confidence: 'high',
          criterion: 'WCAG 2.2.2',
          user_impact: 'Blinking text is hard to read and can trigger discomfort.',
          recommended_fix: 'Remove the blink element or the blink decoration.',
          verification: 'The text must not flash.',
          limitations: 'CSS animations that flash are covered by RS-MOT-002, not this rule.',
        }));
      }
      for (const m of t.matchAll(/\bautofocus\b/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-A11Y-025', category: 'accessibility', title: 'autofocus moves focus when the page loads', severity: 'low', confidence: 'high',
          criterion: 'WCAG 2.4.3',
          user_impact: 'Focus jumps before the person has seen the page. Screen reader users can miss the content above the field.',
          recommended_fix: 'Remove autofocus. Let the person move to the field.',
          verification: 'Load the page and press Tab. Focus should start at the top.',
          limitations: 'Focus moved by a script on load is not seen here.',
        }));
      }
      for (const m of t.matchAll(/<a\b[^>]{0,400}>/gi)) {
        const tag = m[0];
        if (/\btarget\s*=\s*["']_blank["']/i.test(tag) && !/\brel\s*=\s*["'][^"']*noopener/i.test(tag)) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-026', category: 'accessibility', title: 'Link opens a new window without rel="noopener"', severity: 'low', confidence: 'medium',
            criterion: 'WCAG 3.2.5',
            user_impact: 'A new window can confuse people who use a screen reader or the back button, and the old page can be scripted by the new one.',
            recommended_fix: 'Add rel="noopener" and say in the link text that it opens a new window.',
            verification: 'Activate the link. The text should warn about the new window.',
            limitations: 'The rule checks the attribute, not whether the visible text already warns the person.',
          }));
        }
        if (/\bhref\s*=\s*["']#["']/i.test(tag) || /\bhref\s*=\s*["']javascript:/i.test(tag)) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-031', category: 'accessibility', title: 'Link target is # or javascript:', severity: 'medium', confidence: 'high',
            criterion: 'WCAG 2.1.1',
            user_impact: 'The link does not go to a page. Keyboard and screen reader users get no destination.',
            recommended_fix: 'Use a real URL, or a button when the control runs a script.',
            verification: 'Activate the control. It must do the thing the text says.',
            limitations: 'Only href="#" and javascript: links are flagged. A hash that points at an id, such as #main, is not flagged.',
          }));
        }
      }
      for (const m of t.matchAll(/<table\b/gi)) {
        const block = t.slice(m.index ?? 0, (m.index ?? 0) + 4000);
        const end = block.search(/<\/table>/i);
        const body = end === -1 ? '' : block.slice(0, end);
        if (/<td\b/i.test(body) && !/<th\b/i.test(body)) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-027', category: 'accessibility', title: 'Table has data cells and no header cell', severity: 'medium', confidence: 'medium',
            criterion: 'WCAG 1.3.1',
            user_impact: 'Screen reader users hear cells with no column or row name.',
            recommended_fix: 'Add th cells for the column headers, or use CSS layout when it is not a data table.',
            verification: 'Move through the table with a screen reader. Each cell needs a header.',
            limitations: 'Only the first 4000 characters of the table are read. A header after that is missed. role="presentation" is not an exception.',
          }));
        }
      }
      for (const m of t.matchAll(/<(a|button)\b[^>]{0,400}>/gi)) {
        const openAt = m.index ?? 0;
        const name = m[1].toLowerCase();
        const rest = t.slice(openAt + m[0].length, openAt + m[0].length + 2000);
        const closeAt = rest.search(new RegExp(`</${name}\\s*>`, 'i'));
        const inner = closeAt === -1 ? '' : rest.slice(0, closeAt);
        if (!/<(?:a|button)\b/i.test(inner)) continue;
        push(hit(doc, openAt, {
          rule: 'RS-A11Y-028', category: 'accessibility', title: 'A link or button contains another link or button', severity: 'high', confidence: 'medium',
          criterion: 'WCAG 4.1.2',
          user_impact: 'Nested controls have no single name. Keyboard users can reach the wrong one.',
          recommended_fix: 'Keep one control. Put the second action beside it, not inside it.',
          verification: 'Tab through the control. There must be one stop, with one name.',
          limitations: 'Only the next 2000 characters are searched for the end tag. A control closed later than that is missed.',
        }));
      }
      for (const m of t.matchAll(/<input\b[^>]{0,400}>/gi)) {
        const tag = m[0];
        if (/\btype\s*=\s*["']image["']/i.test(tag) && !/\balt\s*=\s*["'][^"']+["']/i.test(tag) && !/\baria-label\s*=\s*["'][^"']+["']/i.test(tag)) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-029', category: 'accessibility', title: 'Image button has no alt', severity: 'high', confidence: 'high',
            criterion: 'WCAG 1.1.1',
            user_impact: 'The button has no name, so a screen reader cannot say what it does.',
            recommended_fix: 'Add an alt that says what the button does.',
            verification: 'Tab to the button with a screen reader. It must say the action.',
            limitations: 'An accessible name from aria-labelledby is not resolved.',
          }));
        }
      }
      for (const m of t.matchAll(/<(main|body|h1)\b[^>]{0,400}\baria-hidden\s*=\s*["']true["']/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-A11Y-030', category: 'accessibility', title: 'aria-hidden="true" on main content', severity: 'high', confidence: 'high',
          criterion: 'WCAG 1.3.1',
          user_impact: 'Screen readers skip this content. People can see it and not hear it.',
          recommended_fix: 'Remove aria-hidden from main, body, and h1. Hide only decorative pieces.',
          verification: 'Read the page with a screen reader. The heading and main text must be announced.',
          limitations: 'aria-hidden on a child inside main is not flagged.',
        }));
      }
      for (const m of t.matchAll(/<select\b[^>]{0,400}>/gi)) {
        const tag = m[0];
        const id = /\bid\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
        const named = /\b(?:aria-label|aria-labelledby|title)\s*=\s*["'][^"']+["']/i.test(tag) || (id ? hasFor(t, id) : false);
        const wrapped = /<label\b[^>]*>[\s\S]{0,400}<select\b/i.test(t.slice(Math.max(0, (m.index ?? 0) - 200), (m.index ?? 0) + tag.length));
        if (!named && !wrapped) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-032', category: 'accessibility', title: 'Select has no programmatic label', severity: 'high', confidence: 'medium',
            criterion: 'WCAG 1.3.1, 4.1.2',
            user_impact: 'The person hears "combo box" and not what the choice is for.',
            recommended_fix: 'Add a label element whose for matches the select id, or an aria-label.',
            verification: 'Focus the select with a screen reader. It must say the question, not only "combo box".',
            limitations: 'A label that wraps the select on a previous line more than 200 characters away is missed.',
          }));
        }
      }
      for (const m of t.matchAll(/<fieldset\b/gi)) {
        const block = t.slice(m.index ?? 0, (m.index ?? 0) + 4000);
        const end = block.search(/<\/fieldset>/i);
        const body = end === -1 ? '' : block.slice(0, end);
        if (body && !/<legend\b/i.test(body)) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-033', category: 'accessibility', title: 'Fieldset has no legend', severity: 'medium', confidence: 'high',
            criterion: 'WCAG 1.3.1',
            user_impact: 'Grouped fields have no group name, so the question is lost.',
            recommended_fix: 'Add a legend as the first child of the fieldset.',
            verification: 'Enter the group with a screen reader. It must say the legend.',
            limitations: 'A legend added by a component at runtime is not seen.',
          }));
        }
      }
      for (const m of t.matchAll(/\baccesskey\s*=/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-A11Y-034', category: 'accessibility', title: 'accesskey may override a browser or assistive shortcut', severity: 'low', confidence: 'medium',
          criterion: 'WCAG 2.1.4',
          user_impact: 'A single-letter shortcut can block the shortcut a screen reader already uses.',
          recommended_fix: 'Remove accesskey, or provide a way to turn the shortcut off.',
          verification: 'With a screen reader on, press the letter. The browser shortcut must still work, or the page must offer a way to turn this key off.',
          limitations: 'The rule does not know which letters the person\'s screen reader uses.',
        }));
      }
      const h1 = [...t.matchAll(/<h1\b/gi)];
      if (h1.length >= 2) {
        const m = h1[1];
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-DQ-001', category: 'content', title: `Page has ${h1.length} h1 elements`, severity: 'low', confidence: 'medium',
          criterion: 'WCAG 1.3.1',
          user_impact: 'Two top-level headings make the page outline unclear.',
          recommended_fix: 'Keep one h1 for the page title. Use h2 for sections.',
          verification: 'List the headings. There should be one h1.',
          limitations: 'A component file that is not a full page can legitimately export an h1. This rule still flags the second one.',
        }));
      }
      const headEnd = t.search(/<\/head>/i);
      const head = headEnd === -1 ? '' : t.slice(0, headEnd);
      for (const m of head.matchAll(/<script\b([^>]{0,400})>/gi)) {
        const attrs = m[1] ?? '';
        if (/\b(?:defer|async)\b/i.test(attrs) || /\btype\s*=\s*["'](?:module|application\/(?:ld\+)?json)["']/i.test(attrs)) continue;
        if (/<\/script>/i.test(attrs)) continue;
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-PERF-003', category: 'performance', title: 'Script in the head blocks parsing', severity: 'low', confidence: 'medium',
          user_impact: 'The page waits for the script before it can show content.',
          recommended_fix: 'Add defer or async, or move the script to the end of the body.',
          verification: 'Reload with a slow network. The first text should appear before the script finishes.',
          limitations: 'A script that is small and required for the first paint is still flagged.',
        }));
      }
      for (const m of t.matchAll(/data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]{500,}/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-PERF-004', category: 'performance', title: 'Inline image is larger than 500 base64 characters', severity: 'medium', confidence: 'high',
          user_impact: 'A large inline image cannot be cached on its own and slows the first load.',
          recommended_fix: 'Save the image as a file and reference it.',
          verification: 'The HTML file should shrink, and the image should load as its own request.',
          limitations: 'Length is the base64 text, not the decoded byte size.',
        }));
      }
      for (const m of t.matchAll(/<meta\b[^>]{0,200}name\s*=\s*["']viewport["'][^>]{0,200}>/gi)) {
        const content = /\bcontent\s*=\s*["']([^"']*)["']/i.exec(m[0])?.[1] ?? '';
        if (/\bwidth\s*=\s*\d{3,4}\b/i.test(content)) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-RESP-004', category: 'responsive', title: 'Viewport width is a fixed pixel number', severity: 'medium', confidence: 'high',
            criterion: 'WCAG 1.4.10',
            user_impact: 'A fixed layout width makes a phone show a tiny desktop page.',
            recommended_fix: 'Use width=device-width.',
            verification: 'Open the page at 390 pixels wide. It must fit.',
            limitations: 'Only the viewport meta content is read.',
          }));
        }
      }
      for (const m of t.matchAll(/\balt\s*=\s*["']([^"']+)["']/gi)) {
        const alt = m[1].trim();
        if (/\.(?:png|jpe?g|gif|svg|webp|avif)$/i.test(alt)) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-CONT-003', category: 'content', title: `Image alt is a file name (${alt})`, severity: 'low', confidence: 'high',
            criterion: 'WCAG 1.1.1',
            user_impact: 'A screen reader reads the file name, which does not describe the picture.',
            recommended_fix: 'Write what the picture shows, or alt="" when it is decorative.',
            verification: 'Listen to the image. The words must describe it, or it must be skipped.',
            limitations: 'A file name that is also a real phrase ending in .png is still flagged.',
          }));
        }
      }
    }
    if (doc.kind === 'style' || doc.kind === 'markup') {
      for (const m of t.matchAll(/text-align\s*:\s*justify\b/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-DQ-002', category: 'visual', title: 'Text is justified', severity: 'low', confidence: 'high',
          criterion: 'WCAG 1.4.8',
          user_impact: 'Uneven gaps between words make a line harder to track, especially for people with dyslexia.',
          recommended_fix: 'Use left alignment, or start for the writing direction.',
          verification: 'Read a paragraph. Word spacing should be even.',
          limitations: 'Justification applied from a class in another file is not seen.',
        }));
      }
      for (const m of t.matchAll(/font-size\s*:\s*\d+(?:\.\d+)?pt\b/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-DQ-003', category: 'visual', title: 'Font size uses points', severity: 'low', confidence: 'high',
          criterion: 'WCAG 1.4.4',
          user_impact: 'Point sizes do not scale the same way as the person\'s default text size.',
          recommended_fix: 'Use rem or px for screen text.',
          verification: 'Increase the browser text size. The text must grow.',
          limitations: 'A point size inside a print stylesheet is still flagged.',
        }));
      }
      for (const m of t.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]{0,500})>/g)) {
        const attrs = m[2];
        const role = /\brole\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\})/i.exec(attrs);
        if (role) {
          const raw = role[1] ?? role[2] ?? role[3] ?? '';
          if (role[3] === undefined && !isDynamic(raw)) {
            const bad = raw.trim().split(/\s+/).filter(Boolean).find((name) => !ARIA_ROLES.has(name.toLowerCase()));
            if (bad) {
              push(hit(doc, m.index ?? 0, {
                rule: 'RS-A11Y-035', category: 'accessibility', title: `Role "${bad}" is not a valid ARIA role`, severity: 'high', confidence: 'high',
                criterion: 'WCAG 4.1.2',
                user_impact: 'Assistive technology cannot tell what the control is.',
                recommended_fix: 'Use a valid WAI-ARIA role, or a native HTML element.',
                verification: 'Read the element with a screen reader. It must announce a real role.',
                limitations: 'A role supplied only at runtime is not seen.',
              }));
            }
          }
        }
        for (const a of attrs.matchAll(/\b(aria-[a-z0-9-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\})/gi)) {
          const name = a[1].toLowerCase();
          const raw = a[2] ?? a[3] ?? a[4] ?? '';
          if (isDynamic(raw) || a[4] !== undefined) continue;
          if (!ARIA_ATTRS[name] || !ariaValueOk(name, raw)) {
            push(hit(doc, m.index ?? 0, {
              rule: 'RS-A11Y-036', category: 'accessibility', title: ARIA_ATTRS[name] ? `${name}="${raw}" is not a valid value` : `${name} is not a valid ARIA attribute`, severity: 'high', confidence: 'high',
              criterion: 'WCAG 4.1.2',
              user_impact: 'Assistive technology ignores a misspelled attribute or an illegal value.',
              recommended_fix: 'Use a WAI-ARIA attribute and a value from the spec.',
              verification: 'Inspect the attribute. The name and value must match WAI-ARIA.',
              limitations: 'A value supplied only at runtime is not seen.',
            }));
          }
        }
      }
      for (const m of t.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]{0,500}\baria-hidden\s*=\s*["']true["'][^>]{0,500})>/gi)) {
        const name = m[1];
        const start = (m.index ?? 0) + m[0].length;
        const close = new RegExp(`</${name}\\s*>`, 'i').exec(t.slice(start));
        const inner = t.slice(start, start + (close ? close.index : Math.min(2000, t.length - start)));
        const hiddenInput = /^(?:input)$/i.test(name) && /\btype\s*=\s*["']hidden["']/i.test(m[2]);
        const inert = /\bdisabled\b/i.test(m[2]) || hiddenInput;
        const selfFocus = !inert && (/^(?:button|select|textarea|input)$/i.test(name) || /\bhref\s*=/.test(m[2]) || (/\btabindex\s*=\s*["']?(?!-1)-?\d/.test(m[2]) && !/\btabindex\s*=\s*["']?-1/.test(m[2])));
        const childFocus = /<(?:button|select|textarea)\b(?![^>]*\bdisabled\b)/i.test(inner) || /<input\b(?![^>]*\b(?:disabled|type\s*=\s*["']hidden["']))/i.test(inner) || /<a\b[^>]*\bhref\s*=/i.test(inner) || /\btabindex\s*=\s*["']?(?!-1)-?\d/i.test(inner) || /\bcontenteditable\s*=\s*["']?true/i.test(inner);
        if (selfFocus || childFocus) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-037', category: 'accessibility', title: 'Focusable content is inside aria-hidden="true"', severity: 'high', confidence: 'high',
            criterion: 'WCAG 4.1.2, 2.4.3',
            user_impact: 'Keyboard users can land on a control that a screen reader skips.',
            recommended_fix: 'Remove aria-hidden, or take the control out of the tab order and hide it from focus.',
            verification: 'Tab through the page. Focus must not land inside aria-hidden content.',
            limitations: 'Focus set only by script is not seen. Nested custom elements are not expanded.',
          }));
        }
      }
      const ids = new Set([...t.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map((x) => x[1]));
      const page = /<html\b/i.test(t);
      for (const m of t.matchAll(/<label\b([^>]{0,500})>/gi)) {
        const target = attrOf(m[1], 'for') ?? attrOf(m[1], 'htmlFor');
        if (target === undefined || isDynamic(target) || /[{}]/.test(m[1])) continue;
        if (!target.trim() || !ids.has(target)) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-038', category: 'accessibility', title: target.trim() ? `Label points at missing id "${target}"` : 'Label has an empty for attribute', severity: 'high', confidence: page ? 'high' : 'medium',
            criterion: 'WCAG 1.3.1, 3.3.2',
            user_impact: 'The label is not tied to a control, so a screen reader cannot name the field from it.',
            recommended_fix: 'Point the label at the control id, or wrap the control in the label.',
            verification: 'Click the label. Focus must move to the matching control.',
            limitations: 'An id that lives in another file is not seen. A fragment without html is review-required.',
          }));
        }
      }
      for (const m of t.matchAll(/<video\b([^>]{0,500})>([\s\S]*?)<\/video>/gi)) {
        const attrs = m[1];
        if (/\bmuted\b/i.test(attrs) || isDynamic(attrOf(attrs, 'src') ?? '')) continue;
        if (/<track\b[^>]*\bkind\s*=\s*["']captions["']/i.test(m[2])) continue;
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-A11Y-039', category: 'accessibility', title: 'Video has no captions track', severity: 'high', confidence: /<track\b/i.test(m[2]) ? 'medium' : 'high',
          criterion: 'WCAG 1.2.2',
          user_impact: 'People who cannot hear the audio miss the spoken content.',
          recommended_fix: 'Add <track kind="captions">, or mark a silent decorative video muted.',
          verification: 'Play the video with the sound off. Captions must show the speech.',
          limitations: 'A captions file named only at runtime is not seen. A muted video is treated as decorative.',
        }));
      }
      for (const m of t.matchAll(/<meta\b[^>]{0,400}\bhttp-equiv\s*=\s*["']refresh["'][^>]*>/gi)) {
        push(hit(doc, m.index ?? 0, {
          rule: 'RS-A11Y-040', category: 'accessibility', title: 'Page refreshes or redirects on a timer', severity: 'high', confidence: 'high',
          criterion: 'WCAG 2.2.1',
          user_impact: 'The page can change before the person finishes reading it.',
          recommended_fix: 'Remove the refresh. Let the person choose when to reload or leave.',
          verification: 'Leave the page open. It must not reload or redirect on its own.',
          limitations: 'A refresh started only by script is not seen.',
        }));
      }
      for (const m of t.matchAll(/<(ul|ol)\b([^>]{0,300})>([\s\S]*?)<\/\1>/gi)) {
        if (brokenList(m[3])) {
          push(hit(doc, m.index ?? 0, {
            rule: 'RS-A11Y-041', category: 'accessibility', title: `A <${m[1]}> contains a child that is not a list item`, severity: 'medium', confidence: /\{/.test(m[3]) ? 'medium' : 'high',
            criterion: 'WCAG 1.3.1',
            user_impact: 'A screen reader may not announce the list or its item count.',
            recommended_fix: 'Put every direct child in an <li>.',
            verification: 'Read the list with a screen reader. It must announce a list and each item.',
            limitations: 'Items inserted only by script are not seen. A template expression inside the list is review-required.',
          }));
        }
      }
      if (/animation-iteration-count\s*:\s*infinite\b/i.test(t) && !/prefers-reduced-motion/i.test(t)) {
        const m = /animation-iteration-count\s*:\s*infinite\b/i.exec(t);
        push(hit(doc, m?.index ?? 0, {
          rule: 'RS-MOT-002', category: 'motion', title: 'Animation runs forever and the file has no reduced-motion query', severity: 'medium', confidence: 'medium',
          criterion: 'WCAG 2.3.3',
          user_impact: 'People who ask for less motion still get a moving page.',
          recommended_fix: 'Inside @media (prefers-reduced-motion: reduce), set animation: none on the same element.',
          verification: 'Turn on reduced motion in the operating system and reload. The animation must stop.',
          limitations: 'A reduced-motion rule in a different file is not seen. The check is the file, not the cascade.',
        }));
      }
    }
  }
  return out;
}
