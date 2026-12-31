# User guide

![Which command to run for each goal](diagrams/which-command.svg "Start from your goal and pick the command.")

## Requirements

- Node.js 22 or newer (Node 20 on a best-effort basis) (`node --version`).
- A project containing front-end source (HTML, JSX, TSX, Vue, Svelte, Astro, CSS, SCSS, LESS).
- No account, API key or internet connection is needed to run the CLI once it is installed.

## Install and first run

Run without installing:

```bash
npx github:shahvatsalofficial/rachnasutra doctor
npx github:shahvatsalofficial/rachnasutra audit .
```

Or clone and build:

```bash
git clone https://github.com/shahvatsalofficial/rachnasutra.git
cd rachnasutra
npm install
npm run build
node dist/cli.js audit fixtures/intentionally-broken-ui
```

## Set up a project

```bash
npx rachnasutra init            # shows what it would add; writes nothing
npx rachnasutra init --apply    # asks first, then writes
npx rachnasutra doctor          # checks this computer and the project
```

`init` can add `rachnasutra.config.json` and an `audit:ui` script in `package.json`. With `--ci` it can add a GitHub Actions workflow. It never replaces a config file, a script or a workflow you already have. For other CI services it points to the [CI recipes](27-ci-recipes.md). These steps need version 0.12.0 or newer.

## Understand the console summary

```text
Scanned 2 file(s). 23 finding(s): 0 critical, 8 high, 8 medium, 5 low, 2 info.
  RS-aa4b8fdf [high/confirmed] RS-A11Y-001 index.html:11 - Image has no alt attribute
```

Each line shows the ID, `[severity/status]`, rule, location and title. The last lines remind you what was not evaluated.

## Reports

```bash
rachnasutra audit .
```

By default this writes **Markdown, HTML and JSON** reports to `./rachnasutra-reports/` (`latest.md`, `latest.html`, `latest.json`) and prints the path to open. Open `latest.html` in a browser for the easiest read; it starts with the summary, then a "Fix these first" list. The folder is git-ignored because reports contain code excerpts. Pre-generated examples are in `samples/`.

| Want | Use |
|---|---|
| Only a summary in the terminal, no files | `--no-report` |
| Machine-readable output on stdout | `--json` |
| A different folder or formats | `--out <dir> --format json,md,html,sarif` |
| SARIF for code scanning | `rachnasutra export --format sarif .` |
| GitLab, Azure, Jenkins and other CI | `--format junit`, `gitlab`, `checkstyle`, `rdjson`, `csv` or `summary`; see [CI recipes](27-ci-recipes.md) |
| A report without source text or local paths | `--no-excerpts` |
| A report that hides file names too | `--no-excerpts --redact-paths` |

![Anatomy of the HTML report](diagrams/report-anatomy.svg "The seven parts of every report.")

![The HTML report as seen in a browser](images/report-desktop.png "A real report generated from the sample page.")

In the HTML report:

- **Order:** summary, then Fix these first, then findings. Coverage and the not-checked note come after.
- **Theme:** Auto follows your system. Mix uses a dark header over a light page. The choice resets when the page reloads.
- **Search and copy:** type a file, rule or word to hide other findings. Copy writes `path:line`. Without script, every finding is still listed.
- **Filters:** untick a severity or status to hide those findings. Counts and printouts still include everything. Filters need a browser that supports CSS `:has`; older browsers show every finding.
- **Code context:** each finding shows up to two lines before and after, with the finding line highlighted. Secrets are redacted. `--no-excerpts` removes it. A file containing a private key block gets no context.
- **Print:** prints in the light theme with all findings and with details open.

### Reading a finding

| Field | How to use it |
|---|---|
| Severity | Fix order: critical and high first |
| Status | `confirmed` can be acted on; `review-required` needs a quick human check |
| Evidence | The exact line, column and excerpt |
| Criterion | The WCAG success criterion to cite in tickets |
| Fix | A specific change to make |
| Verification | How to prove it is fixed |
| Limitations | Why it might be a false positive |



## Fix and verify

![Baseline, plan, fix, verify; repeat until nothing new is introduced](diagrams/fix-verify-loop.svg "The loop that proves a fix worked.")

```bash
rachnasutra audit .                                    # baseline: latest.md, latest.html, latest.json
rachnasutra plan-fixes --report rachnasutra-reports/latest.json    # writes fix-plan.md and fix-plan.html; changes no source
# ... edit your code ...
rachnasutra verify --report rachnasutra-reports/latest.json .      # writes verify.md and verify.html
```

Open `fix-plan.html` to see what to change, in order, with the fix and how to check it. Open `verify.html` afterwards: resolved, still open, and new findings are separate. `verify --report` exits with code 4 if your changes introduced new findings. It re-checks only what static rules can see. Still test with a keyboard and a screen reader.

