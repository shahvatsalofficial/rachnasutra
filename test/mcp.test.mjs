// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import path from 'node:path';
import { handleMessage, TOOLS } from '../dist/mcp.js';

const deps = {
  audit: () => ({ findings: 1 }),
  explain: () => ({ id: 'RS-A11Y-001' }),
  planFixes: () => ({ patches: [] }),
  verify: () => ({ ok: true }),
  tokens: () => ({ colors: 2 }),
};

test('mcp lists five tools and does not open a socket', async () => {
  assert.deepEqual([...TOOLS], ['audit', 'explain', 'plan_fixes', 'verify', 'tokens']);
  const init = JSON.parse(await handleMessage('{"jsonrpc":"2.0","id":1,"method":"initialize"}', deps));
  assert.equal(init.result.protocolVersion, '2024-11-05');
  const list = JSON.parse(await handleMessage('{"jsonrpc":"2.0","id":2,"method":"tools/list"}', deps));
  assert.deepEqual(list.result.tools.map((t) => t.name), [...TOOLS]);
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
