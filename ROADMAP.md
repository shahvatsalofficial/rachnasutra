# Roadmap

What each feature does today is in [docs/status.md](docs/status.md). This page lists what shipped and what comes next. Dates are left out on purpose: an item ships when it is tested. Every change is in [CHANGELOG.md](CHANGELOG.md).

## Shipped

- **0.20.1:** inline `style` contrast uses the 3:1 large-text limit of WCAG 1.4.3.
- **0.20.0:** `benchmark` compares three planted pages with axe-core, Lighthouse and Pa11y. The 2026-12-14 run caught every planted check. That run is not the ACT score.
- **0.19.0:** `import` reads pa11y, axe and Lighthouse JSON, maps a WCAG level, ignored rules and addresses, and writes a side-by-side note. Addresses are not opened. Script configs are not run.
- **0.18.0:** twenty more static rules, Vue/Svelte/Astro template rewrite, pixel diff, and `browser-check`. The new rules have fixtures, not a new ACT score. Lighthouse mobile on the deployed site was 90 or higher in all four categories on the home, brand, FAQ, and rules pages. That is not a WCAG certificate.
- **0.18.0:** twenty more static rules, Vue/Svelte/Astro template rewrite, pixel diff, and `browser-check`. The new rules have fixtures, not a new ACT score. Lighthouse mobile on the deployed site was 90 or higher in all four categories on the home, brand, FAQ, and rules pages. That is not a WCAG certificate.
- **0.17.0:** `watch` on changed files, `agents` marked blocks, a dated comparison page, and a verify-this-package page. Live agent smoke, cosign, and a byte-identical rebuild are not in this release.
- **0.16.0:** `tokens --compare`, `workspaces`, `mcp` on stdin, `docs`, `presets`, `cache`, and four i18n rules. Live host smoke, the Marketplace listing, and captioned GIFs are not in this release.
- **0.15.0:** `compare`, history budgets and per-rule counts, a local support bundle, CODEOWNERS export, config migrate, and a Node API.
- **0.14.1:** `acr` evidence links to the audit report. Manual criteria stay Not Evaluated until a person signs them. The draft says it is not a VPAT and not a legal claim.
- **0.14.0:** `acr` writes a draft WCAG 2.2 table in Markdown and HTML. It does not claim conformance. Explain, coverage, the v2 brand and the Mix theme are in this release too.
- **0.13.0:** SARIF with WCAG tags and rule links, a `pr-comment` format, a shared workflow that keeps one pull request comment up to date, a weekly audit example, community files and a Scorecard badge
- **0.12.0:** report formats for GitLab, Azure Pipelines, Jenkins, Bitbucket, CircleCI and reviewdog with a recipes page, and a first-run setup (`init --apply`) with a stronger `doctor`
- **0.11.0:** line numbers that match the editor for every line ending, UTF-16 files read, valid SARIF addresses, Windows-style excludes, a support matrix, and plain-language FAQ, glossary, role guides, troubleshooting and tutorial
- **0.10.0:** `--quiet`, error codes (`RS-E001` and so on) with a page of causes and fixes, `completion` for four shells, the `fix` command, `PRIVACY.md` with a no-network test, a per-file time limit, scanner hardening, safer skill wording, security and quality workflows, a written release process
- **0.9.0:** stable finding ids, Node 22, a software bill of materials, browser mode for a running site (`--url`, `--routes`) with five viewport widths
- **0.8.0:** reasons on disable comments, more file types, CSS-in-JS shapes, a JSON schema for the config file
- **0.7.0:** per-command help, partial-scan reporting, `--redact-paths`
- **0.6.x:** gating that cannot pass by accident, a baseline, report themes, redaction of unquoted credentials
- **0.5.0 and before:** 33 rules, JSON, Markdown, HTML and SARIF reports, 13 agent skills, host adapters, Playwright browser mode, validation against W3C ACT test cases, axe-core and 12 public repositories

## Next

1. Rule quality: more precise contrast, published precision and recall for every rule, a maturity label on each rule
2. Explain pages for every rule
3. A programmatic Node API and stable, versioned output
4. Report design: remembered theme, filters, a compare view
5. A GitHub Action and a pre-commit hook
6. Live smoke tests of each host adapter, then upgraded support labels
7. Framework-aware parsing for Vue, Svelte, Angular and Astro

There are no release dates: a release goes out when tested changes are waiting. The order can change. Suggestions are welcome as issues with a small example.

## Not planned

Telemetry, hosted accounts, mandatory API keys, automatic global installs, a single "accessibility score", and any claim of legal compliance.
