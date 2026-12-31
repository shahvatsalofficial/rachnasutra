<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/logo-horizontal-dark.svg"><img src="assets/logo-horizontal-light.svg" width="360" alt="RachnaSutra AI logo"></picture></p>

# RachnaSutra AI: UI/UX audit and accessibility audit

**Design Beautifully. Audit Precisely. Deliver Delight.**

[![npm](https://img.shields.io/npm/v/rachnasutra)](https://www.npmjs.com/package/rachnasutra)
[![CI](https://github.com/shahvatsalofficial/rachnasutra/actions/workflows/ci.yml/badge.svg)](https://github.com/shahvatsalofficial/rachnasutra/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)
![Runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/shahvatsalofficial/rachnasutra/badge)](https://scorecard.dev/viewer/?uri=github.com/shahvatsalofficial/rachnasutra)

**Quick links:** [Live docs](https://shahvatsalofficial.github.io/rachnasutra/) | [First 15 minutes](documents/rachnasutra/18-quick-tour.md) | [Real-world scenarios](documents/rachnasutra/19-real-world-scenarios.md) | [Documentation](documents/rachnasutra/00-overview.md) | [Validation](documents/rachnasutra/16-validation-and-benchmarks.md) | [Sample report](samples/broken-ui/latest.md) | [Test evidence](documents/rachnasutra/10-testing-and-evidence.md) | [Rules](documents/rachnasutra/06-audit-rules-reference.md) | [Legal and limits](documents/rachnasutra/09-legal-and-compliance.md)

<!-- gen:site-menu -->
**Live site:** [Home](https://shahvatsalofficial.github.io/rachnasutra/) · [Benchmarks](https://shahvatsalofficial.github.io/rachnasutra/16-validation-and-benchmarks.html) · [Compare](https://shahvatsalofficial.github.io/rachnasutra/30-comparison.html) · [Architecture](https://shahvatsalofficial.github.io/rachnasutra/03-architecture.html) · [FAQ](https://shahvatsalofficial.github.io/rachnasutra/14-faq-and-glossary.html) · [Trust and security](https://shahvatsalofficial.github.io/rachnasutra/08-security-and-privacy.html) · [Changelog](https://shahvatsalofficial.github.io/rachnasutra/34-changelog.html) · [Roadmap](https://shahvatsalofficial.github.io/rachnasutra/12-roadmap-and-status.html)
<!-- /gen:site-menu -->

RachnaSutra AI is an offline UI/UX audit and accessibility audit for front-end teams. You get a report with the file, the line and the fix, plus a CI gate that fails only on confirmed problems.

<!-- gen:facts -->
| Fact | Value |
|---|---|
| What | Offline UI/UX audit and accessibility audit for front-end code |
| Who | Front-end developers, designers who read reports, and teams that want a CI gate |
| Licence | Apache-2.0 |
| Version | 0.22.0 |
| Offline | Yes. A static audit reads local files and makes no network call. |
| Last release | 0.20.0 on 2026-12-14 |

Offline UI/UX and accessibility audit for front-end code. No API key.
<!-- /gen:facts -->

![Sample audit report](https://shahvatsalofficial.github.io/rachnasutra/images/report-desktop.png)

Install and run, in one line: `npx rachnasutra audit .`

<!-- gen:first-success -->
## First success in 60 seconds

1. Install Node.js 22 or newer.
2. Run `npx rachnasutra audit fixtures/good-ui`.
3. The command exits 0 on that clean fixture and writes no findings.

![Terminal demo of the first-run audit](docs/brand/demo.gif)

Optional plain-text badge: `npx rachnasutra audit . --badge`. Growth numbers and share cards: [Launch and growth](documents/rachnasutra/35-launch-and-growth.md).
<!-- /gen:first-success -->

## Contents

- [First success in 60 seconds](#first-success-in-60-seconds)
- [Quick start](#quick-start)
- [Benchmarks](#benchmarks)
- [Compare](#compare)
- [Documentation](#documentation)
- [Use in CI](#use-in-ci)
- [FAQ](#faq)
- [License](#license)

> **No extra API key.** Inside a supported AI IDE, the skills use that IDE's own model. The CLI is deterministic, offline and read-only: no model, no network, no telemetry.

Created by **[Vatsal Shah](https://shahvatsal.com)**. Official site: [shahvatsal.com](https://shahvatsal.com). Product page: [RachnaSutra product page](https://shahvatsal.com/open-source/rachnasutra). Licensed under Apache-2.0.

## What it does

| Capability | How | Needs an AI model? |
|---|---|---|
| Static UI/UX audit with `file:line` evidence, severity, confidence | `rachnasutra audit` | No |
| Accessibility rules: alt text, labels, names, focus, tabindex, lang, zoom, landmarks, target size | `rachnasutra accessibility` | No |
| **Measured** text contrast (WCAG 1.4.3) from literal CSS colour pairs | `rachnasutra audit` | No |
| Responsive checks: viewport meta, fixed widths, responsive CSS | `rachnasutra audit` | No |
| Design-token inventory (colours, type, spacing, radii) | `rachnasutra design-system inspect` (writes `tokens.md` and `tokens.html`) | No |
| JSON, Markdown, accessible HTML, SARIF reports | `rachnasutra audit` (writes Markdown, HTML, JSON to `./rachnasutra-reports`) | No |
| Fix plan and fix verification against a saved baseline | `rachnasutra plan-fixes`, `rachnasutra verify --report` (each writes Markdown and HTML next to the JSON report) | No |
| CI gate with stable exit codes | `rachnasutra ci` | No |
| Visual critique, flows, copy, redesign proposals, implementation | the `rachnasutra-*` skills | Yes (your IDE's model) |
| Browser, screenshot, axe and Lighthouse | `rachnasutra audit --mode browser` when Playwright is installed. Exit 3 if it is not. No invented result | [docs/status.md](docs/status.md) |

## Quick start

Requires Node.js 22 or newer (Node 20 on a best-effort basis).

```bash
# audit a project: no network, no API key, source files are never changed.
# Writes easy-to-read Markdown + HTML + JSON reports to ./rachnasutra-reports and prints the path to open.
npx rachnasutra audit .

# summary only, no files / other formats and folder
npx rachnasutra audit . --no-report
npx rachnasutra audit . --format json,md,html,sarif --out my-reports

# install the skills for your AI IDE (dry run first)
npx rachnasutra skills install --host claude --target . --dry-run
npx rachnasutra skills install --host claude --target .
```

pre-commit:

```yaml
repos:
  - repo: https://github.com/shahvatsalofficial/rachnasutra
    rev: v0.21.0
    hooks:
      - id: rachnasutra
```

Claude Code plugin, from a checkout that has been built with `npm run build`:

```bash
claude plugin marketplace add shahvatsalofficial/rachnasutra
claude plugin install rachnasutra@rachnasutra
```

Then ask your assistant: *"Use rachnasutra-prime to review this project's UI and suggest the most valuable accessible and responsive improvements with source evidence."*

## Try it on the bundled fixtures

```bash
git clone https://github.com/shahvatsalofficial/rachnasutra.git
cd rachnasutra && npm install && npm run build
node dist/cli.js audit fixtures/intentionally-broken-ui   # 23 findings with file:line:column evidence
node dist/cli.js audit fixtures/good-ui                   # 0 findings
```

## The agent family

| Skill | Role |
|---|---|
| [`rachnasutra-prime`](skills/rachnasutra-prime/SKILL.md) | Chief UI/UX reviewer and orchestrator: capability detection, scope, risk, consent |
| [`rachnasutra-vision`](skills/rachnasutra-vision/SKILL.md) | Visual hierarchy, typography, colour, brand consistency |
| [`rachnasutra-flow`](skills/rachnasutra-flow/SKILL.md) | Journeys, information architecture, forms, usability heuristics |
| [`rachnasutra-canvas`](skills/rachnasutra-canvas/SKILL.md) | Approved, minimal-diff implementation in your framework |
| [`rachnasutra-access`](skills/rachnasutra-access/SKILL.md) | WCAG 2.2 AA evidence and manual-test guidance |
| [`rachnasutra-adapt`](skills/rachnasutra-adapt/SKILL.md) | Responsive, touch, desktop, foldable and TV interfaces |
| [`rachnasutra-tokens`](skills/rachnasutra-tokens/SKILL.md) | Design tokens, theming, migration plans |
| [`rachnasutra-motion`](skills/rachnasutra-motion/SKILL.md) | Animation, reduced motion, vestibular safety |
| [`rachnasutra-speed`](skills/rachnasutra-speed/SKILL.md) | Core Web Vitals risks, asset weight, layout shift |
| [`rachnasutra-content`](skills/rachnasutra-content/SKILL.md) | UX writing, localisation, RTL, plain language |
| [`rachnasutra-convert`](skills/rachnasutra-convert/SKILL.md) | Ethical conversion hypotheses, dark-pattern detection |
| [`rachnasutra-audit`](skills/rachnasutra-audit/SKILL.md) | Multi-dimensional ranked audit report |
| [`rachnasutra-verify`](skills/rachnasutra-verify/SKILL.md) | Before/after verification and regression reporting |

Prime selects only the specialists a task needs. See [docs/agent-catalog.md](docs/agent-catalog.md).

## CLI

```text
rachnasutra init [path] [--apply] [--ci] [--yes]   # propose a setup; writes only with --apply
rachnasutra doctor | hosts
rachnasutra skills list | install --host <id> | uninstall --host <id>
rachnasutra audit [path...] [--no-report] [--format json,md,html,sarif,junit,gitlab,checkstyle,rdjson,csv,summary,pr-comment] [--out dir] [--fail-on high]   # folder, files, --stdin-filename, --changed or --staged
rachnasutra accessibility [path]
rachnasutra design-system inspect [path]             # tokens.md + tokens.html in ./rachnasutra-reports
rachnasutra plan-fixes --report rachnasutra-reports/latest.json   # fix-plan.md + fix-plan.html
rachnasutra verify                       # package integrity
rachnasutra verify --report rachnasutra-reports/latest.json [path]   # verify.md + verify.html
rachnasutra export --format <name> [path]
rachnasutra acr [path] [--signoff file]   # draft acr.md + acr.html; not a VPAT and not a conformance claim
rachnasutra history [dir] [--budget n]   # history.md, history.html, badge.json, history-summary.md
rachnasutra compare <before.json> <after.json> [--hide-paths] [--pdf]
rachnasutra support-bundle [path] [--yes] # local zip; never uploaded
rachnasutra repro <file> --line <n>       # short slice; --apply writes it
rachnasutra owners --report <file>        # owners.md, owners.csv, owners-github.md
rachnasutra migrate [path] [--apply]      # config schema pointer
rachnasutra import [path] [--apply]       # pa11y, axe and Lighthouse JSON; addresses are not opened
rachnasutra benchmark [corpus]           # planted pages vs a saved axe, Lighthouse and Pa11y run
rachnasutra ci [path] [--fail-on confirmed-critical]
rachnasutra baseline [path]              # accept today's findings, then: rachnasutra ci . --baseline
rachnasutra config validate [path]
rachnasutra <command> --help             # options for one command
```

Every error starts with a code such as `RS-E001`; [causes and fixes](documents/rachnasutra/22-errors-and-exit-codes.md). `--quiet` prints no summary. `rachnasutra completion bash|zsh|fish|powershell` prints a tab-completion script.

Exit codes: `0` ok, `1` findings at or above threshold, `2` usage, `3` capability not available, `4` verification failed, `5` error. Full reference: [docs/cli-reference.md](docs/cli-reference.md).

## AI IDE compatibility

| Host | Level | Install location |
|---|---|---|
| Claude Code | adapter | `.claude/skills/` |
| Cursor | adapter | `.cursor/skills/` |
| OpenAI Codex | adapter | `.agents/skills/` + managed block in `AGENTS.md` |
| GitHub Copilot | adapter | `.github/skills/` |
| Gemini CLI | experimental | `.gemini/skills/` |
| VS Code | implemented | `editors/vscode`; CI builds a `.vsix`. Marketplace listing is not done |

"Adapter" means the files follow the vendor's documented layout; they have not been smoke-tested inside each live host by this project yet. Details: [docs/compatibility.md](docs/compatibility.md). No tool can inject a model into an arbitrary IDE; RachnaSutra does not touch IDE credentials.

## Proof, not promises

Everything below is reproducible from this repository.

| Evidence | Result | Where |
|---|---|---|
| Automated tests | All tests pass on every pull request; the CI badge above is the live result. Blocking CI is Windows and Linux on Node 22, 24 and 26. macOS is not tested: GitHub cancels those jobs before a runner starts | [test-results.txt](https://github.com/shahvatsalofficial/rachnasutra/blob/main/documents/rachnasutra/evidence/test-results.txt) |
| Every rule tested both ways | A failing and a passing input for all 74 rules, plus false-positive guards; `fixtures/rule-corpus` keeps those pairs as folders and `npm run check:corpus` locks the rule id and line | [rule examples](documents/rachnasutra/15-rule-examples.md) |
| 12 public repositories | 1,360 files, 767 findings; manual check of 95 findings: **77% clearly real, 93% real or context-dependent**; 7 false-positive patterns found and fixed | [real-world.md](benchmarks/results/real-world.md) |
| Before and after on a real template | 14 findings resolved, 0 introduced; axe-core agrees | [case study](case-studies/clean-blog/README.md) |
| Intentionally flawed fixture | **23 findings**, each with file, line and column; identical on every run | [sample report](samples/broken-ui/latest.md) |
| Correct fixture | **0 findings** | [sample report](samples/good-ui/latest.md) |
| Contrast maths | Matches WCAG reference ratios (21:1 black on white; 4.54:1 for `#767676` on white) | [tests](https://github.com/shahvatsalofficial/rachnasutra/blob/main/test/rachnasutra.test.mjs) |
| Security tests | Secret redaction, path traversal, report escaping, prompt-injection text in audited files | [security doc](documents/rachnasutra/08-security-and-privacy.md) |
| Browser mode | `audit --mode browser` on this machine used Edge, wrote `screenshot.png`, ran axe-core, and recorded Lighthouse lab scores. Exit 3 only when Playwright or a browser binary is missing | [status](docs/status.md) |

### Benchmarks

<!-- gen:bench -->
Measured on version 0.22.0, 2026-12-31, commit 78551ef0c0186536ccf8c68e35402889490cdf1d. [Source data](https://github.com/shahvatsalofficial/rachnasutra/blob/main/bench/results.json).

| Benchmark | Cases | Precision / recall |
|---|---|---|
| Seen ACT cases (10 ACT rules, used to fix rules earlier) | 154 | 73% / 73% |
| Held-out ACT cases (7 ACT rules, never used to fix rules) | 79 | 67% / 55% |
| RachnaSutra on the 10 ACT rules shared with axe-core | 146 | 80% / 73% |
| axe-core 4.14.1 on the same cases | 146 | 94% / 89% |
| Rules measured | 16 of 74 | the rest are listed as not measured |
<!-- /gen:bench -->

Run `npm run bench` to measure again. Details: [Validation and benchmarks](documents/rachnasutra/16-validation-and-benchmarks.md).

### Compare

<!-- gen:compare -->
Measured on version 0.22.0, 2026-12-31, commit 83d686a134ef712bf647c3c3edc297a889dc8cd1, on 120 shared W3C ACT cases from 8 ACT rules. [Source data](https://github.com/shahvatsalofficial/rachnasutra/blob/main/bench/comparison.json).

| Tool | Precision | Recall | Reads | Needs a running page | Needs network | Runtime dependencies | Install size | Output formats |
|---|---|---|---|---|---|---|---|---|
| RachnaSutra 0.22.0 | 80% | 80% | 25 source file types | no | no | 0 | 2,605,782 bytes | json, md, sarif, html, junit, gitlab, checkstyle, rdjson, csv, summary, pr-comment |
| axe-core 4.14.1 | 93% | 86% | rendered DOM | yes | no | 0 | 3,437,349 bytes | json |
| Lighthouse 13.9.1 | 93% | 86% | rendered page | yes | no | 19 | 84,509,560 bytes | json, html, csv |
| Pa11y 10.0.0 | 58% | 84% | rendered page | yes | no | 9 | 33,234,344 bytes | cli, csv, html, json, tsv |
| AccessLint | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| WAVE | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| Deslint | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| Rams | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| Impeccable | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| axe MCP server | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| Hallmark | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| ux-skill | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |
| Community Access agents | not measured | not measured | not measured | not measured | not measured | not measured | not measured | not measured |

<img src="https://shahvatsalofficial.github.io/rachnasutra/diagrams/chart-compare.svg" alt="Precision and recall of each measured tool" width="800">

#### Where others are better

- axe-core has better precision: 93% against 80% for RachnaSutra.
- axe-core has better recall: 86% against 80% for RachnaSutra.
- Lighthouse has better precision: 93% against 80% for RachnaSutra.
- Lighthouse has better recall: 86% against 80% for RachnaSutra.
- Pa11y has better recall: 84% against 80% for RachnaSutra.

#### Where we are better

- Better install size than axe-core: 2.6 MB against 3.4 MB.
- Better runtime dependencies than Lighthouse: 0 against 19.
- Better install size than Lighthouse: 2.6 MB against 84.5 MB.
- Better precision than Pa11y: 80% against 58%.
- Better runtime dependencies than Pa11y: 0 against 9.
- Better install size than Pa11y: 2.6 MB against 33.2 MB.
- Better output formats than Pa11y: 11 against 5.
<!-- /gen:compare -->

Details: [Honest comparison](documents/rachnasutra/30-comparison.md).

### Limits

What is **not** proven: the skills have not yet been verified inside live AI IDEs ([protocol and status](documents/rachnasutra/17-host-smoke-tests.md)); manual labelling of findings was done by the author with AI assistance, not independently; screen-reader and keyboard testing are still manual. Browser mode calls axe-core; it does not replace the static comparison above. Full discussion: [Validation and benchmarks](documents/rachnasutra/16-validation-and-benchmarks.md).

Example output:

```text
Scanned 2 file(s). 23 finding(s): 0 critical, 8 high, 8 medium, 5 low, 2 info.
  RS-aa4b8fdf [high/confirmed] RS-A11Y-001 index.html:11 - Image has no alt attribute
  RS-e89ec01d [high/confirmed] RS-A11Y-013 index.html:20 - Text contrast 2.32:1 is below 4.5:1 (#aaaaaa on #ffffff)
  RS-90bf4b7f [high/confirmed] RS-A11Y-010 styles.css:2 - Focus indicator removed (button:focus, a:focus)
```

## Documentation

The full documentation set is live at <https://shahvatsalofficial.github.io/rachnasutra/>. The same pages are in [`documents/rachnasutra/`](documents/rachnasutra/00-overview.md) as Markdown and as a self-contained HTML site (`documents/rachnasutra/html/index.html` works offline, in Auto, Light, Dark and Mix themes, and on phones). A short Gujarati overview is in [README.gu.md](README.gu.md).

`rachnasutra history <dir>` writes `history.md`, `history.html`, `badge.json` and `history-summary.md` from saved JSON reports. The HTML page includes a count per rule. `--budget <n>` exits 1 when the latest report has more high or critical findings than `n`. It does not compare screenshots. A container for the static CLI is `Dockerfile` (`node:22-bookworm-slim`). It does not add a browser.

| Audience | Document |
|---|---|
| Executives | [Executive summary](documents/rachnasutra/01-executive-summary.md) |
| Product and design | [Functional specification](documents/rachnasutra/02-functional-specification.md), [User guide](documents/rachnasutra/05-user-guide.md) |
| Engineers | [Architecture](documents/rachnasutra/03-architecture.md), [Technical reference](documents/rachnasutra/04-technical-reference.md), [Rules](documents/rachnasutra/06-audit-rules-reference.md) |
| AI-agent users | [Skills and agents](documents/rachnasutra/07-skills-and-agents.md) |
| Security and legal | [Security and privacy](documents/rachnasutra/08-security-and-privacy.md), [Legal and compliance](documents/rachnasutra/09-legal-and-compliance.md) |
| Operations | [Deployment and CI](documents/rachnasutra/11-deployment-and-ci.md), [CI recipes](documents/rachnasutra/27-ci-recipes.md) |
| Contributors | [Maintainer handbook](documents/rachnasutra/13-maintainer-handbook.md), [Roadmap](documents/rachnasutra/12-roadmap-and-status.md) |
| Trust and validation | [Validation and benchmarks](documents/rachnasutra/16-validation-and-benchmarks.md), [Rule examples](documents/rachnasutra/15-rule-examples.md), [Host smoke tests](documents/rachnasutra/17-host-smoke-tests.md) |
| Everyone | [FAQ](documents/rachnasutra/14-faq-and-glossary.md), [Glossary](documents/rachnasutra/25-glossary.md), [Guides by role](documents/rachnasutra/23-role-guides.md), [Troubleshooting](documents/rachnasutra/24-troubleshooting.md), [Support matrix](documents/rachnasutra/26-support-matrix.md) |

## Use in CI

```yaml
- run: npx --yes rachnasutra ci .
```

Fails the job on confirmed high or critical findings. A scan that stopped at a limit, could not read a file or found nothing to scan does not pass (`--allow-partial`, `--allow-empty`). See [Deployment and CI](documents/rachnasutra/11-deployment-and-ci.md) for regression-only gating.

### GitHub Action

Copy this into `.github/workflows/ui-audit.yml` in any project. Inputs are `fail-on`, `path` and `version`. Outputs are `sarif-path` and `exit-code`. Details: [Action README](https://github.com/shahvatsalofficial/rachnasutra/blob/main/action/README.md).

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
        uses: shahvatsalofficial/rachnasutra/action@v0.22.0
        with:
          fail-on: confirmed-critical
          path: .
          version: 0.22.0
      - name: Upload findings
        if: always() && steps.rachnasutra.outputs.sarif-path && github.event.pull_request.head.repo.fork != true
        uses: github/codeql-action/upload-sarif@536ab0cf61cdc964bbc218ac93b5274e7c297b2c # v4.39.7
        with:
          sarif_file: ${{ steps.rachnasutra.outputs.sarif-path }}
          category: rachnasutra
```
<!-- /gen:action-example -->

### One shared workflow, one pull request comment

Skip the 40 lines. Call the shared workflow. It audits on your runner, posts **one** comment on the pull request and edits that same comment on every push (no spam). On a pull request from a fork the token is read-only, so there is no comment and the result is in the job summary.

```yaml
jobs:
  ui:
    permissions: { contents: read, pull-requests: write }
    uses: shahvatsalofficial/rachnasutra/.github/workflows/reusable-rachnasutra.yml@main
```

Inputs: `path`, `fail-on`, `comment` (set `false` to turn the comment off), `version`, `node-version`. Outputs: `findings`, `exit-code`, `summary`. Use a release tag or commit SHA instead of `@main` for a stable setup. Full files: [one call](examples/github-reusable-call.yml) and a [weekly audit that keeps one tracking issue](examples/github-weekly-audit.yml). Needs rachnasutra 0.13.0 or newer.

### Findings on the pull request line (GitHub Code Scanning)

Put each finding on the exact line in the pull request. Write a SARIF report, then upload it:

```yaml
- run: npx --yes rachnasutra export --format sarif . > rachnasutra.sarif
- uses: github/codeql-action/upload-sarif@v4
  with: { sarif_file: rachnasutra.sarif }
```

Each rule shows its WCAG tag and a link to its page. The job needs `security-events: write`. Full file with pinned actions: [examples/github-code-scanning.yml](examples/github-code-scanning.yml). Nothing leaves the runner.

## How this repo protects itself

Every pull request runs one set of checks in `.github/workflows/ci.yml`: tests on Windows and Linux with Node 22, 24 and 26, coverage, actionlint, dependency review, zizmor, CodeQL, browser checks, docs landmark axe, the Docker build and the Action consumer test. One job, `ci-gate`, needs all of them and fails if any failed, was cancelled or was skipped without a reason.

The rules for `main` are stored as code in `.github/rulesets/main.json`: a pull request is required, `ci-gate` must pass, history stays linear, and force pushes and deletion are blocked. `v*` tags cannot be moved or deleted. `node scripts/check-repo-settings.mjs` compares the live settings with these files, and a weekly report shows any drift.

A safety net starts missing checks on `main`, opens one issue when `main` is red and reverts only a bad bot merge. The manual path is in [CONTRIBUTING](CONTRIBUTING.md#manual-path).

## Security checks

These jobs run on every pull request and feed `ci-gate`:

| Job | What it checks |
|---|---|
| `codeql` | Code and workflow analysis with CodeQL |
| `dependency-review` | Changes to dependencies |
| `zizmor` | Workflow security. High severity findings fail, lower ones are reported |
| `secret-scan` | The full git history, with a pinned gitleaks and a reasoned allow list |
| `licences` | Licences of development dependencies and packaged files |

`npm audit` runs weekly and opens one issue when it finds a problem. `scripts/security-settings.mjs` checks the repository security settings every week.

## How a release happens

A release starts when a change that raises the version in `package.json` is merged to `main`. Once `ci-gate` passes for that commit, the release workflow creates the `vX.Y.Z` tag and the GitHub release from `CHANGELOG.md`, then starts `publish.yml`.

Before anything is published, `scripts/release-decision.mjs` checks that the commit is on `main`, that `ci-gate` passed for that exact commit, that the tag matches the version, that `CHANGELOG.md` has the version and that npm does not have it yet. If any answer is missing, it stops. After publishing, a clean install runs `rachnasutra verify` and opens an issue if that fails. The docs site is deployed only for a commit that passed `ci-gate`.

## FAQ

Short answers in plain words. Tap a question. See also the [glossary](documents/rachnasutra/25-glossary.md), [guides by role](documents/rachnasutra/23-role-guides.md), [first 15 minutes](documents/rachnasutra/18-quick-tour.md) and [troubleshooting](documents/rachnasutra/24-troubleshooting.md).

<!-- faq:start (generated from documents/rachnasutra/14-faq-and-glossary.md by npm run docs) -->

<details>
<summary>What is RachnaSutra?</summary>

RachnaSutra AI is an offline UI/UX audit and accessibility audit for front-end code. It reads HTML, CSS and common component files, then writes a report that names the file, the line, the column and the fix. It also ships agent skills for coding assistants. It needs no API key and no account. Measured on 2026-12-30. See the architecture page for what runs locally. More: [03-architecture.html](documents/rachnasutra/03-architecture.md).

</details>

<details>
<summary>Is it free?</summary>

Yes. RachnaSutra AI is free and open source under the Apache-2.0 license. You can install it from npm, run the audit, and read the reports without paying and without an account. The docs site is free to read. There is no paid tier and no feature locked behind a login. Checked on 2026-12-30 against LICENSE. More: [09-legal-and-compliance.html](documents/rachnasutra/09-legal-and-compliance.md).

</details>

<details>
<summary>Does it work offline?</summary>

Yes. A static audit reads files already on your disk and writes reports next to them. It does not open the network and it does not call a model. Browser mode is different: it opens the page you name, and that page may load its own resources. The static path works with the network off. Checked on 2026-12-30. Browser mode is documented separately. More: [08-security-and-privacy.html](documents/rachnasutra/08-security-and-privacy.md).

</details>

<details>
<summary>Does it send my code or data anywhere?</summary>

No. The command line tool does not upload your code, your reports, or usage data. A static audit makes no network call. Reports can contain short source excerpts, so treat a report as carefully as the source. You can hide excerpts and paths with flags. The docs site also has no analytics and loads no third-party scripts. Checked on 2026-12-30. See the privacy page. More: [08-security-and-privacy.html](documents/rachnasutra/08-security-and-privacy.md).

</details>

<details>
<summary>How is it different from the closest rivals?</summary>

On the shared cases measured on 2026-12-30, axe-core scored 92.7% precision and 86.4% recall. Lighthouse scored 92.7% and 86.4%. RachnaSutra scored 79.5% and 79.5%. Pa11y scored 57.8% and 84.1%. axe-core and Lighthouse are better on those shared cases. RachnaSutra reads source files and needs no running page. Numbers come from bench/comparison.json, dated 2026-12-30. More: [30-comparison.html](documents/rachnasutra/30-comparison.md).

</details>

<details>
<summary>How do I install it?</summary>

You do not need a global install for a first run. In a front-end project, run npx rachnasutra audit . with Node.js 22 or newer. That command reads the project and writes reports. To keep the skills, use the skills install command after a dry run. The README quick start has the same command. Checked on 2026-12-30 against the README quick start. More: [05-user-guide.html](documents/rachnasutra/05-user-guide.md).

</details>

<details>
<summary>What does it not do?</summary>

It does not certify WCAG, the ADA, Section 508 or EN 301 549. A clean report is not proof that a site is accessible. Static checks cover only part of those standards, and a person still needs to review the result. The gaps page lists known misses and what you can do now. Checked on 2026-12-30. Known gaps are listed on the docs site. More: [33-gaps-and-flows.html](documents/rachnasutra/33-gaps-and-flows.md).

</details>

<details>
<summary>Who is it for?</summary>

It is for front-end developers, designers who read reports, and teams that want a CI gate before a merge. A coding assistant can use the skills, but the command line works without one. It is not a legal review and not a full manual audit. Use it to find problems and check the fix. Checked on 2026-12-30. Role guides are on the docs site. More: [23-role-guides.html](documents/rachnasutra/23-role-guides.md).

</details>

<details>
<summary>What do I get?</summary>

You get Markdown, HTML, JSON and SARIF reports. Each finding names the file, the line, the column, the rule and a suggested fix. The HTML report starts with the summary, then the items to fix first. A verify command compares a later run with a baseline. The same engine feeds the GitHub Action and the skills. Checked on 2026-12-30. Report formats are listed in the user guide. More: [05-user-guide.html](documents/rachnasutra/05-user-guide.md).

</details>

<details>
<summary>Does it check WCAG?</summary>

It checks a subset of WCAG-oriented rules, such as text alternatives, labels, language, zoom and measured contrast from literal CSS colours. It does not cover every WCAG success criterion. The rules reference lists each rule, and the benchmark page says which rules were measured. Do not treat a passing run as a WCAG conformance claim. Checked on 2026-12-30. The rules reference is the list of checks. More: [06-audit-rules-reference.html](documents/rachnasutra/06-audit-rules-reference.md).

</details>

<details>
<summary>How accurate are the checks?</summary>

Accuracy is measured on pinned W3C ACT test cases and published with the date and the commit. The benchmark page shows precision and recall for cases already seen, and a separate score for cases kept aside. It also shows axe-core on the shared cases. Those numbers describe the test set only. Checked on 2026-12-30. Scores live in bench/results.json. More: [16-validation-and-benchmarks.html](documents/rachnasutra/16-validation-and-benchmarks.md).

</details>

<details>
<summary>Does it work in CI?</summary>

Yes. The GitHub Action runs the audit in another repository and can upload SARIF. The ci command exits with code 1 only for confirmed problems, so a merge gate can rely on that code. A reusable workflow can post one comment and edit it later. Fork pull requests get the job summary. Checked on 2026-12-30. CI recipes are on the docs site. More: [11-deployment-and-ci.html](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>Can my AI editor use it?</summary>

Yes. Thirteen agent skills teach Claude Code, Cursor, Codex, Copilot and Gemini CLI how to run a review, ask before editing, and verify afterwards. The skills use the editor model. The command line tool does not call a model. Install the skills with a dry run first, then install them. Checked on 2026-12-30. Skill support is listed in the support matrix. More: [07-skills-and-agents.html](documents/rachnasutra/07-skills-and-agents.md).

</details>

<details>
<summary>What files does it read?</summary>

A static audit reads HTML, CSS and common front-end component files under the path you give. It does not execute your app. Browser mode opens a page in a local browser and can run axe-core on the rendered result. Other tool configs can be imported as data. Script configs are not run. Checked on 2026-12-30. See the support matrix. More: [26-support-matrix.html](documents/rachnasutra/26-support-matrix.md).

</details>

<details>
<summary>How do I read a result?</summary>

Open the HTML report and start with the list of items to fix first. Each item shows the file, the line, the column, the rule and the evidence. The coverage table says what ran, what partly ran, and what did not run. A check that did not run is never shown as a pass. Markdown has the same findings. Checked on 2026-12-30. The tutorial walks through one real report. More: [18-quick-tour.html](documents/rachnasutra/18-quick-tour.md).

</details>

<details>
<summary>What should I do about a false positive?</summary>

Read the evidence on the finding before you change code. If the rule is wrong for that line, open an issue with the file and the rule id. Do not hide a finding by deleting the report. The tests keep false-positive guards. A planted bad input must fail, and a clean input must pass. Checked on 2026-12-30. Use the false positive issue form. More: [10-testing-and-evidence.html](documents/rachnasutra/10-testing-and-evidence.md).

</details>

<details>
<summary>Does it work on Windows and Linux?</summary>

Yes. Blocking CI runs on Windows and Linux. The command line tool is tested on both. macOS is not tested, because the owner uses Windows and those CI jobs are not run. If you use a Mac, the tool may work, but this project does not claim a macOS result. The support matrix says the same thing in one place. Checked on 2026-12-30. macOS is listed as not tested. More: [26-support-matrix.html](documents/rachnasutra/26-support-matrix.md).

</details>

<details>
<summary>How do I report a bug?</summary>

Open a GitHub issue and use the bug form. Include the command you ran, the exit code, and a small file that shows the problem. Do not paste secrets or private customer code. For a rule that fired on good code, use the false positive form instead. Security problems go to the security policy, not to a public issue. Checked on 2026-12-30. Issue forms are in the repository. More: [28-community.html](documents/rachnasutra/28-community.md).

</details>

<details>
<summary>Where are the benchmarks?</summary>

The benchmark page shows the measured scores, the date, the commit and the cases that were not measured. The comparison page shows RachnaSutra next to axe-core, Lighthouse and Pa11y on the same cases. Both pages are generated from data files in the repository. If a table and a data file disagree, the docs build fails. Checked on 2026-12-30. Sources are bench/results.json and bench/comparison.json. More: [16-validation-and-benchmarks.html](documents/rachnasutra/16-validation-and-benchmarks.md).

</details>

<details>
<summary>Does the docs site track me?</summary>

No. The docs site has no analytics, no cookies and no third-party scripts. Your theme choice stays in your own browser. GitHub Pages, which hosts the site, keeps its own access logs. The command line tool still sends nothing during a static audit. You can read the privacy page for what each part reads, writes and sends. Checked on 2026-12-30. See PRIVACY.md. More: [08-security-and-privacy.html](documents/rachnasutra/08-security-and-privacy.md).

</details>

<details>
<summary>Does it work in Visual Studio Code?</summary>

Yes. The Visual Studio Code extension uses the same static engine as the command line. It underlines findings in the open file, offers the safe automatic fixes, and links each rule to the docs page. Continuous integration builds an install package. The Marketplace listing is not published yet. A scan makes no network call. Checked on 2026-12-30. See the Visual Studio Code folder in the repository. More: [11-deployment-and-ci.html](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>Can I run it with pre-commit?</summary>

Yes. Add the README recipe to your pre-commit config. The hook checks the same file types as the command line and passes those file names to the CLI. A high finding fails the commit. The scan makes no network call. Continuous integration runs try-repo on a planted bad file and a clean file. Checked on 2026-12-30. See the deployment page. More: [11-deployment-and-ci.html](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>How do I turn on the design-quality rules?</summary>

Add extends design-quality to the config, or pass --preset design-quality. The seven rules stay off by default, so a normal audit does not change. Each finding is low severity and needs a review. They fail a gate only when you raise the fail level to low. Checked on 2026-12-30. See the rules reference. More: [06-audit-rules-reference.html](documents/rachnasutra/06-audit-rules-reference.md).

</details>

<!-- faq:end -->

## Legal and disclaimers

- Licensed under [Apache-2.0](LICENSE): free for commercial use, with attribution via [NOTICE](NOTICE). Provided "as is", without warranty.
- Reports are review aids. They are **not** a WCAG, ADA, Section 508, EN 301 549 or European Accessibility Act conformance statement, a VPAT, or legal advice.
- Independent project, not affiliated with or endorsed by W3C, Deque, Anthropic, OpenAI, Google, GitHub, Cursor or any IDE vendor. Product names are used only to describe compatibility. No trademark clearance has been performed.
- Details: [Legal and compliance](documents/rachnasutra/09-legal-and-compliance.md).

## Cite this project

See [CITATION.cff](CITATION.cff), or use GitHub's "Cite this repository".

## Honest limits

- Static analysis reads source text. It does not render pages, run scripts, or measure Core Web Vitals.
- Automated findings are review aids, **not** a WCAG conformance statement. Manual testing with keyboard and screen readers is still required.
- No numeric quality score is produced, because most categories are only partly covered. Coverage is shown instead.
- CSS frameworks, CSS-in-JS and runtime-injected markup are only partly visible.

### Known gaps

<!-- gen:gaps -->
| Missing | Why | Workaround | Planned | Source | Issue |
|---|---|---|---|---|---|
| Static analysis does not render pages, run scripts or measure Core Web Vitals. | The default audit reads source text so it stays fast, offline and repeatable. | Run `rachnasutra audit --mode browser` with Playwright installed. | no | `README.md` | [#94](https://github.com/shahvatsalofficial/rachnasutra/issues/94) |
| Findings are not a WCAG conformance statement. | Automated checks cover only part of WCAG. | Test with a keyboard and a screen reader, and use `rachnasutra acr` for a draft report. | no | `README.md` | [#95](https://github.com/shahvatsalofficial/rachnasutra/issues/95) |
| There is no numeric quality score. | Most categories are only partly covered, so a score would mislead. | Read the coverage table in each report. | no | `README.md` | [#96](https://github.com/shahvatsalofficial/rachnasutra/issues/96) |
| CSS frameworks, CSS-in-JS and runtime-injected markup are only partly visible. | Values built at runtime are not in the source text. | Use browser mode on the running site. | yes | `README.md` | [#97](https://github.com/shahvatsalofficial/rachnasutra/issues/97) |
| Contrast is measured only for literal colour pairs. | The CSS cascade, gradients and images need a rendered page. | Use browser mode, which runs axe-core contrast checks. | yes | `ROADMAP.md` | [#98](https://github.com/shahvatsalofficial/rachnasutra/issues/98) |
| Host adapters have not been smoke tested in live AI hosts. | Each host needs a manual or recorded live session. | Follow the protocol in documents/rachnasutra/17-host-smoke-tests.md. | yes | `ROADMAP.md` | [#99](https://github.com/shahvatsalofficial/rachnasutra/issues/99) |
| Angular, Solid and Qwik templates use the general scan. | No dedicated rewrite exists for those frameworks yet. | Check the rendered output with browser mode. | yes | `ROADMAP.md` | [#100](https://github.com/shahvatsalofficial/rachnasutra/issues/100) |
| Browser mode needs a separate Playwright install. | The package keeps zero runtime dependencies. | Install Playwright in the project before using browser mode. | no | `docs/status.md` | [#101](https://github.com/shahvatsalofficial/rachnasutra/issues/101) |
| Live MCP use inside an AI host has not been tested. | The handler answers each line and the tools have schemas, but no recorded host session exists yet. | Use the CLI commands directly from an agent. | yes | `docs/status.md` | [#102](https://github.com/shahvatsalofficial/rachnasutra/issues/102) |
| macOS is not tested in CI. | CI runs on Windows and Linux. | Use Windows or Linux, or the Docker image. | no | `docs/status.md` | [#103](https://github.com/shahvatsalofficial/rachnasutra/issues/103) |
<!-- /gen:gaps -->

### Flows

<!-- gen:flows -->
#### How RachnaSutra works

Run an audit, read the report, fix the findings and verify the result.

<img src="https://shahvatsalofficial.github.io/rachnasutra/diagrams/flow-how-it-works.svg" alt="How RachnaSutra works" width="360">

1. Run rachnasutra audit on your project
2. Read source files as text
3. Apply the rules and collect evidence
4. Write Markdown, HTML and JSON reports
5. Fix the findings you accept
6. Run rachnasutra verify --report to confirm

#### What runs offline and what leaves the machine

The audit, reports and skills stay on your machine. Only installing the package and optional browser mode on a remote address use the network.

<img src="https://shahvatsalofficial.github.io/rachnasutra/diagrams/flow-architecture.svg" alt="What runs offline and what leaves the machine" width="360">

1. Install the package from npm: uses the network
2. rachnasutra audit: offline
3. Reports written to disk: offline
4. Agent skills in your project: offline (after step 2)
5. Optional browser mode on local files: 127.0.0.1 (after step 2)
6. Browser mode with --url: opens the address you give

#### Setup and what to do when a step fails

Check the setup, fix usage errors, install skills and run a first audit.

<img src="https://shahvatsalofficial.github.io/rachnasutra/diagrams/flow-setup.svg" alt="Setup and what to do when a step fails" width="360">

1. Run rachnasutra doctor
2. Exit code 0: continue
3. Exit code 2: read the message and fix the flag or config (after step 1)
4. Run rachnasutra init to see a proposed setup (after step 2)
5. Run rachnasutra skills install --dry-run
6. Run rachnasutra audit for the first report
7. Exit code 3 in browser mode: install Playwright

#### CI use and what blocks a merge

The CI command blocks a merge on findings at or above the threshold or when the scan is incomplete.

<img src="https://shahvatsalofficial.github.io/rachnasutra/diagrams/flow-ci-use.svg" alt="CI use and what blocks a merge" width="360">

1. Pull request runs rachnasutra ci
2. Exit code 0: merge can proceed
3. Exit code 1: findings at or above the threshold block the merge (after step 1)
4. Exit code 5: an error or a partial scan blocks the merge (after step 1)
5. Fix the findings or accept old ones with rachnasutra baseline (after step 3)
6. Scope the path or raise the limits (after step 4)

#### Results and exit codes

Each exit code and the next step to take.

<img src="https://shahvatsalofficial.github.io/rachnasutra/diagrams/flow-results.svg" alt="Results and exit codes" width="360">

1. Read the exit code
2. Exit code 0: no blocking findings
3. Exit code 1: open the report and fix findings (after step 1)
4. Exit code 2: correct the command (after step 1)
5. Exit code 3: install the missing tool (after step 1)
6. Exit code 4: read the verify output (after step 1)
7. Exit code 5: rerun with --verbose (after step 1)
<!-- /gen:flows -->

## Privacy and safety

Your source files are never modified; the only files written are the report files (default `./rachnasutra-reports`, skip with `--no-report`) and, when you ask, installed skills. No telemetry, no network, no model calls from the CLI. Symlinks are not followed, writes are path-contained, excerpts are secret-redacted, reports escape HTML. Install records SHA-256 hashes so uninstall never deletes files you edited. See [docs/privacy-and-security.md](docs/privacy-and-security.md) and [SECURITY.md](SECURITY.md).

## Contributing

Add a rule, a skill or a host adapter: [CONTRIBUTING.md](CONTRIBUTING.md). Help: [SUPPORT.md](SUPPORT.md). Who decides: [GOVERNANCE.md](GOVERNANCE.md). Roadmap: [ROADMAP.md](ROADMAP.md). Machine-readable summary for LLMs: [llms.txt](llms.txt).

## Related projects by the same author

ArchSutra AI (architecture) and VigilSutra AI (security) are separate products. RachnaSutra does not require either.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
