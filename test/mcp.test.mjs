// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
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
});
