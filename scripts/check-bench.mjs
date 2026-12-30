// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline benchmark check: docs match bench/results.json, every rule is listed,
// the held-out corpus is separate and accuracy has not fallen.
import { isDeepStrictEqual } from 'node:util';
import { RULE_CATALOG } from '../dist/rules.js';
import { PAGE, blocks, charts, llmLine } from '../bench/docs.mjs';
import { auditCases, fires, loadCases, regressions, scoreCorpus } from '../bench/lib.mjs';
import { label, markdown, ruleTable, sharedRules } from '../bench/run.mjs';
import { HTML, block, has, main, read, readJson, rootArg } from './lib/check.mjs';

const minor = (v) => String(v).split('.').slice(0, 2).map(Number);

export function checkResults(r, mapping, catalog = RULE_CATALOG) {
  const errors = [];
  if (!/^\d+\.\d+\.\d+$/.test(r.version ?? '')) errors.push('results: no version');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date ?? '')) errors.push('results: no date');
  if (!/^[0-9a-f]{40}$/.test(r.commit ?? '')) errors.push('results: no commit');
  const seen = new Set(mapping.seen.map((m) => m.act));
  if (!mapping.heldOut.length) errors.push('held-out corpus is empty');
  for (const m of mapping.heldOut) if (seen.has(m.act)) errors.push(`held-out ${m.act} is also in the seen corpus`);
  const ids = (c) => c.rows.map((x) => x.act);
  if (!isDeepStrictEqual(ids(r.seen), mapping.seen.map((m) => m.act))) errors.push('seen results do not match the mapping');
  if (!isDeepStrictEqual(ids(r.heldOut), mapping.heldOut.map((m) => m.act))) errors.push('held-out results do not match the mapping');
  if (!isDeepStrictEqual(ids(r.axe.axe), sharedRules(mapping).map((m) => m.act))) errors.push('axe results do not match the mapping');
  for (const c of catalog) {
    const x = r.rules.find((y) => y.rule === c.id);
    if (!x) errors.push(`${c.id}: not listed`);
    else if (x.status === 'measured' ? !x.act?.length : x.status !== 'not measured' || !x.reason) errors.push(`${c.id}: needs an ACT id or a reason`);
  }
  if (!errors.length && !isDeepStrictEqual(r.rules, ruleTable(mapping, catalog))) errors.push('rule list is stale');
  return errors;
}

export function checkDocs(r, version, root) {
  const errors = [];
  const [a, b] = minor(r.version);
  const [c, d] = minor(version);
  const older = a < c || (a === c && b < d);
  for (const [file, name, body] of blocks(r)) {
    const text = read(file, root);
    const got = block(text, name);
    if (got === null) { errors.push(`${file}: no benchmark block`); continue; }
    if (older && !got.includes(`Measured on version ${r.version}`)) errors.push(`${file}: older results need the label "Measured on version ${r.version}"`);
    if (got !== body.trim()) errors.push(`${file}: benchmark numbers differ from bench/results.json`);
    if (file === PAGE || file === 'README.md') {
      const outside = text.replace(/<!-- gen:([\w-]+) -->[\s\S]*?<!-- \/gen:\1 -->/g, '').replace(/<!-- faq:start[\s\S]*?<!-- faq:end -->/g, '');
      for (const line of outside.split('\n')) if (/\b(ACT|axe-core)\b/.test(line) && /\d+%/.test(line)) errors.push(`${file}: hand-written benchmark number: ${line.slice(0, 80)}`);
    }
  }
  if (!read('llms.txt', root).split('\n').includes(llmLine(r))) errors.push('llms.txt: benchmark line differs from bench/results.json');
  if (read('bench/results.md', root) !== markdown(r)) errors.push('bench/results.md differs from bench/results.json');
  for (const [f, svg] of Object.entries(charts(r))) if (!has(f, root) || read(f, root) !== svg) errors.push(`${f}: chart is not generated from bench/results.json`);
  const html = `${HTML}/16-validation-and-benchmarks.html`;
  if (!has(html, root) || !read(html, root).includes(label(r))) errors.push(`${html}: benchmark is not built`);
  return errors;
}

export function checkTools(r, pkg, lock) {
  const errors = [];
  for (const [n, v] of Object.entries(pkg.dependencies ?? {})) {
    if (!/^\d+\.\d+\.\d+$/.test(v)) errors.push(`${n} is not pinned`);
    if (lock.packages?.[`node_modules/${n}`]?.version !== v) errors.push(`${n} lockfile does not match ${v}`);
  }
  for (const [n, v] of Object.entries(r.tools)) if (pkg.dependencies?.[n] !== v) errors.push(`results used ${n} ${v}`);
  return errors;
}

export async function check(root, audit = auditCases) {
  const r = readJson('bench/results.json', root);
  const mapping = readJson('bench/mapping.json', root);
  const { pin, cases } = loadCases(root);
  const errors = checkResults(r, mapping);
  if (errors.length) return errors;
  if (r.cases.sha256 !== pin.sha256) errors.push('results were measured on other cases');
  errors.push(...checkTools(r, readJson('bench/tools/package.json', root), readJson('bench/tools/package-lock.json', root)));
  errors.push(...checkDocs(r, readJson('package.json', root).version, root));
  const ours = await audit(cases);
  const hit = (m, c) => fires(m, ours.get(c.id));
  errors.push(...regressions('seen', r.seen, scoreCorpus(mapping.seen, cases, hit)));
  errors.push(...regressions('held-out', r.heldOut, scoreCorpus(mapping.heldOut, cases, hit)));
  return errors;
}

main(import.meta.url, 'check-bench', () => check(rootArg()));
