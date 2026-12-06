# OpenSSF Scorecard

[OpenSSF Scorecard](https://scorecard.dev/) grades the project's own supply-chain habits. The [workflow](../.github/workflows/scorecard.yml) runs weekly and on every push to `main`, uploads SARIF to code scanning and publishes the result for the README badge.

Live result: [scorecard.dev viewer](https://scorecard.dev/viewer/?uri=github.com/shahvatsalofficial/rachnasutra).

## Where it stands

Score 7.1 of 10 in the scan of 2026-12-05 (Scorecard v5.7.0). Read the live number, not this one.

| Check | Score | Why, and what would change it |
|---|---|---|
| Dangerous-Workflow, Token-Permissions, Binary-Artifacts, Dependency-Update-Tool, Security-Policy, Vulnerabilities, Packaging, License, CI-Tests | 10 | Passing |
| Pinned-Dependencies | 9 | All actions are pinned to a commit. One `npm install` of the packed tarball in `ci.yml` is not pinned by hash |
| SAST | 8 | CodeQL is detected but checked 12 of 27 commits. It rises as new commits are all scanned |
| Code-Review | 0 | One maintainer merges their own pull requests. A second reviewer is needed |
| Maintained | 0 | The project is under 90 days old. This rises with time |
| Contributors | 0 | Needs contributors from at least three organisations |
| CII-Best-Practices | 0 | Needs the owner to register at [bestpractices.dev](https://www.bestpractices.dev/) and answer the questions |
| Fuzzing | 0 | No fuzzing in use. A property-test library such as `fast-check` counts |
| Signed-Releases | not scored | "No releases found" when last read. Releases carry npm provenance; a signature file as a release asset would score |
| Branch-Protection | not scored | The default token cannot read branch protection rules. A fine-grained token with read access to repository administration would |

Rules that stay in force: no force push or delete on `main`, actions pinned to a commit, least-privilege `permissions`, `SECURITY.md` kept current.
