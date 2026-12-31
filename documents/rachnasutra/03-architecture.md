# Architecture

RachnaSutra AI is a single TypeScript package with no runtime dependencies. It combines a deterministic analysis engine with a set of Agent Skills. The engine produces evidence; the skills tell an AI assistant how to use that evidence safely. The two layers are independent: the CLI works without any AI, and the skills work (with less evidence) without the CLI.

## Overview

![RachnaSutra AI architecture](diagrams/arch-overview.svg "One engine, several entry points. Counts come from the code.")

<!-- gen:arch-counts -->
| Measure | Value |
|---|---|
| Rules | 74 |
| Modules in `src` | 53 |
| Lines of TypeScript | 9,266 |
| File types read | 25 |
| Output formats | 11 |
| Agent Skills | 13 |
<!-- /gen:arch-counts -->

![Inside one audit run: walk, read, apply rules, filter and dedupe, assign status, render](diagrams/audit-pipeline.svg "The audit pipeline. Same files in, same findings and IDs out.")

![End to end: project, audit, reports, fix, verify, CI gate](diagrams/how-it-works.svg "How the pieces connect from a developer point of view.")

## Design goals

1. **Evidence over opinion.** Every output is traceable to source text or a measurement.
2. **Safe by construction.** A static audit makes no network calls. Browser mode serves files on 127.0.0.1 only. Writes are limited and contained.
3. **Honest about coverage.** The result model has first-class "not run" states.
4. **Portable.** Pure Node.js, no native modules, no shell dependency.
5. **Small and auditable.** No runtime dependencies to vet.

## Modules

Every file in `src` is listed here. The list and line counts are generated from the code.

<!-- gen:arch-modules -->
| Area | File | Lines | Responsibility |
|---|---|---|---|
| Agents | `src/adapters.ts` | 288 | Host specs, install plan, install, uninstall, doctor and detection |
| Agents | `src/agent-rules.ts` | 28 | Marked instruction block for agent rule files |
| Agents | `src/mcp-path.ts` | 32 | Keep MCP tool paths inside the workspace root |
| Agents | `src/mcp-url.ts` | 28 | Browser check of a running local app for the MCP server |
| Agents | `src/mcp.ts` | 115 | JSON-RPC handler for the MCP server on stdin |
| Browser | `src/browser.ts` | 403 | Optional Playwright audit served on 127.0.0.1, with axe-core and Lighthouse |
| Browser | `src/pixel-diff.ts` | 131 | Pixel comparison for visual checks |
| Browser | `src/stories.ts` | 54 | Storybook index reading |
| Browser | `src/watch.ts` | 54 | Watch mode diff and local report page |
| CLI | `src/bundle.ts` | 101 | Support bundle zip with redacted config |
| CLI | `src/cli.ts` | 1247 | Argument parsing, command dispatch, exit codes and output |
| CLI | `src/completion.ts` | 49 | Shell completion scripts |
| CLI | `src/errors.ts` | 20 | Error codes |
| CLI | `src/explain.ts` | 91 | Offline rule explanations |
| CLI | `src/help.ts` | 115 | Per-command help and flag suggestions |
| CLI | `src/import-config.ts` | 354 | Read local Pa11y, axe and Lighthouse JSON |
| CLI | `src/index.ts` | 7 | Public Node API |
| CLI | `src/migrate.ts` | 28 | Add the config schema pointer |
| CLI | `src/scan-scope.ts` | 118 | Resolve a folder, files, stdin, or local git changed and staged paths |
| CLI | `src/setup.ts` | 143 | init and doctor helpers |
| Engine | `src/aria-data.ts` | 93 | Dated WAI-ARIA 1.2 role and attribute lists |
| Engine | `src/audit.ts` | 429 | Load config, walk files, run rules, sort, dedupe, fingerprint and assemble the result |
| Engine | `src/baseline.ts` | 66 | Read and apply the baseline of accepted findings |
| Engine | `src/benchmark.ts` | 116 | Judge the planted benchmark corpus |
| Engine | `src/cache.ts` | 90 | Content-hash cache for changed files |
| Engine | `src/color.ts` | 139 | Colour parsing and WCAG contrast ratio |
| Engine | `src/design-quality.ts` | 176 | Opt-in design-quality rules for the design-quality preset |
| Engine | `src/fix.ts` | 184 | Fix plans and the few safe automatic fixes |
| Engine | `src/frameworks.ts` | 63 | Rewrite Vue, Svelte and Astro templates before the rules run |
| Engine | `src/fsutil.ts` | 200 | Bounded, symlink-safe walk, safe path joins and text reading |
| Engine | `src/gitignore.ts` | 81 | Read root and nested .gitignore files and match paths without calling git |
| Engine | `src/i18n-check.ts` | 193 | Language and right-to-left checks |
| Engine | `src/named-colors.ts` | 28 | CSS named colours |
| Engine | `src/offline.ts` | 18 | Offline guard and path to the bundled handbook |
| Engine | `src/presets.ts` | 95 | Config presets, overrides and plugin loading |
| Engine | `src/privacy.ts` | 30 | Replace file paths with stable placeholders |
| Engine | `src/redact.ts` | 68 | Mask secrets in excerpts and report text |
| Engine | `src/rule-help.ts` | 96 | Plain-language help for every rule |
| Engine | `src/rules-pack.ts` | 478 | Rules added after 0.17.0 |
| Engine | `src/rules.ts` | 1192 | Core rules and the rule catalogue |
| Engine | `src/syntax.ts` | 221 | Source conversions that keep line numbers, including blanked comments |
| Engine | `src/token-compare.ts` | 226 | Compare a design token file with a project |
| Engine | `src/tokens.ts` | 41 | Inventory of literal design values |
| Engine | `src/tw-color.ts` | 36 | Tailwind default palette |
| Engine | `src/types.ts` | 141 | Result model |
| Engine | `src/verify.ts` | 161 | Package integrity checks, report validation and baseline comparison |
| Engine | `src/wcag.ts` | 132 | WCAG 2.2 criteria and coverage mapping |
| Engine | `src/workspaces.ts` | 70 | Detect local monorepo workspaces |
| Reports | `src/acr.ts` | 104 | Draft accessibility conformance report; only a named person can sign off |
| Reports | `src/compare-report.ts` | 99 | Compare two saved audit reports |
| Reports | `src/formats.ts` | 139 | JUnit, GitLab, Checkstyle, rdjson, CSV and other CI formats |
| Reports | `src/owners.ts` | 81 | Group findings by CODEOWNERS |
| Reports | `src/report.ts` | 574 | JSON, Markdown, HTML and SARIF renderers with escaping |
<!-- /gen:arch-modules -->

