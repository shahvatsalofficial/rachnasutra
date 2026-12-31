# Security and privacy

## Summary

RachnaSutra is designed so that running it cannot send your code anywhere and cannot change your files unless you ask. This document lists the controls, the threat model, how each control is tested, and the residual risks.

## Data handling

| Data | Handling |
|---|---|
| Source code | Read locally; never transmitted by the CLI |
| Report excerpts | Truncated to 160 characters; secrets masked |
| Reports | Written by `audit` and `accessibility` to `./rachnasutra-reports` (or `--out`); skip with `--no-report`; the folder is git-ignored and never scanned |
| Telemetry | None |
| Network | None; the package contains no network code |
| Credentials | Never requested, stored or read by the CLI |
| Model calls | None from the CLI; skills use the host's model under the host's policy |

When skills run inside an AI IDE, the code the assistant reads is processed by that IDE's model provider under the user's agreement with that provider. That is outside RachnaSutra's control; check your provider's data policy.

## Threat model

| # | Threat | Control | Test |
|---|---|---|---|
| T1 | Malicious file content tries to steer the audit | Files are data; the CLI never executes or evaluates them | "prompt-injection text in audited files does not change results" |
| T2 | Skill instructions are subverted by repository text | Skills tell the model to treat repository text as data and to ask before acting | Review of skill text; `verify` ensures a Safety section |
| T3 | Path traversal through flags or config | `safeJoin`; output and install targets resolved and contained | "security: traversal rejected..." |
| T4 | Symlink escape | Symlinks are never followed | Walk implementation; counted in `skipped.symlinks` |
| T5 | Secret leakage into reports | Redaction on excerpts and rendered text | "redact masks secrets; excerpts never leak them" |
| T6 | Script injection in HTML or Markdown report | All dynamic values escaped; one inline script with no remote assets | "repository text cannot add HTML or remote images to any report" |
| T7 | Table or markup breakage in Markdown | Cell escaping | Same test |
| T8 | Overwriting user-edited files | Hash manifest, conflict detection, backup, `--force` | "install/uninstall: dry-run, hash tracking, conflict, preserve edits" |
| T9 | Resource exhaustion on huge repositories | File, size and time budgets; hit caps per rule and file | "walk skips node_modules, respects file limit and flags truncation" |
| T10 | Supply-chain compromise | Zero runtime dependencies; dev dependencies pinned by lockfile; CI uses read-only permissions | `npm ls --omit=dev` in CI |
| T11 | Silent success on unavailable features | Exit code 3 and message | "CLI: exit codes, json, not-available honesty..." |
| T12 | A hostile file hangs or crashes the scan | Bounded pattern repeats and template nesting | "hostile input does not hang the scan" |
| T13 | An audit changes the audited folder | No write path outside the report folder | "read-only guarantee: an audit changes nothing in the audited folder" |

## Controls in detail

1. **Audited files are never modified.** The only write paths are report files from `audit` and `accessibility`, `skills install` and `skills uninstall`.
2. **Path containment.** `safeJoin` rejects any resolved path outside the root.
3. **Bounded work.** Defaults of 5,000 files, 512 KB per file, 100 MB in total, 15 seconds to read the tree and 10 seconds of rule time per file. A file that times out makes the scan partial, so a gate does not pass.
4. **Redaction patterns.** AWS keys, GitHub tokens (classic and fine-grained), OpenAI-style keys, Slack tokens, Google API keys, private key headers, Stripe and npm tokens, JWTs, bearer tokens, passwords in URLs and connection strings, quoted credential assignments, upper-case environment assignments, and unquoted YAML or properties values after a credential name. Unquoted values that contain spaces, quotes or brackets are not recognised.
   `--no-excerpts` leaves source text out. `--redact-paths` replaces file paths with placeholders; excerpts can still mention paths, so use both before sharing outside your team. A test places marker secrets in a sample project and fails if one appears in any output file.
5. **Report safety.** HTML uses one inline script for search and copy, and no external requests, so it can be opened offline and emailed safely. Without script every finding is still listed.
6. **CI permissions.** Workflows start with read access; a job that needs to write (publishing, Pages, security results) asks for it itself. [Checks on this repository](11-deployment-and-ci.md#checks-on-this-repository) lists the scans.
7. **No elevated credentials** are used for pull requests from forks.

## Browser mode requirements not yet met

Browser mode exists and runs only when asked for. Before any server use it still needs explicit authorization, an origin allowlist, blocked cloud-metadata and internal addresses in server mode, credentials from a user-managed secret store, screenshot masking, and must run isolated from the repository.

## Residual risks

| Risk | Note |
|---|---|
| Redaction is pattern-based | Unusual secret formats can pass through. Do not publish reports without review |
| Regex parsing | Open-ended repeats are bounded and fuzzed with repeated input. Inputs not yet tried could still be slow, and a file that exceeds the time limit is stopped and named |
| AI host behaviour | Skills reduce but cannot eliminate prompt-injection risk in a model |
| HTML and JSON reports include two source lines either side of each finding | Redacted by the same patterns; omitted with `--no-excerpts` |
| Report files contain code excerpts | Treat reports as sensitive as source, or run with `--no-excerpts` (titles can still quote short source text) |

## Responsible disclosure

Report vulnerabilities privately through GitHub: https://github.com/shahvatsalofficial/rachnasutra/security/advisories/new. Target response: acknowledgement within 7 days, status within 30 days, best effort. See `SECURITY.md`.

## Hardening checklist for adopters

- Pin the version in CI (`npx github:shahvatsalofficial/rachnasutra#<tag>`) once tagged releases exist.
- Review `reports/` before sharing.
- Do not run any tool on code you are not authorized to review.
- Keep AI IDE permissions narrow; require approval for edits.

## Security checks

These jobs run on every pull request and feed `ci-gate`:

| Job | What it checks |
|---|---|
| `codeql` | Code and workflow analysis with CodeQL |
| `dependency-review` | Changes to dependencies |
| `zizmor` | Workflow security. High severity findings fail, lower ones are reported |
| `secret-scan` | The full git history, with a pinned gitleaks and a reasoned allow list |
| `licences` | Licences of development dependencies and packaged files |

`npm audit` runs weekly and opens one issue when it finds a problem. `scripts/security-settings.mjs` checks the repository security settings every week.
