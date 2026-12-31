# Technical reference

## Runtime and build

| Item | Value |
|---|---|
| Language | TypeScript 5.9 compiled to ES2022 modules |
| Runtime | Node.js 22 or newer (Node 20 on a best-effort basis) |
| Runtime dependencies | None |
| Dev dependencies | `typescript`, `@types/node`, and optional browser tools `playwright`, `@axe-core/playwright`, `lighthouse` |
| Entry point | `dist/cli.js` (bin `rachnasutra`) |
| Tests | `node --test` (runs `test/*.test.mjs`); 305 tests |
| Build | `npm run build` (`tsc`) |

## Result model

Defined in `src/types.ts`.

### Finding

| Field | Type | Meaning |
|---|---|---|
| `id` | `RS-NNNN` | Sequential after deterministic sorting; stable for identical input |
| `rule` | string | Rule ID such as `RS-A11Y-001` |
| `category` | enum | accessibility, responsive, visual, performance, design-system, content, motion, usability, trust |
| `title` | string | Human-readable summary |
| `severity` | enum | critical, high, medium, low, info |
| `confidence` | enum | high, medium, low |
| `status` | enum | `confirmed` when confidence is high, otherwise `review-required` |
| `file`, `line`, `column`, `endLine`, `endColumn` | string, number | Location, relative to the audited root. Columns are 1-based. `endColumn` is exclusive, as SARIF defines it. Fingerprints do not use the column. |
| `evidence` | array | `{ path, line, column, endLine, endColumn, excerpt }`, with excerpt redacted and truncated to 160 characters |
| `criterion` | string | WCAG success criterion when applicable |
| `user_impact`, `recommended_fix`, `verification`, `limitations` | string | Required narrative fields |
| `fingerprint` | string | First 12 hex characters of SHA-256 over `rule|file|excerpt` |

### AuditResult

`schemaVersion` (`1.1.0`; reports saved as `1.0.0` still work with `verify`), `tool`, `generatedAt`, `root`, `mode` (`static`), `filesScanned`, `fileTypes`, `skipped` counters, `truncated`, `findings`, `coverage`, `tokens`, `limitations`. The JSON report adds a `summary` object with counts.

### Coverage entry

`{ category, state, detail, checks }`, where `state` is `evaluated`, `partial`, `not-run` or `not-applicable`. In 0.1.0 no category is `evaluated`, because static analysis alone cannot fully evaluate any of them.

## File walking (`src/fsutil.ts`)

- Always ignores: `node_modules`, `.git`, `.venv`, `venv`, `__pycache__`, `.next`, `.nuxt`, `.svelte-kit`, `.idea`, `.vscode`, `.rachnasutra`, `rachnasutra-reports`, `graphify-out`.
- Ignores `dist`, `build`, `out`, `target`, `vendor`, `coverage` and `reports` only at the scan root or beside a project file (`package.json`, `pom.xml`, `Cargo.toml`, `composer.json`, `go.mod`, `build.gradle`). Elsewhere, such as `src/reports`, they are source folders.
- Markup files: `.html`, `.htm`, `.jsx`, `.tsx`, `.vue`, `.svelte`, `.astro`, `.ejs`, `.hbs`, `.handlebars`, `.njk`, `.liquid`, `.twig`, `.erb`, `.cshtml`, `.razor`, `.php`, `.mdx`, and `.js`, `.mjs` or `.cjs` files that contain JSX. Style files: `.css`, `.scss`, `.sass`, `.styl`, `.less`, `.pcss`, `.postcss`. JSX in plain JavaScript is detected by a heuristic; list a misread file in `.rachnasutraignore`. Indented Sass and Stylus are converted line by line; multi-line selectors and mixins are read loosely.
- Root and nested `.gitignore` files are read without calling git. Negation (`!keep.html`) and nested ignore files apply. JSON `skipped.gitignore` counts files those rules skipped. `--no-gitignore` restores the old skip list. A folder name listed in the root `.gitignore` still marks an output folder as generated wherever it sits. `.rachnasutraignore` lists further path prefixes. Reports list the folders that were skipped.
- The configuration schema is `schemas/config.schema.json`.
- Symlinks are counted and skipped.
- User `exclude` entries match a path or a path prefix.
- Image files (png, jpg, gif, webp, avif, svg) are measured for size; raster images are not read as text.
- Defaults: 5,000 files, 512 KB per file, 15 s. The report records `truncated` when a limit stops the walk.
- `audit` accepts a folder, one or more files, `--stdin-filename`, `--changed [base]` and `--staged`. File, stdin, changed and staged scans are partial: `truncated` is true, project-wide rules such as RS-RESP-003 stay off, and a gate needs `--allow-partial`. `--changed` and `--staged` use local git only.
- `safeJoin(root, rel)` resolves a path and throws if it escapes the root.

## Rule engine (`src/rules.ts`)

`runRules(ctx)` receives documents (`markup` or `style`), image assets and the image budget, and returns raw hits. Each file/rule pair is capped at 15 hits to bound output.

### Markup scanning

Tags are matched with an attribute-aware pattern that tolerates `>` inside quoted values and JSX braces. Attributes using spread (`{...props}`) cause the rule to skip, because the attribute may be supplied at runtime. Line numbers are computed from character offsets.

