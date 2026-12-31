// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Measures RachnaSutra, axe-core, Lighthouse and Pa11y on the same pinned ACT cases.
// Pages are served on 127.0.0.1 and the browser cannot reach other hosts.
// Usage: npm run compare [-- --date YYYY-MM-DD] [--if-changed]
// Split run: --only pa11y, --only lighthouse, then --reuse.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { MARKUP_EXT, STYLE_EXT } from '../dist/rules.js';
import { ROOT, at, flag, has, json, main, npm, packed, read, readJson, write } from '../scripts/lib/check.mjs';
import { shared } from './browser-tools.mjs';
import { auditCases, fires, loadCases, pct, scoreCorpus } from './lib.mjs';
import { isDeepStrictEqual } from 'node:util';
import { axeHits, ensureTools, runInputs } from './run.mjs';

export const FILE = 'bench/comparison.json';
export const METRICS = ['precision', 'recall', 'fileTypes', 'needsRunningPage', 'needsNetwork', 'runtimeDependencies', 'installBytes', 'outputFormats'];

function dirBytes(dir) {
  let n = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    n += e.isDirectory() ? dirBytes(p) : e.isFile() ? statSync(p).size : 0;
  }
  return n;
}

/** Runtime dependency closure of a package in a lockfile. */
export function closure(lock, name) {
  const pk = lock.packages;
  const resolve = (from, dep) => {
    for (let base = from; ; base = base.slice(0, Math.max(0, base.lastIndexOf('/node_modules/')))) {
      const key = base ? `${base}/node_modules/${dep}` : `node_modules/${dep}`;
      if (pk[key]) return key;
      if (!base) return null;
      if (!base.includes('/node_modules/')) { const top = `node_modules/${dep}`; return pk[top] ? top : null; }
    }
  };
  const start = `node_modules/${name}`;
  const seen = new Set([start]);
  const todo = [start];
  while (todo.length) {
    const k = todo.pop();
    for (const d of Object.keys({ ...pk[k].dependencies, ...pk[k].optionalDependencies })) {
      const r = resolve(k, d);
      if (r && !seen.has(r)) { seen.add(r); todo.push(r); }
    }
  }
  return [...seen].sort();
}

function install(lock, name) {
  const keys = closure(lock, name);
  const bytes = keys.reduce((n, k) => { const d = at(`bench/tools/${k}`); return n + (existsSync(d) ? dirBytes(d) : 0); }, 0);
  return { deps: Object.keys(lock.packages[`node_modules/${name}`].dependencies ?? {}).length, bytes };
}

