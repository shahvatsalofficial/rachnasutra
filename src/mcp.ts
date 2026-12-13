// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

// Live host smoke in Claude Code, Cursor, Codex and Copilot is not done.

export const TOOLS = ['audit', 'explain', 'plan_fixes', 'verify', 'tokens'] as const;
export type McpTool = (typeof TOOLS)[number];

export interface McpDeps {
  audit: (args: unknown) => unknown | Promise<unknown>;
  explain: (args: unknown) => unknown | Promise<unknown>;
  planFixes: (args: unknown) => unknown | Promise<unknown>;
  verify: (args: unknown) => unknown | Promise<unknown>;
  tokens: (args: unknown) => unknown | Promise<unknown>;
}

interface Rpc {
  jsonrpc?: string;
  id?: unknown;
  method?: string;
  params?: { name?: string; arguments?: unknown };
}

const dispatch: Record<McpTool, keyof McpDeps> = {
  audit: 'audit',
  explain: 'explain',
  plan_fixes: 'planFixes',
  verify: 'verify',
  tokens: 'tokens',
};

/** One JSON-RPC line. Notifications return null. No socket is opened. */
export async function handleMessage(line: string, deps: McpDeps): Promise<string | null> {
  const msg = JSON.parse(line) as Rpc;
  if (msg.id === undefined) return null;
  const reply = (result: unknown): string => JSON.stringify({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (message: string): string => JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message } });
  if (msg.method === 'initialize') return reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} } });
  if (msg.method === 'tools/list') return reply({ tools: TOOLS.map((name) => ({ name })) });
  if (msg.method === 'tools/call') {
    const name = msg.params?.name;
    if (!name || !Object.hasOwn(dispatch, name)) return fail(`Unknown tool "${name ?? ''}".`);
    const key = dispatch[name as McpTool];
    const value = await deps[key](msg.params?.arguments ?? {});
    return reply({ content: [{ type: 'text', text: JSON.stringify(value) }] });
  }
  return fail(`Unknown method "${msg.method ?? ''}".`);
}
