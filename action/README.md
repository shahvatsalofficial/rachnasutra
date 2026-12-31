<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- Copyright 2026 Vatsal Shah -->

# RachnaSutra GitHub Action

## GitHub Action

Add this file to any project as `.github/workflows/ui-audit.yml`. The Action installs a pinned `rachnasutra` release into a temporary folder on the runner, scans your project and writes a SARIF report. You do not need to build this repository.

<!-- gen:action-example -->
```yaml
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
        uses: shahvatsalofficial/rachnasutra/action@v0.21.0
        with:
          fail-on: confirmed-critical
          path: .
          version: 0.21.0
      - name: Upload findings
        if: always() && steps.rachnasutra.outputs.sarif-path && github.event.pull_request.head.repo.fork != true
        uses: github/codeql-action/upload-sarif@536ab0cf61cdc964bbc218ac93b5274e7c297b2c # v4.39.7
        with:
          sarif_file: ${{ steps.rachnasutra.outputs.sarif-path }}
          category: rachnasutra
```
<!-- /gen:action-example -->

| Input | Default | Meaning |
|---|---|---|
| `fail-on` | `confirmed-critical` | `confirmed-critical`, or a severity: `critical`, `high`, `medium`, `low`, `info` |
| `path` | `.` | Folder to scan. It must stay inside the workspace |
| `version` | the release of this Action | Exact `rachnasutra` version to install |

| Output | Meaning |
|---|---|
| `sarif-path` | `rachnasutra-reports/latest.sarif`, relative to the workspace |
| `exit-code` | 0 passed, 1 findings, 2 usage, 3 not available, 4 verification failed, 5 error |

The step fails when the exit code is not 0. Later steps can still read both outputs with `if: always()`.

`security-events: write` is needed only for the upload. A pull request from a fork has a read-only token, so the upload is skipped and the SARIF file stays in the workspace.

For a fixed setup, pin the Action to a commit SHA. The package is installed with `--ignore-scripts`, and your own `package.json` is not changed.
