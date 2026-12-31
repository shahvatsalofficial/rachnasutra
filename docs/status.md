# Implementation status

Last updated for 0.22.0. Statuses: **implemented** (code + test), **adapter** (files follow documented layout, not smoke-tested in the live host), **planned** (no code), **not-available** (CLI reports it honestly).

| Area | Status | Notes |
|---|---|---|
| Static audit CLI, 74 rules | implemented | Tests run in CI; failing and passing case per rule in `fixtures/rule-cases.mjs`. `fixtures/rule-corpus` keeps a must-find and must-not-find folder per rule, with comment, template and framework variants, and `npm run check:corpus` locks the rule id and line. Comment text and inert HTML `<template>` content are not scanned. Hidden ancestors are skipped for missing-name rules. Print-only contrast is review-required. A folder scan is whole-project. One or more files, stdin, `--changed` and `--staged` are partial scans. Root and nested `.gitignore` files are honoured; `--no-gitignore` restores the old skip list. Twenty of them shipped in 0.18.0 (RS-A11Y-023 through RS-A11Y-034, RS-DQ-001 through RS-DQ-003, RS-PERF-003, RS-PERF-004, RS-RESP-004, RS-MOT-002, RS-CONT-003). |
| Validation: ACT, axe-core, 12 real repositories, case study | implemented | `npm run bench` measures seen and held-out pinned ACT cases and axe-core into `bench/results.json`; every rule is measured or not measured with a reason. Older runs and the real-world audit are in `benchmarks/`. See `documents/rachnasutra/16-validation-and-benchmarks.md` |
| Live host smoke tests | not done | `documents/rachnasutra/17-host-smoke-tests.md` |
| Measured contrast (literal CSS pairs, inline styles) | implemented | Tailwind `dark:` pairs and same-file SCSS/Less variables are measured. Cascade, gradients, images not resolved. Unresolved values count as not measured |
| JSON / Markdown / HTML / SARIF reports | implemented | HTML escaping tested. Findings carry 1-based `column`, `endLine` and exclusive `endColumn`. SARIF, rdjson and checkstyle include those positions. Fingerprints ignore the column. The HTML report starts with the summary, groups findings by file, and keeps search and copy in the same offline file. |
| Docs site landmarks | implemented | Each table region is named from the nearest heading and the column titles. `npm run check:landmarks` runs axe on every built HTML page in light and dark at 390 and 1440 px, including `landmark-unique`. |
| SARIF rule tags (WCAG) and help links | implemented | checked against the SARIF 2.1.0 schema; live Code Scanning display not tested here |
| `pr-comment` format and shared workflow (one pull request comment) | implemented | format and workflow structure tested; the live comment on a real pull request is not yet seen |
| JUnit, GitLab Code Quality, Checkstyle, rdjson, CSV and summary formats | implemented | tested for shape and escaping; pipelines on those services are not run |
| `init` project setup and `doctor` checks | implemented | writes only with `--apply` after a yes; the pipeline step is GitHub Actions only |
| Report schema + validation | implemented | `schemas/report.schema.json`, `validateReport` |
| Token inventory (`design-system inspect`) | implemented | literal CSS values only |
| Fix planning, baseline verification | implemented | fingerprint-based comparison. Finding ids come from fingerprints and stay the same between runs |
| `fix --suggest` and `fix --apply` | implemented | five rules with one safe fix; `--apply` asks first |
| Baseline gate, disable comments with reasons | implemented | `.rachnasutra/baseline.json`; a reason is required |
| Error codes, `--quiet`, `completion` | implemented | `RS-E###` on every error; bash, zsh, fish and PowerShell scripts. No colour or cursor codes are ever printed |
| Privacy and hostile-file limits | implemented | no network in static mode (tested); per-file time limit; size and total limits; partial scans never pass a gate |
| CodeQL, dependency review, audit, zizmor, actionlint, coverage floor | implemented | `.github/workflows/ci.yml`; `ci-gate` needs every pull request job and is the one required check |
| Dependabot npm auto-merge | implemented | Off until `AUTOMERGE_ENABLED` is `true`. Safe npm bumps merge after `ci-gate`; Actions, Docker and major updates are merged by hand. |
| 13 Agent Skills | implemented | structure validated by `verify` |
| Claude Code plugin | implemented | `.claude-plugin/plugin.json` and `marketplace.json` list the skills and the MCP server. `npm run check:plugin` validates the pinned schemas. Live Claude CLI install runs when that CLI is present |
| Design-quality preset | implemented | Opt-in `design-quality` rules RS-DQ-004 through RS-DQ-010. Off by default. Findings are low and review-required. |
| pre-commit framework | implemented | `.pre-commit-hooks.yaml` passes file names to the CLI. Hook patterns equal the CLI extension list. CI runs `pre-commit try-repo` with pin 4.0.1 against a temp hook repo that includes the built CLI |
| Install / uninstall adapters | implemented | hash-tracked, backup on conflict |
| Claude Code, Cursor, Codex, Copilot hosts | adapter | not smoke-tested in live hosts |
| Gemini CLI host | experimental | path unconfirmed |
| VS Code extension | implemented | Same CLI engine, all static rules, Vue/Svelte/Astro. `npm run check:vscode` matches rule and line. `.vsix` packed in CI under 2,000,000 bytes. Marketplace and Open VSX publish are not done |
| Windsurf, Kiro, VS Code-specific adapters | planned | use generic Agent Skills copy |
| Browser audit (Playwright), axe-core, Lighthouse | implemented when Playwright is installed | `audit --mode browser` launches Edge or Chromium, writes `screenshot.png`, runs axe-core, and tries Lighthouse. Exit 3 only when the browser cannot start |
| Screenshot capture, visual baseline/compare | implemented when Playwright is installed | `visual compare` is a pixel diff with `--tolerance` and writes `diff.png`. `--mask` paints selectors flat before the shot. Not a byte compare |
| `browser-check` | implemented when Playwright is installed | Tab order, keyboard-trap stall, 640px and 320px reflow (200% and 400% of 1280px), reduced motion, forced colors, dark, targets under 24px, one crop |
| Framework templates | partial | Vue, Svelte, and Astro templates are rewritten before the rules. Vue `@click` / `v-on:click` and Angular `(click)` count as click handlers. Style blocks in Vue, Svelte and Astro are scanned. Bindings are not executed. See `src/frameworks.ts` |
| `history` over saved JSON reports | implemented | Counts, per-rule table, `badge.json`, one-page summary. `--budget` gates high findings. Not a screenshot diff |
| `compare` of two JSON reports | implemented | Resolved, new, remaining. Content hash. `--pdf` needs Playwright |
| `support-bundle` and `repro` | implemented | Local zip, redacted config, short file slice. Nothing is uploaded |
| `owners` export | implemented | CODEOWNERS grouping. Markdown, CSV and a GitHub issue list on disk |
| Node API and `migrate` | implemented | `audit`, `planFixes`, `verify`. Config schema pointer |
| `import` of pa11y, axe and Lighthouse JSON | implemented | Local JSON only. Script configs are not run. Addresses are not opened. Known rule ids map to RS rules. Other ids stay in the note. |
| Tool comparison | implemented | `npm run compare` measures axe-core, Lighthouse and Pa11y on shared ACT cases into `bench/comparison.json`. Hosted and design tools are listed only |
| Planted benchmark corpus | implemented | Three local pages. 2026-12-14 live run: RachnaSutra, axe-core 4.10.3, Lighthouse 13.6.0 and Pa11y 9.0.0 each caught all three planted checks. Not the ACT score. |
| `acr` draft report | implemented | `acr.md` and `acr.html`. Supports only after a named sign-off. Not a legal conformance claim |
| Doctor lines for browser and visual | implemented | Printed as NOTE, not OK. Exit code stays 0 |
| `failOn: confirmed-critical` in config | implemented | Means confirmed high or confirmed critical. The name is historical |
| Docs page title | implemented | No longer repeats "RachnaSutra AI Documentation" |
| Docs home gutter | implemented | Home headings, paragraphs and buttons stay at least 16 px from both edges at 320, 390, 768 and 1440 px. The report image is cropped on a narrow screen |
| Dockerfile | implemented | `node:22-bookworm-slim`, CLI entrypoint. Not a browser image. GitHub Actions builds it on Ubuntu |
| Gujarati README | implemented | `README.gu.md`, short. Full docs stay English |
| Tailwind named colours, CSS modules, styled-components | implemented for a fixed palette | `text-gray-400` / `bg-white` and the scales in `src/tw-color.ts`. `dark:` pairs are a second theme. `.module.css` is normal CSS. `styled`, `css`, `keyframes`, `createGlobalStyle` and `injectGlobal` templates are extracted. `css={{...}}` props and flat style objects in markup files are checked for contrast. Other CSS-in-JS is not |
| Report viewer dashboard | partial | self-contained HTML report, plus `history` counts |
| `watch` | implemented | `--once` prints changed files. Without `--once` the report is on 127.0.0.1 only. macOS is not in CI |
| `agents` | implemented | marked block in four files with `--apply`. Live host smoke is not done |
| Server mode | partial | `watch` binds 127.0.0.1. The Dockerfile still runs the CLI and does not stay up as a service |
| Spec folders (`packages/`, `workflows/`, `rules/`, `adapters/`) | deliberately not created | single-package layout until needed; no empty modules |

## Known limits

- Browser mode needs Playwright, which is not installed with the package.
- MCP tools publish a description, input schema and read-only annotations. Paths stay inside `--root`. `plan_fixes` and `tokens` use the CLI functions. `ping` is answered. Live host smoke is not done.
- macOS is not tested in CI.
