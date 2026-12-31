// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Renders the benchmark tables and charts from bench/results.json.
import { DOCS, REPO, esc } from '../scripts/lib/check.mjs';
import { barChart } from '../scripts/lib/svg.mjs';
import { pct } from './lib.mjs';
import { axeTable, label, pair, rulesTable, table } from './run.mjs';

export const PAGE = `${DOCS}/16-validation-and-benchmarks.md`;
const src = `${REPO}/blob/main/bench/results.json`;
const measured = (r) => r.rules.filter((x) => x.status === 'measured').length;

export function summary(r) {
  const s = r.seen.total;
  const h = r.heldOut.total;
  return ['| Benchmark | Cases | Precision / recall |', '|---|---|---|',
    `| Seen ACT cases (${r.seen.rows.length} ACT rules, used to fix rules earlier) | ${s.cases} | ${pair(s)} |`,
    `| Held-out ACT cases (${r.heldOut.rows.length} ACT rules, never used to fix rules) | ${h.cases} | ${pair(h)} |`,
    `| RachnaSutra on the ${r.axe.ours.rows.length} ACT rules shared with axe-core | ${r.axe.ours.total.cases} | ${pair(r.axe.ours.total)} |`,
    `| axe-core ${r.tools['axe-core']} on the same cases | ${r.axe.axe.total.cases} | ${pair(r.axe.axe.total)} |`,
    `| Rules measured | ${measured(r)} of ${r.rules.length} | the rest are listed as not measured |`].join('\n');
}

const lead = (r) => `${label(r)} [Source data](${src}).`;

export function page(r) {
  const o = r.axe.ours.total;
  const a = r.axe.axe.total;
  const reading = a.recall > o.recall || a.precision > o.precision
    ? 'axe-core, which reads a real DOM, is more accurate on these cases. RachnaSutra reads source files without a browser, offline and in CI, including JSX and template files.'
    : 'RachnaSutra matches or beats axe-core on these cases. This is one set of test cases, not a score for the web.';
  return [lead(r), '', summary(r), '',
    '![Precision and recall on the seen and held-out cases](diagrams/chart-bench-summary.svg "Seen and held-out results, generated from bench/results.json.")', '',
    '### Seen cases', '',
    'These ACT rules were used to find and fix defects in earlier releases, so this is not a blind result.', '',
    '![Precision and recall for each seen ACT rule](diagrams/chart-act.svg "Seen ACT cases.")', '',
    table(r.seen), '',
    '### Held-out cases', '',
    'These ACT rules were mapped in 0.21.0 and no rule was changed to fit them. They are kept apart from the seen cases.', '',
    '![Precision and recall for each held-out ACT rule](diagrams/chart-held-out.svg "Held-out ACT cases.")', '',
    table(r.heldOut), '',
    '### Against axe-core', '',
    `axe-core ${r.tools['axe-core']} ran in jsdom ${r.tools.jsdom} on the same cases, limited to the matching rules. ${reading}`, '',
    '![RachnaSutra and axe-core precision and recall on shared ACT rules](diagrams/chart-vs-axe.svg "Same cases, both tools.")', '',
    axeTable(r), '',
    '### Every rule', '',
    `${measured(r)} of ${r.rules.length} rules have an ACT match. The others are marked not measured with a reason. Each of them still has a failing and a passing fixture.`, '',
    rulesTable(r)].join('\n');
}

export function home(r) {
  return `<p class="sub">${esc(label(r))} On the seen W3C ACT test cases the rules reach ${pct(r.seen.total.precision)} precision and ${pct(r.seen.total.recall)} recall. On held-out cases they reach ${pct(r.heldOut.total.precision)} and ${pct(r.heldOut.total.recall)}. axe-core reaches ${pair(r.axe.axe.total)} on the shared cases, against ${pair(r.axe.ours.total)} for RachnaSutra.</p>`;
}

export const llmLine = (r) => `- Benchmark: ${label(r)} Seen W3C ACT cases ${pair(r.seen.total)} precision / recall; held-out cases ${pair(r.heldOut.total)}; axe-core ${pair(r.axe.axe.total)} against ${pair(r.axe.ours.total)} on shared cases.`;

/** [file, block name, body] for every generated benchmark block. */
export function blocks(r) {
  const short = `${lead(r)}\n\n${summary(r)}`;
  return [
    [PAGE, 'bench', page(r)],
    ['README.md', 'bench', short],
    [`${DOCS}/01-executive-summary.md`, 'bench', short],
    [`${DOCS}/home.html`, 'bench', home(r)],
  ];
}

const v = (x) => (x === null ? null : Math.round(x * 100));
const PR = [{ name: 'Precision', color: 'var(--blue)' }, { name: 'Recall', color: 'var(--green)' }];
const rows = (c, all) => [...c.rows.map((x) => ({ label: `${x.act} ${x.name}`, values: [v(x.precision), v(x.recall)] })), { label: all, values: [v(c.total.precision), v(c.total.recall)] }];

export function charts(r) {
  const sub = `Measured on version ${r.version}, ${r.date}. Generated from bench/results.json.`;
  const quad = (o, a) => [v(o.precision), v(o.recall), v(a.precision), v(a.recall)];
  const list = {
    'chart-bench-summary.svg': barChart({ title: 'Benchmark summary', desc: `Seen cases ${pair(r.seen.total)}, held-out cases ${pair(r.heldOut.total)}.`, heading: 'Seen and held-out benchmark results', sub, rows: [{ label: 'Seen ACT cases', values: [v(r.seen.total.precision), v(r.seen.total.recall)] }, { label: 'Held-out ACT cases', values: [v(r.heldOut.total.precision), v(r.heldOut.total.recall)] }, { label: 'RachnaSutra on shared cases', values: [v(r.axe.ours.total.precision), v(r.axe.ours.total.recall)] }, { label: 'axe-core on shared cases', values: [v(r.axe.axe.total.precision), v(r.axe.axe.total.recall)] }], series: PR }),
    'chart-act.svg': barChart({ title: 'Precision and recall on seen W3C ACT test cases', desc: `Overall ${pair(r.seen.total)}.`, heading: 'Seen ACT cases: precision and recall', sub, rows: rows(r.seen, 'All seen rules'), series: PR }),
    'chart-held-out.svg': barChart({ title: 'Precision and recall on held-out W3C ACT test cases', desc: `Overall ${pair(r.heldOut.total)}.`, heading: 'Held-out ACT cases: precision and recall', sub, rows: rows(r.heldOut, 'All held-out rules'), series: PR }),
    'chart-vs-axe.svg': barChart({ title: 'RachnaSutra compared with axe-core on the same inputs', desc: `RachnaSutra ${pair(r.axe.ours.total)}, axe-core ${pair(r.axe.axe.total)}.`, heading: 'Head to head with axe-core', sub, rows: [...r.axe.ours.rows.map((o, i) => ({ label: `${o.act} ${o.name}`, values: quad(o, r.axe.axe.rows[i]) })), { label: 'All shared rules', values: quad(r.axe.ours.total, r.axe.axe.total) }], series: [{ name: 'RachnaSutra precision', color: 'var(--blue)' }, { name: 'RachnaSutra recall', color: 'var(--green)' }, { name: 'axe-core precision', color: 'var(--amber)' }, { name: 'axe-core recall', color: 'var(--red)' }] }),
  };
  return Object.assign({}, ...Object.entries(list).map(([n, s]) => Object.fromEntries(Object.entries(s.files(n)).map(([f, b]) => [`${DOCS}/diagrams/${f}`, b]))));
}
