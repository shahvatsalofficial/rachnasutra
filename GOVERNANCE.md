# Governance

How decisions are made in this project. It is small, so the rules are short.

## Roles

| Role | Who | Can do |
|---|---|---|
| Maintainer and release owner | [@shahvatsalofficial](https://github.com/shahvatsalofficial) | Merge, release, set the roadmap, moderate |
| External reviewer | [@vatsalshah-ai](https://github.com/vatsalshah-ai) | Review pull requests. Does not merge or release |
| Contributor | Anyone who opens an issue, a discussion or a pull request | Propose any change |

GitHub requests a review from both code owners on every pull request. The list is in [.github/CODEOWNERS](.github/CODEOWNERS). [@vatsalshah-ai](https://github.com/vatsalshah-ai) has write access on this repository, so GitHub can deliver that request. A new maintainer is added by the current maintainer after several good contributions. The change is made in this file and in CODEOWNERS.

## Decisions

- Small changes are decided in the pull request.
- A change that breaks existing use, adds a runtime dependency, adds network access or changes what the tool writes starts as an issue or a discussion.
- The maintainer decides. A refusal comes with the reason.
- Some things are not open for change: no telemetry, no required API key, no claim of legal compliance. See [ROADMAP.md](ROADMAP.md).

## Releases

Only the release owner starts a release, by the steps in [docs/release.md](docs/release.md). There are no fixed dates: a release goes out when tested changes are waiting. Security fixes do not wait for other work.

## Licence of contributions

There is no contributor licence agreement (CLA) and no sign-off line (DCO). Section 5 of the [Apache License 2.0](LICENSE) applies: what you submit for inclusion is licensed under Apache-2.0. By submitting, you confirm you have the right to do so.
