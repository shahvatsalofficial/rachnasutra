# Can I run it with pre-commit?

Yes. Add the README recipe to your pre-commit config. The hook checks the same file types as the command line and passes those file names to the CLI. A high finding fails the commit. The scan makes no network call. Continuous integration runs try-repo on a planted bad file and a clean file.

Checked on 2026-12-30. See the deployment page.
