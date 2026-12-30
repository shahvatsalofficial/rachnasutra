# Roadmap and status

## Status legend

| Label | Meaning |
|---|---|
| implemented | Code exists and is covered by tests or captured output |
| adapter | Files follow the vendor's documented layout; not smoke-tested in the live host |
| experimental | Layout unconfirmed |
| planned | No code yet |
| not-available | The CLI states it is unavailable and exits with code 3 |

## Capability status (0.21.0)

| Area | Status | Notes |
|---|---|---|
| Static audit CLI, 57 rules | implemented | Tests and fixtures. Includes the 0.18.0 pack (marquee, blink, autofocus, new window, table headers, nested controls, image inputs, aria-hidden, dead links, select, fieldset, accesskey, extra h1, justify, point sizes, blocking scripts, data-URI images, fixed viewport width, infinite animation, file-name alt) |
| Measured colour contrast | implemented | Literal values only |
| JSON, Markdown, HTML, SARIF reports | implemented | Escaping tested |
| SARIF rule tags and help links | implemented | [Deployment and CI](11-deployment-and-ci.md) |
| `pr-comment` format and shared workflow | implemented | [Deployment and CI](11-deployment-and-ci.md) |
| JUnit, GitLab, Checkstyle, rdjson, CSV and summary formats | implemented | [CI recipes](27-ci-recipes.md) |
| Project setup (`init --apply`) and `doctor` checks | implemented | [User guide](05-user-guide.md) |
| Report contract and validation | implemented | `schemas/report.schema.json`, `validateReport` |
| Token inventory | implemented | Literal CSS values only |
| Fix plan and baseline verification | implemented | Fingerprint comparison |
| 13 Agent Skills | implemented | Structure verified by `verify`; behaviour depends on the host model |
| Install and uninstall with hash tracking | implemented | Tested |
| Claude Code, Cursor, Codex, Copilot hosts | adapter | Not smoke-tested live |
| Gemini CLI host | experimental | Path unconfirmed |
| Windsurf, Kiro, others | planned | Copy `skills/` manually |
| Browser audit (Playwright) | implemented when installed | `audit --mode browser`. Exit 3 if Playwright or a browser binary is missing |
| axe-core integration | implemented when installed | Runs inside the browser mode. Findings use `axe/` rule ids |
| Lighthouse and Core Web Vitals | partial | Browser mode attempts a lab run. Field data is not collected |
| Screenshots and visual baselines | implemented when installed | `visual baseline` and `visual compare` (byte compare) |
| Container image | implemented | `Dockerfile`, static CLI, no browser. Built on GitHub Actions Ubuntu. Not built on the maintainer PC |
| API or local-model provider modes | planned | Skills use the host model today |
| Report viewer dashboard | partial | One HTML report per run, plus `history` counts |
| Rule examples and per-rule tests | implemented | 57 rules, one failing and one passing case each |
| `fix`, baseline gate, disable comments with reasons, privacy modes | implemented | see [User guide](05-user-guide.md) |
| `acr` draft conformance table | implemented | Markdown and HTML. Not a conformance claim. See [Deployment and CI](11-deployment-and-ci.md) |
| Error codes, `--quiet`, shell completion | implemented | [Errors, exit codes and output modes](22-errors-and-exit-codes.md) |
| `history` command | implemented | Counts, per-rule table, badge and summary |
| `compare`, `support-bundle`, `owners`, `migrate`, Node API | implemented | See [Deployment and CI](11-deployment-and-ci.md) |
| `import` of pa11y, axe and Lighthouse JSON | implemented | Side-by-side note. Addresses are not opened. See [Deployment and CI](11-deployment-and-ci.md) |
| Planted benchmark corpus | implemented | Three pages. Live compare on 2026-12-14. Not the ACT score. See [Validation and benchmarks](16-validation-and-benchmarks.md) |
| Dockerfile | implemented | Static CLI only |
| Gujarati README | implemented | `README.gu.md` |
| ACT, axe-core and real-world validation | implemented | `npm run bench` re-measures seen and held-out ACT cases; see [Validation and benchmarks](16-validation-and-benchmarks.md) |
| Live host smoke tests | not done | protocol in [Host smoke tests](17-host-smoke-tests.md) |
| Blind re-test on new repositories | planned | |

## Milestones

### Next: rule depth and confidence

1. Maturity label for every rule. Precision and recall are published for each rule with an ACT match.
2. Explain pages for every rule.
3. A programmatic Node API and a semver policy for output.

### Evidence and trust

1. A blind re-test on repositories not used to tune the rules, and independent labelling of findings.
2. Live smoke tests of each host adapter.
3. Dogfooding: the tool's own reports and site checked with its own rules and with manual screen-reader tests.

### Then: runtime evidence

1. Browser mode v2: keyboard walk, zoom, emulation, annotated evidence.
2. Visual comparison with a perceptual diff instead of a byte compare.
3. Lighthouse lab data kept apart from field data.

### Later: platform and community

1. A GitHub Action, a pre-commit hook and an editor extension.
2. Windsurf and Kiro adapters.
3. Framework-aware parsing, monorepo support and a watch mode.

The same list, with the reasons, is in [ROADMAP.md](../../ROADMAP.md).

## Non-goals

Telemetry, hosted accounts, mandatory API keys, automatic global installs, numeric "UX scores" without full coverage, and any claim of legal compliance.

## Versioning policy

Semantic versioning. The report `schemaVersion` changes independently. Rule additions are minor changes; changing a rule's default severity or removing a rule is called out in `CHANGELOG.md`.

## Known gaps

| Gap | Impact | Plan |
|---|---|---|
| Cross-platform results | Windows and Linux with Node 22, 24 and 26 run in the blocking CI matrix. macOS is not run: GitHub cancels the job before a runner starts | Do not claim a macOS result |
| Spec folders (`packages/`, `workflows/`, `rules/`, `adapters/`) not created | None functionally; avoids empty modules | Split when browser module lands |
| Social preview image must be uploaded in the GitHub UI | Link previews show the default image until then | `assets/social-preview.png` is ready to upload |
| Host adapters unverified live | Install may need path tweaks for some hosts | Live smoke tests |

## How priorities are set

Priority follows user impact first (accessibility barriers that block tasks), then evidence quality (measured over inferred), then reach (hosts and frameworks used most). Suggestions are welcome as issues with a minimal example.
