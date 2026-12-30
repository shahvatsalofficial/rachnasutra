// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
/** WAI-ARIA 1.2 roles and attributes. Dated snapshot. No network. Keep in sync with data/aria.json. */

export const ARIA_DATE = '2026-12-30';
export const ARIA_SPEC = 'WAI-ARIA 1.2';

export const ARIA_ROLES = new Set([
  'alert', 'alertdialog', 'application', 'article', 'banner', 'blockquote', 'button', 'caption', 'cell',
  'checkbox', 'code', 'columnheader', 'combobox', 'complementary', 'contentinfo', 'definition', 'deletion',
  'dialog', 'directory', 'document', 'emphasis', 'feed', 'figure', 'form', 'generic', 'grid', 'gridcell',
  'group', 'heading', 'img', 'insertion', 'link', 'list', 'listbox', 'listitem', 'log', 'main', 'mark',
  'marquee', 'math', 'menu', 'menubar', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'meter',
  'navigation', 'none', 'note', 'option', 'paragraph', 'presentation', 'progressbar', 'radio', 'radiogroup',
  'region', 'row', 'rowgroup', 'rowheader', 'scrollbar', 'search', 'searchbox', 'separator', 'slider',
  'spinbutton', 'status', 'strong', 'subscript', 'superscript', 'switch', 'tab', 'table', 'tablist',
  'tabpanel', 'term', 'textbox', 'time', 'timer', 'toolbar', 'tooltip', 'tree', 'treegrid', 'treeitem',
]);

type AriaKind = 'boolean' | 'tristate' | 'token' | 'integer' | 'number' | 'id' | 'idlist' | 'string';

export const ARIA_ATTRS: Record<string, { kind: AriaKind; tokens?: readonly string[] }> = {
  'aria-activedescendant': { kind: 'id' },
  'aria-atomic': { kind: 'boolean' },
  'aria-autocomplete': { kind: 'token', tokens: ['inline', 'list', 'both', 'none'] },
  'aria-braillelabel': { kind: 'string' },
  'aria-brailleroledescription': { kind: 'string' },
  'aria-busy': { kind: 'boolean' },
  'aria-checked': { kind: 'tristate' },
  'aria-colcount': { kind: 'integer' },
  'aria-colindex': { kind: 'integer' },
  'aria-colindextext': { kind: 'string' },
  'aria-colspan': { kind: 'integer' },
  'aria-controls': { kind: 'idlist' },
  'aria-current': { kind: 'token', tokens: ['page', 'step', 'location', 'date', 'time', 'true', 'false'] },
  'aria-describedby': { kind: 'idlist' },
  'aria-description': { kind: 'string' },
  'aria-details': { kind: 'id' },
  'aria-disabled': { kind: 'boolean' },
  'aria-dropeffect': { kind: 'token', tokens: ['copy', 'execute', 'link', 'move', 'none', 'popup'] },
  'aria-errormessage': { kind: 'id' },
  'aria-expanded': { kind: 'boolean' },
  'aria-flowto': { kind: 'idlist' },
  'aria-grabbed': { kind: 'boolean' },
  'aria-haspopup': { kind: 'token', tokens: ['false', 'true', 'menu', 'listbox', 'tree', 'grid', 'dialog'] },
  'aria-hidden': { kind: 'boolean' },
  'aria-invalid': { kind: 'token', tokens: ['grammar', 'false', 'spelling', 'true'] },
  'aria-keyshortcuts': { kind: 'string' },
  'aria-label': { kind: 'string' },
  'aria-labelledby': { kind: 'idlist' },
  'aria-level': { kind: 'integer' },
  'aria-live': { kind: 'token', tokens: ['assertive', 'off', 'polite'] },
  'aria-modal': { kind: 'boolean' },
  'aria-multiline': { kind: 'boolean' },
  'aria-multiselectable': { kind: 'boolean' },
  'aria-orientation': { kind: 'token', tokens: ['horizontal', 'undefined', 'vertical'] },
  'aria-owns': { kind: 'idlist' },
  'aria-placeholder': { kind: 'string' },
  'aria-posinset': { kind: 'integer' },
  'aria-pressed': { kind: 'tristate' },
  'aria-readonly': { kind: 'boolean' },
  'aria-relevant': { kind: 'token', tokens: ['additions', 'all', 'removals', 'text'] },
  'aria-required': { kind: 'boolean' },
  'aria-roledescription': { kind: 'string' },
  'aria-rowcount': { kind: 'integer' },
  'aria-rowindex': { kind: 'integer' },
  'aria-rowindextext': { kind: 'string' },
  'aria-rowspan': { kind: 'integer' },
  'aria-selected': { kind: 'boolean' },
  'aria-setsize': { kind: 'integer' },
  'aria-sort': { kind: 'token', tokens: ['ascending', 'descending', 'none', 'other'] },
  'aria-valuemax': { kind: 'number' },
  'aria-valuemin': { kind: 'number' },
  'aria-valuenow': { kind: 'number' },
  'aria-valuetext': { kind: 'string' },
};

/** Template or script values are not judged. */
export const isDynamic = (value: string): boolean => /[{}%]|\$\{|<%=/.test(value);

export function ariaValueOk(name: string, value: string): boolean {
  const spec = ARIA_ATTRS[name];
  if (!spec) return false;
  const v = value.trim().toLowerCase();
  if (spec.kind === 'boolean') return v === 'true' || v === 'false';
  if (spec.kind === 'tristate') return v === 'true' || v === 'false' || v === 'mixed';
  if (spec.kind === 'token') return (spec.tokens ?? []).includes(v) || (name === 'aria-relevant' && v.split(/\s+/).every((p) => (spec.tokens ?? []).includes(p)));
  if (spec.kind === 'integer') return /^-?\d+$/.test(v);
  if (spec.kind === 'number') return /^-?(?:\d+\.?\d*|\.\d+)$/.test(v);
  if (spec.kind === 'id') return /^[^\s]+$/.test(value.trim());
  if (spec.kind === 'idlist') return value.trim().length > 0;
  return true;
}