Agent instructions live in `skills/*/SKILL.md`.

## Data flow

1. **Parse** command-line flags and resolve the target path.
2. **Load config** from `rachnasutra.config.json` if present; reject unknown keys.
3. **Walk** the tree: ignore build and dependency directories, skip symlinks, apply excludes, collect image sizes, cap files, size and time.
4. **Read** markup and style files as text; skip binary content.
5. **Run rules** over documents. Each rule returns raw hits with location and evidence.
6. **Filter** by disabled rules and category (for `accessibility`).
7. **Sort** by severity, rule, file and line; **deduplicate** by fingerprint and line.
8. **Assign** ids from fingerprints (`RS-1a2b3c4d`, then `-2` for an identical second finding) and status from confidence.
9. **Assemble** coverage entries, token inventory and limitations.
10. **Render** the requested formats. With no format flags, `audit` writes Markdown, HTML and JSON to `./rachnasutra-reports`; `--json` or `--format` without `--out` print to stdout; `--no-report` prints only a summary.
11. **Exit** with a code based on `--fail-on`.

## Trust boundaries

![Trust boundaries](diagrams/arch-trust.svg "Where untrusted input enters and what controls it.")

| Boundary | Untrusted side | Control |
|---|---|---|
| Audited files to CLI | File text, names | Treated as data; never executed or evaluated; output escaped |
| CLI to file system | Paths from flags and config | `safeJoin` containment; backups on overwrite |
| Config plugins | Plugin modules | `audit` does not load them. Only a caller that passes `plugins` to `resolveConfig` runs plugin code |
| Browser mode to network | Pages under test | Files are served on 127.0.0.1; Playwright is optional |
| MCP client to CLI | JSON-RPC lines on stdin | No socket is opened; unknown tools are rejected |
| Skills to AI host | Repository text read by the model | Skills instruct treating content as data and asking before actions |
| Reports to viewers | Report content | HTML escaping, one inline script, no remote assets |
| Release to npm | Commits and workflow runs | Only a commit on main that passed `ci-gate` is published |

