// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Generate the rachnasutra-action repository files from this repository.
import { PRODUCT_PAGE } from './product-page.mjs';
import { ROOT, SITE, at, read, readJson, write } from './lib/check.mjs';

export const ACTION_REPO = 'action-repo';
export const ACTION_FILES = ['action.yml', 'run.mjs', 'README.md', 'LICENSE'];

export function actionReadme(version) {
  return `# RachnaSutra Action

Offline UI and accessibility audit for a GitHub project. This repository holds only the Action.

Main repository: https://github.com/shahvatsalofficial/rachnasutra
Docs: ${SITE}/
Product page: ${PRODUCT_PAGE}

## Copy-paste example

\`\`\`yaml
name: UI audit
on: [pull_request]
permissions:
  contents: read
jobs:
  rachnasutra:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      security-events: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - name: RachnaSutra
        id: rachnasutra
        uses: shahvatsalofficial/rachnasutra-action@v1
        with:
          fail-on: confirmed-critical
          path: .
          version: ${version}
\`\`\`

## Inputs

| Input | Default | Meaning |
|---|---|---|
| \`fail-on\` | \`confirmed-critical\` | \`confirmed-critical\`, or a severity |
| \`path\` | \`.\` | Folder to scan. It must stay inside the workspace |
| \`version\` | \`${version}\` | Exact \`rachnasutra\` version to install |

## Outputs

| Output | Meaning |
|---|---|
| \`sarif-path\` | SARIF report path, relative to the workspace |
| \`exit-code\` | 0 passed, 1 findings, 2 usage, 3 not available, 4 verification failed, 5 error |

The Action installs a pinned release into a temporary folder. It does not change the caller \`package.json\`.
`;
}

export function buildActionRepo(root = ROOT) {
  const version = readJson('package.json', root).version;
  return {
    'action.yml': read('action/action.yml', root),
    'run.mjs': read('action/run.mjs', root),
    'README.md': actionReadme(version),
    LICENSE: read('LICENSE', root),
  };
}

export function applyActionRepo(root = ROOT) {
  const files = buildActionRepo(root);
  for (const [name, body] of Object.entries(files)) write(`${ACTION_REPO}/${name}`, body, root);
  return files;
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/build-action-repo.mjs')) {
  applyActionRepo();
  console.log(`build-action-repo: wrote ${ACTION_FILES.join(', ')}`);
}
