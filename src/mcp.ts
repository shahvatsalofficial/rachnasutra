// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

// Live host smoke in Claude Code, Cursor, Codex and Copilot is not done.
import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';

export const TOOLS = ['audit', 'explain', 'plan_fixes', 'verify', 'tokens', 'audit_url'] as const;
export type McpTool = (typeof TOOLS)[number];
export const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'] as const;
export const MAX_RESULT_BYTES = 65536;

export interface McpDeps {
  audit: (args: unknown) => unknown | Promise<unknown>;
  explain: (args: unknown) => unknown | Promise<unknown>;
  planFixes: (args: unknown) => unknown | Promise<unknown>;
  verify: (args: unknown) => unknown | Promise<unknown>;
  tokens: (args: unknown) => unknown | Promise<unknown>;
  auditUrl: (args: unknown) => unknown | Promise<unknown>;
}

export interface McpToolDef {
  name: McpTool;
  description: string;
  inputSchema: { type: 'object'; properties: Record<string, unknown>; required?: string[]; additionalProperties: boolean };
  annotations: { readOnlyHint: true; destructiveHint: false; idempotentHint: true; openWorldHint: false };
}

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

export const TOOL_DEFS: McpToolDef[] = [
  { name: 'audit', description: 'Static UI and accessibility audit of a folder inside the workspace root.', inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'Folder inside the workspace root.' } }, additionalProperties: false }, annotations: readOnly },
  { name: 'explain', description: 'Explain one rule id, including why it fires and how to fix it.', inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'Rule id such as RS-A11Y-001.' } }, required: ['id'], additionalProperties: false }, annotations: readOnly },
  { name: 'plan_fixes', description: 'Ordered fix plan from a saved JSON report. Changes no source.', inputSchema: { type: 'object', properties: { report: { type: 'string', description: 'Path of a saved JSON report inside the workspace root.' } }, required: ['report'], additionalProperties: false }, annotations: readOnly },
  { name: 'verify', description: 'Check the installed package skills, docs and links.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: readOnly },
  { name: 'tokens', description: 'Compare a local DTCG or Figma token file with colours, spacing and type in code.', inputSchema: { type: 'object', properties: { path: { type: 'string' }, compare: { type: 'string', description: 'Token JSON file inside the workspace root.' } }, required: ['compare'], additionalProperties: false }, annotations: readOnly },
  { name: 'audit_url', description: 'Render a running local app in a real browser and check it with axe-core and a viewport sweep. Needs Playwright.', inputSchema: { type: 'object', properties: { url: { type: 'string', description: 'Address such as http://127.0.0.1:3000/' } }, required: ['url'], additionalProperties: false }, annotations: readOnly },
];

interface Rpc {
  jsonrpc?: string;
  id?: unknown;
  method?: string;
  params?: { name?: string; arguments?: unknown; protocolVersion?: string };
}

const dispatch: Record<McpTool, keyof McpDeps> = {
  audit: 'audit',
  explain: 'explain',
  plan_fixes: 'planFixes',
  verify: 'verify',
  tokens: 'tokens',
  audit_url: 'auditUrl',
};

const parseError = (): string => JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });

export function negotiateProtocol(requested?: string): string {
  if (requested && (PROTOCOL_VERSIONS as readonly string[]).includes(requested)) return requested;
  return PROTOCOL_VERSIONS[0];
}

export function limitResult(value: unknown, budget = MAX_RESULT_BYTES): unknown {
  const text = JSON.stringify(value);
  if (text.length <= budget) return value;
  if (!value || typeof value !== 'object') return { truncated: true, note: 'Result exceeded the byte budget.' };
  const copy: Record<string, unknown> = { ...(value as Record<string, unknown>), truncated: true };
  if (Array.isArray(copy.findings)) {
    const findings = [...copy.findings];
    while (findings.length && JSON.stringify({ ...copy, findings }).length > budget) findings.pop();
    copy.findings = findings;
  }
  if (JSON.stringify(copy).length > budget) return { truncated: true, note: 'Result exceeded the byte budget.' };
  return copy;
}

function isErrorResult(value: unknown): boolean {
  return Boolean(value && typeof value === 'object' && 'isError' in value && (value as { isError?: unknown }).isError === true);
}

/** One JSON-RPC line. Notifications return null. No socket is opened. */
export async function handleMessage(line: string, deps: McpDeps): Promise<string | null> {
  let msg: Rpc;
  try {
    msg = JSON.parse(line) as Rpc;
  } catch {
    return parseError();
  }
  if (msg.id === undefined) return null;
  const reply = (result: unknown): string => JSON.stringify({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (message: string): string => JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message } });
  if (msg.method === 'initialize') return reply({ protocolVersion: negotiateProtocol(msg.params?.protocolVersion), capabilities: { tools: {} } });
  if (msg.method === 'ping') return reply({});
  if (msg.method === 'tools/list') return reply({ tools: TOOL_DEFS });
  if (msg.method === 'tools/call') {
    const name = msg.params?.name;
    if (!name || !Object.hasOwn(dispatch, name)) return fail(`Unknown tool "${name ?? ''}".`);
    const key = dispatch[name as McpTool];
    const raw = await deps[key](msg.params?.arguments ?? {});
    const budget = Number(process.env.RS_MCP_MAX_BYTES) || MAX_RESULT_BYTES;
    const value = limitResult(raw, budget);
    return reply({ content: [{ type: 'text', text: JSON.stringify(value) }], ...(isErrorResult(value) || isErrorResult(raw) ? { isError: true } : {}) });
  }
  return fail(`Unknown method "${msg.method ?? ''}".`);
}

/** Read stdin line by line and answer as each line arrives. Exit when stdin closes. */
export async function serveStdio(deps: McpDeps, input: Readable = process.stdin, output: Writable = process.stdout): Promise<void> {
  const rl = createInterface({ input });
  for await (const line of rl) {
    if (!line.trim()) continue;
    const out = await handleMessage(line, deps);
    if (out) output.write(`${out}\n`);
  }
}
