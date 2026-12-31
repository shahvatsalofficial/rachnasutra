// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// The data pack other sites read: gaps, flows and scenarios.
import { FLOWS, textVersion } from './build-flows.mjs';
import { DOCS, HTML, SITE, esc, has } from './lib/check.mjs';

export const PAGE = `${DOCS}/33-gaps-and-flows.md`;
export const INDEX = 'data/site/index.json';

export function index(root) {
  const opt = (p) => (has(p, root) ? p : 'NOT_AVAILABLE');
  return {
    product: 'rachnasutra',
    gaps: 'data/gaps.json',
    scenarios: 'data/scenarios.json',
    flows: FLOWS.map((n) => ({ id: n, source: `flows/${n}.mmd`, svg: `flows/${n}.svg`, text: `flows/${n}.txt` })),
    faq: opt(`${HTML}/faq.json`),
    benchmark: opt('bench/results.json'),
    compare: opt('bench/comparison.json'),
  };
}

export function gapsTable(gaps) {
  return ['| Missing | Why | Workaround | Planned | Source | Issue |', '|---|---|---|---|---|---|',
    ...gaps.map((g) => `| ${g.missing} | ${g.why} | ${g.workaround} | ${g.planned} | \`${g.source}\` | [#${g.issue.split('/').pop()}](${g.issue}) |`)].join('\n');
}

export function flowsBlock(flows, readme) {
  return flows.map((f) => {
    const img = readme
      ? `<img src="${SITE}/diagrams/flow-${f.name}.svg" alt="${esc(f.title)}" width="360">`
      : `![${f.title}](diagrams/flow-${f.name}.svg "${f.desc}")`;
    return [`${readme ? '####' : '###'} ${f.title}`, '', f.desc, '', img, '', textVersion(f)].join('\n');
  }).join('\n\n');
}

export function scenariosTable(s) {
  return ['| Who | Problem | Command | Expected result |', '|---|---|---|---|', ...s.map((x) => `| ${x.who} | ${x.problem} | \`${x.command}\` | ${x.expected} |`)].join('\n');
}

export function blocks({ gaps, scenarios, flows }) {
  return [
    [PAGE, 'gaps', gapsTable(gaps)], [PAGE, 'flows', flowsBlock(flows, false)], [PAGE, 'scenarios', scenariosTable(scenarios)],
    ['README.md', 'gaps', gapsTable(gaps)], ['README.md', 'flows', flowsBlock(flows, true)],
  ];
}
