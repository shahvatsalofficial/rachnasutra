// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline check of the site data pack.
import { FLOWS, WIDTH, build, parseFlow } from './build-flows.mjs';
import { HTML, REPO, at, block, has, list, main, node, read, readJson, rootArg, section } from './lib/check.mjs';
import { INDEX, blocks } from './site-data.mjs';

export const LIMITS = { 'README.md': 'Honest limits', 'ROADMAP.md': 'Known limits', 'docs/status.md': 'Known limits' };
export const ISSUES = 'test/fixtures/site/issues.json';
const GAP = ['id', 'missing', 'why', 'workaround', 'planned', 'source', 'quote', 'issue'];
const SCENARIO = ['id', 'who', 'problem', 'command', 'expected', 'match'];

function fields(kind, items, keys) {
  if (!Array.isArray(items) || !items.length) return [`${kind}: empty`];
  const errors = [];
  const seen = new Set();
  for (const x of items) {
    for (const k of keys) if (typeof x[k] !== 'string' || !x[k].trim()) errors.push(`${kind} ${x.id ?? '?'}: missing ${k}`);
    if (seen.has(x.id)) errors.push(`${kind}: duplicate id ${x.id}`);
    seen.add(x.id);
  }
  return errors;
}

export function cliFacts(cli) {
  const commands = new Set([...cli.matchAll(/^ {4}case '([\w-]+)':/gm)].map((m) => m[1]));
  const exit = /Exit codes:([\s\S]*?)`;/.exec(cli)?.[1] ?? '';
  const codes = new Set([...exit.matchAll(/(?:^|\||\n)\s*(\d) /g)].map((m) => Number(m[1])));
  return { commands, codes };
}

export function checkUsage(where, text, { commands, codes }) {
  const errors = [];
  for (const [, c] of text.matchAll(/\brachnasutra ([a-z][\w-]*)/g)) if (!commands.has(c)) errors.push(`${where}: unknown command ${c}`);
  for (const [, n] of text.matchAll(/\bexit code (\d+)/gi)) if (!codes.has(Number(n))) errors.push(`${where}: unknown exit code ${n}`);
  return errors;
}

export function checkGaps(gaps, sources, issues) {
  const errors = fields('gap', gaps, GAP);
  if (errors.length) return errors;
  const known = new Set(issues.map((i) => i.url));
  for (const g of gaps) {
    if (!['yes', 'no'].includes(g.planned)) errors.push(`gap ${g.id}: planned must be yes or no`);
    if (!sources[g.source]) errors.push(`gap ${g.id}: unknown source ${g.source}`);
    else if (!sources[g.source].includes(g.quote)) errors.push(`gap ${g.id}: quote not found in ${g.source}`);
    if (!g.issue.startsWith(`${REPO}/issues/`) || !known.has(g.issue)) errors.push(`gap ${g.id}: issue ${g.issue} is not recorded`);
  }
  for (const [file, heading] of Object.entries(LIMITS)) {
    const body = section(sources[file] ?? '', heading);
    if (body === null) { errors.push(`${file}: missing "${heading}"`); continue; }
    for (const item of body.split('\n').filter((l) => /^[-*] /.test(l)).map((l) => l.slice(2).trim())) {
      if (!gaps.some((g) => g.source === file && item.includes(g.quote))) errors.push(`${file}: limit has no gap entry: ${item.slice(0, 60)}`);
    }
  }
  return errors;
}

export function checkIndex(idx, root) {
  const errors = [];
  for (const k of ['gaps', 'scenarios', 'flows', 'faq', 'benchmark', 'compare']) if (!idx[k]) errors.push(`index: missing ${k}`);
  const paths = [idx.gaps, idx.scenarios, ...['faq', 'benchmark', 'compare'].map((k) => idx[k]).filter((p) => p !== 'NOT_AVAILABLE'), ...(idx.flows ?? []).flatMap((f) => [f.source, f.svg, f.text])];
  for (const p of paths) if (p && (p.includes('..') || !has(p, root))) errors.push(`index: ${p} does not exist`);
  const ids = (idx.flows ?? []).map((f) => f.id);
  if (new Set(ids).size !== ids.length) errors.push('index: duplicate flow id');
  return errors;
}

export function checkSvg(name, s) {
  const errors = [];
  if (!/<title[^>]*>[^<]+<\/title>/.test(s)) errors.push(`${name}: no title`);
  if (!/<desc[^>]*>[^<]+<\/desc>/.test(s)) errors.push(`${name}: no desc`);
  if (/<script|href=|url\(|https?:\/\/(?!www\.w3\.org\/2000\/svg)/i.test(s)) errors.push(`${name}: script or external link`);
  if (Number(/viewBox="0 0 (\d+)/.exec(s)?.[1] ?? Infinity) > WIDTH) errors.push(`${name}: wider than ${WIDTH}`);
  return errors;
}

export function check(root, run = (args) => node([at('dist/cli.js'), ...args])) {
  const gaps = readJson('data/gaps.json', root).gaps;
  const scenarios = readJson('data/scenarios.json', root).scenarios;
  const cli = cliFacts(read('src/cli.ts', root));
  const sources = Object.fromEntries(Object.keys(LIMITS).map((f) => [f, read(f, root)]));
  const errors = [...checkGaps(gaps, sources, readJson(ISSUES, root)), ...fields('scenario', scenarios, SCENARIO), ...checkIndex(readJson(INDEX, root), root)];
  if (Array.isArray(scenarios) && (scenarios.length < 4 || scenarios.length > 6)) errors.push('scenarios: need 4 to 6');
  for (const n of FLOWS) {
    const f = `flows/${n}.mmd`;
    if (!has(f, root)) { errors.push(`${f}: missing`); continue; }
    const text = read(f, root);
    errors.push(...parseFlow(text).errors.map((e) => `${f}: ${e}`), ...checkUsage(f, text, cli));
  }
  for (const f of list('flows', root).filter((x) => x.endsWith('.svg'))) errors.push(...checkSvg(f, read(f, root)));
  if (errors.length) return errors;
  const built = build(root);
  for (const [f, b] of Object.entries(built.files)) if (!has(f, root) || read(f, root) !== b) errors.push(`${f}: differs from a fresh build`);
  for (const [f, n, b] of blocks({ gaps, scenarios, flows: built.flows })) if (block(read(f, root), n) !== b.trim()) errors.push(`${f}: ${n} is stale`);
  if (!has(`${HTML}/33-gaps-and-flows.html`, root)) errors.push('gaps and flows page is not built');
  for (const s of scenarios) {
    const u = checkUsage(`scenario ${s.id}`, `${s.command} exit code ${s.exitCode}`, cli);
    if (!s.command.startsWith('rachnasutra ')) u.push(`scenario ${s.id}: command must start with rachnasutra`);
    errors.push(...u);
    if (u.length) continue;
    const out = run(s.command.split(' ').slice(1));
    if (out.status !== s.exitCode) errors.push(`scenario ${s.id}: exit ${out.status}, expected ${s.exitCode}`);
    else if (!`${out.stdout}${out.stderr}`.includes(s.match)) errors.push(`scenario ${s.id}: output lacks ${s.match}`);
  }
  return errors;
}

main(import.meta.url, 'check-site-data', () => check(rootArg()));
