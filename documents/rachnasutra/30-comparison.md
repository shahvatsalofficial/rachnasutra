# Honest comparison

How RachnaSutra compares with other tools on the same test cases. Every number on this page is generated from `bench/comparison.json`. A value nobody measured is shown as not measured.

## Measured comparison

<!-- gen:compare -->
Measured on version 0.21.0, 2026-12-30, commit 073277829b26eaef6e57ec30bdba6e39a6210033, on 120 shared W3C ACT cases from 8 ACT rules. [Source data](https://github.com/shahvatsalofficial/rachnasutra/blob/main/bench/comparison.json).

| Tool | Precision | Recall | Reads | Needs a running page | Needs network | Runtime dependencies | Install size | Output formats |
|---|---|---|---|---|---|---|---|---|
| RachnaSutra 0.21.0 | 76% | 80% | 25 source file types | no | no | 0 | 1,578,306 bytes | json, md, sarif, html, junit, gitlab, checkstyle, rdjson, csv, summary, pr-comment |
| axe-core 4.14.1 | 93% | 86% | rendered DOM | yes | no | 0 | 3,437,349 bytes | json |
| Lighthouse 13.9.1 | 93% | 86% | rendered page | yes | no | 19 | 84,509,560 bytes | json, html, csv |
| Pa11y 10.0.0 | 58% | 84% | rendered page | yes | no | 9 | 33,234,344 bytes | cli, csv, html, json, tsv |
| AccessLint | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| WAVE | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| Deslint | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| Rams | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |

![Precision and recall of each measured tool](diagrams/chart-compare.svg "Same shared cases for every measured tool.")

![Install size of each measured tool](diagrams/chart-compare-size.svg "Package plus runtime dependencies on disk.")

axe-core in jsdom; Lighthouse snapshot mode and Pa11y (htmlcs, WCAG2AA) in headless Chromium on 127.0.0.1. Each tool is limited to the rules that match the ACT rule. Install size is the package plus its runtime dependencies on disk.
<!-- /gen:compare -->

## Where others are better

<!-- gen:compare-them -->
- axe-core has better precision: 93% against 76% for RachnaSutra.
- axe-core has better recall: 86% against 80% for RachnaSutra.
- Lighthouse has better precision: 93% against 76% for RachnaSutra.
- Lighthouse has better recall: 86% against 80% for RachnaSutra.
- Pa11y has better recall: 84% against 80% for RachnaSutra.
<!-- /gen:compare-them -->

## Where we are better

<!-- gen:compare-us -->
- Better install size than axe-core: 1.6 MB against 3.4 MB.
- Better runtime dependencies than Lighthouse: 0 against 19.
- Better install size than Lighthouse: 1.6 MB against 84.5 MB.
- Better precision than Pa11y: 76% against 58%.
- Better runtime dependencies than Pa11y: 0 against 9.
- Better install size than Pa11y: 1.6 MB against 33.2 MB.
- Better output formats than Pa11y: 11 against 5.
<!-- /gen:compare-us -->

## Tools we list but do not score

Hosted and design tools are listed with their public source only.

<!-- gen:compare-listed -->
| Tool | Kind | What it does | Source |
|---|---|---|---|
| AccessLint | hosted | Hosted accessibility review for pull requests. | https://www.accesslint.com |
| WAVE | hosted | Web accessibility evaluation of a live page. | https://wave.webaim.org/ |
| Deslint | design | Design-token and design-system linting. | https://github.com/jaydrao215/deslint |
| Rams | hosted | Hosted AI design review on pull requests. | https://www.rams.ai/github |
<!-- /gen:compare-listed -->

## When to use which

- Source is in git and you need a file and a line: RachnaSutra static audit.
- The page is running and you need the rendered DOM: axe-core, or RachnaSutra browser mode when Playwright is installed.
- You need a lab score for one URL: Lighthouse.
- You need a second opinion on a deployed page: Pa11y or WAVE.
- You want a hosted pull-request bot: AccessLint or Rams.
- You want token names kept in sync: Deslint, or `tokens --compare` for a local JSON file.

## Sources

<!-- gen:compare-sources -->
| Tool | Value | Source | Date |
|---|---|---|---|
| RachnaSutra 0.21.0 | Precision | bench/compare.mjs | 2026-12-30 |
| RachnaSutra 0.21.0 | Recall | bench/compare.mjs | 2026-12-30 |
| RachnaSutra 0.21.0 | Reads | src/rules.ts | 2026-12-30 |
| RachnaSutra 0.21.0 | Needs a running page | https://github.com/shahvatsalofficial/rachnasutra | 2026-12-30 |
| RachnaSutra 0.21.0 | Needs network | https://github.com/shahvatsalofficial/rachnasutra | 2026-12-30 |
| RachnaSutra 0.21.0 | Runtime dependencies | package.json | 2026-12-30 |
| RachnaSutra 0.21.0 | Install size | npm pack | 2026-12-30 |
| RachnaSutra 0.21.0 | Output formats | src/cli.ts | 2026-12-30 |
| axe-core 4.14.1 | Precision | bench/compare.mjs | 2026-12-30 |
| axe-core 4.14.1 | Recall | bench/compare.mjs | 2026-12-30 |
| axe-core 4.14.1 | Reads | https://github.com/dequelabs/axe-core | 2026-12-30 |
| axe-core 4.14.1 | Needs a running page | https://github.com/dequelabs/axe-core | 2026-12-30 |
| axe-core 4.14.1 | Needs network | https://github.com/dequelabs/axe-core | 2026-12-30 |
| axe-core 4.14.1 | Runtime dependencies | bench/tools/package-lock.json | 2026-12-30 |
| axe-core 4.14.1 | Install size | bench/tools/node_modules | 2026-12-30 |
| axe-core 4.14.1 | Output formats | https://github.com/dequelabs/axe-core | 2026-12-30 |
| Lighthouse 13.9.1 | Precision | bench/compare.mjs | 2026-12-30 |
| Lighthouse 13.9.1 | Recall | bench/compare.mjs | 2026-12-30 |
| Lighthouse 13.9.1 | Reads | https://github.com/GoogleChrome/lighthouse | 2026-12-30 |
| Lighthouse 13.9.1 | Needs a running page | https://github.com/GoogleChrome/lighthouse | 2026-12-30 |
| Lighthouse 13.9.1 | Needs network | https://github.com/GoogleChrome/lighthouse | 2026-12-30 |
| Lighthouse 13.9.1 | Runtime dependencies | bench/tools/package-lock.json | 2026-12-30 |
| Lighthouse 13.9.1 | Install size | bench/tools/node_modules | 2026-12-30 |
| Lighthouse 13.9.1 | Output formats | https://github.com/GoogleChrome/lighthouse | 2026-12-30 |
| Pa11y 10.0.0 | Precision | bench/compare.mjs | 2026-12-30 |
| Pa11y 10.0.0 | Recall | bench/compare.mjs | 2026-12-30 |
| Pa11y 10.0.0 | Reads | https://github.com/pa11y/pa11y | 2026-12-30 |
| Pa11y 10.0.0 | Needs a running page | https://github.com/pa11y/pa11y | 2026-12-30 |
| Pa11y 10.0.0 | Needs network | https://github.com/pa11y/pa11y | 2026-12-30 |
| Pa11y 10.0.0 | Runtime dependencies | bench/tools/package-lock.json | 2026-12-30 |
| Pa11y 10.0.0 | Install size | bench/tools/node_modules | 2026-12-30 |
| Pa11y 10.0.0 | Output formats | pa11y/lib/reporters | 2026-12-30 |
| AccessLint | all values | https://www.accesslint.com | 2026-12-30 |
| WAVE | all values | https://wave.webaim.org/ | 2026-12-30 |
| Deslint | all values | https://github.com/jaydrao215/deslint | 2026-12-30 |
| Rams | all values | https://www.rams.ai/github | 2026-12-30 |
<!-- /gen:compare-sources -->

## Reproduce

Run `npm run compare` with Chrome or Edge installed. The weekly Benchmark workflow measures again and opens a pull request when scores change. `npm run check:compare` fails when this page or the README differs from the data. More detail on our own accuracy is in [Validation and benchmarks](16-validation-and-benchmarks.md).
