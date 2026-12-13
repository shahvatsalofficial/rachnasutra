<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- Copyright 2026 Vatsal Shah -->

# RachnaSutra GitHub Action

Composite action in `action/action.yml`. It runs `node dist/cli.js ci` in `${{ github.workspace }}` with the `fail-on` input (default `confirmed-critical`) and writes `rachnasutra-reports/latest.sarif`.

Build this repository first so `dist/cli.js` exists (`npm ci` and `npm run build`). The scan stays on the runner.

Upload that SARIF file with `github/codeql-action/upload-sarif`, pinned to the same commit as `github/codeql-action` in `.github/workflows/codeql.yml`. Then write the job summary with `actions/github-script`, pinned to the same commit as in `.github/workflows/reusable-rachnasutra.yml`.

```yaml
name: UI audit
on:
  pull_request:

permissions:
  contents: read

jobs:
  rachnasutra:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: read
      security-events: write
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          node-version: 22
      - name: Build the CLI
        run: npm ci && npm run build
      - uses: ./action
        with:
          fail-on: confirmed-critical
      - name: Upload rachnasutra-reports/latest.sarif
        if: always() && github.event.pull_request.head.repo.fork != true
        uses: github/codeql-action/upload-sarif@915412ff23e8b7659517e607487dbeae018f2934 # v4.39.5
        with:
          sarif_file: rachnasutra-reports/latest.sarif
          category: rachnasutra
      - name: Write the job summary
        if: always()
        uses: actions/github-script@3a2844b7e9c422d3c10d287c895573f7108da1b3 # v9.0.0
        with:
          script: |
            const fs = require('fs');
            const file = 'rachnasutra-reports/latest.sarif';
            let line = 'RachnaSutra did not write rachnasutra-reports/latest.sarif.';
            if (fs.existsSync(file)) {
              const report = JSON.parse(fs.readFileSync(file, 'utf8'));
              const results = (report.runs || []).reduce((n, run) => n + ((run.results || []).length), 0);
              line = `RachnaSutra SARIF: ${results} result(s) in rachnasutra-reports/latest.sarif.`;
            }
            await core.summary.addRaw(line).write();
```

`security-events: write` is required for the upload. A pull request from a fork has a read-only token, so that step is skipped and the SARIF file remains in the workspace. The job summary step still runs.
