# Gaps, flows and use cases

This page shows how RachnaSutra is used, step by step, and what it does not do yet. It is generated from the data files in `data/` and `flows/`.

## Use cases

<!-- gen:scenarios -->
| Who | Problem | Command | Expected result |
|---|---|---|---|
| Front-end developer | Wants to find UI and accessibility problems before review. | `rachnasutra audit fixtures/intentionally-broken-ui --no-report` | A list of findings with file and line. |
| Platform engineer | Wants a pull request to stop on serious findings. | `rachnasutra ci fixtures/intentionally-broken-ui --no-report --fail-on high` | Exit code 1 blocks the merge. |
| Accessibility reviewer | Wants only the accessibility findings. | `rachnasutra accessibility fixtures/intentionally-broken-ui --no-report` | Accessibility findings only. |
| Security or quality lead | Wants findings in GitHub code scanning. | `rachnasutra export fixtures/intentionally-broken-ui --format sarif` | A SARIF 2.1.0 report. |
| New team member | Wants to know what a rule means. | `rachnasutra explain RS-A11Y-001` | An explanation of the rule. |
| Developer using an AI coding tool | Wants to see which agent skills are available. | `rachnasutra skills list` | The list of bundled skills. |
<!-- /gen:scenarios -->

## Flows

<!-- gen:flows -->
### How RachnaSutra works

Run an audit, read the report, fix the findings and verify the result.

![How RachnaSutra works](diagrams/flow-how-it-works.svg "Run an audit, read the report, fix the findings and verify the result.")

1. Run rachnasutra audit on your project
2. Read source files as text
3. Apply the rules and collect evidence
4. Write Markdown, HTML and JSON reports
5. Fix the findings you accept
6. Run rachnasutra verify --report to confirm

### What runs offline and what leaves the machine

The audit, reports and skills stay on your machine. Only installing the package and optional browser mode on a remote address use the network.

![What runs offline and what leaves the machine](diagrams/flow-architecture.svg "The audit, reports and skills stay on your machine. Only installing the package and optional browser mode on a remote address use the network.")

1. Install the package from npm: uses the network
2. rachnasutra audit: offline
3. Reports written to disk: offline
4. Agent skills in your project: offline (after step 2)
5. Optional browser mode on local files: 127.0.0.1 (after step 2)
6. Browser mode with --url: opens the address you give

### Setup and what to do when a step fails

Check the setup, fix usage errors, install skills and run a first audit.

![Setup and what to do when a step fails](diagrams/flow-setup.svg "Check the setup, fix usage errors, install skills and run a first audit.")

1. Run rachnasutra doctor
2. Exit code 0: continue
3. Exit code 2: read the message and fix the flag or config (after step 1)
4. Run rachnasutra init to see a proposed setup (after step 2)
5. Run rachnasutra skills install --dry-run
6. Run rachnasutra audit for the first report
7. Exit code 3 in browser mode: install Playwright

### CI use and what blocks a merge

The CI command blocks a merge on findings at or above the threshold or when the scan is incomplete.

![CI use and what blocks a merge](diagrams/flow-ci-use.svg "The CI command blocks a merge on findings at or above the threshold or when the scan is incomplete.")

1. Pull request runs rachnasutra ci
2. Exit code 0: merge can proceed
3. Exit code 1: findings at or above the threshold block the merge (after step 1)
4. Exit code 5: an error or a partial scan blocks the merge (after step 1)
5. Fix the findings or accept old ones with rachnasutra baseline (after step 3)
6. Scope the path or raise the limits (after step 4)

### Results and exit codes

Each exit code and the next step to take.

![Results and exit codes](diagrams/flow-results.svg "Each exit code and the next step to take.")

1. Read the exit code
2. Exit code 0: no blocking findings
3. Exit code 1: open the report and fix findings (after step 1)
4. Exit code 2: correct the command (after step 1)
5. Exit code 3: install the missing tool (after step 1)
6. Exit code 4: read the verify output (after step 1)
7. Exit code 5: rerun with --verbose (after step 1)
<!-- /gen:flows -->

## Known gaps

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
