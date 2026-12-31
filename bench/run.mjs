// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// One command: ACT and axe-core benchmark on the pinned cases.
// Usage: npm run bench [-- --date YYYY-MM-DD] [--out dir] [--if-changed]
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { RULE_CATALOG } from '../dist/rules.js';
import { ROOT, at, flag, has, json, main, npm, readJson, write } from '../scripts/lib/check.mjs';
import { auditCases, fires, loadCases, pct, scoreCorpus } from './lib.mjs';

export function tools() {
  const dir = at('bench/tools');
  const req = createRequire(path.join(dir, 'package.json'));
  const want = readJson('bench/tools/package.json').dependencies;
  const load = (n) => req(n);
  const version = (n) => req(`${n}/package.json`).version;
  for (const [n, v] of Object.entries(want)) if (version(n) !== v) throw new Error(`${n} ${version(n)} is installed, expected ${v}`);
  return { load, versions: want };
}

export function ensureTools() {
  try { return tools(); } catch {
    const out = npm(['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: at('bench/tools') });
    if (out.status !== 0) throw new Error(`could not install benchmark tools: ${out.stderr}`);
    return tools();
  }
}

export async function axeHits(mapping, cases, t) {
  const axe = t.load('axe-core');
  const known = new Set(axe.getRules().map((r) => r.ruleId));
  const { JSDOM, VirtualConsole } = t.load('jsdom');
  const hits = new Map();
  for (const m of mapping.filter((x) => x.axe.length)) {
    for (const id of m.axe) if (!known.has(id)) throw new Error(`axe-core has no rule ${id}`);
    for (const c of cases.filter((x) => x.act === m.act)) {
      const dom = new JSDOM(c.html, { runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
      try {
        dom.window.eval(axe.source);
        const res = await dom.window.axe.run(dom.window.document, { runOnly: { type: 'rule', values: m.axe }, resultTypes: ['violations'] });
        hits.set(c.id, res.violations.length > 0);
      } finally {
        dom.window.close();
      }
    }
  }
  return hits;
}

const REASONS = {
  'RS-A11Y-032': 'shares ACT rule e086e5 with RS-A11Y-005, which already scores those cases',
  'RS-A11Y-022': 'ACT rule de46e4 checks invalid lang values; this rule checks only an empty lang',
  'RS-A11Y-014': 'target size needs a rendered layout and no ACT rule maps to it',
};

function reason(rule) {
  if (REASONS[rule.id]) return REASONS[rule.id];
  if (rule.category !== 'accessibility') return `${rule.category} rule; no ACT rule checks this condition`;
  return 'no ACT rule checks the same condition';
}

export function ruleTable(mapping, catalog = RULE_CATALOG) {
  const all = [...mapping.seen.map((m) => ({ ...m, corpus: 'seen' })), ...mapping.heldOut.map((m) => ({ ...m, corpus: 'held-out' }))];
  return catalog.map((r) => {
    const hits = all.filter((m) => m.ours === r.id);
    return hits.length
      ? { rule: r.id, title: r.title, status: 'measured', act: hits.map((h) => h.act), corpus: hits[0].corpus }
      : { rule: r.id, title: r.title, status: 'not measured', reason: reason(r) };
  });
}

export const sharedRules = (mapping) => [...mapping.seen, ...mapping.heldOut].filter((m) => m.axe.length);

export async function measure({ date, commit }) {
  const { pin, cases } = loadCases();
  const mapping = readJson('bench/mapping.json');
  const t = ensureTools();
  const ours = await auditCases(cases);
  const hit = (m, c) => fires(m, ours.get(c.id));
  const shared = sharedRules(mapping);
  const axe = await axeHits(shared, cases, t);
  return {
    version: readJson('package.json').version,
    date,
    commit,
    cases: { sha256: pin.sha256, count: pin.cases, source: 'https://act-rules.github.io/testcases.json', sourceCommit: pin.sourceCommit, license: 'CC BY 4.0' },
    tools: { 'axe-core': t.versions['axe-core'], jsdom: t.versions.jsdom },
    seen: scoreCorpus(mapping.seen, cases, hit),
    heldOut: scoreCorpus(mapping.heldOut, cases, hit),
    axe: { ours: scoreCorpus(shared, cases, hit), axe: scoreCorpus(shared, cases, (m, c) => axe.get(c.id)) },
    rules: ruleTable(mapping),
  };
}

/** True when anything other than the date and commit changed. */
export function changed(before, after) {
  const strip = ({ date, commit, ...rest }) => rest;
  return !before || !isDeepStrictEqual(strip(before), strip(after));
}

export function table(corpus) {
  return ['| ACT rule | RachnaSutra rule | Cases | Precision | Recall |', '|---|---|---|---|---|',
    ...corpus.rows.map((r) => `| ${r.act} ${r.name} | ${r.ours} | ${r.cases} | ${pct(r.precision)} | ${pct(r.recall)} |`),
    `| **All** | | ${corpus.total.cases} | ${pct(corpus.total.precision)} | ${pct(corpus.total.recall)} |`].join('\n');
}

export const pair = (s) => `${pct(s.precision)} / ${pct(s.recall)}`;

export function axeTable(r) {
  return ['| ACT rule | Cases | RachnaSutra precision / recall | axe-core precision / recall |', '|---|---|---|---|',
    ...r.axe.ours.rows.map((o, i) => `| ${o.act} ${o.name} | ${o.cases} | ${pair(o)} | ${pair(r.axe.axe.rows[i])} |`),
    `| **All shared** | ${r.axe.ours.total.cases} | ${pair(r.axe.ours.total)} | ${pair(r.axe.axe.total)} |`].join('\n');
}

export function rulesTable(r) {
  return ['| Rule | What it checks | Status | Detail |', '|---|---|---|---|',
    ...r.rules.map((x) => `| ${x.rule} | ${x.title} | ${x.status} | ${x.act ? `ACT ${x.act.join(', ')} (${x.corpus})` : x.reason} |`)].join('\n');
}

export const label = (r) => `Measured on version ${r.version}, ${r.date}, commit ${r.commit}.`;

export function markdown(r) {
  return ['# Benchmark results', '', label(r), '',
    `${r.cases.count} pinned W3C ACT test cases (CC BY 4.0, ACT Rules Community Group). axe-core ${r.tools['axe-core']} in jsdom ${r.tools.jsdom}.`, '',
    '## Seen cases', '', table(r.seen), '', '## Held-out cases', '', table(r.heldOut), '', '## Against axe-core', '', axeTable(r), '',
    '## Rules', '', rulesTable(r), ''].join('\n');
}

export function runInputs(argv = process.argv.slice(2)) {
  const d = flag('--date', argv);
  const date = d === undefined ? new Date().toISOString().slice(0, 10) : d;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('--date must be YYYY-MM-DD');
  const o = flag('--out', argv);
  const dir = o === undefined ? 'bench' : o;
  if (typeof dir !== 'string' || !/^[\w-]+(\/[\w-]+)*$/.test(dir)) throw new Error('--out must be a relative folder inside the repository');
  return { date, dir, ifChanged: flag('--if-changed', argv) === true };
}

main(import.meta.url, 'bench', async () => {
  const { date, dir, ifChanged } = runInputs();
  const commit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('could not read the commit');
  const r = await measure({ date, commit });
  console.log(`seen ${pair(r.seen.total)}, held-out ${pair(r.heldOut.total)}, axe ${pair(r.axe.axe.total)}`);
  const file = `${dir}/results.json`;
  if (ifChanged && has(file) && !changed(readJson(file), r)) { console.log('numbers unchanged'); return []; }
  write(file, json(r));
  write(`${dir}/results.md`, markdown(r));
  return [];
});
