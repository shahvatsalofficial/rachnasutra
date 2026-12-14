// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

/** One planted check and the id each tool uses for that same check. */
export interface CorpusCheck {
  id: string;
  ours: string;
  axe: string;
  lighthouse: string;
  pa11y: string;
}

export interface SavedBenchmarkPage {
  file: string;
  axeIds: string[] | null;
  lighthouseIds: string[] | null;
  pa11yCodes: string[] | null;
}

export interface SavedTool {
  ran: boolean;
  version?: string;
  error?: string;
}

export interface SavedBenchmark {
  generatedAt?: string;
  pages?: SavedBenchmarkPage[];
  tools?: { axe?: SavedTool; lighthouse?: SavedTool; pa11y?: SavedTool };
}

export interface CheckJudgement {
  id: string;
  ours: boolean;
  axe: boolean | null;
  lighthouse: boolean | null;
  pa11y: boolean | null;
}

export interface ToolSummary {
  caught: number;
  missed: number;
  notRun: number;
  misses: string[];
}

const TOOLS = ['ours', 'axe', 'lighthouse', 'pa11y'] as const;
export type BenchmarkTool = (typeof TOOLS)[number];

/** A tool id hits when it equals the mapped id or a pa11y code ends with that technique. */
export function toolHit(ids: readonly string[] | null, needle: string): boolean | null {
  if (ids === null) return null;
  return ids.some((id) => id === needle || id.endsWith(`.${needle}`) || id.includes(`.${needle}.`));
}

export function judgeCheck(check: CorpusCheck, oursRules: readonly string[], axeIds: readonly string[] | null, lighthouseIds: readonly string[] | null, pa11yCodes: readonly string[] | null): CheckJudgement {
  return {
    id: check.id,
    ours: oursRules.includes(check.ours),
    axe: toolHit(axeIds, check.axe),
    lighthouse: toolHit(lighthouseIds, check.lighthouse),
    pa11y: toolHit(pa11yCodes, check.pa11y),
  };
}

/** Caught means the tool flagged the planted check. A miss is a planted check it left silent. null means that tool did not run. */
export function summarise(pages: readonly { file: string; checks: readonly CheckJudgement[] }[]): Record<BenchmarkTool, ToolSummary> {
  const out = {} as Record<BenchmarkTool, ToolSummary>;
  for (const tool of TOOLS) {
    const summary: ToolSummary = { caught: 0, missed: 0, notRun: 0, misses: [] };
    for (const page of pages) {
      for (const check of page.checks) {
        const value = check[tool];
        if (value === null) summary.notRun += 1;
        else if (value) summary.caught += 1;
        else {
          summary.missed += 1;
          summary.misses.push(`${page.file}: ${check.id}`);
        }
      }
    }
    out[tool] = summary;
  }
  return out;
}

export function renderBenchmark(input: { generatedAt: string; pages: readonly { file: string; checks: readonly CheckJudgement[] }[]; tools: Record<BenchmarkTool, { ran: boolean; version?: string; error?: string }> }): string {
  const summary = summarise(input.pages);
  const lines = [
    '# Benchmark corpus',
    '',
    `Measured ${input.generatedAt}. These pages are planted examples in this repository. Counts are planted checks, not every finding a tool can produce.`,
    '',
    '| Tool | Caught | Missed | Not run | Version |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const tool of TOOLS) {
    const meta = input.tools[tool];
    lines.push(`| ${tool} | ${summary[tool].caught} | ${summary[tool].missed} | ${summary[tool].notRun} | ${meta.version ?? (meta.ran ? '' : 'not run')} |`);
  }
  lines.push('', '## Pages', '', '| Page | Check | ours | axe | lighthouse | pa11y |', '| --- | --- | --- | --- | --- | --- |');
  const cell = (value: boolean | null): string => (value === null ? 'not run' : value ? 'caught' : 'miss');
  for (const page of input.pages) {
    for (const check of page.checks) lines.push(`| ${page.file} | ${check.id} | ${cell(check.ours)} | ${cell(check.axe)} | ${cell(check.lighthouse)} | ${cell(check.pa11y)} |`);
  }
  lines.push('', '## Misses', '');
  for (const tool of TOOLS) {
    const misses = summary[tool].misses;
    lines.push(`### ${tool}`, '');
    lines.push(misses.length ? misses.map((row) => `- ${row}`).join('\n') : '- none', '');
    const error = input.tools[tool].error;
    if (error) lines.push(`Run error: ${error}`, '');
  }
  lines.push('A miss means that tool did not flag the planted check. It does not mean the other tools are wrong.', '');
  return lines.join('\n');
}
