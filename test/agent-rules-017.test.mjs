// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { agentBlock, upsertMarked, MARK_START } from '../dist/agent-rules.js';

test('agent block replaces only the marked region', () => {
  const block = agentBlock();
  assert.match(block, /rachnasutra audit/);
  assert.match(block, /rachnasutra verify/);
  const next = upsertMarked('Keep this line.\n\n' + block.replace('audit .', 'audit src') , block);
  assert.match(next, /Keep this line/);
  assert.match(next, /rachnasutra audit \./);
  assert.equal(next.split(MARK_START).length, 2);
  const fresh = upsertMarked('', block);
  assert.equal(fresh.startsWith(MARK_START), true);
});
