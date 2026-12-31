#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// A planted page on 127.0.0.1 must give findings through the real MCP server.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { serve } from '../dist/browser.js';
import { at, main } from './lib/check.mjs';

main(import.meta.url, 'audit-url', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-url-'));
  writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html><head><title>x</title></head><body><img src="a.png"></body></html>');
  const site = await serve(dir);
  const mcp = spawn(process.execPath, [at('dist/cli.js'), 'mcp'], { stdio: ['pipe', 'pipe', 'inherit'] });
  try {
    mcp.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'audit_url', arguments: { url: site.url } } })}\n`);
    for await (const line of createInterface({ input: mcp.stdout })) {
      const { result } = JSON.parse(line);
      const body = JSON.parse(result.content[0].text);
      if (result.isError) return [`audit_url failed: ${body.error}`];
      return body.findings.some((f) => f.rule === 'axe/image-alt') ? [] : ['the planted missing alt was not found'];
    }
    return ['mcp closed without a reply'];
  } finally {
    mcp.kill();
    await site.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