## Browser mode

`audit --mode browser` uses `src/browser.ts`. It serves the project on 127.0.0.1, opens it with Playwright, saves a screenshot and runs axe-core. Lighthouse runs when it is installed. Playwright is not a runtime dependency. When it or a browser is missing, the command exits with code 3. `browser-check` and `visual compare` build on the same module. See [Browser checks](32-browser-checks.md).

## MCP server

`rachnasutra mcp` reads JSON-RPC lines on stdin and answers on stdout through `src/mcp.ts`. It opens no socket.

<!-- gen:arch-mcp -->
Tools: `audit`, `explain`, `plan_fixes`, `verify`, `tokens`, `audit_url`. Rules available to `audit`: 74.
<!-- /gen:arch-mcp -->

The handler answers each JSON-RPC line as it arrives and exits 0 when stdin closes. A bad line returns error -32700 and the server keeps running. Tool paths stay inside `--root` or the start folder. `plan_fixes` and `tokens` use the same local functions as the CLI. Live use inside an AI host has not been tested.

## GitHub Action

`action/action.yml` and `action/run.mjs` install a pinned `rachnasutra` release into a temporary folder, audit the chosen path and expose `sarif-path` and `exit-code`. Inputs are validated before anything runs. See [GitHub Action](11-deployment-and-ci.md#github-action).

## Release pipeline

![Release pipeline](diagrams/arch-release.svg "From pull request to npm and the docs site.")

Every pull request runs the jobs under `ci-gate`. After a merge, `ci-gate` runs again on `main`. Only then do the release and docs workflows start. npm publishing uses trusted publishing from GitHub Actions. See [How a release happens](11-deployment-and-ci.md#how-a-release-happens).

## Key design decisions

| Decision | Choice | Reason | Trade-off |
|---|---|---|---|
| Analysis method | Regex and light parsing over source | Zero dependencies, fast, deterministic | Cannot resolve the CSS cascade or runtime DOM; heuristics have false positives |
| Confidence model | `high` only for deterministic patterns or measurements | Keeps CI gates trustworthy | Some real issues appear as review-required |
| Scoring | No numeric score | A score would reward partial scans | Less convenient for dashboards |
| Browser mode | Opt-in; exit code 3 when Playwright or a browser is missing | Avoid fake results and keep zero runtime dependencies | Users install Playwright themselves |
| Skill naming | Prefix `rachnasutra-` | Avoid collisions in shared skill folders | Longer names |
| Install tracking | SHA-256 manifest in `.rachnasutra/` | Safe uninstall and drift detection | One extra hidden folder |
| Fingerprints | Hash of rule, file and excerpt | Survive line shifts when comparing baselines | Editing the flagged line changes the fingerprint |
| Dependencies | None at runtime | Smaller supply-chain surface | More code to maintain in-house |
| Single package | No monorepo yet | No empty modules; simpler review | A future split may be needed as the package grows |

## Extension points

| To add | Where | Notes |
|---|---|---|
| A rule | `src/rules.ts` and `RULE_CATALOG` | Needs true and false positive tests and a rubric entry |
| A host | `HOSTS` in `src/adapters.ts` | Cite vendor docs; start as `experimental` |
| A report format | `src/report.ts` and the `emitAudit` function | Keep escaping rules |
| A skill | `skills/<name>/SKILL.md` | Must pass `verify` |
| A browser check | `src/browser.ts` | Opt-in, local only, same finding schema |

## Scalability and limits

The tool scans up to 5,000 files, 512 KB each, within 15 seconds by default. It is single-threaded and processes files sequentially. Truncation is flagged in the report. Larger monorepos should scope the path or use `exclude`.

## Failure behaviour

Unreadable files are skipped. Invalid config stops the run with exit code 2 (via `config validate`) or an error. Unexpected exceptions print a message and exit with code 5; `--verbose` adds a stack trace.

## Compatibility with sibling products

ArchSutra AI (architecture) and VigilSutra AI (security) are separate products by the same author. RachnaSutra shares conventions (evidence model, install manifest approach) but has no dependency on either.
