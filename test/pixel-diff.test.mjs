// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { encodePng, decodePng, diffPng } from '../dist/pixel-diff.js';

test('pixel diff ignores encoding and counts a changed pixel', () => {
  const rgba = Buffer.alloc(2 * 2 * 4, 255);
  const a = encodePng(2, 2, rgba);
  const back = decodePng(a);
  assert.equal(back.width, 2);
  assert.equal(back.height, 2);
  const same = diffPng(a, encodePng(2, 2, Buffer.from(rgba)));
  assert.equal(same.different, 0);
  const changed = Buffer.from(rgba);
  changed[0] = 0;
  const diff = diffPng(a, encodePng(2, 2, changed), 0);
  assert.equal(diff.different, 1);
  const tolerated = diffPng(a, encodePng(2, 2, changed), 255);
  assert.equal(tolerated.different, 0);
  assert.ok(diff.diffPng.length > 8);
});
