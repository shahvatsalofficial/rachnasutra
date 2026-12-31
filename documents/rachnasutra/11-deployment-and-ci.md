# Deployment and CI

## Modes of use

| Mode | How | Network | Model |
|---|---|---|---|
| Local developer | `npx rachnasutra audit .` | Only to fetch the package | None |
| Cloned source | `npm install && npm run build && node dist/cli.js ...` | Only to install dev dependencies | None |
| CI | `rachnasutra ci .` in a pipeline | Only to fetch the package | None |
| IDE-assisted | Skills installed into the project | Per the IDE | The IDE's own model |
| VS Code | `editors/vscode` and the CI `.vsix` | None at scan time | None |
| pre-commit | `.pre-commit-hooks.yaml`, hook id `rachnasutra` | None at scan time | None |
| Server or container | Same CLI, JSON output, exit codes | None at run time | None |

For GitLab, Azure Pipelines, Jenkins, Bitbucket, CircleCI and reviewdog, see [CI recipes](27-ci-recipes.md).

## GitHub Actions example

```yaml
name: UI audit
on: [pull_request]
permissions:
  contents: read
  security-events: write
jobs:
  rachnasutra:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Audit
        run: npx --yes rachnasutra ci . > rachnasutra.json
      - name: SARIF
        if: always()
        run: npx --yes rachnasutra export --format sarif . > rachnasutra.sarif
      - uses: github/codeql-action/upload-sarif@v4
        if: always()
        with:
          sarif_file: rachnasutra.sarif
```

The first step fails the job (exit 1) when a confirmed high or critical finding exists. Do not give audit jobs for forked pull requests access to secrets.

## GitHub Action

The Action in `action/` works in any project. It installs a pinned `rachnasutra` release into a temporary folder on the runner, scans your code and writes `rachnasutra-reports/latest.sarif`.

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

| Input | Default | Meaning |
|---|---|---|
| `fail-on` | `confirmed-critical` | Gate level, or a severity |
| `path` | `.` | Folder to scan, inside the workspace |
| `version` | the release of this Action | Exact `rachnasutra` version |

Outputs: `sarif-path` and `exit-code`. The step fails when the exit code is not 0, and later steps can still read both outputs with `if: always()`. CI proves this on Windows and Linux with `npm run check:action`, which runs the example in a temporary project outside this repository.

## One shared workflow, one pull request comment

The repository ships a reusable workflow, `.github/workflows/reusable-rachnasutra.yml`. It checks out your code, runs `rachnasutra ci`, writes a short summary to the job summary, uploads the report as the `rachnasutra-report` artifact and, on a pull request, posts **one** comment that it edits in place on each push. It finds its own comment by a hidden marker and only edits a comment written by a bot, so nobody can make it overwrite a person's comment.

```yaml
jobs:
  ui:
    permissions: { contents: read, pull-requests: write }
    uses: shahvatsalofficial/rachnasutra/.github/workflows/reusable-rachnasutra.yml@main
```

| Input | Default | Meaning |
|---|---|---|
| `path` | `.` | Folder to scan |
| `fail-on` | `confirmed-critical` | Gate level, or a severity |
| `comment` | `true` | Post and edit the comment. `false` turns it off |
| `version` | `latest` | npm version of rachnasutra (0.13.0 or newer) |
| `node-version` | `22` | Node.js on the runner |

Outputs: `findings` (not counting baseline-accepted ones), `exit-code` and `summary`. The caller must grant `pull-requests: write`, because a called workflow cannot ask for more than its caller. On a pull request from a fork the token is read-only: no comment is posted and the result stays in the job summary. The job fails when the gate fails, after the comment is posted. Comment text is built from your files, so file names and titles are escaped: no live link, mention, issue reference or HTML, and it is cut at 3500 characters.

### Weekly check with one tracking issue

