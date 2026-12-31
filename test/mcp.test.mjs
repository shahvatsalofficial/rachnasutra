// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import { handleMessage, limitResult, TOOLS } from '../dist/mcp.js';

const deps = {
  audit: () => ({ findings: 1 }),
  explain: () => ({ id: 'RS-A11Y-001' }),
  planFixes: () => ({ patches: [] }),
  verify: () => ({ ok: true }),
  tokens: () => ({ colors: 2 }),
};

test('mcp lists six tools and does not open a socket', async () => {
  assert.deepEqual([...TOOLS], ['audit', 'explain', 'plan_fixes', 'verify', 'tokens', 'audit_url']);
  const init = JSON.parse(await handleMessage('{"jsonrpc":"2.0","id":1,"method":"initialize"}', deps));
  assert.equal(init.result.protocolVersion, '2025-06-18');
  const supported = JSON.parse(await handleMessage('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"1999-01-01"}}', deps));
  assert.equal(supported.result.protocolVersion, '2025-06-18');
  const ping = JSON.parse(await handleMessage('{"jsonrpc":"2.0","id":9,"method":"ping"}', deps));
  assert.deepEqual(ping.result, {});
  const list = JSON.parse(await handleMessage('{"jsonrpc":"2.0","id":2,"method":"tools/list"}', deps));
  assert.deepEqual(list.result.tools.map((t) => t.name), [...TOOLS]);
  const schema = JSON.parse(readFileSync('schemas/mcp-tool.schema.json', 'utf8'));
  const validate = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const tool of list.result.tools) assert.equal(validate(tool), true, JSON.stringify(validate.errors));
  const call = JSON.parse(await handleMessage('{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"audit","arguments":{}}}', deps));
  assert.match(call.result.content[0].text, /"findings":1/);
  const missing = JSON.parse(await handleMessage('{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"nope"}}', deps));
  assert.equal(missing.error.code, -32601);
  assert.equal(await handleMessage('{"jsonrpc":"2.0","method":"notifications/initialized"}', deps), null);
  const bad = JSON.parse(await handleMessage('not-json', deps));
  assert.equal(bad.error.code, -32700);
});

const CLI = path.resolve('dist/cli.js');

function lineReader(stream) {
  const rl = createInterface({ input: stream });
  const pending = [];
  const waiting = [];
  rl.on('line', (line) => {
    const next = waiting.shift();
    if (next) next(line);
    else pending.push(line);
  });
  return {
    read(hangMs = 8000) {
      if (pending.length) return Promise.resolve(pending.shift());
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('hang guard: no MCP reply while stdin stayed open')), hangMs);
        waiting.push((line) => { clearTimeout(timer); resolve(line); });
      });
    },
    close() { rl.close(); },
  };
}

function startMcp(command, args) {
  return spawn(command, args, { stdio: ['pipe', 'pipe', 'pipe'] });
}

async function stop(child) {
  child.stdin.end();
  await new Promise((resolve) => child.once('exit', resolve));
}

test('real MCP process answers while stdin stays open', async () => {
  const child = startMcp(process.execPath, [CLI, 'mcp']);
  const lines = lineReader(child.stdout);
  try {
    child.stdin.write('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\n');
    const init = JSON.parse(await lines.read());
    assert.equal(init.id, 1);
    child.stdin.write('{"jsonrpc":"2.0","id":2,"method":"tools/list"}\n');
    const list = JSON.parse(await lines.read());
    assert.equal(list.id, 2);
    child.stdin.write('{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"explain","arguments":{"id":"RS-A11Y-001"}}}\n');
    const call = JSON.parse(await lines.read());
    assert.equal(call.id, 3);
    child.stdin.write('not-json\n');
    const bad = JSON.parse(await lines.read());
    assert.equal(bad.error.code, -32700);
    child.stdin.write('{"jsonrpc":"2.0","id":4,"method":"tools/list"}\n');
    const again = JSON.parse(await lines.read());
    assert.equal(again.id, 4);
  } finally {
    lines.close();
    await stop(child);
    assert.equal(child.exitCode, 0);
  }
});

