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

## If something went wrong

- A bad version on npm: do not unpublish unless it is under 72 hours old and the maintainer says so. Publish a patch release and deprecate the bad version with `npm deprecate`.
- A leaked secret: revoke it first, then clean the repository. A secret that was ever pushed is leaked.
