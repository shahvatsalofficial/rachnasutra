// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Renders the comparison tables, claims and charts from bench/comparison.json.
import { DOCS, REPO } from '../scripts/lib/check.mjs';
import { barChart } from '../scripts/lib/svg.mjs';
import { pct } from './lib.mjs';

export const PAGE = `${DOCS}/30-comparison.md`;
export const NONE = 'not measured';
const src = `${REPO}/blob/main/bench/comparison.json`;
const mb = (b) => `${(b / 1e6).toFixed(1)} MB`;

export function show(k, v) {
  if (v === null || v === undefined) return NONE;
  if (k === 'precision' || k === 'recall') return pct(v);
  if (k === 'installBytes') return `${v.toLocaleString('en-US')} bytes`;
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (k === 'fileTypes' && v.length > 3) return `${v.length} source file types`;
  if (Array.isArray(v)) return v.join(', ');
  return String(v);
}

const COLS = [['precision', 'Precision'], ['recall', 'Recall'], ['fileTypes', 'Reads'], ['needsRunningPage', 'Needs a running page'], ['needsNetwork', 'Needs network'], ['runtimeDependencies', 'Runtime dependencies'], ['installBytes', 'Install size'], ['outputFormats', 'Output formats']];
const name = (t) => (t.version ? `${t.name} ${t.version}` : t.name);

export function table(c) {
  return [`| Tool | ${COLS.map((x) => x[1]).join(' | ')} |`, `|---|${COLS.map(() => '---').join('|')}|`,
    ...c.tools.map((t) => `| ${name(t)} | ${COLS.map(([k]) => show(k, t.metrics[k].value)).join(' | ')} |`)].join('\n');
}

// Each claim compares one measured value. `higher` says which direction is better.
export const CLAIMS = [
  { metric: 'precision', higher: true, what: 'precision' },
  { metric: 'recall', higher: true, what: 'recall' },
  { metric: 'runtimeDependencies', higher: false, what: 'runtime dependencies' },
  { metric: 'installBytes', higher: false, what: 'install size' },
  { metric: 'outputFormats', higher: true, what: 'output formats', count: true },
  { metric: 'fileTypes', higher: true, what: 'file types read', count: true },
];

export const amount = (cl, v) => (cl.count ? (Array.isArray(v) ? v.length : null) : typeof v === 'number' ? v : null);

/** Claims backed by two measured values. */
export function claims(c) {
  const us = c.tools.find((t) => t.id === 'rachnasutra');
  const out = [];
  for (const t of c.tools.filter((x) => x.kind === 'local' && x.id !== 'rachnasutra')) {
    for (const cl of CLAIMS) {
      const a = us.metrics[cl.metric];
      const b = t.metrics[cl.metric];
      if (!a.measured || !b.measured) continue;
      const x = amount(cl, a.value);
      const y = amount(cl, b.value);
      if (x === null || y === null || x === y) continue;
      out.push({ side: (x > y) === cl.higher ? 'us' : 'them', tool: t.id, metric: cl.metric, us: x, them: y });
    }
  }
  return out;
}

export function claimText(c, cl) {
  const t = c.tools.find((x) => x.id === cl.tool);
  const def = CLAIMS.find((x) => x.metric === cl.metric);
  const f = (v) => (cl.metric === 'precision' || cl.metric === 'recall' ? pct(v) : cl.metric === 'installBytes' ? mb(v) : String(v));
  return cl.side === 'us'
    ? `Better ${def.what} than ${t.name}: ${f(cl.us)} against ${f(cl.them)}.`
    : `${t.name} has better ${def.what}: ${f(cl.them)} against ${f(cl.us)} for RachnaSutra.`;
}

export function claimList(c, side) {
  const list = claims(c).filter((x) => x.side === side);
  return list.length ? list.map((x) => `- ${claimText(c, x)}`).join('\n') : '- No measured value shows a difference on this side.';
}

