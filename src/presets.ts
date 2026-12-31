// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface PresetConfig {
  failOn: string;
  rules: string[];
}

export const PRESETS: Record<string, PresetConfig> = {
  'wcag22-aa': { failOn: 'high', rules: ['RS-A11Y-001', 'RS-A11Y-013'] },
  'mobile-first': { failOn: 'medium', rules: ['RS-RESP-001', 'RS-A11Y-003'] },
  strict: { failOn: 'low', rules: ['RS-A11Y-001', 'RS-RESP-001'] },
  'design-quality': { failOn: 'high', rules: ['RS-DQ-004', 'RS-DQ-005', 'RS-DQ-006', 'RS-DQ-007', 'RS-DQ-008', 'RS-DQ-009', 'RS-DQ-010'] },
};

export interface UserConfig {
  extends?: string | string[];
  overrides?: { glob: string; failOn?: string; rules?: string[] }[];
  plugins?: string[];
  components?: Record<string, string>;
}

export interface ResolvedConfig extends PresetConfig {
  components: Record<string, string>;
  plugins: { id: string; rules: { id: string; title: string }[] }[];
}

function matchGlob(file: string, glob: string): boolean {
  const clean = glob.replace(/\\/g, '/');
  if (clean.startsWith('*.')) return file.endsWith(clean.slice(1));
  const prefix = clean.replace(/\/\*$/, '').replace(/^\//, '');
  return file === prefix || file.startsWith(`${prefix}/`);
}

/** Last matching glob wins. */
export function resolveOverrides(file: string, base: PresetConfig, overrides: UserConfig['overrides'] = []): PresetConfig {
  let next = { ...base, rules: [...base.rules] };
  for (const row of overrides) {
    if (!matchGlob(file, row.glob)) continue;
    next = { failOn: row.failOn ?? next.failOn, rules: row.rules ? [...row.rules] : next.rules };
  }
  return next;
}

export async function loadPlugin(file: string): Promise<{ id: string; rules: { id: string; title: string }[] }> {
  if (file.split(/[\\/]/).includes('..')) throw new Error('Plugin path is not allowed.');
  const abs = path.resolve(file);
  const loaded = await import(pathToFileURL(abs).href) as { id?: string; rules?: { id: string; title: string }[] };
  if (!loaded.id || !Array.isArray(loaded.rules)) throw new Error('Plugin must export id and rules.');
  return { id: loaded.id, rules: loaded.rules };
}

export async function resolveConfig(user: UserConfig): Promise<ResolvedConfig> {
  const names = Array.isArray(user.extends) ? user.extends : user.extends ? [user.extends] : [];
  const base: PresetConfig = { failOn: 'high', rules: [] };
  for (const name of names) {
    const preset = PRESETS[name];
    if (!preset) throw new Error(`Unknown preset "${name}".`);
    base.failOn = preset.failOn;
    for (const rule of preset.rules) if (!base.rules.includes(rule)) base.rules.push(rule);
  }
  const plugins = [];
  for (const file of user.plugins ?? []) plugins.push(await loadPlugin(file));
  return { ...base, components: { ...(user.components ?? {}) }, plugins };
}

export function mapComponent(name: string, map: Record<string, string>): string {
  return map[name] ?? name;
}

/** Resolve var(--name) and var(--name, fallback), including one level of nesting. */
export function resolveVars(css: string): { name: string; value: string; resolved: string }[] {
  const defined = new Map<string, string>();
  for (const m of css.matchAll(/(--[a-zA-Z0-9-]{1,100})\s*:\s*([^;}{]{1,400})/g)) defined.set(m[1], m[2].trim());
  const out: { name: string; value: string; resolved: string }[] = [];
  const resolve = (raw: string, depth = 0): string => {
    const call = raw.match(/^var\(\s*(--[a-zA-Z0-9-]{1,100})\s*(?:,\s*([^)]{1,400}))?\)\s*$/);
    if (!call || depth > 4) return raw.trim();
    const known = defined.get(call[1]);
    if (known) return resolve(known, depth + 1);
    return (call[2] ?? raw).trim();
  };
  for (const [name, value] of defined) out.push({ name, value, resolved: resolve(value) });
  return out;
}

/** Read hex colours from a Tailwind config as text. Does not import the file. */
export function readTailwindColors(text: string): { name: string; value: string }[] {
  const out: { name: string; value: string }[] = [];
  for (const m of text.matchAll(/([A-Za-z0-9_-]+)\s*:\s*['"]?(#[0-9a-fA-F]{3,8})['"]?/g)) out.push({ name: m[1], value: m[2].toLowerCase() });
  return out;
}
