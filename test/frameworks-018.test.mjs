// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';
import { normalizeFramework, FRAMEWORK_SUPPORT } from '../dist/frameworks.js';

const vue = `<template>
  <main>
    <img src="a.png" :alt="name" width="10" height="10">
    <img src="b.png" width="10" height="10">
    <h1>Title</h1>
  </main>
</template>
<script>export default { props: ['name'] }</script>
`;

test('vue bound alt is kept and a missing alt still fires', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'rs-vue-'));
  await writeFile(path.join(root, 'Card.vue'), vue);
  const res = await runAudit(root);
  const alts = res.findings.filter((f) => f.rule === 'RS-A11Y-001');
  assert.equal(alts.length, 1);
  assert.match(alts[0].evidence[0].excerpt ?? '', /b\.png/);
});

test('svelte if-block still exposes the image', () => {
  const html = normalizeFramework(`{#if show}<img src="a.png">{/if}\n`, '.svelte');
  assert.match(html ?? '', /<img src="a.png">/);
  assert.ok(FRAMEWORK_SUPPORT.some((f) => f.id === 'svelte' && f.level === 'Partial'));
});

test('astro frontmatter is not scanned as a tag', () => {
  const html = normalizeFramework('---\nconst x = "<img src=\\"z.png\\">"\n---\n<main><h1>Hi</h1></main>\n', '.astro');
  assert.doesNotMatch(html ?? '', /z\.png/);
  assert.match(html ?? '', /<h1>Hi<\/h1>/);
});
