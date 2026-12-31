// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline architecture check: headings, generated counts, full module table and themed diagrams.
import { COUNT_FILES, DIAGRAMS, HEADINGS, PAGE, blocks, diagrams, facts, moduleMap, syncCount } from './architecture.mjs';
import { DOCS, HTML, block, has, main, read, rootArg, section } from './lib/check.mjs';

export function checkModules(files, map, table) {
  const errors = [];
  const listed = new Set([...table.matchAll(/`(src\/[^`]+)`/g)].map((m) => m[1]));
  for (const f of files) {
    if (!map[f.slice(4)]) errors.push(`${f}: no entry in data/architecture.json`);
    if (!listed.has(f)) errors.push(`${f}: missing from the module table`);
  }
  for (const n of Object.keys(map)) if (!files.includes(`src/${n}`)) errors.push(`src/${n}: listed but does not exist`);
  for (const f of listed) if (!files.includes(f)) errors.push(`${f}: in the module table but does not exist`);
  return errors;
}

export function check(root) {
  const f = facts(root);
  const map = moduleMap(root);
  const page = read(PAGE, root);
  const errors = HEADINGS.filter((h) => section(page, h) === null).map((h) => `${PAGE}: missing "${h}"`);
  errors.push(...checkModules(f.modules.map((m) => m.file), map, block(page, 'arch-modules') ?? ''));
  for (const [file, n, body] of blocks(f, map)) if (block(page, n) !== body.trim()) errors.push(`${file}: ${n} is stale`);
  for (const [file, svg] of Object.entries(diagrams(f))) if (!has(file, root) || read(file, root) !== svg) errors.push(`${file}: diagram is stale`);
  for (const c of COUNT_FILES) { const t = read(c, root); if (syncCount(t, f.rules) !== t) errors.push(`${c}: rule count is stale`); }
  if (!read('README.md', root).includes(`](${PAGE})`)) errors.push('README.md does not link to the architecture page');
  const html = `${HTML}/03-architecture.html`;
  if (!has(html, root)) return [...errors, `${html}: missing`];
  const built = read(html, root);
  for (const d of DIAGRAMS) for (const th of ['light', 'dark']) {
    const name = d.replace('.svg', `.${th}.svg`);
    if (!built.includes(`diagrams/${name}`) || !has(`${HTML}/diagrams/${name}`, root)) errors.push(`${html}: ${name} is not shown`);
  }
  if (!has(`${DOCS}/diagrams/${DIAGRAMS[0]}`, root)) errors.push('architecture diagram is missing');
  return errors;
}

main(import.meta.url, 'check-architecture', () => check(rootArg()));
