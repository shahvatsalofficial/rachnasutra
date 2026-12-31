// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';

async function audit(files) {
  const root = await mkdtemp(path.join(tmpdir(), 'rs-theme-'));
  for (const [name, text] of Object.entries(files)) await writeFile(path.join(root, name), text);
  return runAudit(root);
}

const hits = (res) => res.findings.filter((f) => f.rule === 'RS-A11Y-013');

test('a failing Tailwind dark pair is reported and the title names the dark theme', async () => {
  const res = await audit({
    'index.html': '<p class="text-gray-900 bg-white dark:text-gray-700 dark:bg-gray-900">Hi</p>\n',
  });
  const found = hits(res);
  assert.equal(found.length, 1);
  assert.match(found[0].title, /dark theme/);
});

test('a failing SCSS variable pair is reported and the title names the scss theme', async () => {
  const res = await audit({
    'a.scss': '$c:#bbb; .a{ .b{color:$c;background:#fff} }\n',
  });
  const found = hits(res);
  assert.equal(found.length, 1);
  assert.match(found[0].title, /scss theme/);
});

test('a passing light and dark Tailwind pair gives no contrast finding', async () => {
  const res = await audit({
    'index.html': '<p class="text-gray-900 bg-white dark:text-gray-100 dark:bg-gray-900">Hi</p>\n',
  });
  assert.equal(hits(res).length, 0);
});

test('an unresolvable SCSS variable is listed in coverage and is not a pass', async () => {
  const res = await audit({
    'a.scss': '$c: darken(#bbb, 10%); .a{ color:$c; background:#fff }\n',
  });
  assert.equal(hits(res).length, 0);
  assert.match(res.coverage.find((c) => c.category === 'accessibility (static)').detail, /1 colour pair\(s\) could not be measured/);
});

test('a Less variable in the same file is measured', async () => {
  const res = await audit({
    'a.less': '@c:#bbb; .a{ .b{color:@c;background:#fff} }\n',
  });
  const found = hits(res);
  assert.equal(found.length, 1);
  assert.match(found[0].title, /less theme/);
});
