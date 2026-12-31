// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline comparison check: sourced values, generated docs and measured claims only.
import { isDeepStrictEqual } from 'node:util';
import { shared } from '../bench/browser-tools.mjs';
import { CLAIMS, PAGE, amount, blocks, charts, claims } from '../bench/compare-docs.mjs';
import { FILE, METRICS } from '../bench/compare.mjs';
import { HTML, block, has, main, read, readJson, rootArg, section } from './lib/check.mjs';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const LOCAL = ['rachnasutra', 'axe-core', 'lighthouse', 'pa11y'];

export function checkData(c, { mapping, pin, tools, version }) {
  const errors = [];
  if (!DATE.test(c.date ?? '') || !/^[0-9a-f]{40}$/.test(c.commit ?? '')) errors.push('comparison: no date or commit');
  if (c.cases?.sha256 !== pin.sha256) errors.push('comparison was measured on other cases');
  if (!isDeepStrictEqual(c.cases?.rules, shared(mapping).map((m) => m.act))) errors.push('comparison rules do not match the mapping');
  for (const id of LOCAL) if (!c.tools?.some((t) => t.id === id && t.kind === 'local')) errors.push(`${id} is not measured`);
  for (const t of c.tools ?? []) {
    if (!/^https:\/\//.test(t.source ?? '')) errors.push(`${t.id}: no public source`);
    for (const k of METRICS) {
      const m = t.metrics?.[k];
      if (!m || !('value' in m)) { errors.push(`${t.id}.${k}: missing`); continue; }
      if (!m.source || !DATE.test(m.date ?? '')) errors.push(`${t.id}.${k}: no source or date`);
      if (t.kind !== 'local' && (m.value !== null || m.measured)) errors.push(`${t.id}.${k}: a listed tool must not be scored`);
    }
    for (const x of t.claims ?? []) if (!x.text || !/^https:\/\//.test(x.source ?? '') || !DATE.test(x.date ?? '')) errors.push(`${t.id}: claim without source and date`);
    if (t.kind !== 'local') { if (t.scores) errors.push(`${t.id}: a listed tool must not be scored`); continue; }
    const want = t.id === 'rachnasutra' ? c.version : tools[t.id];
    if (t.version !== want) errors.push(`${t.id}: version ${t.version}, expected ${want}`);
    for (const k of ['precision', 'recall']) if (t.metrics?.[k]?.value !== t.scores?.total?.[k]) errors.push(`${t.id}.${k}: differs from its scores`);
  }
  if (c.version !== version) errors.push(`comparison is for ${c.version}, package is ${version}`);
  return errors;
}

/** A claim needs two measured values that agree with its direction. */
export function checkClaim(c, cl) {
  const def = CLAIMS.find((x) => x.metric === cl.metric);
  const us = c.tools.find((t) => t.id === 'rachnasutra')?.metrics?.[cl.metric];
  const them = c.tools.find((t) => t.id === cl.tool)?.metrics?.[cl.metric];
  if (!def || !us?.measured || !them?.measured) return [`claim ${cl.tool}.${cl.metric} has no measured value`];
  const x = amount(def, us.value);
  const y = amount(def, them.value);
  if (x === null || y === null || x !== cl.us || y !== cl.them || x === y) return [`claim ${cl.tool}.${cl.metric} does not match the measured values`];
  if (((x > y) === def.higher ? 'us' : 'them') !== cl.side) return [`claim ${cl.tool}.${cl.metric} points the wrong way`];
  return [];
}

export function checkDocs(c, root) {
  const errors = [];
  const rest = {};
  for (const [file, name, body] of blocks(c)) {
    rest[file] ??= read(file, root);
    const got = block(rest[file], name);
    if (got === null) { errors.push(`${file}: no ${name} block`); continue; }
    if (got !== body.trim()) errors.push(`${file}: ${name} differs from ${FILE}`);
    rest[file] = rest[file].replace(got, '');
  }
  const page = rest[PAGE];
  for (const h of ['Where others are better', 'Where we are better']) if (section(page, h) === null) errors.push(`${PAGE}: missing "${h}"`);
  const names = c.tools.filter((t) => t.id !== 'rachnasutra').map((t) => t.name);
  const outside = [[PAGE, page], ['README.md', section(rest['README.md'], 'Compare') ?? '']];
  if (section(rest['README.md'], 'Compare') === null) errors.push('README.md: missing "Compare"');
  for (const [file, text] of outside) {
    for (const line of text.split('\n')) {
      if (/^<!-- \/?gen:/.test(line) || /^#+ /.test(line)) continue;
      if (/\d/.test(names.reduce((s, n) => s.replaceAll(n, ''), line.replace(/\]\([^)]*\)/g, ']')))) errors.push(`${file}: hand-typed number: ${line.slice(0, 80)}`);
      if (/\b(better|best)\b/i.test(line)) errors.push(`${file}: unmeasured claim: ${line.slice(0, 80)}`);
    }
  }
  const readmeOutsideFaq = rest['README.md'].replace(/<!-- faq:start[\s\S]*?<!-- faq:end -->/g, '');
  for (const line of readmeOutsideFaq.split('\n')) {
    if (names.some((n) => line.includes(n)) && /\b(better|best)\b/i.test(line) && !outside[1][1].includes(line)) errors.push(`README.md: unmeasured claim: ${line.slice(0, 80)}`);
  }
  for (const [f, svg] of Object.entries(charts(c))) if (!has(f, root) || read(f, root) !== svg) errors.push(`${f}: chart is not generated from ${FILE}`);
  const html = `${HTML}/30-comparison.html`;
  if (!has(html, root) || !read(html, root).includes(c.commit)) errors.push(`${html}: comparison is not built`);
  return errors;
}

export function check(root) {
  const c = readJson(FILE, root);
  const errors = checkData(c, { mapping: readJson('bench/mapping.json', root), pin: readJson('bench/cases/pin.json', root), tools: readJson('bench/tools/package.json', root).dependencies, version: readJson('package.json', root).version });
  if (errors.length) return errors;
  for (const cl of claims(c)) errors.push(...checkClaim(c, cl));
  return [...errors, ...checkDocs(c, root)];
}

main(import.meta.url, 'check-compare', () => check(rootArg()));
