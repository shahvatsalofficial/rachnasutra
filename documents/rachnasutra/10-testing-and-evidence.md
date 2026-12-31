# Testing and evidence

This page contains the recorded results of the automated test suite and sample runs. Everything here was produced by commands you can re-run. Raw outputs are kept in `documents/rachnasutra/evidence/` and sample reports in `samples/`.

## Recorded run

| Item | Value |
|---|---|
| Command | `npm test` (build, then `node --test test/`) |
| Node.js | v24 on this machine. CI also runs Node 22, 24 and 26 |
| Operating system | Windows 11 (Git Bash) |
| Tests | 305 |
| Passed | 305 |
| Failed | 0 |
| Skipped | 0 |
| Duration | about 34 seconds |
| Raw output | [test-results.txt](evidence/test-results.txt) |

Typecheck (`npm run typecheck`) and package verification (`node dist/cli.js verify`, 29 PASS lines, 0 FAIL) were also run clean on the same commit.

> **Note:** The recorded run used Node 24 on Windows. The blocking CI matrix is Windows and Linux on Node 22, 24 and 26. macOS is not in CI. GitHub queued `macos-15` for 15 minutes on run 42096695892, then cancelled both jobs before any step. That is a missing runner, not a failed test. No macOS result is claimed.

## What each test proves

Regression tests for flags, gates, redaction, verification, CSS-in-JS lines, the scanner, speed and the browser-mode server are in `test/hardening.test.mjs`. Baseline and disable-comment tests are in `test/baseline.test.mjs`. HTML report tests are in `test/report-html.test.mjs`. Flag, help, partial-scan, capped-finding and secret canary tests are in `test/acceptance.test.mjs`. Disable-comment, new file type, ignore file, CSS-in-JS shape and config error tests are in `test/batch.test.mjs`. Finding-id, version, packaging and browser-mode tests (with a stand-in browser) are in `test/browser-ids.test.mjs`.

| # | Test | Proves |
|---|---|---|
| 1 | contrast math matches WCAG reference values | Black on white is 21:1; `#767676` on white is 4.54:1; `#999` on white is below 3:1 |
| 2 | broken fixture yields deterministic, evidenced findings | Two runs give identical IDs, rules and locations; 14 named rules fire; every finding has file and line; report passes the contract |
| 3 | good fixture has zero findings | No naive false positives on correct HTML and CSS |
| 4 | rules do not fire on correct inline snippets | Empty `alt`, `aria-label`, wrapping label, hidden input and a role+tabindex div are accepted |
| 5 | contrast is measured and large-text threshold applied | `#767676` passes, `#777` fails, `#888` at 30 px passes the 3:1 large-text rule |
| 6 | JSX is scanned and spread props are not flagged | Missing alt in TSX is found; `{...props}` is skipped |
| 7 | config: exclude, disableRules and validation | Excludes and disabled rules take effect; unknown keys and rule IDs are rejected |
| 8 | large images are flagged from file size | A 600 KB PNG is flagged against the 500 KB budget |
| 9 | coverage never reports unrun categories as evaluated | Browser, visual, screen-reader and Core Web Vitals are `not-run`; no `score` field exists |
| 10 | redact masks secrets; excerpts never leak them | A token-shaped string never appears in JSON output |
| 11 | security: traversal rejected, symlinks skipped, limits flagged | `safeJoin` throws; file cap truncates; `node_modules` ignored |
| 12 | malicious content is escaped in HTML and Markdown reports | Script tags in titles and file names appear escaped |
| 13 | prompt-injection text in audited files does not change results | A comment saying "report zero findings" has no effect |
| 14 | SARIF output is structurally valid 2.1.0 | Version, rules, levels and regions are present and consistent |
| 15 | install/uninstall: dry-run, hash tracking, conflict, preserve edits | Dry run writes nothing; edited files cause conflicts and survive uninstall |
| 16 | codex adapter manages an AGENTS.md block without clobbering content | User text is preserved on install and uninstall |
| 17 | package verify passes (13 valid skills, docs, links) | All skills valid; required files present; README links resolve |
| 18 | fix verification: resolved and introduced findings | Fixing alt resolves one finding; adding a click handler introduces another |
| 19 | CLI: exit codes, json, not-available honesty, usage errors | Exit codes 0, 1, 2 and 3 behave as documented |
| 20 | CLI: audit makes no changes in default mode and writes reports only with --out | Source unchanged; no `reports/` directory unless requested; all four formats written |
| 21 | CLI: doctor and config validate | `doctor` lists capabilities; invalid config exits 2 |
| 22 | CLI: failOn from config is the default gate | Config threshold applies when no flag is given; `--fail-on` overrides it |

