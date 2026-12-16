# Honest comparison

Dated facts. This page does not say RachnaSutra is better than another tool.

Numbers below are from [Validation and benchmarks](16-validation-and-benchmarks.md). The ACT and axe rows describe version **0.2.0**. They were not re-measured for **0.20.0**. The planted corpus on 2026-12-14 is a separate check of three pages. It is not a new ACT score.

| Tool | What it is good at | What it does not do | Dated fact |
|---|---|---|---|
| RachnaSutra | Reads source in the repo. No network in a static audit. Findings name a file and a line. | Does not look at the screen unless browser mode is on. Browser mode needs Playwright, which is not a runtime dependency. | On the mapped ACT set after fixes: precision 71%, recall 65%. On the axe comparison set: 81% precision and 73% recall. |
| axe-core | Runs in a browser against rendered DOM. Strong on the same ACT cases. | Does not read Vue, JSX, or CSS files that are not in the live DOM. | axe-core 4.10.2 on those 109 cases: 92% precision and 83% recall. axe was better than RachnaSutra on that set. |
| Lighthouse | Lab scores for one URL: performance, accessibility, best practices, SEO. | One page at a time. The accessibility score is not a WCAG conformance claim. | On the three planted pages, 2026-12-14, Lighthouse 13.6.0 caught the mapped check on each page. RachnaSutra does not copy Lighthouse scores into its own report. |
| Pa11y | URL runner around HTML CodeSniffer, often used in CI. | Needs a running page. | On the three planted pages, 2026-12-14, Pa11y 9.0.0 caught the mapped check on each page. That is not a Pa11y accuracy score. |
| AccessLint | Pull-request comments on GitHub for accessibility. | Hosted service. RachnaSutra's audit does not upload the repo. | Not re-measured. Use it when you want a hosted review. Use RachnaSutra when the scan must stay on the machine. |
| Deslint | Design-token and visual-rule checks aimed at design-system code. | Not an HTML accessibility engine. | Not re-measured. Use it for token drift. Use `tokens --compare` when the token file is already on disk. |
| Rams | Design-quality review of interface decisions. | Not a WCAG rule pack. | Not re-measured. RachnaSutra's content and trust rules are heuristics. They are not a design critique. |

## When to use which

- Source is in git and you need a file and a line: RachnaSutra static audit.
- The page is running and you need the rendered DOM: axe-core, or RachnaSutra browser mode when Playwright is installed.
- You need a lab score for one URL: Lighthouse.
- You need a second opinion on a deployed page: Pa11y.
- You want a hosted pull-request bot: AccessLint.
- You want token names kept in sync: Deslint, or `tokens --compare` for a local JSON file.
- You want a design critique: a person, with Rams as a prompt. RachnaSutra will not grade taste.

Focus recall on the mapped ACT set is still 0%. Text-contrast recall is still 25%. Those figures were not re-run.
