// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

export const MARK_START = '<!-- rachnasutra:start -->';
export const MARK_END = '<!-- rachnasutra:end -->';

/** Text the agent must run. A live session in Claude Code, Cursor, or Copilot is not this function. */
export function agentBlock(): string {
  return [
    MARK_START,
    'Before you finish a UI change, run:',
    '- `rachnasutra audit .`',
    '- `rachnasutra verify`',
    'The audit reads source. It is not a conformance claim. Do not hide a finding to make the command pass.',
    MARK_END,
  ].join('\n');
}

/** Replace the marked block, or append it. Text outside the marks stays. */
export function upsertMarked(text: string, block: string): string {
  const start = text.indexOf(MARK_START);
  const end = text.indexOf(MARK_END);
  if (start !== -1 && end > start) return `${text.slice(0, start)}${block}${text.slice(end + MARK_END.length)}`;
  const base = text.replace(/\s*$/, '');
  return `${base}${base ? '\n\n' : ''}${block}\n`;
}

export const AGENT_FILES = ['CLAUDE.md', 'AGENTS.md', '.github/copilot-instructions.md', '.cursor/rules/rachnasutra.mdc'] as const;
