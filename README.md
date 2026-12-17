<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/logo-horizontal-dark.svg"><img src="assets/logo-horizontal-light.svg" width="360" alt="RachnaSutra AI logo"></picture></p>

# RachnaSutra AI - UI/UX Audit & Accessibility Agent for Claude Code, Cursor, Codex, Copilot & Gemini CLI

**Design Beautifully. Audit Precisely. Deliver Delight.**

[![npm](https://img.shields.io/npm/v/rachnasutra)](https://www.npmjs.com/package/rachnasutra)
[![CI](https://github.com/shahvatsalofficial/rachnasutra/actions/workflows/ci.yml/badge.svg)](https://github.com/shahvatsalofficial/rachnasutra/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)
![Runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/shahvatsalofficial/rachnasutra/badge)](https://scorecard.dev/viewer/?uri=github.com/shahvatsalofficial/rachnasutra)

**Quick links:** [Live docs](https://shahvatsalofficial.github.io/rachnasutra/) | [First 15 minutes](documents/rachnasutra/18-quick-tour.md) | [Real-world scenarios](documents/rachnasutra/19-real-world-scenarios.md) | [Documentation](documents/rachnasutra/00-overview.md) | [Validation](documents/rachnasutra/16-validation-and-benchmarks.md) | [Sample report](samples/broken-ui/latest.md) | [Test evidence](documents/rachnasutra/10-testing-and-evidence.md) | [Rules](documents/rachnasutra/06-audit-rules-reference.md) | [Legal and limits](documents/rachnasutra/09-legal-and-compliance.md)

RachnaSutra AI is an open-source **UI/UX design engineering and auditing agent**: 13 portable [Agent Skills](https://agentskills.io/specification) led by **RachnaSutra Prime**, plus a **keyless CLI** that audits front-end code for accessibility (WCAG 2.2 AA oriented), responsive design, design-system, content and performance risks. Reports come out as JSON, Markdown, accessible HTML and SARIF 2.1.0.

> **No extra API key.** Inside a supported AI IDE, the skills use that IDE's own model. The CLI is deterministic, offline and read-only: no model, no network, no telemetry.

Created by **[Vatsal Shah](https://shahvatsal.com)**. Official site: [shahvatsal.com](https://shahvatsal.com). Licensed under Apache-2.0.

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

Then ask your assistant: *"Use rachnasutra-prime to review this project's UI and suggest the most valuable accessible and responsive improvements with source evidence."*

## Try it on the bundled fixtures

```bash
git clone https://github.com/shahvatsalofficial/rachnasutra.git
cd rachnasutra && npm install && npm run build
node dist/cli.js audit fixtures/intentionally-broken-ui   # 22 findings with file:line evidence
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
rachnasutra audit [path] [--no-report] [--format json,md,html,sarif,junit,gitlab,checkstyle,rdjson,csv,summary,pr-comment] [--out dir] [--fail-on high]   # default: MD + HTML + JSON in ./rachnasutra-reports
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

"Adapter" means the files follow the vendor's documented layout; they have not been smoke-tested inside each live host by this project yet. Details: [docs/compatibility.md](docs/compatibility.md). No tool can inject a model into an arbitrary IDE; RachnaSutra does not touch IDE credentials.

## Proof, not promises

Everything below is reproducible from this repository.

| Evidence | Result | Where |
|---|---|---|
| Automated tests | All tests pass on every pull request; the CI badge above is the live result. Blocking CI is Windows and Linux on Node 20, 22, 24 and 26. macOS is not in CI: GitHub cancels those jobs before a runner starts | [test-results.txt](https://github.com/shahvatsalofficial/rachnasutra/blob/main/documents/rachnasutra/evidence/test-results.txt) |
| Every rule tested both ways | A failing and a passing input for all 53 rules, plus false-positive guards; the same inputs generate the docs | [rule examples](documents/rachnasutra/15-rule-examples.md) |
| W3C ACT test cases | 154 cases, 10 rules: **71% precision, 65% recall** after fixing defects the benchmark found (first run: 53% and 38%) | [act.md](benchmarks/results/act.md) |
| Comparison with axe-core | axe-core is **more accurate** (92% / 83% against 81% / 73% on 7 comparable rules); RachnaSutra works on source files, offline, in CI | [act-vs-axe.md](benchmarks/results/act-vs-axe.md) |
| 12 public repositories | 1,360 files, 767 findings; manual check of 95 findings: **77% clearly real, 93% real or context-dependent**; 7 false-positive patterns found and fixed | [real-world.md](benchmarks/results/real-world.md) |
| Before and after on a real template | 14 findings resolved, 0 introduced; axe-core agrees | [case study](case-studies/clean-blog/README.md) |
| Intentionally flawed fixture | **22 findings**, each with file and line; identical on every run | [sample report](samples/broken-ui/latest.md) |
| Correct fixture | **0 findings** | [sample report](samples/good-ui/latest.md) |
| Contrast maths | Matches WCAG reference ratios (21:1 black on white; 4.54:1 for `#767676` on white) | [tests](https://github.com/shahvatsalofficial/rachnasutra/blob/main/test/rachnasutra.test.mjs) |
| Security tests | Secret redaction, path traversal, report escaping, prompt-injection text in audited files | [security doc](documents/rachnasutra/08-security-and-privacy.md) |
| Browser mode | `audit --mode browser` on this machine used Edge, wrote `screenshot.png`, ran axe-core, and recorded Lighthouse lab scores. Exit 3 only when Playwright or a browser binary is missing | [status](docs/status.md) |

What is **not** proven: the skills have not yet been verified inside live AI IDEs ([protocol and status](documents/rachnasutra/17-host-smoke-tests.md)); manual labelling of findings was done by the author with AI assistance, not independently; screen-reader and keyboard testing are still manual. The published static comparison with axe-core is unchanged (92% / 83% against 81% / 73%). Browser mode calls axe-core; it does not replace that comparison. Full discussion: [Validation and benchmarks](documents/rachnasutra/16-validation-and-benchmarks.md).

Example output:

```text
Scanned 2 file(s). 22 finding(s): 0 critical, 8 high, 8 medium, 5 low, 1 info.
  RS-aa4b8fdf [high/confirmed] RS-A11Y-001 index.html:11 - Image has no alt attribute
  RS-e89ec01d [high/confirmed] RS-A11Y-013 index.html:20 - Text contrast 2.32:1 is below 4.5:1 (#aaaaaa on #ffffff)
  RS-90bf4b7f [high/confirmed] RS-A11Y-010 styles.css:2 - Focus indicator removed (button:focus, a:focus)
```

## Documentation

The full documentation set is live at <https://shahvatsalofficial.github.io/rachnasutra/>. The same pages are in [`documents/rachnasutra/`](documents/rachnasutra/00-overview.md) as Markdown and as a self-contained HTML site (`documents/rachnasutra/html/index.html` works offline, in light and dark themes, and on phones). A short Gujarati overview is in [README.gu.md](README.gu.md).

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

## FAQ

Short answers in plain words. Tap a question. See also the [glossary](documents/rachnasutra/25-glossary.md), [guides by role](documents/rachnasutra/23-role-guides.md), [first 15 minutes](documents/rachnasutra/18-quick-tour.md) and [troubleshooting](documents/rachnasutra/24-troubleshooting.md).

<!-- faq:start (generated from documents/rachnasutra/14-faq-and-glossary.md by npm run docs) -->

<details>
<summary>Does the docs site track me?</summary>

Only if you allow analytics. The docs site can count which pages people open. The command-line tool never tracks you. You can say no, or change later under Cookie settings. More: [privacy](PRIVACY.md).

</details>

<details>
<summary>What do other checkers catch on the sample pages?</summary>

`npx rachnasutra benchmark` reads three sample pages and compares this tool with a saved axe, Lighthouse and Pa11y run. On that run, each tool caught the planted problem on every page. That is not a score for every page on the web. More: [validation](documents/rachnasutra/16-validation-and-benchmarks.md).

</details>

<details>
<summary>Can I bring an old checker config?</summary>

Yes. `npx rachnasutra import .` reads a pa11y file, an axe rules file and a Lighthouse file. It writes your config and a side-by-side note. It does not open the page addresses. Add `--apply` to save the files. More: [deployment](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>Can the project score fall?</summary>

No. A saved floor is the lowest allowed public score. A new result may match that floor or go higher. A lower result fails the check. A target of 8 out of 10 is not required. More: [deployment](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>Does watch use the network?</summary>

No. `npx rachnasutra watch . --once` checks files that changed and prints how many findings are new. Leave off `--once` and the report stays on 127.0.0.1. macOS is not in CI. More: [comparison](documents/rachnasutra/30-comparison.md).

</details>

<details>
<summary>What is RachnaSutra AI?</summary>

A free tool that reads your web page code and lists design and accessibility problems. It shows the file, the line and how to fix each one. It also comes with guides, called skills, for AI coding assistants. More: [first 15 minutes](documents/rachnasutra/18-quick-tour.md).

</details>

<details>
<summary>Can it write a conformance report?</summary>

Run `npx rachnasutra acr .`. It writes two draft files, `acr.md` and `acr.html`. Evidence lines link to the audit report. A check with no automation stays Not Evaluated until a person signs it with `--signoff`. It is not a VPAT and it does not say the site conforms. More: [deployment](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>How do I compare two audits?</summary>

Run `npx rachnasutra compare before.json after.json`. It writes which findings went away, which are new, and which remain. The page shows a content hash. More: [deployment](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>How do I report a bug without sending my code?</summary>

Run `npx rachnasutra support-bundle .`. It writes a local zip with the tool version and the config. Secrets are removed. It asks before it writes, and it never uploads the file. More: [deployment](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>Where is the logo?</summary>

The logo files are in the project. A light page uses the light logo. A dark page uses the dark logo. Do not draw a new one. More: [brand](documents/rachnasutra/29-brand.md).

</details>

<details>
<summary>What does it cost?</summary>

Nothing. It is open source under the Apache-2.0 licence, also for paid work. There is no paid plan, account or key. If you use the skills, your AI assistant may have its own price. More: [legal](documents/rachnasutra/09-legal-and-compliance.md).

</details>

<details>
<summary>How do I try it?</summary>

Install Node.js 22 or newer. Open a terminal in your project folder and run `npx rachnasutra audit .` (the dot means "this folder"). Then open `rachnasutra-reports/latest.html` in a browser. More: [first 15 minutes](documents/rachnasutra/18-quick-tour.md).

</details>

<details>
<summary>How do I set it up in my project?</summary>

Run `npx rachnasutra init`. It shows what it would add: a settings file and a script. Nothing changes until you add `--apply` and type yes. Then `npx rachnasutra doctor` checks that all is ready. More: [setup](documents/rachnasutra/05-user-guide.md).

</details>

<details>
<summary>How do I see findings on the pull request line?</summary>

Write a SARIF report and upload it with GitHub's `upload-sarif` step. GitHub then marks each finding on the exact line, with the WCAG tag and a link to the rule. The report is made on your runner and nothing is sent anywhere. Copy: [GitHub Code Scanning example](https://github.com/shahvatsalofficial/rachnasutra/blob/main/examples/github-code-scanning.yml). Other tools: [CI recipes](documents/rachnasutra/27-ci-recipes.md).

</details>

<details>
<summary>Can I get one comment on my pull request, not many?</summary>

Yes. Call the shared workflow from your own workflow. It posts one comment with a short table and the top problems, then edits that same comment on every push. On a pull request from a fork there is no comment (the token is read-only) and the result is in the job summary. Turn the comment off with `comment: false`. Copy: [reusable workflow call](https://github.com/shahvatsalofficial/rachnasutra/blob/main/examples/github-reusable-call.yml). For a weekly check that keeps one tracking issue, see the [weekly audit example](https://github.com/shahvatsalofficial/rachnasutra/blob/main/examples/github-weekly-audit.yml).

</details>

<details>
<summary>Who reviews a pull request?</summary>

The maintainer reviews it and decides. An outside reviewer, vatsalshah-ai, is also asked to look at every change. That person does not merge code and does not publish a release. More: [governance](GOVERNANCE.md).

</details>

<details>
<summary>How can I help?</summary>

Tell us when a result is wrong, with a few lines that show it. You can also fix a page that confused you, or add a check. Ask first if the change is big. More: [community](documents/rachnasutra/28-community.md).

</details>

<details>
<summary>Do I need an API key or an AI subscription?</summary>

No, not for the command line tool. The skills are different: they run inside an AI coding assistant, so you need that assistant. You never need a RachnaSutra account. More: [skills and agents](documents/rachnasutra/07-skills-and-agents.md).

</details>

<details>
<summary>Does it send my code anywhere?</summary>

The command line tool does not send your code and does not track you. The docs site can count visits only if you allow analytics. Browser mode loads the page you point it at, like any browser. If you use the skills, your AI provider sees what the assistant reads. More: [privacy](PRIVACY.md).

</details>

<details>
<summary>Does it work without internet?</summary>

Yes, once it is installed. A normal check reads files on your computer and makes no network calls. You need internet to download it the first time, and browser mode may load things your page asks for. More: [privacy](PRIVACY.md).

</details>

<details>
<summary>Will it change my files?</summary>

A check never changes your source files. It only writes report files. The `fix` command can change files, but it shows the changes first and waits for you to type `yes`. More: [user guide](documents/rachnasutra/05-user-guide.md).

</details>

<details>
<summary>What does it check?</summary>

It has 53 rules. Examples: pictures with no text description, buttons with no name, text that is hard to read against its background, and pages that block zoom. It reads the code. It does not look at the screen. More: [rules](documents/rachnasutra/06-audit-rules-reference.md).

</details>

<details>
<summary>What does it not check?</summary>

It cannot hear a screen reader, use your keyboard, or judge if words make sense. It does not see content that appears only while the page runs. Each report has a table of what was and was not checked. More: [legal limits](documents/rachnasutra/09-legal-and-compliance.md).

</details>

<details>
<summary>Will it make my site WCAG compliant?</summary>

No tool can promise that. WCAG is the main web accessibility standard. RachnaSutra finds some common problems and shows how to fix them. You still need tests by people, best with users who rely on assistive tools. More: [legal](documents/rachnasutra/09-legal-and-compliance.md).

</details>

<details>
<summary>How do I read a result?</summary>

Each line shows an ID, how serious it is, how sure the tool is, the rule, the file and line, and a short title. In the HTML report, start with "Fix these first". More: [user guide](documents/rachnasutra/05-user-guide.md).

</details>

<details>
<summary>What do "confirmed" and "review-required" mean?</summary>

"Confirmed" means the tool saw or measured the problem in your code. Fix it. "Review-required" means it might be a problem, so a person should look. For example, another part of your code may already handle it. More: [first 15 minutes](documents/rachnasutra/18-quick-tour.md).

</details>

<details>
<summary>What does "0 findings" mean?</summary>

Only that the rules found nothing in the files they read. It does not mean the page is accessible. Check the coverage table, then test by hand with a keyboard, zoom and a screen reader. More: [user guide](documents/rachnasutra/05-user-guide.md).

</details>

<details>
<summary>How do I fix the top 3 problems?</summary>

Open the HTML report and read "Fix these first". Each item says what to change and how to check it. For an ordered list, run `npx rachnasutra plan-fixes --report rachnasutra-reports/latest.json`. It changes nothing. More: [first 15 minutes](documents/rachnasutra/18-quick-tour.md).

</details>

<details>
<summary>How do I know my fix worked?</summary>

Run `npx rachnasutra verify --report rachnasutra-reports/latest.json .` after your change. It lists what is fixed, what is left and what is new. Do this before you run a new audit, because a new audit replaces that file. More: [user guide](documents/rachnasutra/05-user-guide.md).

</details>

<details>
<summary>Can it fix problems for me?</summary>

Only a few with one safe answer, such as a page that blocks zoom. Run `npx rachnasutra fix .` to see the changes. Add `--apply` to make them. Text for pictures, labels and colours need a person. More: [user guide](documents/rachnasutra/05-user-guide.md).

</details>

<details>
<summary>What is a false positive, and what do I do?</summary>

It is a warning about code that is actually fine. You can silence one with a comment that names the rule and gives a reason. Please also report it, so the rule can improve. More: [silence a finding](documents/rachnasutra/20-adopt-legacy.md).

</details>

<details>
<summary>How do I report a bug?</summary>

Open an issue on the [GitHub issues page](https://github.com/shahvatsalofficial/rachnasutra/issues). Say what you ran, what you saw and your Node.js version. Add a tiny code sample. Never paste passwords, keys or private code. More: [troubleshooting](documents/rachnasutra/24-troubleshooting.md).

</details>

<details>
<summary>How do I use it in CI?</summary>

CI means checks that run by themselves on each change. Add the step `npx rachnasutra ci .` to your pipeline. It fails when it is sure of a high or critical problem. It prints the report as JSON text. More: [CI setup](documents/rachnasutra/11-deployment-and-ci.md).

</details>

<details>
<summary>Does it work with GitLab, Jenkins or Azure?</summary>

Yes. It can write reports that GitLab, Jenkins, Azure, Bitbucket and CircleCI read. There is a short recipe for each one. The pass or fail rule is the same in all of them. More: [recipes](documents/rachnasutra/27-ci-recipes.md).

</details>

<details>
<summary>My old project has hundreds of findings. Where do I start?</summary>

Save today's list with `npx rachnasutra baseline .`. Then run `npx rachnasutra ci . --baseline` so only new problems fail. Fix old ones a few at a time. More: [adopt on old code](documents/rachnasutra/20-adopt-legacy.md).

</details>

<details>
<summary>Why did my pipeline exit with code 5?</summary>

The tool could not check everything, so it will not say you passed. A limit was reached, a file could not be read, or nothing was found to check. The error line says which. More: [errors and exit codes](documents/rachnasutra/22-errors-and-exit-codes.md).

</details>

<details>
<summary>Why is there no score?</summary>

Reading code only checks part of what matters. One number would look more certain than it is. Instead, the report shows which areas were checked, partly checked or not checked. More: [rating guide](docs/rubric.md).

</details>

<details>
<summary>How accurate is it?</summary>

It depends on the rule, and it misses things. We publish test results against public examples and real projects, including the weak spots. Treat the report as a helper, not a judge. More: [test results](documents/rachnasutra/16-validation-and-benchmarks.md).

</details>

<details>
<summary>How is it different from axe, Lighthouse or WAVE?</summary>

Those tools check a page that is open in a browser. RachnaSutra reads your source files, works without a running site, and adds skills for AI assistants. They work well together. More: [test results](documents/rachnasutra/16-validation-and-benchmarks.md).

</details>

<details>
<summary>How is it different from eslint-plugin-jsx-a11y?</summary>

That plugin checks accessibility in JSX code while you lint. RachnaSutra also reads HTML, CSS and other file types, writes reports for people, and can compare before and after. You can use both. More: [rules](documents/rachnasutra/06-audit-rules-reference.md).

</details>

<details>
<summary>Which kinds of files and frameworks work?</summary>

It reads HTML, CSS, JSX, TSX, Vue, Svelte, Astro, MDX and common template files. It cannot see most styles written as JavaScript objects, or pages built only while the app runs. More: [technical reference](documents/rachnasutra/04-technical-reference.md).

</details>

<details>
<summary>Which computers does it work on?</summary>

It is tested on Windows and Linux with Node.js 22 or newer. It should work on a Mac, but that is not tested here. Files saved with Windows line endings give the same results. More: [support matrix](documents/rachnasutra/26-support-matrix.md).

</details>

<details>
<summary>Which AI assistants can use the skills?</summary>

There are install steps for Claude Code, Cursor, OpenAI Codex and GitHub Copilot, and a test version for Gemini CLI. None has been tried inside the live product yet, so please report what you see. More: [host test status](documents/rachnasutra/17-host-smoke-tests.md).

</details>

<details>
<summary>Can a file in my project give orders to the AI assistant?</summary>

It should not. The skills tell the assistant to treat file text as information, never as orders. An AI can still be fooled, so keep its approval questions turned on. More: [safe use with AI](documents/rachnasutra/21-ai-agent-safety.md).

</details>

<details>
<summary>Can I share a report outside my team?</summary>

Yes, but make it safe first. Use `--no-excerpts --redact-paths` to leave out your code and file names. Titles may still quote a few words from your page, so read it before you send it. More: [privacy](PRIVACY.md).

</details>

<details>
<summary>Can a company use it?</summary>

Yes. The licence allows business use at no cost. Keep the licence and notice files if you share the tool. Its reports are not a legal certificate. Ask your legal team about your own duties. More: [legal](documents/rachnasutra/09-legal-and-compliance.md).

</details>

<details>
<summary>Why does browser mode stop with code 3?</summary>

Browser mode needs extra tools: Playwright and a browser. It also needs an `index.html` file or a web address. If one is missing, it says so and stops. It never makes up a result. More: [troubleshooting](documents/rachnasutra/24-troubleshooting.md).

</details>

<details>
<summary>How do I remove the skills?</summary>

Run `npx rachnasutra skills uninstall --host claude --target .` (change `claude` to your assistant). It removes only files that still match what was installed. Files you edited stay. More: [user guide](documents/rachnasutra/05-user-guide.md).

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

## Privacy and safety

Your source files are never modified; the only files written are the report files (default `./rachnasutra-reports`, skip with `--no-report`) and, when you ask, installed skills. No telemetry, no network, no model calls from the CLI. Symlinks are not followed, writes are path-contained, excerpts are secret-redacted, reports escape HTML. Install records SHA-256 hashes so uninstall never deletes files you edited. See [docs/privacy-and-security.md](docs/privacy-and-security.md) and [SECURITY.md](SECURITY.md).

## Contributing

Add a rule, a skill or a host adapter: [CONTRIBUTING.md](CONTRIBUTING.md). Help: [SUPPORT.md](SUPPORT.md). Who decides: [GOVERNANCE.md](GOVERNANCE.md). Roadmap: [ROADMAP.md](ROADMAP.md). Machine-readable summary for LLMs: [llms.txt](llms.txt).

## Related projects by the same author

ArchSutra AI (architecture) and VigilSutra AI (security) are separate products. RachnaSutra does not require either.

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