export function ourFormats(cli = read('src/cli.ts')) {
  const body = /const OUTPUT.*?= \{\n([\s\S]*?)\n\};/.exec(cli)?.[1] ?? '';
  const out = [...body.matchAll(/^ {2}'?([\w-]+)'?: \{/gm)].map((m) => m[1]);
  if (!out.length) throw new Error('no output formats found in src/cli.ts');
  return out;
}

export const SHARDS = 4;
const shardFile = (name, i) => `tmp/compare-${name}-${i}.json`;

/** Runs every shard of one browser tool in parallel. */
export function runBrowserTool(name) {
  return Promise.all(Array.from({ length: SHARDS }, (_, i) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [at('bench/browser-tools.mjs'), name, String(i), String(SHARDS), shardFile(name, i)], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    child.stderr.on('data', (x) => { err += x; });
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${name} shard ${i}: ${err.trim()}`))));
  })));
}

export function shardHits(name, cases) {
  const hits = new Map();
  for (let i = 0; i < SHARDS; i++) for (const [k, v] of Object.entries(readJson(shardFile(name, i)))) hits.set(k, v);
  for (const c of cases) if (typeof hits.get(c.id) !== 'boolean') throw new Error(`${name} has no result for ${c.id}`);
  return hits;
}

export function tool(id, spec, version, values, date) {
  const metrics = {};
  for (const k of METRICS) {
    const v = values[k];
    metrics[k] = { value: v?.value ?? null, source: v?.source ?? spec.source, date, measured: Boolean(v?.measured) };
  }
  return { id, name: spec.name, kind: 'local', version, source: spec.source, metrics };
}

export function listed(spec, date) {
  return { id: spec.id, name: spec.name, kind: spec.kind, version: null, source: spec.source, summary: spec.summary, claims: spec.claims ?? [], metrics: Object.fromEntries(METRICS.map((k) => [k, { value: null, source: spec.source, date, measured: false }])) };
}

export async function measure({ date, commit, reuse = false }) {
  const { pin, cases } = loadCases();
  const rules = shared(readJson('bench/mapping.json'));
  const cfg = readJson('bench/competitors.json');
  const lock = readJson('bench/tools/package-lock.json');
  const t = ensureTools();
  const subset = cases.filter((c) => rules.some((m) => m.act === c.act));
  const ours = await auditCases(subset);
  const axe = await axeHits(rules, subset, t);
  if (!reuse) { await runBrowserTool('pa11y'); await runBrowserTool('lighthouse'); }
  const b = { pa11y: shardHits('pa11y', subset), lighthouse: shardHits('lighthouse', subset) };
  const scores = {
    rachnasutra: scoreCorpus(rules, subset, (m, c) => fires(m, ours.get(c.id))),
    'axe-core': scoreCorpus(rules, subset, (m, c) => axe.get(c.id)),
    lighthouse: scoreCorpus(rules, subset, (m, c) => b.lighthouse.get(c.id)),
    pa11y: scoreCorpus(rules, subset, (m, c) => b.pa11y.get(c.id)),
  };
  const pkg = readJson('package.json');
  const pack = npm(['pack', '--dry-run', '--ignore-scripts', '--json'], { cwd: ROOT });
  if (pack.status !== 0) throw new Error('npm pack failed');
  const M = (value, source) => ({ value, source, measured: true });
  const D = (value, source) => ({ value, source, measured: false });
  const tools = Object.entries(cfg.local).map(([id, spec]) => {
    const s = scores[id].total;
    const v = {
      precision: M(s.precision, 'bench/compare.mjs'),
      recall: M(s.recall, 'bench/compare.mjs'),
      needsRunningPage: D(spec.needsRunningPage, spec.source),
      needsNetwork: D(spec.needsNetwork, spec.source),
    };
    if (id === 'rachnasutra') {
      Object.assign(v, { fileTypes: M([...MARKUP_EXT, ...STYLE_EXT], 'src/rules.ts'), runtimeDependencies: M(Object.keys(pkg.dependencies ?? {}).length, 'package.json'), installBytes: M(packed(pack.stdout).unpackedSize, 'npm pack'), outputFormats: M(ourFormats(), 'src/cli.ts') });
      return { ...tool(id, spec, pkg.version, v, date), scores: scores[id] };
    }
    const i = install(lock, id);
    const formats = id === 'pa11y' ? readdirSync(at('bench/tools/node_modules/pa11y/lib/reporters')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort() : spec.outputFormats;
    Object.assign(v, { fileTypes: D(spec.fileTypes, spec.source), runtimeDependencies: M(i.deps, 'bench/tools/package-lock.json'), installBytes: M(i.bytes, 'bench/tools/node_modules'), outputFormats: id === 'pa11y' ? M(formats, 'pa11y/lib/reporters') : D(formats, spec.source) });
    return { ...tool(id, spec, t.versions[id], v, date), scores: scores[id] };
  });
  return {
    version: pkg.version, date, commit,
    cases: { sha256: pin.sha256, count: subset.length, rules: rules.map((m) => m.act) },
    method: 'axe-core in jsdom; Lighthouse snapshot mode and Pa11y (htmlcs, WCAG2AA) in headless Chromium on 127.0.0.1. Each tool is limited to the rules that match the ACT rule. Install size is the package plus its runtime dependencies on disk.',
    tools: [...tools, ...cfg.listed.map((s) => listed(s, s.checked ?? cfg.checked))],
  };
}

/** Install size differs a little by platform, so only scores and versions count as a change. */
export function changed(before, after) {
  const key = (r) => [r.version, r.cases, r.tools.map((t) => [t.id, t.version, t.scores ?? null, t.source, t.claims ?? []])];
  return !before || !isDeepStrictEqual(key(before), key(after));
}

main(import.meta.url, 'compare', async () => {
  const { date, ifChanged } = runInputs();
  const commit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  const only = flag('--only');
  if (only !== undefined) {
    if (!['pa11y', 'lighthouse'].includes(only)) throw new Error('--only takes pa11y or lighthouse');
    ensureTools();
    await runBrowserTool(only);
    return [];
  }
  const r = await measure({ date, commit, reuse: flag('--reuse') === true });
  for (const x of r.tools.filter((y) => y.scores)) console.log(`${x.name} ${pct(x.metrics.precision.value)} / ${pct(x.metrics.recall.value)}`);
  if (ifChanged && has(FILE) && !changed(readJson(FILE), r)) { console.log('numbers unchanged'); return []; }
  write(FILE, json(r));
  return [];
});
