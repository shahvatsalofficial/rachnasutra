// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fills generated blocks in the Markdown sources before the HTML site is built.
import { blocks as benchBlocks, charts as benchCharts } from '../bench/docs.mjs';
import { blocks as compareBlocks, charts as compareCharts } from '../bench/compare-docs.mjs';
import { COUNT_FILES, blocks as archBlocks, diagrams, facts, moduleMap, syncCount } from './architecture.mjs';
import { build as buildFlows } from './build-flows.mjs';
import { DOCS, fill, json, read, readJson, write } from './lib/check.mjs';
import { CHANGELOG_PAGE, changelogPage, readmeMenu } from './site.mjs';
import { INDEX, blocks as siteBlocks, index as siteIndex } from './site-data.mjs';
import { applyAieo } from './aieo.mjs';
import { applyLaunch } from './build-launch.mjs';
import { applyActionRepo } from './build-action-repo.mjs';

// Pins for the copy-paste example. Kept apart from the workflows so a
// Dependabot update to a workflow does not make the generated docs stale.
const PINS = {
  'actions/checkout': '3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1',
  'github/codeql-action/upload-sarif': '536ab0cf61cdc964bbc218ac93b5274e7c297b2c # v4.39.7',
};
export const pin = (action) => `${action}@${PINS[action]}`;

export function actionExample(version) {
  return [
    '```yaml',
    'name: UI audit',
    'on: [pull_request]',
    'permissions:',
    '  contents: read',
    'jobs:',
    '  rachnasutra:',
    '    runs-on: ubuntu-latest',
    '    timeout-minutes: 10',
    '    permissions:',
    '      contents: read',
    '      security-events: write',
    '    steps:',
    `      - uses: ${pin('actions/checkout')}`,
    '        with:',
    '          persist-credentials: false',
    '      - name: RachnaSutra',
    '        id: rachnasutra',
    `        uses: shahvatsalofficial/rachnasutra/action@v${version}`,
    '        with:',
    '          fail-on: confirmed-critical',
    '          path: .',
    `          version: ${version}`,
    '      - name: Upload findings',
    '        if: always() && steps.rachnasutra.outputs.sarif-path && github.event.pull_request.head.repo.fork != true',
    `        uses: ${pin('github/codeql-action/upload-sarif')}`,
    '        with:',
    '          sarif_file: ${{ steps.rachnasutra.outputs.sarif-path }}',
    '          category: rachnasutra',
    '```',
  ].join('\n');
}

export function generate() {
  const { version } = readJson('package.json');
  const put = (file, name, body) => write(file, fill(read(file), name, body));
  for (const f of ['action/README.md', 'README.md', `${DOCS}/11-deployment-and-ci.md`]) put(f, 'action-example', actionExample(version));
  write('action/action.yml', read('action/action.yml').replace(/(^  version:\n(?: {4}.*\n)*? {4}default: )\S+$/m, `$1${version}`));

  const bench = readJson('bench/results.json');
  for (const [f, n, b] of benchBlocks(bench)) put(f, n, b);
  for (const [f, svg] of Object.entries(benchCharts(bench))) write(f, svg);
  const compare = readJson('bench/comparison.json');
  for (const [f, n, b] of compareBlocks(compare)) put(f, n, b);
  for (const [f, svg] of Object.entries(compareCharts(compare))) write(f, svg);

  const arch = facts();
  for (const [f, n, b] of archBlocks(arch, moduleMap())) put(f, n, b);
  for (const [f, svg] of Object.entries(diagrams(arch))) write(f, svg);
  for (const f of COUNT_FILES) write(f, syncCount(read(f), arch.rules));

  const flows = buildFlows();
  for (const [f, b] of Object.entries(flows.files)) write(f, b);
  write(INDEX, json(siteIndex()));
  for (const [f, n, b] of siteBlocks({ gaps: readJson('data/gaps.json').gaps, scenarios: readJson('data/scenarios.json').scenarios, flows: flows.flows })) put(f, n, b);

  write(CHANGELOG_PAGE, changelogPage(read('CHANGELOG.md')));
  put('README.md', 'site-menu', `**Live site:** ${readmeMenu()}`);
  applyLaunch();
  applyActionRepo();
  applyAieo();
}
