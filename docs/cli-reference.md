# CLI reference

`rachnasutra <command> [path] [options]`. Default path is `.`.

| Command | What it does | Writes files? |
|---|---|---|
| `init` | detect framework, package manager, CI and hosts; propose a config file and an `audit:ui` script (`--ci` adds a GitHub Actions workflow) | only with `--apply`, after you confirm (`--yes`) |
| `doctor` | Node, config file, write access, hosts, installed-file drift, Playwright, network note; exit 1 on a problem | no (makes and removes one empty folder to test writing) |
| `hosts` | list adapters | no |
| `skills list` | list bundled skills | no |
| `skills install --host <id> [--target dir] [--dry-run] [--force]` | install skills; conflicting files block unless `--force` (backup kept) | yes, inside target |
| `skills uninstall --host <id>` | remove only unmodified files it installed | yes |
| `audit` | static audit; writes `latest.md`, `latest.html`, `latest.json` to `./rachnasutra-reports` by default; `--no-report`, `--format <list>` of `json,md,html,sarif,junit,gitlab,checkstyle,rdjson,csv,summary,pr-comment`, `--out dir`, `--json`, `--fail-on <sev>`, `--no-excerpts`, `--allow-empty` | yes, report files (skip with `--no-report`, `--json` or `--format` without `--out`) |
| `accessibility` | audit limited to the accessibility category; same report files as `audit` | yes (same options) |
| `design-system inspect` | token inventory; writes `tokens.md` and `tokens.html` to `./rachnasutra-reports` (`--out`, `--no-report`, `--json`) | yes, unless `--no-report` or `--json` |
| `tokens --compare <file> [path]` | DTCG or Figma Variables file against colours, spacing and type in code. No network. Writes `tokens-compare.md` and `tokens-compare.html` with a swatch list and contrast pairs. Not a conformance claim | yes, unless `--no-report` or `--json` |
| `workspaces [path]` | npm, pnpm, yarn and nx package roots from local files | no |
| `mcp` | JSON-RPC tools on stdin: audit, explain, plan_fixes, verify, tokens. `--root` keeps paths inside the workspace. No socket. Live host smoke is not done | no |
| `docs` | print the bundled handbook path. No network. `--offline` rejects browser mode and `--url` | no |
| `watch [path]` | re-audit files whose size or mtime changed. `--once` prints and exits. Without `--once` the report is served on 127.0.0.1 only. macOS is not in CI | no |
| `agents [path]` | print a marked block for CLAUDE.md, AGENTS.md, Copilot instructions and a Cursor rule. `--apply` writes only that block. A live agent session is not run | only with `--apply` |
| `plan-fixes --report file` | ordered fix proposal; writes `fix-plan.md` and `fix-plan.html` next to the JSON report (`--out`, `--no-report`) | yes, unless `--no-report` or `--json` |
| `verify` | validate package skills, docs and links | no |
| `verify --report file [path]` | re-audit and compare to a baseline; writes `verify.md` and `verify.html` next to the JSON report (`--out`, `--no-report`, `--json`) | yes, unless `--no-report` or `--json` |
| `export --format <name>` | one report format to stdout (default SARIF 2.1.0) | no |
| `ci` | audit with JSON default, default gate `confirmed-critical` | no |
| `config validate` | validate `rachnasutra.config.json` | no |
| `baseline [path]` | accept current findings; a second run only removes fixed ones (`--force` accepts new ones, `--baseline file`, `--dry-run`) | yes, `.rachnasutra/baseline.json` |
| `acr [path]` | draft WCAG 2.2 table; writes `acr.md` and `acr.html`. Evidence links to `latest.html`. A criterion with no automated check stays Not Evaluated. `--signoff file` applies named human decisions. The draft never says Supports on its own and is not a VPAT | yes, unless `--dry-run` |
| `history [dir]` | counts in saved JSON reports; writes `history.md`, `history.html`, `badge.json` and `history-summary.md`. `--budget <n>` exits 1 when high or critical findings exceed n | yes, unless `--dry-run` |
| `compare <before> <after>` | resolved, new and remaining findings; writes `compare.md` and `compare.html`. `--hide-paths` hides paths. `--pdf` needs Playwright | yes, unless `--dry-run` |
| `support-bundle [path]` | local zip of version and redacted config. Asks first. Never uploads. `--debug` writes a redacted log | yes, the zip |
| `repro <file> --line <n>` | print a short slice of one file. `--apply` writes it | only with `--apply` |
| `owners --report <file>` | group findings with CODEOWNERS; writes `owners.md`, `owners.csv` and `owners-github.md` | yes, unless `--dry-run` |
| `browser-check [path]` | tab order, 200% and 400% reflow widths, reduced motion, forced colors, dark, targets under 24px, one crop. Needs Playwright | yes, `.rachnasutra/browser-v2/` |