[examples/github-weekly-audit.yml](https://github.com/shahvatsalofficial/rachnasutra/blob/main/examples/github-weekly-audit.yml) calls the shared workflow every Monday and keeps one issue labelled `rachnasutra-weekly`: it opens the issue when there are problems, edits it in place each week and closes it when the code is clean. Use a release tag or a commit SHA instead of `@main` when you want a stable setup.

## Choosing a gate

![A pull request runs rachnasutra ci; exit 0 allows merge, exit 1 blocks](diagrams/ci-gate.svg "The gate fails only on confirmed findings.")

| Gate | Command | Use when |
|---|---|---|
| Confirmed critical or high | `rachnasutra ci .` | Default; low risk of false-positive blocks |
| Any high | `rachnasutra audit . --fail-on high` | You accept review-required findings blocking |
| Any medium | `rachnasutra audit . --fail-on medium` | Mature codebases |
| Regression only | `rachnasutra verify --report baseline.json .` | Existing debt; block only new findings |

Subjective visual critique is never an automatic gate.

## Regression-only workflow

1. On the main branch, store `reports/latest.json` as a build artifact.
2. On pull requests, download the artifact and run `rachnasutra verify --report latest.json .`.
3. The job fails (exit 4) only when the change introduces findings.

## Exit codes

See [Technical reference](04-technical-reference.md). In scripts, treat 0 as success, 1 as policy failure, 2 as configuration error, 3 as not available, 4 as verification failure, 5 as tool error.

## Containers (planned)

A Dockerfile is not included in 0.2.0. The CLI already runs headlessly, so a minimal image is a Node 22 slim base with the package installed, running as a non-root user with the project mounted read-only. When added it will pin the base image digest and document memory and time limits.

## Resource guidance

| Repository size | Suggestion |
|---|---|
| Under 5,000 relevant files | Defaults are fine |
| Larger | Run per package, use `exclude`, or raise `maxFiles` knowingly |

The tool is single-threaded and uses memory proportional to the largest files it reads.

## Container

`Dockerfile` uses `node:22-bookworm-slim`, runs `npm ci --ignore-scripts` and `npm run build`, and starts `node dist/cli.js`. Mount the project read-only and pass the audit command. The image has no browser. The `docker` job in `.github/workflows/ci.yml` builds it on Ubuntu and runs `version`. This PC has no Docker, so the image was not built here. Example: `docker build -t rachnasutra .` then `docker run --rm -v "$PWD:/work:ro" -w /work rachnasutra audit /work`.

## Conformance draft

`rachnasutra acr [path]` writes `acr.md` and `acr.html` in `./rachnasutra-reports`, or under `--out`. The table lists WCAG 2.2 A and AA criteria. A criterion stays Not Evaluated until a person puts a decision in a JSON sign-off file (`--signoff`). The file is keyed by criterion number, for example `"1.1.1": { "status": "Supports", "by": "A. Tester", "date": "2026-12-10" }`. The page says the report is a draft and not legal advice. It is not a VPAT and not a conformance claim. Each evidence line links to that finding in `latest.html`. A wide table scrolls inside the page, including on a 390 px screen.

## Saved-report history

`rachnasutra history <directory>` reads every JSON audit in that directory and writes `history.md`, `history.html`, `badge.json` and `history-summary.md` next to them, or under `--out`. The HTML page has a count per rule. `--budget <n>` exits 1 when the latest report has more high or critical findings than `n`. It does not open a browser and it does not diff screenshots.

`rachnasutra compare before.json after.json` writes `compare.md` and `compare.html`: resolved, new and remaining findings, plus a content hash. `--hide-paths` replaces paths with `file-1` and so on. `--pdf` writes `compare.pdf` when Playwright is installed and exits 3 when it is not. Print uses the one-colour logo.

`rachnasutra support-bundle [path]` writes one local zip: tool version, Node, OS and the config with secrets removed. It prints the file list and asks before writing. Nothing is uploaded. `--debug` writes `rachnasutra-debug.log` beside the zip. `rachnasutra repro <file> --line <n>` prints a short slice of that file for a bug report. `--apply` writes the slice.

`rachnasutra owners --report latest.json` reads `CODEOWNERS` or `.github/CODEOWNERS` and writes `owners.md`, `owners.csv` and `owners-github.md`. You import those files yourself. For a first look at a real report, open [samples/broken-ui/latest.html](../../samples/broken-ui/latest.html).

`rachnasutra import [path]` reads the first JSON file it finds among `.pa11yci.json`, `.pa11yci`, `pa11yci.json`, `axe.json`, `.axe.json`, `.axerc`, `lighthouserc.json` and `.lighthouserc.json`. It does not run a `.js` or `.cjs` config. It does not open addresses. `--apply` writes `rachnasutra.config.json` and `rachnasutra-import.md`. Copy [examples/import-config.yml](../../examples/import-config.yml) when you want that command in GitHub Actions.

A pa11y file with `"standard": "WCAG2AA"`, `"ignore": ["color-contrast"]` and `"urls": ["https://example.com"]` maps to `"failOn": "high"` and `"disableRules": ["RS-A11Y-013"]`. The address is listed in the note. `WCAG2AAA` is written in the note only, because the config has no level field. A rule id with no RachnaSutra match stays under "Not mapped". Level A or AA does not turn the other rules off.

`rachnasutra migrate` prints a diff that adds `"$schema"` pointing at `node_modules/rachnasutra/schemas/config.schema.json`. `--apply` writes it. Programs can `import { audit, planFixes, verify } from 'rachnasutra'`. `require('rachnasutra')` returns those functions, and each call returns a promise. A new command is a minor version. A fix to a command is a patch. A removed flag is named in the changelog first.

## Doctor

`rachnasutra doctor` prints OK or FAIL for checks that can pass or fail, among them the config file and write access. Browser audit, visual review and live host loading print NOTE. NOTE means doctor did not launch a browser and did not open a live IDE. It is not a pass. The process still exits 0 when every real check passed. `audit --mode browser` is a separate command.

`failOn` may be `confirmed-critical`. That value fails the command when a finding is confirmed and high, or confirmed and critical. The word critical in the name is historical. `ci` uses this gate by default.

## Documentation site

The HTML documentation is live at <https://shahvatsalofficial.github.io/rachnasutra/>. `.github/workflows/pages.yml` uploads `documents/rachnasutra/html/` with GitHub Pages. It deploys after `ci-gate` passes on `main`. A manual run deploys the current `main` only when that commit passed `ci-gate`.

## How this repo protects itself

Every pull request runs one set of checks in `.github/workflows/ci.yml`: tests on Windows and Linux with Node 22, 24 and 26, coverage, actionlint, dependency review, zizmor, CodeQL, browser checks, docs landmark axe, the Docker build and the Action consumer test. One job, `ci-gate`, needs all of them and fails if any failed, was cancelled or was skipped without a reason.

The rules for `main` are stored as code in `.github/rulesets/main.json`: a pull request is required, `ci-gate` must pass, history stays linear, and force pushes and deletion are blocked. `v*` tags cannot be moved or deleted. `node scripts/check-repo-settings.mjs` compares the live settings with these files, and a weekly report shows any drift.

## Safety net

`.github/workflows/safety-net.yml` runs every three hours and after each `ci-gate` on `main`. It starts checks for a `main` commit that has none, opens one `main-red` issue when `ci-gate` fails and closes it when `main` is green. Only a bot merge is reverted, through a pull request that must pass `ci-gate`. A monthly repo health issue lists waiting updates and failed scheduled runs. The manual path is in [CONTRIBUTING](../../CONTRIBUTING.md#manual-path).

## Checks on this repository

| Workflow | Runs on | What fails it |
|---|---|---|
| `ci.yml` | pull request, `main`, manual | any job under `ci-gate`: tests, coverage under 90% lines, 80% branches or 85% functions, actionlint, dependency review, zizmor, secret scan, licences, CodeQL, browser checks, docs landmark axe, Docker, Action consumer |
| `codeql.yml` | weekly, manual | the analysis cannot run. Findings go to the Security tab |
| `security.yml` | weekly, manual | never. A vulnerable dependency or a bad signature opens one issue |
| `scorecard.yml` | `main`, weekly | the analysis cannot run, or the overall score or any check is below `docs/scorecard-floor.json`. The test job rejects a commit that lowers the floor file. A score of 8 or higher is not required |
| `browser.yml` | weekly, manual | full browser mode, Lighthouse included, breaks |
| `repo-settings.yml` | weekly, manual | never. It reports drift in the job summary |
| `bench.yml` | weekly, manual | the benchmark cannot run. New numbers open a pull request |

Every action is pinned to a commit and the container images to a digest. Dependabot proposes updates. When `AUTOMERGE_ENABLED` is `true`, a safe Dependabot update is set to auto-merge after `ci-gate` passes. GitHub Actions, Docker and major updates are always merged by hand. Anything unsafe or failed stays open with the `needs-attention` label. See [Dependency updates](../../CONTRIBUTING.md#dependency-updates).

## Release and distribution

Install from npm. Node 22 or newer (20 best effort). No API key.

```bash
npx rachnasutra audit .
npm install --save-dev rachnasutra
```

The package name is `rachnasutra`. It is public. The npm account that publishes it is `shahvatsal`. GitHub install still works: `npx github:shahvatsalofficial/rachnasutra audit .`.

## How a release happens

A release starts when a change that raises the version in `package.json` is merged to `main`. Once `ci-gate` passes for that commit, the release workflow creates the `vX.Y.Z` tag and the GitHub release from `CHANGELOG.md`, then starts `publish.yml`.

Before anything is published, `scripts/release-decision.mjs` checks that the commit is on `main`, that `ci-gate` passed for that exact commit, that the tag matches the version, that `CHANGELOG.md` has the version and that npm does not have it yet. If any answer is missing, it stops. After publishing, a clean install runs `rachnasutra verify` and opens an issue if that fails. The docs site is deployed only for a commit that passed `ci-gate`.

- Manual path: run **Actions → Publish → Run workflow** on `main`, or push a `vX.Y.Z` tag. Both follow the same checks.
- Trusted publishing: on npmjs.com the `rachnasutra` package trusts `shahvatsalofficial/rachnasutra` and the workflow file `publish.yml`, with no environment. There is no npm token.
- `prepublishOnly` still runs `npm test` and `npm run verify`.
- Check the result with `npm view rachnasutra version`.

Unpublish is only available for 72 hours, and only if nothing else depends on the version. The publish workflow does not unpublish. Prefer a new patch version over an unpublish. Removing `0.0.0-stage` still needs `npm unpublish rachnasutra@0.0.0-stage` from a terminal, and npm will ask for the one-time password.

## Upgrade and rollback

- Upgrade: run the newest version; `schemaVersion` identifies the report contract. Breaking changes will increase the major version of the schema and be listed in `CHANGELOG.md`.
- Skills: reinstall to update unmodified files; modified files are preserved as conflicts.
- Rollback: pin the earlier version or tag; uninstall skills with `skills uninstall`.

## Operations checklist

- [ ] Node 22 or newer on runners
- [ ] `reports/` ignored or uploaded as a private artifact
- [ ] SARIF upload permission limited to the job
- [ ] Baseline report updated on a schedule you control
- [ ] Gate threshold documented in the repository
