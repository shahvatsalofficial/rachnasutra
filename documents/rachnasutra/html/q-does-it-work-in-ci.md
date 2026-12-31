# Does it work in CI?

Yes. The GitHub Action runs the audit in another repository and can upload SARIF. The ci command exits with code 1 only for confirmed problems, so a merge gate can rely on that code. A reusable workflow can post one comment and edit it later. Fork pull requests get the job summary.

Checked on 2026-12-30. CI recipes are on the docs site.
