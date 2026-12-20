# OpenSSF Scorecard

[OpenSSF Scorecard](https://scorecard.dev/) grades the project's own supply-chain habits. The [workflow](../.github/workflows/scorecard.yml) runs on every pull request, on every push to `main`, and weekly. It uploads SARIF to code scanning. It publishes the result for the README badge only when the event is not a pull request.

Live result: [scorecard.dev viewer](https://scorecard.dev/viewer/?uri=github.com/shahvatsalofficial/rachnasutra). The README badge reads that live result. This page records the floor.

## Floor

Public result on 2026-12-14T16:43:44Z for commit `72a4ff2cf64d607a2ea486773a6f2839661d79e4`. Scorecard v5.7.0. Overall **7.4**.

`docs/scorecard-floor.json` is that result. On a push to `main` and on the weekly run, `node scripts/scorecard-floor.mjs results.json` fails when the overall score or any named check is below the floor. An equal score passes. A higher score passes and prints a notice to raise the floor. A pull request still runs Scorecard, but that probe omits checks, so it is not compared with the floor. The required test job locks every number in the floor file, so a commit that lowers the file fails before merge. Never lower a number to make CI green. A score of 8 or higher is not required.

A score of `-1` means the probe did not score the check. The floor keeps `-1`. A later real score is a rise, not a pass to edit the file downward.

## Checks

| Check | Floor | Why |
|---|---|---|
| Dangerous-Workflow, Token-Permissions, Binary-Artifacts, Dependency-Update-Tool, Security-Policy, Vulnerabilities, Packaging, License, CI-Tests | 10 | Passing on this scan |
| Pinned-Dependencies | 9 | Actions are pinned to a commit. One `npm install` of the packed tarball in `ci.yml` is not pinned by hash. The corpus workflow must not add a second `npm install` |
| SAST | 9 | CodeQL is detected. 27 of 30 commits were scanned |
| Code-Review | 3 | Integer score is `10 * approved / changesets` over the last 30 commits. A different person must approve or merge. An approved bot changeset is ignored. A self-merge does not count. The 2026-12-14 public result was 6/20, score 3. The push of `c90288b` on 2026-12-18 was 3/21, score 1, so the overall score fell to 7.2. On 2026-12-20 the same window, measured with `node scripts/scorecard-code-review.mjs`, was 0/19, score 0. Six approvals from someone other than the author, on pull requests still in that window, bring the score back to 3 (6/19). The test job rejects a pull request that would leave the score below 3. Do not lower this floor |
| Maintained | 0 | The project is under 90 days old |
| Contributors | 0 | Needs contributors from at least three organisations |
| CII-Best-Practices | 0 | No bestpractices.dev badge. Gold is not claimed |
| Fuzzing | 0 | No fuzzing integration |
| Signed-Releases | -1 | The probe said "no releases found". npm releases carry provenance. This is not a score of 10 |
| Branch-Protection | -1 | The default token cannot read classic branch protection. This is not a score of 10 |

Rules that stay in force: no force push or delete on `main`, actions pinned to a commit, least-privilege `permissions`, `SECURITY.md` kept current.
