# Community and contributors

How to get help, how to help, and who decides.

## Get help

Ask a question in [Discussions](https://github.com/shahvatsalofficial/rachnasutra/discussions). Report a crash or a wrong result as an [issue](https://github.com/shahvatsalofficial/rachnasutra/issues/new/choose). See the [support page](../../SUPPORT.md) for security problems and reply times.

## Your first contribution in about 10 minutes

A wrong result with a small example is the most useful gift. You need no code for it: open an issue, pick "False positive or false negative" and paste a few lines.

For a small change in the files, follow the steps in the [contributing guide](../../CONTRIBUTING.md).

## Who decides

One maintainer decides and releases. An external reviewer, [vatsalshah-ai](https://github.com/vatsalshah-ai), is asked to review every pull request and does not merge or release. The rules, and the licence of contributions, are in [governance](../../GOVERNANCE.md). Behaviour rules are in the [code of conduct](../../CODE_OF_CONDUCT.md). Plans are in the [roadmap](../../ROADMAP.md).

## Contributors and thanks

Everyone who has changed the code is listed on [GitHub's contributor page](https://github.com/shahvatsalofficial/rachnasutra/graphs/contributors). A reported problem that leads to a fix counts too: the maintainer thanks the reporter in the issue.

## Delivery rules

Every pull request is checked against these rules by `npm run check:delivery`.

- No macOS runners in CI.
- CODEOWNERS lists @vatsalshah-ai.
- The main ruleset asks for 0 approvals and no code owner review.
- No pull request job waits for a manual approval.
- No blocking Lighthouse, live-URL or online vulnerability check on pull requests.
- Every job has timeout-minutes of 10 or less.