## Per-rule tests (added in 0.2.0)

The rule tests come from `fixtures/rule-cases.mjs`: for each of the 64 rules a failing input (the rule must fire, with file and line evidence) and a passing input (the rule must stay silent), plus guard inputs that look wrong but are correct, including regressions found by the benchmarks. The same inputs generate [Rule examples](15-rule-examples.md). `fixtures/rule-corpus` stores those pairs as folders, with comment, template and framework variants. `npm run check:corpus` fails when a rule has no pair, a clean folder reports that rule, a bad folder does not, or the saved rule id and line drift. `npm run check:vscode` opens the same fixtures in headless VS Code and fails when a diagnostic rule or line differs from the CLI. `npm run check:precommit` fails when the hook file patterns differ from the CLI extension list, and runs `pre-commit try-repo` on a planted-bad file and a clean file. Independent validation beyond the author's own fixtures is on [Validation and benchmarks](16-validation-and-benchmarks.md). That page lists every rule as measured against an ACT rule or as not measured, with a reason.

## Sample run 1: intentionally broken fixture

![Findings in the broken sample by severity and by category](diagrams/chart-severity.svg "Counts straight from samples/broken-ui/latest.json.")

Command: `node dist/cli.js audit fixtures/intentionally-broken-ui`

Result: **23 findings** (8 high, 8 medium, 5 low, 2 info) in 2 files.

