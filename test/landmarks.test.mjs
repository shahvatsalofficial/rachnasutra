// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { convert, tableLabel } from '../scripts/lib/markdown.mjs';

test('two tables on one page get different region names', () => {
  const { html } = convert(`# Guide

## Reports

| Want | Use |
|---|---|
| JSON | --json |

## Configure

| Key | Effect |
|---|---|
| failOn | gate |
`);
  const labels = [...html.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]).filter((l) => l !== 'Link to this section');
  assert.equal(labels.length, 2);
  assert.notEqual(labels[0], labels[1]);
  assert.ok(!labels.includes('Table'));
});

test('the same heading and columns still get a unique name', () => {
  const used = new Map();
  assert.equal(tableLabel('Reports', ['Want', 'Use'], used), 'Reports: Want, Use');
  assert.equal(tableLabel('Reports', ['Want', 'Use'], used), 'Reports: Want, Use (2)');
});