### CSS scanning

CSS from `.css`, `.scss`, `.less` files and `<style>` blocks is split into `selector { declarations }` blocks. Nested at-rules are handled by matching the innermost block. Inline `style="..."` attributes in markup are checked for contrast separately.

### Contrast (RS-A11Y-013)

Within one rule block, the tool finds a literal `color` and a literal `background` or `background-color` (hex, `rgb()` or a short list of named colours). It computes the WCAG relative luminance and contrast ratio:

```
channel = c/255; c <= 0.03928 ? c/12.92 : ((c+0.055)/1.055)^2.4
L = 0.2126 R + 0.7152 G + 0.0722 B
ratio = (L1 + 0.05) / (L2 + 0.05), with L1 the lighter colour
```

Threshold is 4.5:1, or 3:1 for large text (font size 24px or more, or 18.66px or more when bold). Ratios below 3:1 are `high` severity; others `medium`. Not resolved: the cascade, opacity, gradients, images, inherited colours, CSS variables.

### Confidence assignment

![A rule fires; deterministic evidence becomes confirmed, heuristics become review-required](diagrams/finding-status.svg "How a finding gets its status.")

| Confidence | Meaning | Example |
|---|---|---|
| high | Deterministic pattern or measurement | `<img>` with no `alt` |
| medium | Heuristic with plausible alternate explanation | Form control with no label (a wrapper component may supply one) |
| low | Name-based guess | Small target inferred from selector name |

## Sorting, deduplication and IDs (`src/audit.ts`)

Hits are sorted by severity order, rule, file, then line. A hit is dropped if another has the same fingerprint and line. IDs are assigned in sorted order, so identical input produces identical IDs. Tests assert this.

## Redaction (`src/redact.ts`)

Patterns mask AWS access keys, GitHub tokens (`ghp_`, `gho_`, ...), fine-grained GitHub tokens, OpenAI-style keys, Slack tokens, Google API keys, PEM private key headers, and quoted credential assignments (`password`, `secret`, `api_key`, `token`). Redaction runs on every excerpt and on the Markdown and HTML report text.

## Reports (`src/report.ts`)

| Format | Notes |
|---|---|
| JSON | Whole result plus summary |
| Markdown | Table cells escape `|`, backticks and newlines |
| HTML | Self-contained; all dynamic values pass through `escHtml`; one inline script for search and copy; Auto, Light, Dark and Mix themes; severity and status filters (CSS `:has`); findings grouped by file; code context with two lines either side; print styles; semantic tables with captions and scoped headers |
| SARIF | Version 2.1.0; rules from the catalogue; severity mapped to `error`, `warning`, `note`; `partialFingerprints.rachnasutra` carries the fingerprint |

## Adapters (`src/adapters.ts`)

`planInstall(host, target)` builds a plan listing each file as `create`, `update`, `unchanged` or `conflict`. A file is a conflict if it exists and was not installed by this tool, or was modified since installation (SHA-256 differs from the manifest). `install` refuses conflicts unless `force` is set, in which case it copies the original to `.rachnasutra/backup/<timestamp>/` first. `uninstall` removes only files whose hash still matches. For Codex, a managed block between `<!-- rachnasutra:begin -->` and `<!-- rachnasutra:end -->` is added to `AGENTS.md` and removed on uninstall, leaving other content intact.

## Verification (`src/verify.ts`)

- `verifyPackage()` checks that all 13 skills exist, each has valid frontmatter (name equal to the directory, valid characters, description under 1,024 characters), required sections, fewer than 500 lines, required root files, and that relative README links resolve.
- `validateReport()` checks the report contract.
- `compareToReport()` re-audits with the baseline's category scope and pairs findings one to one by fingerprint: resolved (in baseline, not now), remaining (in both), introduced (now only). Two identical lines count twice. Browser (`axe/`) findings are counted as not re-checked.

## Exit codes

| Code | Name | Used when |
|---|---|---|
| 0 | ok | Success, or no finding at or above the threshold |
| 1 | findings | Threshold reached; install conflict; `doctor` check failed |
| 2 | usage | Bad command, flag, value, path or config |
| 3 | notAvailable | Browser or visual audit requested |
| 4 | verifyFailed | Package check failed; new findings introduced; report invalid |
| 5 | error | Unexpected error, or a gate over a partial or empty scan |

## Configuration schema

```json
{
  "exclude": ["vendor", "public/legacy"],
  "disableRules": ["RS-TOK-001"],
  "failOn": "high",
  "extends": "design-quality",
  "maxFiles": 5000,
  "maxFileBytes": 524288,
  "maxTotalBytes": 104857600,
  "fileTimeLimitMs": 10000,
  "timeBudgetMs": 15000,
  "imageBudgetKb": 500,
  "baseline": ".rachnasutra/baseline.json"
}
```

## Known technical limitations

| Limitation | Effect |
|---|---|
| No DOM or cascade | Contrast and visibility are computed per declaration |
| JSX style objects and CSS-in-JS not parsed | Contrast in those is not checked |
| Component libraries hide markup | Labels or names supplied by wrappers can cause false positives |
| Single file view | Heading order and landmarks across includes cannot be seen |
| Regex-based | Unusual syntax can be missed or mis-matched |
| Sequential processing | Large repositories need scoping |