## Token inventory

```bash
rachnasutra design-system inspect .
```

Writes `rachnasutra-reports/tokens.md` and `tokens.html`, and prints the same summary. The HTML page shows CSS custom properties, the share of colour usage that is hard-coded, and the most common colours, font sizes, spacing values and radii. Use it to plan a token system. `--no-report` prints the summary only.

## Accessibility-only view

```bash
rachnasutra accessibility . --json
```

## Configure

Create `rachnasutra.config.json` in the project root and check it:

```bash
rachnasutra config validate .
```

| Key | Effect |
|---|---|
| `exclude` | Paths or prefixes to skip |
| `disableRules` | Rule IDs to turn off |
| `failOn` | Default threshold for `audit` and `ci` when `--fail-on` is not passed |
| `extends` | Preset name or list. `design-quality` turns on seven opt-in design rules |
| `maxFiles` | File cap |
| `imageBudgetKb` | Size above which an image is flagged |

Pass `--preset design-quality` to turn those rules on for one run. They stay off by default.

## Install the skills in your AI IDE

Preview first, then install:

```bash
rachnasutra skills install --host claude --target . --dry-run
rachnasutra skills install --host claude --target .
```

| Host ID | Installs to |
|---|---|
| `claude` | `.claude/skills/` |
| `cursor` | `.cursor/skills/` |
| `codex` | `.agents/skills/` and a block in `AGENTS.md` |
| `copilot` | `.github/skills/` |
| `gemini` | `.gemini/skills/` (experimental) |

Then ask your assistant, for example:

> Use rachnasutra-prime to review this project's UI and suggest the most valuable accessible and responsive improvements with source evidence.

If you edit an installed skill, reinstalling reports a conflict instead of overwriting. Use `--force` to overwrite; a backup is kept in `.rachnasutra/backup/`. Remove with:

```bash
rachnasutra skills uninstall --host claude --target .
```

Files you modified are left in place.

## Use in CI

```bash
rachnasutra ci .                      # fails on confirmed high or critical findings
rachnasutra audit . --fail-on medium  # fails on any finding at or above medium
rachnasutra export --format sarif . > rachnasutra.sarif
```

See [Deployment and CI](11-deployment-and-ci.md) for a full workflow.

## What a clean result means

A report with zero findings means the static rules found nothing. It does **not** mean the interface is accessible, usable or well designed. Complete these manual checks before making any claim:

- Keyboard-only walkthrough of every key flow.
- Screen reader pass (NVDA or JAWS on Windows, VoiceOver on macOS and iOS, TalkBack on Android).
- 200% zoom and 320 px width reflow.
- Reduced-motion and high-contrast modes.
- Real devices and real content.

The WCAG checklist is in `skills/rachnasutra-access/references/wcag-22-aa-checklist.md`.

## Adopt on an existing project

Save a baseline with `rachnasutra baseline .`, then gate on new findings with `rachnasutra ci . --baseline`. Silence a reviewed finding with a comment that names the rule and gives a reason. See [Adopt on a legacy codebase](20-adopt-legacy.md).

## Check a rendered page

Browser mode needs Playwright, axe-core and a Chromium browser. It renders each page, runs axe-core and measures sideways overflow at 320, 390, 768, 1024 and 1440 pixels. Lighthouse runs on the first page.

```bash
rachnasutra audit . --mode browser                                   # serves ./index.html
rachnasutra audit . --mode browser --url http://localhost:3000 --routes /,/about
```

The source audit of the folder still runs. Routes must stay on the same site. If axe-core cannot run, the report says so as a tool error and a gate exits 5.

## Troubleshooting

See [troubleshooting](24-troubleshooting.md) for what you might see, why, and the fix.

## Getting help

Open an issue at https://github.com/shahvatsalofficial/rachnasutra/issues. Include the command, Node version, operating system and a minimal snippet. Do not post secrets or private code.

## Apply the safe fixes

```bash
rachnasutra fix .
rachnasutra fix . --apply
```

The first command prints a unified diff and writes nothing. The second shows the diff, asks you to type `yes`, writes the files and audits again. Without a terminal, add `--yes`. Only five rules have a patch: RS-A11Y-003 (zoom blocking), RS-A11Y-006 (positive tabindex), RS-A11Y-019 (email and tel autocomplete), RS-A11Y-022 (empty lang) and RS-RESP-001 (missing viewport meta). Silenced findings and files that are not valid UTF-8 are left alone. Setting tabindex to 0 can change the focus order, so test it with the keyboard.

## History and the container

`rachnasutra history <dir>` writes `history.md` and `history.html` from saved JSON reports. It counts findings. It does not compare screenshots. A container for the static CLI is `Dockerfile` (`node:22-bookworm-slim`). It does not add a browser.
