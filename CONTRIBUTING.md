# Contributing

Thanks for helping. Keep changes small and evidence-backed.

## Your first contribution in about 10 minutes

1. Pick an issue labelled [good first issue](https://github.com/shahvatsalofficial/rachnasutra/contribute), or fix a sentence in the docs that confused you.
2. Fork the repository, clone your fork and create a branch.
3. Run `npm install` and `npm test`.
4. Make the change. For a docs page, edit the Markdown, then run `npm run docs`.
5. Open a pull request and fill in the checklist.

No code? Report a wrong result with a few lines that show it. Questions go to [Discussions](https://github.com/shahvatsalofficial/rachnasutra/discussions); see [SUPPORT.md](SUPPORT.md). Who decides, and the licence of contributions: [GOVERNANCE.md](GOVERNANCE.md).

Do not open an issue that only asks the maintainers to run GitLab, Azure Pipelines, Jenkins, Bitbucket, CircleCI, WSL, pnpm, Yarn or Bun. Those hosts are not in CI. The recipe commands are already tested. Open an issue only when you have a log that shows a command failed.

## Setup

```bash
git clone https://github.com/shahvatsalofficial/rachnasutra.git
cd rachnasutra
npm install
npm test
npm run verify
```

Node.js 22 or newer (Node 20 on a best-effort basis). The CLI has no runtime dependencies; do not add one without discussion.

## Add an audit rule

1. Add detection in `src/rules.ts` and an entry in `RULE_CATALOG`.
2. Give it: rule ID (`RS-<AREA>-<NNN>`), WCAG criterion if any, severity, honest confidence, user impact, fix, verification and limitations.
3. Add a true-positive and a false-positive test in `test/rachnasutra.test.mjs` using small inline fixtures.
4. Update [docs/rubric.md](docs/rubric.md).

Confidence is `high` only for deterministic patterns or measurements. Anything heuristic is `medium` or `low`, which becomes `review-required`.

## Add or change a skill

Edit `skills/<name>/SKILL.md` (directory name equals frontmatter `name`). Required sections are checked by `npm run verify`. Keep the file under 500 lines; put long checklists in `references/`.

## Add a host adapter

Add an entry to `HOSTS` in `src/adapters.ts`, cite the vendor documentation, mark support `experimental` until smoke-tested in the real host, and update [docs/compatibility.md](docs/compatibility.md).

## Pull requests

Describe what changed and how it was verified. Do not commit real secrets or personal data. Do not make marketing claims (compliance, coverage, speed-ups) without evidence.

## Manual path

Automation handles merges, reverts, reruns and releases, and each one still works by hand. `npm run manual` prints the commands. Add `--run` to run them.

| Task | GitHub UI | Command |
|---|---|---|
| Merge | **Squash and merge** on the pull request | `npm run manual -- merge 42` |
| Revert | **Revert** on the merged pull request | `npm run manual -- revert 0123abc` |
| Rerun | **Re-run failed jobs** on the run | `npm run manual -- rerun 123456` |
| Release | **Actions → Publish → Run workflow** on `main` | `npm run manual -- release` |

The safety net (`.github/workflows/safety-net.yml`) starts missing checks on `main`, opens one `main-red` issue when `ci-gate` fails, and opens a revert pull request only for a bot merge. Opening that pull request needs the GitHub App described under dependency updates.

## Dependency updates

Dependabot opens weekly updates. After `ci-gate` finishes, `scripts/dependabot-automerge.mjs` decides whether to auto-merge.

- Allowed: patch and minor updates to dev dependencies, and patch updates to runtime dependencies.
- Held: anything else, including every GitHub Actions and Docker update and every major bump. A held update gets the `needs-attention` label and one comment with the reason.
- Kill switch: set the repository variable `AUTOMERGE_ENABLED` to `false`. Auto-merge runs only when it is `true` and `main` requires `ci-gate`.

By hand: `gh pr merge N --squash`, `gh pr update-branch N --rebase`, `gh pr close N`, or comment `@dependabot rebase`.

## Delivery rules

`npm run check:delivery` enforces these on every pull request.

- No macOS runners in CI.
- CODEOWNERS lists @vatsalshah-ai.
- The main ruleset asks for 0 approvals and no code owner review.
- No pull request job waits for a manual approval.
- No blocking Lighthouse, live-URL or online vulnerability check on pull requests.
- Every job has timeout-minutes of 10 or less.
