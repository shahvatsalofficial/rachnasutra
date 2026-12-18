# Release process

For maintainers and for any AI tool working in this repository (Claude Code, Cursor, Antigravity, Codex and others). The steps are the same for every tool. Do the steps in order and stop at the first one that fails.

Publishing is done by GitHub Actions with npm trusted publishing and provenance. Never publish from a laptop. Never add an npm token to the repository or to a workflow. Release only when the maintainer asked for a release.

## Before the release pull request

1. Every change merged since the last tag went in through a pull request with all required checks green. Check `git log vPREVIOUS..origin/main --oneline`.
2. `CHANGELOG.md` has the changes under `## Unreleased`. Breaking changes are listed first and say what a user must do.
3. A new report field or a changed meaning bumps `schemaVersion`; old reports must still pass `verify --report`.

## The release pull request

Branch `release/X.Y.Z` from `main`. Choose the number by [Semantic Versioning](https://semver.org/): a new rule, flag or command is a minor release; a fix is a patch; a removed or changed behaviour is called out and is a minor release while the version is below 1.0.

1. `npm version X.Y.Z --no-git-tag-version`.
2. `CITATION.cff`: `version` and `date-released`.
3. `docs/status.md`: "Last updated for". `documents/rachnasutra/00-overview.md`: "describes version". `documents/rachnasutra/12-roadmap-and-status.md`: "Capability status (X.Y.Z)".
4. `CHANGELOG.md`: rename `## Unreleased` to `## X.Y.Z` and add a new empty `## Unreleased` above it.
5. Test counts in the docs (`npm test` prints the number). Search for the old number and change every place. Do not add a count anywhere new.
6. `npm ci`, then run all of: `npm test`, `npm run typecheck`, `npm run verify`, `npm run samples`, `npm run diagrams`, `npm run images`, `npm run docs` (twice, the second run must change nothing), `npm audit`.
7. Pack and install the tarball in a clean folder: `npm pack`, `npm install ./rachnasutra-X.Y.Z.tgz`, then `npx rachnasutra verify` and `npx rachnasutra --version`. Delete the tarball and any `sbom.cdx.json` you made.
8. Search the diff for secrets and personal paths before you commit.
9. Open the pull request. Wait for the maintainer to approve it.

## Publish

1. The pull request has every required check green. The required checks are the eight `test` jobs in `ci.yml`.
2. Squash-merge with `gh pr merge N --squash --match-head-commit <sha>`. Never enable auto-merge.
3. Update local `main`, then tag the merge commit: `git tag -a vX.Y.Z -m "vX.Y.Z"` and `git push origin vX.Y.Z`. The tag must equal `package.json` `version`; the publish workflow refuses a mismatch and refuses a version that is already on npm.
4. Watch the `Publish` run until it ends. If it fails, nothing was published. Fix the cause with a new pull request; do not move the tag after a published version.
5. `gh release create vX.Y.Z --verify-tag --title vX.Y.Z --notes-file <notes>` with the changelog section.

## After the release

1. `npm view rachnasutra version` shows X.Y.Z. In a clean folder `npx rachnasutra@X.Y.Z --version` prints X.Y.Z, and `npm audit signatures` passes.
2. The Pages workflow ran, and the live site shows the new version.
3. The main branch runs (CI, CodeQL, Security, Quality, Scorecard, Docs site) all passed.
4. Record the release where your team tracks work. Link the pull requests and the release.

## One batch, one version

ClickUp parent `14yh2xk1r8f` still has 36 tasks in Contribution proposed (pulled 2026-12-08). Those 36 ship in one version. Do not cut a release per task. Do not publish that version while any acceptance line is still open, unless the maintainer has written that the line is waived.

Set a ClickUp task to Merged only when every acceptance line is met and the change is on `main` or in the release. Otherwise leave the status and comment what was analysed, what ran, the test command results, and every open line.

Do not add an OpenSSF Gold badge. Do not write Scorecard 10. The only Scorecard number in the README is the live badge. Gold is a bestpractices.dev result the maintainer submits, and only for criteria that are true.

Brand files come from the owner's Google Drive folder `Work / Open-Source / RachnaSutra AI / v2 - creative logo`. Do not redraw the logo. Do not commit a stand-in SVG as the brand. The README and the Pages site use those Drive files for the light lockup, the dark lockup, the mark, the favicon and the social card.

`main` is already protected: the eight `test` checks are required, force-push is off, and deleting the branch is off. Leave `enforce_admins` off so the owner is not locked out. Do not turn on GitHub's required approving reviews while that would block the owner. `vatsalshah-ai` reviews; they do not merge or release. The test job still fails a pull request that would put Code-Review below 3. That pull request needs an approving review from someone other than the author. An admin can still merge without it, and the Scorecard floor on `main` then fails. Do not lower the floor to get past that failure.

## If something went wrong

- A bad version on npm: do not unpublish unless it is under 72 hours old and the maintainer says so. Publish a patch release and deprecate the bad version with `npm deprecate`.
- A leaked secret: revoke it first, then clean the repository. A secret that was ever pushed is leaked.
