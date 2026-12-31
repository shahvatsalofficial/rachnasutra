// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Extra must-find and must-not-find folders for the accuracy corpus.
// Comment, template and framework variants, plus reproductions from the 0.21.0 review.

const doc = (head, body) => `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>T</title>\n${head}</head>\n<body>\n<main>\n${body}\n</main>\n</body>\n</html>\n`;

export const EXTRA_CASES = [
  { rule: 'RS-A11Y-001', name: 'html comment', find: false, files: { 'index.html': doc('', '<!-- <img src="old.png"> -->\n<img src="live.png" alt="Logo" width="10" height="10">') } },
  { rule: 'RS-A11Y-001', name: 'html comment live', find: true, files: { 'index.html': doc('', '<img src="old.png">\n<img src="live.png" alt="Logo" width="10" height="10">') } },
  { rule: 'RS-A11Y-001', name: 'inert template', find: false, files: { 'index.html': doc('', '<template><img src="{{u}}"></template>\n<p>ok</p>') } },
  { rule: 'RS-A11Y-001', name: 'vue template img', find: true, files: { 'Card.vue': '<template><img src="{{u}}"></template>\n' } },
  { rule: 'RS-A11Y-001', name: 'vue comment', find: false, files: { 'Card.vue': '<template>\n<!-- <img src="old.png"> -->\n<img src="live.png" alt="Logo">\n</template>\n' } },
  { rule: 'RS-A11Y-001', name: 'hidden ancestor', find: false, files: { 'index.html': doc('', '<div hidden><img src="a.png" width="10" height="10"></div>') } },
  { rule: 'RS-A11Y-007', name: 'vue click', find: true, files: { 'Card.vue': '<template>\n  <div @click="go">Go</div>\n  <span v-on:click.prevent="go">Go</span>\n</template>\n' } },
  { rule: 'RS-A11Y-007', name: 'vue click ok', find: false, files: { 'Ok.vue': '<template>\n  <button @click="go">Go</button>\n  <div role="button" tabindex="0" @click="go" @keydown.enter="go">Go</div>\n</template>\n' } },
  { rule: 'RS-A11Y-007', name: 'angular click', find: true, files: { 'app.component.html': '<div (click)="go()">Go</div>\n' } },
  { rule: 'RS-A11Y-007', name: 'angular click ok', find: false, files: { 'ok.component.html': '<button (click)="go()">Go</button>\n<div role="button" tabindex="0" (click)="go()" (keydown.enter)="go()">Go</div>\n' } },
  { rule: 'RS-A11Y-010', name: 'focus-visible replacement', find: false, files: { 'a.css': 'a:focus{outline:none} a:focus-visible{outline:2px solid #00f}\n' } },
  { rule: 'RS-A11Y-010', name: 'focus-visible none', find: true, files: { 'a.css': 'a:focus{outline:none} a:focus-visible{outline:none}\n' } },
  { rule: 'RS-A11Y-013', name: 'vue style contrast', find: true, files: { 'Card.vue': '<template><p class="a">Hi</p></template>\n<style>.a{color:#bbb;background:#fff}</style>\n' } },
  { rule: 'RS-A11Y-013', name: 'scss variable', find: true, files: { 'a.scss': '$c:#bbb; .a{ .b{color:$c;background:#fff} }' } },
  { rule: 'RS-A11Y-013', name: 'tailwind dark pair', find: true, files: { 'index.html': '<p class="text-gray-900 bg-white dark:text-gray-700 dark:bg-gray-900">Price</p>' } },
  { rule: 'RS-A11Y-013', name: 'print contrast', find: true, files: { 'a.css': '@media print { .note { color: #999999; background: #ffffff; } }' } },
  { rule: 'RS-A11Y-035', name: 'invalid role', find: true, files: { 'index.html': doc('', '<div role="buton">Save</div>') } },
  { rule: 'RS-A11Y-038', name: 'orphan label', find: true, files: { 'index.html': doc('', '<label for="nope">Name</label>') } },
];
