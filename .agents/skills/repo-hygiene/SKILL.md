---
name: repo-hygiene
description: Keep this repository free of leftover files and keep the public README and docs site showing the logo. Use when adding, generating or finishing any change in RachnaSutra AI.
---

# Repository hygiene

`AGENTS.md` is the source of these rules. This skill is for maintainers of this repository. It is not one of the 13 product skills in `skills/`.

## Before you stop

1. List every file this change created.
2. Keep a file only when the build, the tests, the published package or the docs site still read it.
3. Delete the rest in this same change. That includes scratch notes, prototypes, debug dumps, one-off scripts, screenshots, logs and `rachnasutra-reports/`.
4. `git status` shows only the files the change needs.

## Public face

- `README.md` shows `assets/logo.svg` with a text alternative.
- The GitHub Pages site shows the same mark: favicon, header and footer, from `documents/rachnasutra/html/images/logo.svg`. `npm run docs` copies it. Do not remove the copy step.
- Do not hard-code a test count, a Node version or a score unless this change measured it. The CI badge is the live test result.

## Never commit

`node_modules/`, `dist/`, `coverage/`, `.env`, `scratch/`, `tmp/`, `*.tmp`, `.playwright-mcp/`.
