# Changelog

All notable changes follow [Semantic Versioning](https://semver.org/). Report schema version is tracked separately (`schemaVersion`).

## Unreleased

## 0.22.0

What changed for me: a coding agent can check my running app, and three new rules cover user display preferences.

- New MCP tool `audit_url` renders a running local app and checks it with axe-core and a viewport sweep. Only localhost and 127.0.0.1 unless the server starts with `--allow-remote`. It needs Playwright and reports an error without it.
- New review-required rules: blur with no reduced-transparency fallback (RS-A11Y-042), lost in forced colours (RS-A11Y-043) and a fixed bar with no scroll-padding (RS-A11Y-044).
- A mistyped command suggests the closest one. `fix` lists why each remaining rule needs a person, and puts the viewport meta tag on its own line.
- The comparison page lists Impeccable, the axe MCP server, Hallmark, ux-skill and the Community Access agents, with a source and date for each claim.

## 0.21.0

What changed for me: the GitHub Action now runs in any project.

- Inline style contrast uses the 3:1 large-text limit. Thanks @ciweilanqiu (#104, fixes #98).
- Passing files outside the current folder now works.
- Several patterns that slowed down badly on hostile input are fixed.

- `mcp` answers each JSON-RPC line while stdin stays open. A bad line returns error -32700. The process exits 0 when stdin closes.
- MCP tools now publish a description, input schema and read-only annotations. Paths stay inside `--root`. A missing folder or a path outside the root returns `isError: true`. `ping` is answered.
- Comment text is blanked before the rules run, and inert `<template>` content in HTML files is not scanned. Line numbers stay the same. `rachnasutra-disable` comments still work.
- A removed focus outline is not reported when the same selector has a visible `:focus-visible` or `:focus` replacement. Missing-name rules skip content inside `hidden`, `aria-hidden="true"` and `display:none`. Contrast inside `@media print` is review-required.
- Vue `@click` and `v-on:click`, and Angular `(click)`, count as click handlers. Style blocks in Vue, Svelte and Astro files are scanned for contrast, including SCSS.
- Tailwind `dark:` colour pairs are measured as a second theme, falling back to the base class when only one side is overridden. Simple SCSS `$` and Less `@` variables in the same file are resolved. The finding title names the theme that failed. An unresolved value is counted as not measured.
- The docs home hero keeps the same side gutter as other pages. On a narrow screen the report image is cropped from the top left so the summary stays readable.
- Three ARIA rules report an invalid role, an invalid ARIA attribute or value, and focusable content inside `aria-hidden="true"`. Template values are skipped. New findings can fail an existing gate. A baseline run accepts them. The role and attribute lists are the dated file `data/aria.json`.
- Four structure rules report a label that points at a missing id, a video with no captions track, a timed meta refresh, and a list child that is not a list item. A muted decorative video gives no captions finding. New findings can fail an existing gate. A baseline run accepts them.
- `audit`, `accessibility`, `ci` and `export` accept one or more files, `--stdin-filename`, `--changed [base]` and `--staged`. A file, stdin, changed or staged scan is partial: JSON has `truncated: true`, project-wide rules stay off, and a gate needs `--allow-partial`. `--changed` outside a git checkout exits 2.
- Scans now honour root and nested `.gitignore` files without calling git. JSON `skipped.gitignore` counts the files those rules skipped. `--no-gitignore` restores the old default, which skipped only the fixed folder list and output names from the root `.gitignore`.
- Findings now carry `column`, `endLine` and `endColumn`. SARIF, rdjson and checkstyle include those positions. Fingerprints stay independent of column, so an old baseline still matches. Two hits on one line are listed separately. The planted broken fixture now reports 23 findings, because two urgency phrases on one line are listed apart.
- The HTML report opens with the summary and Fix these first. Findings are grouped by file in collapsed details. Search and copy stay in the same offline file. Without script every finding is still listed. Print opens the details.
- Docs tables now have unique region names from the nearest heading and the column titles. `npm run check:landmarks` runs axe on every built HTML page in light and dark at 390 and 1440 px, including `landmark-unique` (axe tags that rule best-practice, so WCAG tags alone miss it).
- `fixtures/rule-corpus` holds a must-find and must-not-find folder for every rule, plus comment, template and framework variants. `npm run check:corpus` fails when a rule has no pair, a clean folder reports that rule, a bad folder does not, or the rule-and-line snapshot drifts.
- The opt-in preset `design-quality` adds seven low, review-required rules for `transition: all`, bounce easing, gradient text, nested cards, wide letter spacing, too many font families, and a hard-coded colour beside a token. Default audit results stay the same. These findings fail a gate only when the fail level is raised to low.
- The VS Code suite file sits outside a `test` folder, so `npm test` does not load it. A file path outside the working folder uses that file's folder as the scan root. The glossary lists MCP. The licence check allows Zlib, which `pako` uses. The FAQ names Visual Studio Code in full.
- `.pre-commit-hooks.yaml` lets the pre-commit framework run RachnaSutra on supported files. The hook passes those file names to the CLI. `npm run check:precommit` checks that the hook patterns equal the CLI extension list and runs `pre-commit try-repo` on a planted-bad file and a clean file.
- Claude Code can install the 13 skills and the local MCP server from `.claude-plugin/marketplace.json`. `npm run check:plugin` validates the manifests against pinned schemas, fails when a skill path or version drifts, and checks the two README install commands.
- The VS Code extension runs the same engine as the CLI for every static rule, including Vue, Svelte and Astro. Diagnostics match the CLI rule and line. A quick fix applies a safe fixer or inserts a disable comment, and each diagnostic links to the rule page. `npm run check:vscode` opens fixtures in headless VS Code on Windows and Linux. CI packs a `.vsix` under a 2,000,000 byte budget. The Marketplace listing is not published.
- A scheduled report compares the Action default version with npm and prints NOT_RUN when npm cannot be reached. CI still fails when `package.json` and the Action default differ.
- The Marketplace Action files for `rachnasutra-action` are generated by `scripts/build-action-repo.mjs`. A release workflow updates that repository and moves `v1` only after the Action tests pass. The live listing stays NOT_RUN until the owner creates the repository.
- Share cards, a launch kit, a script-built demo GIF, a trending watchlist and public growth counts are generated from the data files. `--badge` adds the plain-text line Checked with RachnaSutra and stays off by default. A monthly workflow opens a pull request for the watchlist. A weekly workflow writes public stars, forks, clones and downloads, then opens a pull request.
- `llms.txt`, `llms-full.txt`, Markdown mirrors, crawler rules and the facts block are generated from the data files. A weekly workflow scores 20 buyer questions locally and stays report only.
- README, the docs home, the docs footer and llms.txt link to the RachnaSutra product page. The URL is kept in `scripts/product-page.mjs`. A weekly workflow reports whether that page answers.
- Answer pages now cover the questions people ask before they install. Each answer starts with 40 to 60 words, carries a date, and uses benchmark numbers only from the data files. `faq.json`, the README FAQ and `llms-full.txt` use the same questions.
- GitHub About text, homepage and topics are stored in `docs/seo/repo-metadata.json`. The README opens with what the tool is, who it is for, and what you get. A 1280x640 social preview is in `docs/brand/`. A release stops when its notes lack a What changed for me line.
- Docs pages now have unique titles and descriptions, a canonical URL, SoftwareApplication and BreadcrumbList data, and a share card per page. `npm run check:seo` checks the built site. A 404 page, sitemap and robots file are generated. Search verification files are copied when present. IndexNow and Lighthouse stay report only.
- The docs site has one menu on every page (Home, Benchmarks, Compare, Architecture, FAQ, Trust and security, Changelog, Roadmap). The Changelog page is generated from `CHANGELOG.md`. A theme picker offers Auto, Light, Dark and Mix. The site loads no third-party scripts and has no tracking. The docs build fails on broken links or anchors, stale HTML and pages over 300 KB.
- A site data pack: `data/gaps.json` lists known gaps with sources and issues, `flows/` holds five flow diagrams, `data/scenarios.json` lists use cases and `data/site/index.json` links them. README and the docs site show the same gaps and flows.
- The architecture page now covers every module, data flow, trust boundaries, browser mode, the MCP server, the GitHub Action and the release pipeline. Rule, module and line counts are generated from the code.
- `npm run compare` measures RachnaSutra, axe-core, Lighthouse and Pa11y on the same ACT cases and writes `bench/comparison.json` with a source and date for each value. The comparison page and README show where others are better and where RachnaSutra is better, using measured values only.
- `npm run bench` re-measures accuracy on pinned W3C ACT cases, with a separate held-out set and an axe-core comparison. Every rule is listed as measured or not measured. Tables and charts are generated from `bench/results.json`, and CI fails when they drift or accuracy falls.
- CI: `npm run check:delivery` enforces the delivery rules on Windows and Linux. macOS is shown as not tested. Dependency review now warns on pull requests.
- Security: a full-history secret scan and a licence check run on pull requests, high severity zizmor findings fail, `npm audit` moved to a weekly report, and repository security settings are checked as code.
- Dependabot: auto-merge now confirms that `main` requires `ci-gate`, checks each changed key, leaves GitHub Actions and Docker updates for a person, labels held updates `needs-attention` and obeys the `AUTOMERGE_ENABLED` switch.
- Safety net: missing checks on `main` are started, a red `main` opens one issue, a bad bot merge gets a revert pull request, and a monthly repo health issue lists what is waiting.
- Release: a new version on `main` is tagged, released and published after `ci-gate` passes. `publish.yml` and the docs deploy both check `ci-gate` for the same commit, and the published package is verified.
- CI: one `ci-gate` job now guards `main`. Browser, Docker, coverage, CodeQL and security checks run on every pull request. Node 20 left the CI matrix. Rulesets are stored in `.github/rulesets/`.
- GitHub Action: `uses: shahvatsalofficial/rachnasutra/action@v0.21.0` works in any project. New inputs `path` and `version`, and outputs `sarif-path` and `exit-code`.

- npm Dependabot pull requests that only bump a patch or minor dependency, and whose required checks pass, are set to auto-merge. A GitHub Actions pin change stays open, because the workflow token cannot merge a workflow file. A major bump, a `0.x` minor bump, or any other file also stays open. The published package version is not changed by those merges.
- The validation page now leads with version 0.20.0. The planted-corpus result stays separate from the 0.2.0 ACT tables. ACT precision stays 71% and recall stays 65%. The axe comparison stays 92% / 83% against 81% / 73%. Open gaps stay listed: contrast recall 25%, focus recall 0%, `role="img"` on a div, no independent re-test.
- The weekly corpus job no longer runs `npm install`. That command dropped Pinned-Dependencies from 9 to 8 on `4891608`. The job re-audits the planted pages with RachnaSutra and reprints the saved axe, Lighthouse and Pa11y columns. The floor stays 7.4. The 2026-12-14 result is unchanged. A local `node benchmarks/corpus-compare.mjs --live --write` still runs the other tools.

## 0.20.0

- `benchmark` compares three planted pages with a saved axe-core, Lighthouse and Pa11y run. On 2026-12-14 each tool caught all three planted checks (image name, page language, page title). axe-core 4.10.3, Lighthouse 13.6.0, Pa11y 9.0.0. The command does not open a browser. `benchmarks/corpus-compare.mjs --live` runs the other tools on 127.0.0.1. The weekly workflow uploads a fresh note and is not a required check. This is not the ACT score. ACT precision stays 71% and recall stays 65%.

## 0.19.0

- `import` reads `.pa11yci`, axe JSON and `lighthouserc.json`. It maps WCAG level A or AA to `failOn: high`, maps known ignored rule ids onto RachnaSutra rules, and lists addresses in `rachnasutra-import.md`. It does not open those addresses. `.js` and `.cjs` configs are not executed. AAA is recorded in the note because the config file has no level field. `examples/import-config.yml` is the copy-paste workflow. The test checks that file. The workflow is not a required check.
- OpenSSF Scorecard floor is 7.4, from the public result on 2026-12-14 for commit `72a4ff2`. CI fails if the overall score or any check drops below `docs/scorecard-floor.json`. A later result may match the floor or go higher. Never lower the floor to make CI green. A score of 8 or higher is not required.

## 0.18.0

- Twenty more static rules, each with a failing and a passing fixture and a limits line. They are not in the ACT table. The 0.2.0 ACT result stays precision 71% and recall 65%.
- Vue, Svelte, and Astro templates are rewritten before the rules. A bound Vue `:alt` is not reported as a missing alt. Angular, Solid, and Qwik stay on the existing HTML or JSX scan. Bindings are not executed.
- `visual compare` is a pixel diff. It writes `diff.png`. `--tolerance` is a channel delta from 0 to 255. `--mask` paints the named selectors flat before the screenshot.
- `browser-check` records tab order, a Tab stall, reflow at 640px and 320px, reduced motion, forced colors, dark mode, targets under 24px, and one crop. It needs Playwright. On this machine, Edge reported 5 focus stops on `fixtures/good-ui`, both reflow widths fit, and 4 stops were under 24px.
- HTML reports open with a "What this audit did NOT check" section.
- Docs site logo and GitHub links keep an accessible name when the visible wordmark is hidden. Lighthouse mobile on the already deployed site, Chrome headless, 2026-12-14: home 93/96/100/100, brand 99/97/100/100, FAQ 100/96/100/100, rules 91/97/100/100 (performance, accessibility, best practices, SEO). That run was before the link-name fix. It is not a WCAG certificate.

## 0.17.0

- `watch` re-audits files whose size or mtime changed. `--once` prints and exits. Without `--once` the report is served on 127.0.0.1 and does not load a remote URL. macOS is not in CI.
- `agents` prints a marked block for CLAUDE.md, AGENTS.md, Copilot instructions and a Cursor rule. `--apply` writes only that block. A live session in Claude Code, Cursor, or Copilot is not done.
- Comparison page and a verify-this-package page. ACT and axe numbers stay the 0.2.0 inputs. Cosign is not on the GitHub release. A byte-identical rebuild is not claimed. Scorecard 7.1 was not re-queried.

## 0.16.0

- `tokens --compare <file>` reads a DTCG or Figma Variables JSON file from disk and lists colours, spacing and type used in code that are not in the file, tokens that are not used, near-miss colours, and contrast pairs for light, dark and high-contrast groups. It writes `tokens-compare.md` and `tokens-compare.html`. No network.
- `workspaces` lists npm, pnpm, yarn and nx package roots from local files.
- `mcp` reads JSON-RPC on stdin for audit, explain, plan_fixes, verify and tokens. It does not open a socket. A live session in Claude Code, Cursor, Codex or Copilot is not done.
- Static audit also runs RS-I18N-001 through RS-I18N-004. Gujarati and Hindi strings for title, notChecked, resolved, new and remaining live in `locales/`. A screen-reader pass is not done.
- `docs` prints the bundled handbook path and does not use the network. `--offline` rejects browser mode and `--url`. Docker, Homebrew, and a Node single executable are not in this change. `examples/demo-app` has 15 documented issues. Captioned GIFs are not in that folder.
- `presets` lists `wcag22-aa`, `mobile-first`, and `strict`. A config file may set `extends` to one of those names. `failOn` comes from the preset when the config omits it.
- `cache [path]` writes `.rachnasutra/content-cache.json`. A second run reuses hashes when size and mtime match. A quiet second run of 5000 files took 1302 ms. A busy-disk run of the same check took 14864 ms.

## 0.15.0

- `compare` writes `compare.md` and `compare.html` for two saved JSON reports: resolved, new and remaining findings, with a content hash. `--hide-paths` replaces paths with `file-1`, `file-2` and so on. `--pdf` writes `compare.pdf` when Playwright is installed, and exits 3 when it is not.
- `history` also writes `badge.json` and `history-summary.md`, and a per-rule count. `--budget <n>` exits 1 when the latest report has more high or critical findings than `n`.
- `support-bundle` writes a local zip of the tool version and a redacted config. It lists the files and asks before writing. Nothing is uploaded. `--debug` writes `rachnasutra-debug.log`.
- `repro <file> --line <n>` prints a short slice of one file. `--apply` writes that slice after confirmation.
- `owners --report <file>` groups findings with CODEOWNERS and writes `owners.md`, `owners.csv` and `owners-github.md`. The files stay on disk.
- `migrate` shows a diff that adds the config schema pointer. `--apply` writes it.
- `import { audit, planFixes, verify } from 'rachnasutra'` is the Node API. `require('rachnasutra')` returns the same functions; each one returns a promise.

## 0.14.1

- `acr` evidence lines link to the finding in `latest.html`. A criterion with no automated check stays Not Evaluated until a person signs it. The draft says it is not a VPAT and not a claim under WCAG, EN 301 549, Section 508, the ADA, or any other law.

## 0.14.0

- `rachnasutra acr` writes `acr.md` and `acr.html`, a draft WCAG 2.2 table. It does not say Supports unless a named person signs that criterion. The page says it is a draft and not legal advice. The report uses the same Auto, Light, Dark and Mix shell as the other HTML reports.
- `rachnasutra explain <rule-id>` shows who is affected, how to test by hand, fix time, before and after lines and the standards mapping. `--list` and `--json` work. SARIF rules carry the same help text.
- `rachnasutra coverage` prints the WCAG 2.2 A and AA matrix (55 criteria) with EN 301 549 and Section 508 mapping. `--out <dir>` also writes a manual test checklist. Mapping only, not legal advice.
- Docs theme switch is Light, Dark, then Mix. Mix keeps a dark header and the dark mark, and a light reading area. A colour-blind simulation of the brand pairs is in the brand test.
- Brand kit from the v2 logo: stitched-seam mark, light and dark horizontal lockups, one-colour mark for print, favicon, apple touch icon, maskable icon and social card. The README picks the lockup from the page theme. See [brand](documents/rachnasutra/29-brand.md).
- Release process: the 36 proposed ClickUp tasks ship in one version. A task is Merged only when every acceptance line is met. No OpenSSF Gold claim and no Scorecard 10 claim. The logo comes from the Google Drive v2 folder, not a redraw. See [release](docs/release.md).
- Docs site deploy waits until the Pages artifact exists. Upload and deploy are separate jobs, so `deploy-pages` can see the `github-pages` artifact.
- External code review: [@vatsalshah-ai](https://github.com/vatsalshah-ai) is a code owner and is requested on every pull request. They do not merge or release. See [governance](GOVERNANCE.md).
- `exclude` letter case is covered by a test. The support matrix marks that row as tested. The check compares path text.
- Golden files for `junit`, `gitlab`, `checkstyle`, `rdjson`, `csv` and `summary`. A format change fails the test. The tool version is left out of the comparison.
- Gujarati README now includes `init`, `doctor`, the FAQ and the support page.

## 0.13.0

Existing commands behave as before. One output change: each SARIF rule gains `helpUri` and `tags`, so a script that compares SARIF bytes sees a difference. New and additive:

- New report format `pr-comment` (`--format pr-comment`): a short plain-language summary for a pull request, with text from the repository made inert (no links, mentions or HTML) and a size cap
- New shared workflow `.github/workflows/reusable-rachnasutra.yml` (`workflow_call`): audits on your runner, posts one pull request comment and edits it on every push, falls back to the job summary on fork pull requests, `comment: false` turns it off. Needs rachnasutra 0.13.0 or newer. Examples: [one call](examples/github-reusable-call.yml) and a [weekly audit with one tracking issue](examples/github-weekly-audit.yml)
- SARIF rules now carry WCAG tags (`wcag143` and so on) and a link to the rule's page, so Code Scanning shows them next to each finding. A test now checks the SARIF log against the official SARIF 2.1.0 schema. New [Code Scanning example](examples/github-code-scanning.yml) with pinned actions, a README section and an FAQ entry
- OpenSSF Scorecard badge in the README and [scorecard notes](docs/scorecard.md) with the open items
- Community files: [support](SUPPORT.md), [governance](GOVERNANCE.md) (no CLA or DCO), a first-contribution path, issue forms, a docs checklist in the pull request template and a [community page](documents/rachnasutra/28-community.md)

## 0.12.0

Behaviour changes. Read these before upgrading.

- `doctor` now exits 1 when the config file is not valid or the folder cannot be written. A script that ran `doctor` on such a project used to pass
- `init` prints a project setup section after the skill plan. A script that read its exact text needs updating

Changes:

- `init` now detects the framework, package manager and CI, and with `--apply` (after a yes, or `--yes`) adds a config file, an `audit:ui` script and, with `--ci`, a GitHub Actions workflow. It still writes nothing without `--apply` and never replaces what you have
- `doctor` now checks the config file and write access (exit 1 on a problem, with a fix), says whether Playwright and its browser are there, and states the network rule
- New report formats for other CI systems: `junit`, `gitlab` (Code Quality), `checkstyle`, `rdjson` (reviewdog), `csv` and `summary`; `export --format` prints any one format
- New [CI recipes page](documents/rachnasutra/27-ci-recipes.md) with a table that says which format to use

## 0.11.0

Behaviour changes. Read these before upgrading.

- UTF-16 files with a byte order mark are now scanned, so a project that has them can show new findings
- In files with CR-only or mixed line endings, line numbers now match the editor. A baseline made earlier can show findings in those files as new; check them and save the baseline again. Files with LF or CRLF endings are not affected
- SARIF file addresses are now percent-encoded. A script that read them as plain paths must decode them first

Changes:

- Fixed: files with CR-only or mixed line endings now report the line an editor shows, and disable comments work in them
- Fixed: UTF-16 files with a byte order mark were skipped without a word; they are now read
- Fixed: SARIF file addresses are now percent-encoded, so names with spaces, `#` or `%` are valid
- Fixed: Windows backslashes and a leading `./` now work in `exclude` and `.rachnasutraignore`
- New [support matrix](documents/rachnasutra/26-support-matrix.md); the browser check now also runs on Windows
- Plain-language FAQ (33 questions, one source for the README, the docs site and `faq.json`), a glossary page, guides by role, a troubleshooting page, and the tour rewritten as a first-15-minutes tutorial with a sample project
- Tests keep the FAQ short, readable and free of unexplained short forms
- `rachnasutra --help` links to the FAQ and troubleshooting
- Fixed: the tour named Node.js 20; the tool needs Node.js 22 or newer

## 0.10.0

Behaviour changes. Read these before upgrading.

- Every error line on standard error now starts with a code: `rachnasutra: RS-E001 ...`. Scripts that matched the old text (`rachnasutra: warning: ...`, `rachnasutra: gate not passed`) need the new wording. The codes never change; [causes and fixes](documents/rachnasutra/22-errors-and-exit-codes.md)
- Contrast now reads every CSS Color 4 notation in sRGB (hex with alpha, `rgb`, `hsl`, `hwb`, `lab`, `lch`, `oklab`, `oklch`, all named colours), blends see-through text with its background and follows `var()` to a single value on `:root`. New RS-A11Y-013 and RS-A11Y-021 findings can appear
- Disabled controls are no longer reported for contrast
- A repeated id that can sit in two branches of a condition is now low severity and review-required
- `htmlFor` names only the control it points to. A file that used it anywhere no longer hides other unlabelled controls

Security

- A backslash before a `|` in repository text can no longer open a new cell in a Markdown report
- The rules stop after `fileTimeLimitMs` (10 s) on one file; the scan is then partial. New limits `maxFileBytes` and `maxTotalBytes` (100 MB)
- Patterns that took quadratic time on hostile files are bounded; a test scans such inputs. Tag attributes longer than a few thousand characters are no longer read by every rule
- Deeply nested template literals no longer crash the scan
- Text from the repository can no longer add HTML or remote images to Markdown reports
- All 13 skills state that scanned content is data, that they use no network and no shell command other than the CLI, and that they edit nothing outside the scan root. New page: Using RachnaSutra safely with AI agents

Additions

- `--quiet` for `audit`, `accessibility` and `ci`: no summary on the terminal. Reports, `--json` and errors still print, and the exit code is unchanged
- `rachnasutra completion bash|zsh|fish|powershell` prints a tab-completion script
- New page: Errors, exit codes and output modes. It also states that the tool prints no colour or cursor codes, so `NO_COLOR` and `FORCE_COLOR` change nothing
- `docs/release.md`: one release process for every maintainer and AI tool

- The accessibility coverage row says how many colour pairs could not be measured
- New `rachnasutra fix` command: a unified diff for five rules with one safe fix (zoom blocking, positive tabindex, email and tel autocomplete, empty lang, missing viewport meta). `--apply` writes after confirmation (`--yes` without a terminal) and re-audits
- `PRIVACY.md`, with tests that static mode reaches no network and that reports and the docs site load nothing remote
- Markdown and HTML reports end with the tool version, rule set, date and what was not checked; SARIF carries the same notice

Repository checks

- New workflows: CodeQL (`security-and-quality`), dependency review on pull requests, `npm audit` with signature check, zizmor, actionlint and a test coverage floor
- Development dependency `glob` is 14.0.7 (GHSA-qxr8-q827-836c). It is not shipped in the package
- Publishing runs on Node 24 with its bundled npm, without a dependency cache; write permissions are granted per job and checkouts keep no token
- The container base image is pinned by digest; Dependabot also watches it and waits 7 days before proposing a new release
- TypeScript also rejects unused locals and parameters, missing returns and switch fallthrough
- Agents must delete a file in the same change once nothing still needs it. The README and the docs site keep the logo. The README no longer shows a frozen test count

## 0.9.0

Behaviour changes. Read these before upgrading.

- Finding ids now come from fingerprints (`RS-1a2b3c4d`) and stay the same between runs. Report `schemaVersion` is `1.1.0`; saved `1.0.0` reports still work with `verify` and `plan-fixes`
- The package asks for Node.js 22 or newer. Node 20 stays in CI on a best-effort basis
- Browser mode reports an axe-core failure as a tool error instead of a finding, and a gate then exits 5

Additions

- Browser mode: `--url` for a running site, `--routes` for several pages, sideways-overflow checks at 320, 390, 768, 1024 and 1440 px, and a client-side route fallback in the local server. `visual` takes a screenshot without running axe-core or Lighthouse
- The published package includes a CycloneDX bill of materials (`sbom.cdx.json`). The unused `templates` entry is gone, and no code is built from strings

## 0.8.0

Behaviour changes. Read these before upgrading.

- A disable comment now needs a reason after `--`. Comments without one silence nothing and are reported
- The default baseline file is `.rachnasutra/baseline.json`. An existing `rachnasutra.baseline.json` is still read
- Plain `.js` files that contain JSX, and `.mdx`, `.razor`, `.sass` and `.styl` files, are now scanned, so new findings can appear

Additions

- Disable comments accept `until=YYYY-MM-DD`; unused, expired and incomplete comments are reported. Every report lists silenced findings with reasons, and SARIF marks them as suppressed in source
- `--baseline` works without a value
- `.rachnasutraignore` (path prefixes, `*` inside one folder name). Output folder names listed in the root `.gitignore` are skipped wherever they sit. Reports list skipped folders
- CSS-in-JS: `keyframes` templates, `css={{...}}` props and flat `styled.x({...})` or `css({...})` objects in markup files
- Config errors give file, line and column. `schemas/config.schema.json` describes `rachnasutra.config.json`

## 0.7.0

Upgrading from 0.6.x: `--no-excerpts` on a command that writes no audit report now exits 2.

- Unknown flags suggest the closest name. `--url`, `--viewport`, `--base-url`, `--profile` and `--level` say "not implemented". `rachnasutra <command> --help` shows that command's options
- A partial scan is stated in the terminal summary, in every report and as a "scan completeness" coverage row. New `--allow-partial` lets a gate accept it. New `timeBudgetMs` config key
- Findings over 15 per rule and file are counted ("+N more") in the summary, every report and the JSON `capped` list
- A warning is printed when no supported file is scanned
- New `--redact-paths` replaces file paths in reports with stable placeholders
- Redaction also covers JSX props such as `apiKey={"..."}`, template literals and `Password=` in connection strings
- `--no-excerpts` on a command that writes no audit report now exits 2

## 0.6.1

- Security: unquoted YAML, properties and ini values after a credential name (for example `password: value`) are now redacted. 0.6.0 and earlier left them in reports. Findings on such lines get a new fingerprint once

## 0.6.0

Upgrading from 0.5.x: some pipelines that passed will now exit 2 or 5. See "Behaviour changes" below. Tag `v0.6.0` publishes this version through `.github/workflows/publish.yml`.

- HTML reports: Auto, Light, Dark and Mix themes, severity and status filters, highlighted code context and print styles. Still no script
- JSON findings carry `evidence[].context` (redacted source lines). `--no-excerpts` removes it
- New `rachnasutra baseline` command, `--baseline` flag and `baseline` config key: gates count new findings only, and a repeated `baseline` run removes fixed entries without adding new ones. SARIF results carry `baselineState`
- New `rachnasutra-disable-next-line`, `-line` and `-file` comments. A rule ID is required. Silenced findings are counted in reports and listed under `suppressed` in JSON

Behaviour changes. Read these before upgrading a pipeline.

- Unknown flags, missing or bad values, and a path that is not a directory now exit 2. `--base-url`, `--viewport`, `--profile`, `--level` and `--url` did nothing and are now rejected
- A gate (`ci`, `--fail-on` or `failOn`) exits 5 when the scan was partial, files were unreadable, or no supported file was found. `--allow-empty` permits the empty case
- `--out` without `--format` writes `md`, `html` and `json`
- `dist`, `build`, `out`, `target`, `vendor`, `coverage` and `reports` are skipped only at the scan root or beside a project file, so more files can be scanned
- Template files (`.php`, `.erb`, `.ejs`, `.cshtml`, `.hbs`, `.njk`, `.liquid`, `.twig`) and `.pcss` are now scanned
- CSS-in-JS findings report the true source line, so their fingerprints change once. Lines with newly redacted secrets also change fingerprint

Fixes and additions

- `--key=value` flags work. `--no-excerpts` removes source excerpts and the absolute path from reports
- Redaction also covers unquoted environment values, JSON keys, prefixed names, JWT, Bearer, Stripe and npm tokens, URL passwords, titles and browser findings
- `verify --report` pairs identical findings one to one, keeps the baseline's category scope, and lists browser findings as not re-checked
- The version comes from `package.json` only
- CSS-in-JS: `.attrs`, TypeScript generics, `createGlobalStyle` and `injectGlobal`
- Large files scan in near-linear time (a 144 KB generated page: 18 s before, 0.3 s now, on the development machine)
- Browser mode sends MIME types, uses a free debugging port and answers a malformed URL with 400
- `verify` passes in the installed npm package, and CI tests the packed tarball

- Documentation overhaul: a designed home page, a five-minute tour with real output and screenshots, seven real-world scenarios, 14 diagrams and data charts (flow charts, decision tree, CI gate, skill orchestration, report anatomy, benchmark charts) that follow light and dark mode, grouped navigation, and figures added to the user guide, architecture, skills, CI and validation pages
- Site redesign: website-style home page, top navigation, footer, light theme by default with a remembered dark toggle, theme-matched diagrams (light and dark SVG variants), tap-to-enlarge lightbox so wide diagrams are readable on phones, mobile drawer navigation
- `npm run diagrams` regenerates the SVGs from the published benchmark data; `npm run images` recaptures the report screenshots

## 0.5.2

- Dev dependency `playwright` is 1.65.1 (patch). The GitHub Action `codeql-action/upload-sarif` is 4.39.3, pinned by SHA.
- No change to rules, report formats or exit codes.
- Tag `v0.5.2` publishes this version through `.github/workflows/publish.yml`.

## 0.5.1

- Dev dependency `lighthouse` is 13.6.0. The lockfile no longer contains vulnerable `minimatch` 9 or the OpenTelemetry instrumentation packages from the Lighthouse 12 tree. `npm ci` reports 0 vulnerabilities. Browser mode still records Lighthouse lab scores.
- Tag `v0.5.1` publishes this version through `.github/workflows/publish.yml`.

## 0.5.0

- `audit --mode browser` launches Microsoft Edge or Chromium through Playwright, writes `screenshot.png`, runs axe-core, and attempts Lighthouse. `visual baseline` and `visual compare` save and byte-compare that screenshot. Exit 3 only when Playwright or a browser binary is missing. No result is invented.
- RS-A11Y-013 now measures Tailwind named colours in `src/tw-color.ts` (`text-gray-400`, `bg-white`, and the listed gray, slate, red, blue, and green steps), `.module.css` files, and `styled.x` / `css` template strings.
- Seven static rules: duplicate `id` (RS-A11Y-016), frame title (017), skip link when a page has `<nav>` (018), `autocomplete` on email and tel (019), empty heading (020), control border contrast under 3:1 (021), empty `lang` on part of a page (022). `role="img"` is now an image for RS-A11Y-001. RS-A11Y-013 also measures Tailwind `text-[#hex]` with `bg-[#hex]` and a JSX `style={{ color, background }}` object.
- `rachnasutra history <dir>` writes `history.md` and `history.html` with finding counts from saved JSON. It is not a screenshot comparison.
- `doctor` prints NOTE for browser, visual review and host smoke tests. Those lines are not a pass. The command still exits 0 when the installed files are fine.
- `failOn` in `rachnasutra.config.json` accepts `confirmed-critical`. That gate fails on confirmed high and confirmed critical. The name is historical.
- Docs home title no longer repeats. `package.json` homepage is the live docs site. `package-lock.json` version matches the package.
- `Dockerfile` runs the static CLI on Node 22. No browser is installed in the image. `.github/workflows/docker.yml` builds that image on Ubuntu. `.github/workflows/browser.yml` installs Chromium and checks that a broken page writes `screenshot.png` and axe findings.
- Short Gujarati overview: `README.gu.md`.
- CI rebuilds the HTML docs and fails if the committed HTML drifted.
- Documentation site is live at <https://shahvatsalofficial.github.io/rachnasutra/>.
- npm `latest` is `0.5.0`, published from the `v0.5.0` tag by `.github/workflows/publish.yml`. A placeholder `0.0.0-stage` may still be listed. Unpublish of that stub needs an npm one-time password and is not done by the workflow.
- macOS stays out of CI. GitHub cancelled the queued jobs with zero steps. No macOS result is claimed.

Not in 0.5.0, because a fake result would be worse than a gap: live proof that Claude, Cursor, Codex, Copilot or Gemini loads the 13 skills; beating the published static axe-core numbers (92% / 83% against 81% / 73%); a blind re-label of the benchmarks; a macOS CI run; Windsurf and Kiro adapters (their skill paths are not confirmed). Browser mode calls axe-core on the rendered page. That does not change the static-rule comparison.

## 0.4.0

- `plan-fixes`, `verify --report` and `design-system inspect` now write a Markdown file and an HTML file, same idea as `audit`. Fix plan and verification land next to the JSON report (`fix-plan.md`, `fix-plan.html`, `verify.md`, `verify.html`). The token inventory lands in `./rachnasutra-reports/` (`tokens.md`, `tokens.html`). `--no-report` and `--json` still print only. Audit reports gained a short "How to read this" section.
- GitHub branch protection on `main` required four macOS jobs (`macos-latest` on Node 20, 22, 24 and 26) that CI no longer runs. Those checks never reported, so every push stayed pending. Required checks are now the eight Linux and Windows jobs in `.github/workflows/ci.yml`. macOS stays on the weekly workflow and is not required.

## 0.3.0

- `rachnasutra audit` (and `accessibility`) now writes easy-to-read **Markdown, HTML and JSON reports** to `./rachnasutra-reports/` by default and prints the path to open. Use `--no-report` to print a summary only, `--json` or `--format` without `--out` to print to the terminal, `--out <dir>` and `--format json,md,html,sarif` to choose. `ci` and `export` still print to stdout.
- Reports start with a short "Fix these first" list (up to five confirmed findings with the recommended fix)
- `rachnasutra-reports/` is git-ignored and never scanned
- CI: the blocking matrix is Linux and Windows on Node 20, 22, 24 and 26 (8 jobs). macOS (Node 22, 26) moved to a weekly and on-demand workflow because GitHub macOS runner capacity left jobs queued until cancelled, which marked every run as failed

## 0.2.0

Validation release. Rule behaviour changed as a result of testing against inputs the author did not write.

- Added a failing and a passing test for every rule plus false-positive guards (111 tests); rule examples are generated from the same data
- Added benchmarks: W3C ACT test cases, axe-core comparison, real-world audit of 12 repositories with manual spot checks, and a before/after case study (`benchmarks/`, `case-studies/`)
- Fixed false positives and misses found by those runs:
  - RS-A11Y-001: images named by `title`/`aria-label`, hidden, or presentational are no longer reported
  - RS-A11Y-002, RS-A11Y-008: empty `lang`, documents without a `<head>` are detected; `<html>` inside code samples and templated heads are ignored
  - RS-A11Y-004: links and buttons whose content gives no name (empty-alt images, icons) are detected; hidden elements, runtime or template text and `<label for>` names are respected; low-confidence cases are now `review-required`
  - RS-A11Y-005: controls nested in a button or summary and hidden controls are not reported
  - RS-A11Y-010: `:active`, `:hover` and pseudo-element selectors are not treated as focus removal; SCSS comments and interpolation no longer corrupt selectors
  - RS-A11Y-012: now medium confidence (audio presence cannot be known statically)
  - RS-A11Y-013: pairs affected by text-shadow, opacity or gradients are not judged
  - RS-A11Y-014: pseudo-elements, spacers and icons inside controls are not reported
  - RS-A11Y-015: fragments, templated bodies are not reported
- `failOn` in `rachnasutra.config.json` is now the default gate for `audit` and `ci` (`--fail-on` overrides)
- `npm test` uses plain `node --test` so it also works on Node 20 (the glob form failed there in CI); `prepare` builds on `npx github:...` installs
- Full documentation set in `documents/rachnasutra/` (Markdown and generated HTML), sample reports in `samples/`, recorded test evidence, `CITATION.cff`
- Added OpenSSF Scorecard workflow, Dependabot, CODEOWNERS, logo and social preview artwork
- `npm run docs`, `npm run samples`, `npm run examples`

## 0.1.0

Initial release.
- CLI: `init`, `doctor`, `hosts`, `skills list|install|uninstall`, `audit`, `accessibility`, `design-system inspect`, `plan-fixes`, `verify`, `export`, `ci`, `config validate`
- 26 static rules (accessibility, responsive, visual, performance, motion, design system, content, trust)
- Reports: JSON, Markdown, HTML, SARIF 2.1.0; report schema 1.0.0
- 13 Agent Skills
- Browser and visual audits report `not-available` (exit 3); nothing is faked
