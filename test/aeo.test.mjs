// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, checkQuestion } from '../scripts/check-aeo.mjs';
import { leadWords, questions } from '../scripts/aeo.mjs';
import { node, read } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';

test('answer pages pass the AEO check', () => {
  assert.ok(CHECKS.includes('check:aeo'));
  assert.deepEqual(check(), []);
  assert.equal(node(['scripts/check-aeo.mjs']).status, 0);
  const list = questions();
  assert.ok(list.length >= 15 && list.length <= 30);
  for (const q of list) assert.ok(leadWords(q.answer) >= 40 && leadWords(q.answer) <= 60, q.id);
  assert.match(read('documents/rachnasutra/html/q-different-from-rivals.html'), /better/);
});

test('planted AEO problems are reported', () => {
  const q = questions()[0];
  const allowed = '2026-12-30';
  assert.ok(checkQuestion({ ...q, answer: 'Too short.' }, allowed).some((e) => e.includes('words')));
  assert.ok(checkQuestion({ ...q, answer: `${q.answer} This is the best tool.`, detail: 'No date here.' }, allowed).some((e) => e.includes('hype') || e.includes('date')));
  assert.ok(checkQuestion({ ...q, detail: 'Checked on 2026-12-30 with a made up 12.3% score.' }, allowed).some((e) => e.includes('12.3')));
  assert.equal(node(['scripts/check-aeo.mjs', '--root', 'no-such-root']).status, 1);
});
