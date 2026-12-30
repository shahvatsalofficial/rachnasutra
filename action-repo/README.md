# RachnaSutra Action

Offline UI and accessibility audit for a GitHub project. This repository holds only the Action.

Main repository: https://github.com/shahvatsalofficial/rachnasutra
Docs: https://shahvatsalofficial.github.io/rachnasutra/
Product page: https://shahvatsal.com/open-source/rachnasutra

## Copy-paste example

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
        uses: shahvatsalofficial/rachnasutra-action@v1
        with:
          fail-on: confirmed-critical
          path: .
          version: 0.21.0
```

## Inputs

| Input | Default | Meaning |
|---|---|---|
| `fail-on` | `confirmed-critical` | `confirmed-critical`, or a severity |
| `path` | `.` | Folder to scan. It must stay inside the workspace |
| `version` | `0.21.0` | Exact `rachnasutra` version to install |

## Outputs

| Output | Meaning |
|---|---|
| `sarif-path` | SARIF report path, relative to the workspace |
| `exit-code` | 0 passed, 1 findings, 2 usage, 3 not available, 4 verification failed, 5 error |

The Action installs a pinned release into a temporary folder. It does not change the caller `package.json`.