const lead = (c) => `Measured on version ${c.version}, ${c.date}, commit ${c.commit}, on ${c.cases.count} shared W3C ACT cases from ${c.cases.rules.length} ACT rules. [Source data](${src}).`;

export function sources(c) {
  return ['| Tool | Value | Source | Date |', '|---|---|---|---|', ...c.tools.flatMap((t) => {
    if (t.kind !== 'local') return [`| ${t.name} | all values | ${t.source} | ${t.metrics.precision.date} |`];
    return COLS.map(([k, l]) => `| ${name(t)} | ${l} | ${t.metrics[k].source} | ${t.metrics[k].date} |`);
  })].join('\n');
}

export function listedTable(c) {
  return ['| Tool | Kind | What it does | Source |', '|---|---|---|---|', ...c.tools.filter((t) => t.kind !== 'local').map((t) => `| ${t.name} | ${t.kind} | ${t.summary} | ${t.source} |`),
    '', '#### What they do that RachnaSutra does not', '',
    ...c.tools.flatMap((t) => (t.claims ?? []).map((x) => `- **${t.name}**: ${x.text} ([source](${x.source}), checked ${x.date})`))].join('\n');
}

export function blocks(c) {
  const body = [lead(c), '', table(c), '', '![Precision and recall of each measured tool](diagrams/chart-compare.svg "Same shared cases for every measured tool.")', '',
    '![Install size of each measured tool](diagrams/chart-compare-size.svg "Package plus runtime dependencies on disk.")', '', c.method].join('\n');
  const short = [lead(c), '', table(c), '', '<img src="https://shahvatsalofficial.github.io/rachnasutra/diagrams/chart-compare.svg" alt="Precision and recall of each measured tool" width="800">', '',
    '#### Where others are better', '', claimList(c, 'them'), '', '#### Where we are better', '', claimList(c, 'us')].join('\n');
  return [
    [PAGE, 'compare', body],
    [PAGE, 'compare-them', claimList(c, 'them')],
    [PAGE, 'compare-us', claimList(c, 'us')],
    [PAGE, 'compare-listed', listedTable(c)],
    [PAGE, 'compare-sources', sources(c)],
    ['README.md', 'compare', short],
  ];
}

export function charts(c) {
  const local = c.tools.filter((t) => t.kind === 'local');
  const v = (x) => (x === null ? null : Math.round(x * 100));
  const sub = `Measured on version ${c.version}, ${c.date}. Generated from bench/comparison.json.`;
  const sizes = local.map((t) => ({ label: name(t), values: [Math.round(t.metrics.installBytes.value / 1e5) / 10] }));
  const max = Math.ceil(Math.max(...sizes.map((s) => s.values[0])) / 10) * 10;
  const list = {
    'chart-compare.svg': barChart({ title: 'Tool comparison on shared ACT cases', desc: local.map((t) => `${t.name} ${pct(t.metrics.precision.value)} / ${pct(t.metrics.recall.value)}`).join(', '), heading: 'Precision and recall on shared cases', sub, rows: local.map((t) => ({ label: name(t), values: [v(t.metrics.precision.value), v(t.metrics.recall.value)] })), series: [{ name: 'Precision', color: 'var(--blue)' }, { name: 'Recall', color: 'var(--green)' }], labelW: 200 }),
    'chart-compare-size.svg': barChart({ title: 'Install size of each tool', desc: local.map((t) => `${t.name} ${mb(t.metrics.installBytes.value)}`).join(', '), heading: 'Install size in MB', sub, rows: sizes, series: [{ name: 'Megabytes', color: 'var(--brand)' }], max, unit: '', ticks: [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f)), labelW: 200 }),
  };
  return Object.assign({}, ...Object.entries(list).map(([n, s]) => Object.fromEntries(Object.entries(s.files(n)).map(([f, b]) => [`${DOCS}/diagrams/${f}`, b]))));
}
