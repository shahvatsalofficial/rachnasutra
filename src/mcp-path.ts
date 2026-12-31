// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Keep MCP paths inside the workspace root after resolving links.
import { promises as fs } from 'node:fs';
import path from 'node:path';

export class McpPathError extends Error {
  isError = true as const;
}

export async function resolveInside(root: string, target: string): Promise<string> {
  if (typeof target !== 'string' || !target || target.length > 1024 || /[\0\r\n]/.test(target)) {
    throw new McpPathError('path must be a folder or file inside the workspace root.');
  }
  const rootReal = await fs.realpath(root);
  const resolved = path.resolve(rootReal, target);
  let real: string;
  try {
    real = await fs.realpath(resolved);
  } catch {
    throw new McpPathError(`path ${target} is missing.`);
  }
  const rel = path.relative(rootReal, real);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new McpPathError('path must stay inside the workspace root.');
  }
  return real;
}

export function mcpError(err: unknown): { isError: true; error: string } {
  return { isError: true, error: err instanceof Error ? err.message : String(err) };
}
