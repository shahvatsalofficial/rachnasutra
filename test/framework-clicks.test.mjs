// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';

async function project(files) {
  const root = await mkdtemp(path.join(tmpdir(), 'rs-fw-'));
  for (const [rel, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await writeFile(path.join(root, rel), content, 'utf8');
  }
  return root;
}

test('Vue and Angular click handlers on non-interactive elements are reported at the editor line', async () => {
  const vue = await runAudit(await project({
    'Card.vue': '<template>\n  <div @click="go">Go</div>\n  <span v-on:click.prevent="go">Go</span>\n</template>\n',
  }));
  const vueHits = vue.findings.filter((f) => f.rule === 'RS-A11Y-007');
  assert.equal(vueHits.length, 2);
  assert.deepEqual(vueHits.map((f) => f.line).sort((a, b) => a - b), [2, 3]);

  const ng = await runAudit(await project({
    'app.component.html': '<div (click)="go()">Go</div>\n',
  }));
  const ngHits = ng.findings.filter((f) => f.rule === 'RS-A11Y-007');
  assert.equal(ngHits.length, 1);
  assert.equal(ngHits[0].line, 1);
});

test('a button, or a role with tabindex and a key handler, is not a click-handler finding', async () => {
  const vue = await runAudit(await project({
    'Ok.vue': '<template>\n  <button @click="go">Go</button>\n  <div role="button" tabindex="0" @click="go" @keydown.enter="go">Go</div>\n</template>\n',
  }));
  assert.equal(vue.findings.filter((f) => f.rule === 'RS-A11Y-007').length, 0);
  const ng = await runAudit(await project({
    'ok.component.html': '<button (click)="go()">Go</button>\n<div role="button" tabindex="0" (click)="go()" (keydown.enter)="go()">Go</div>\n',
  }));
  assert.equal(ng.findings.filter((f) => f.rule === 'RS-A11Y-007').length, 0);
});

test('low contrast in Vue, Svelte and Astro style blocks is reported', async () => {
  const vue = await runAudit(await project({
    'Card.vue': '<template><p class="a">Hi</p></template>\n<style>.a{color:#bbb;background:#fff}</style>\n',
  }));
  assert.ok(vue.findings.some((f) => f.rule === 'RS-A11Y-013'));
  const svelte = await runAudit(await project({
    'Card.svelte': '<p class="a">Hi</p>\n<style>.a{color:#bbb;background:#fff}</style>\n',
  }));
  assert.ok(svelte.findings.some((f) => f.rule === 'RS-A11Y-013'));
  const astro = await runAudit(await project({
    'Card.astro': '---\n---\n<p class="a">Hi</p>\n<style>.a{color:#bbb;background:#fff}</style>\n',
  }));
  assert.ok(astro.findings.some((f) => f.rule === 'RS-A11Y-013'));
  const scss = await runAudit(await project({
    'Card.vue': '<template><p class="a">Hi</p></template>\n<style lang="scss">.a{color:#bbb;background:#fff}</style>\n',
  }));
  assert.ok(scss.findings.some((f) => f.rule === 'RS-A11Y-013'));
});