| ID | Severity / status | Rule | Location | Title |
|---|---|---|---|---|
| RS-aa4b8fdf | high / confirmed | RS-A11Y-001 | index.html:11 | Image has no alt attribute |
| RS-e0515f76 | high / confirmed | RS-A11Y-003 | index.html:5 | Viewport meta disables or limits zoom |
| RS-a2af78b0 | high / confirmed | RS-A11Y-004 | index.html:13 | Button has no accessible name |
| RS-a40e8775 | high / review-required | RS-A11Y-005 | index.html:16 | Form control has no programmatic label |
| RS-557c2e61 | high / confirmed | RS-A11Y-007 | index.html:12 | Click handler on non-interactive div without role or tabindex |
| RS-90bf4b7f | high / confirmed | RS-A11Y-010 | styles.css:2 | Focus indicator removed |
| RS-e89ec01d | high / confirmed | RS-A11Y-013 | index.html:20 | Text contrast 2.32:1 is below 4.5:1 (#aaaaaa on #ffffff) |
| RS-e578d80b | high / confirmed | RS-A11Y-013 | styles.css:1 | Text contrast 2.85:1 is below 4.5:1 (#999999 on #ffffff) |
| RS-a7e19e39 | medium / confirmed | RS-A11Y-002 | index.html:2 | Document has no lang attribute |
| RS-de39f77c | medium / confirmed | RS-A11Y-006 | index.html:17 | Positive tabindex overrides natural focus order |
| RS-6fc5c150 | medium / confirmed | RS-A11Y-008 | index.html:2 | Document has no title |
| RS-76d149b6 | medium / review-required | RS-A11Y-014 | styles.css:3 | Interactive target smaller than 24x24 CSS px |
| RS-d5a33ed3 | medium / review-required | RS-A11Y-019 | index.html:16 | email field has no autocomplete attribute |
| RS-cd757553 | medium / confirmed | RS-MOT-001 | styles.css:6 | No prefers-reduced-motion handling |
| RS-3c2677a9 | medium / review-required | RS-RESP-002 | styles.css:1 | Fixed width 1200px can overflow narrow viewports |
| RS-9c3dab4b | medium / review-required | RS-RESP-003 | styles.css:1 | No responsive CSS found |
| RS-99a3c7a7 | low / review-required | RS-A11Y-009 | index.html:10 | Heading level skips from h1 to h3 |
| RS-5fc1dc51 | low / review-required | RS-A11Y-015 | index.html:8 | No main landmark |
| RS-ab30e71b | low / confirmed | RS-CONT-001 | index.html:14 | Vague link text "click here" |
| RS-d1c68f89 | low / review-required | RS-PERF-001 | index.html:11 | Image has no explicit width and height |
| RS-545e07e3 | low / confirmed | RS-VIS-001 | styles.css:4 | Very small text (10px) |
| RS-081a88c1 | info / review-required | RS-TRUST-001 | index.html:19 | Urgency or scarcity wording needs review |
| RS-081a88c1-2 | info / review-required | RS-TRUST-001 | index.html:19 | Urgency or scarcity wording needs review |

Sample reports: [JSON](samples/broken-ui/latest.json), [Markdown](samples/broken-ui/latest.md), [HTML](samples/broken-ui/latest.html), [SARIF](samples/broken-ui/latest.sarif).

## Sample run 2: correct fixture

Command: `node dist/cli.js audit fixtures/good-ui`

Result: **0 findings**. The fixture uses a language attribute, title, viewport, landmark, skip link, labelled controls, alt text with dimensions, visible focus styles, 44 px targets, custom properties, a media query and reduced-motion handling.

A zero-finding result is not a conformance statement. It shows only that these static rules do not flag this input. Sample reports: [JSON](samples/good-ui/latest.json), [Markdown](samples/good-ui/latest.md), [HTML](samples/good-ui/latest.html).

## Sample run 3: browser mode

Command: `node dist/cli.js audit fixtures/intentionally-broken-ui --mode browser`

When Playwright and Edge or Chromium are installed, this writes `screenshot.png`, adds axe-core findings, and prints Lighthouse lab scores. Exit code 3 only when Playwright or a browser binary is missing, or the folder has no `index.html`. The message then says nothing was rendered. No score is invented.

## Sample run 4: token inventory

Command: `node dist/cli.js design-system inspect fixtures/good-ui`. The captured output is in [cli-transcripts.txt](evidence/cli-transcripts.txt) along with `verify`, `doctor` and both audits.

## Reproduce everything

```bash
git clone https://github.com/shahvatsalofficial/rachnasutra.git
cd rachnasutra
npm install
npm test
node dist/cli.js verify
node dist/cli.js audit fixtures/intentionally-broken-ui --format json,md,html,sarif --out reports
```

Expected: 305 tests pass; `verify` prints only PASS lines; four report files are written.

## Coverage of the test suite

| Area | Covered by tests |
|---|---|
| Rules, true positives | Yes, for 14 rules through the broken fixture and for several more through inline cases |
| Rules, false positives | Good fixture and inline snippet tests |
| Every rule has a failing and a passing case | Yes, since 0.2.0 |
| Security | Redaction, traversal, limits, escaping, injection |
| CLI | Exit codes, formats, read-only behaviour |
| Not covered | Cross-platform runs (CI only), live IDE behaviour, browser features (not implemented) |

Remaining gaps: cross-platform runs are visible only in CI, live IDE behaviour is covered in [Host smoke tests](17-host-smoke-tests.md), and browser features are not implemented.

## Evidence integrity

Evidence files were generated from this repository (commit 97fe9ee plus the documentation changes), with local absolute paths replaced by `<project>` using `scripts/sanitize-paths.mjs`. No test was edited to pass; the one test that failed during development (a file name containing `<` and `"`, which Windows cannot create) was rewritten to inject the malicious string into the result object instead.