test('piped one-shot MCP input still works', async () => {
  const child = startMcp(process.execPath, [CLI, 'mcp']);
  child.stdin.end('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\n');
  const line = await lineReader(child.stdout).read();
  assert.equal(JSON.parse(line).id, 1);
  await new Promise((resolve) => child.once('exit', resolve));
  assert.equal(child.exitCode, 0);
});

test('planted batch reader fails the open-stdin check', async () => {
  const planted = 'let b="";process.stdin.on("data",c=>b+=c);process.stdin.on("end",()=>process.stdout.write(b));';
  const child = startMcp(process.execPath, ['-e', planted]);
  child.stdin.write('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\n');
  await assert.rejects(() => lineReader(child.stdout).read(1500), /hang guard/);
  child.kill();
});

async function callTool(root, name, args, env = {}) {
  const child = spawn(process.execPath, [CLI, 'mcp', '--root', root], { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, ...env } });
  const lines = lineReader(child.stdout);
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })}\n`);
  const reply = JSON.parse(await lines.read());
  lines.close();
  child.stdin.end();
  await new Promise((resolve) => child.once('exit', resolve));
  return reply;
}

test('MCP path limits and missing folders return isError', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-mcp-root-'));
  try {
    mkdirSync(path.join(root, 'app'));
    writeFileSync(path.join(root, 'app', 'index.html'), '<!doctype html><html lang="en"><title>t</title><body><p>ok</p></body></html>');
    const outside = await callTool(root, 'audit', { path: path.resolve(root, '..') });
    assert.equal(outside.result.isError, true);
    const missing = await callTool(root, 'audit', { path: 'no-such-folder' });
    assert.equal(missing.result.isError, true);
    const empty = path.join(root, 'empty');
    mkdirSync(empty);
    const zero = await callTool(root, 'audit', { path: 'empty' });
    assert.equal(zero.result.isError, true);
    const link = path.join(root, 'out-link');
    symlinkSync(path.resolve(root, '..'), link, process.platform === 'win32' ? 'junction' : 'dir');
    const escaped = await callTool(root, 'audit', { path: 'out-link' });
    assert.equal(escaped.result.isError, true);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('plan_fixes matches the CLI plan items', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-mcp-plan-'));
  try {
    const report = path.join(root, 'latest.json');
    const audit = spawnSync(process.execPath, [CLI, 'audit', path.resolve('fixtures/intentionally-broken-ui'), '--format', 'json', '--no-report'], { encoding: 'utf8' });
    writeFileSync(report, audit.stdout);
    const cli = spawnSync(process.execPath, [CLI, 'plan-fixes', '--report', report, '--no-report'], { encoding: 'utf8' });
    const ids = [...cli.stdout.matchAll(/\b(RS-[A-Za-z0-9-]+)\b/g)].map((m) => m[1]);
    const mcp = await callTool(root, 'plan_fixes', { report: 'latest.json' });
    const body = JSON.parse(mcp.result.content[0].text);
    assert.ok(body.items, mcp.result.content[0].text);
    const items = body.items.map((x) => x.id);
    assert.deepEqual(items, ids);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('oversize MCP audit result stays under the byte budget', async () => {
  const reply = await callTool(path.resolve('fixtures/intentionally-broken-ui'), 'audit', { path: '.' }, { RS_MCP_MAX_BYTES: '800' });
  const text = reply.result.content[0].text;
  assert.ok(text.length <= 800);
  assert.equal(JSON.parse(text).truncated, true);
});

test('limitResult marks a cut payload', () => {
  const cut = limitResult({ findings: Array.from({ length: 40 }, (_, i) => ({ id: `RS-A11Y-${i}`, text: 'x'.repeat(40) })) }, 400);
  assert.equal(cut.truncated, true);
  assert.ok(JSON.stringify(cut).length <= 400);
});