`audit --mode browser` and `visual baseline` / `visual compare` launch Playwright when it is installed. `visual compare` is a pixel diff with `--tolerance` (default 0) and writes `diff.png`. It is not a byte compare. `--mask` paints those selectors flat before the shot. `--url` tests a running site and `--routes /,/about` several pages on it. Overflow is measured at 320, 390, 768, 1024 and 1440 px; an axe-core failure is a tool error, not a finding. Exit 3 when Playwright or a browser binary is missing, or when the folder has no `index.html`. No result is invented.

## Options

Write a value as `--key value` or `--key=value`. An unknown flag, a missing value or a bad value exits 2 before any work starts.

- `--out dir` without `--format` writes `md`, `html` and `json`. Several formats need `--out`.
- `--no-excerpts` replaces source excerpts with `[omitted]` and records only the project folder name. Titles can still quote short source text, such as link wording.
- `--allow-empty` lets a gate pass when no supported file was found.
- `--allow-partial` lets a gate pass when the scan stopped at a limit or a file was unreadable. Reports always state a partial scan.
- `--redact-paths` replaces file paths with stable placeholders such as `file-1a2b3c4d.tsx`. Source excerpts can still mention paths, so add `--no-excerpts` to drop them.
- `rachnasutra <command> --help` lists the options of one command. A mistyped flag suggests the closest name.
- `--baseline` or `--baseline file.json` (or the `baseline` config key) makes `audit`, `accessibility` and `ci` gate on new findings only. A missing baseline file exits 2.
- `rachnasutra-disable-next-line`, `-line` and `-file` comments with a rule ID and a reason after `--` silence a finding; `until=YYYY-MM-DD` expires it.
- `.rachnasutraignore` in the scan root lists path prefixes to skip.

## Exit codes

`0` ok, `1` findings at or above `--fail-on` (or install conflict), `2` usage or invalid config, `3` capability not available, `4` verification failed, `5` error, or a gate that could not see the whole project (file or time limit reached, unreadable files, or no supported file).

A path that does not exist or is not a directory exits 2.

Every error line starts with a code such as `RS-E001`. Causes and fixes: [Errors, exit codes and output modes](../documents/rachnasutra/22-errors-and-exit-codes.md). Output has no colour, spinner or cursor codes, so `NO_COLOR` and `FORCE_COLOR` change nothing. `--quiet` (audit, accessibility, ci) prints no summary; a report on standard output and errors still print.

## completion

`rachnasutra completion bash|zsh|fish|powershell` prints a tab-completion script for command names and flags.

`--fail-on` accepts `critical|high|medium|low|info` or `confirmed-critical` (any confirmed finding with severity critical or high).

## Config: `rachnasutra.config.json`

```json
{ "exclude": ["vendor", "public/legacy"], "disableRules": ["RS-TOK-001"], "failOn": "high", "maxFiles": 5000, "timeBudgetMs": 15000, "imageBudgetKb": 500 }
```

`baseline` names a baseline file relative to the scan root. Editors can validate the file with `"$schema"` pointing to [config.schema.json](../schemas/config.schema.json). Unknown keys and unknown rule IDs are rejected by `config validate`.

## fix

`rachnasutra fix [path] [--suggest|--apply] [--yes] [--json]`. Prints patches (default) or applies them after confirmation and re-audits. Exit 2 when `--apply` has no terminal and no `--yes`; exit 4 when the re-audit shows new findings or a file changed under the patch.

## explain

`rachnasutra explain <rule-id>` explains one rule: who is affected, how to test by hand, typical fix time, before and after lines, and the standards mapping. `--list` prints every rule id. `--json` prints the same data as JSON.

## coverage

`rachnasutra coverage` prints the WCAG 2.2 level A and AA matrix (55 criteria) with the rules that look at each one, plus the EN 301 549 and Section 508 clause. `--out <dir>` also writes `wcag-coverage.md` and `wcag-manual-checklist.md`. A criterion with a rule is only Partial: static checks cannot prove it. The mapping is not legal advice and not a conformance claim.
