// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

export interface StoryEntry {
  id: string;
  title: string;
  name: string;
}

export interface StoryFinding {
  id: string;
  title: string;
  viewport: number;
  theme: string;
  overflow: number;
  axe: string[];
}

export interface StoryGroup {
  title: string;
  findings: number;
  pass: boolean;
}

/** Storybook index.json, version 3 or 5. Docs entries are skipped. */
export function readStoryIndex(json: string): StoryEntry[] {
  const data = JSON.parse(json) as { entries?: Record<string, { id?: string; title?: string; name?: string; type?: string }> };
  const entries = data.entries ?? {};
  return Object.values(entries)
    .filter((e) => e && e.type !== 'docs' && e.id && e.title)
    .map((e) => ({ id: String(e.id), title: String(e.title), name: String(e.name ?? e.id) }))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

export function storyUrl(base: string, id: string, theme: string): string {
  const url = new URL('iframe.html', base.endsWith('/') ? base : `${base}/`);
  url.searchParams.set('id', id);
  url.searchParams.set('globals', `theme:${theme}`);
  return url.href;
}

/** One row per component title. Pass means no axe hit and no horizontal overflow. */
export function groupStories(rows: readonly StoryFinding[]): StoryGroup[] {
  const by = new Map<string, StoryFinding[]>();
  for (const row of rows) {
    const list = by.get(row.title) ?? [];
    list.push(row);
    by.set(row.title, list);
  }
  return [...by].sort(([a], [b]) => a.localeCompare(b)).map(([title, list]) => {
    const findings = list.reduce((n, row) => n + row.axe.length + (row.overflow > 1 ? 1 : 0), 0);
    return { title, findings, pass: findings === 0 };
  });
}
