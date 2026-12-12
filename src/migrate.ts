// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

const SCHEMA = './node_modules/rachnasutra/schemas/config.schema.json';

/** Add the config schema pointer when it is missing. Shows a diff before any write. */
export function migrateConfig(text: string): { next: string; changed: boolean; diff: string } {
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('config must be a JSON object');
  const obj = { ...(parsed as Record<string, unknown>) };
  if (typeof obj.$schema !== 'string') obj.$schema = SCHEMA;
  const next = `${JSON.stringify(obj, null, 2)}\n`;
  const changed = next !== (text.endsWith('\n') ? text : `${text}\n`);
  return { next, changed, diff: changed ? unified(text, next) : '' };
}

function unified(before: string, after: string): string {
  const a = before.split(/\r?\n/);
  const b = after.split(/\r?\n/);
  const lines = ['--- rachnasutra.config.json', '+++ rachnasutra.config.json'];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    if (a[i] === b[i]) continue;
    if (a[i] !== undefined) lines.push(`-${a[i]}`);
    if (b[i] !== undefined) lines.push(`+${b[i]}`);
  }
  return `${lines.join('\n')}\n`;
}
