# Launch and growth

Public growth numbers, share cards and the optional Checked with RachnaSutra badge. This site has no tracking.

## Growth

Counts come from `data/growth.json`, refreshed weekly from the GitHub and npm APIs.

![GitHub stars by snapshot](diagrams/chart-growth.svg "Public star counts from data/growth.json.")

| Date | Stars | Forks | Clones | npm downloads |
|---|---|---|---|---|
| 2026-12-30 | 7 | 1 | not available | 229 |

## Share cards

One card for the release and one for each report type. Each shows seen ACT precision 70% and recall 73% from `bench/results.json`.

- Release 0.21.0: `docs/brand/cards/release.svg`
- JSON report: `docs/brand/cards/json.svg`
- Markdown report: `docs/brand/cards/markdown.svg`
- HTML report: `docs/brand/cards/html.svg`
- SARIF report: `docs/brand/cards/sarif.svg`

## Checked with RachnaSutra badge

Off by default. Plain text, no tracking and no network call.

```bash
npx rachnasutra audit . --badge
```

## Watchlist

- WCAG 2.2 checks in front-end code
- Measured text contrast from CSS colour pairs
- A CI gate that fails only on confirmed findings
- Offline audits with no telemetry
- Known misses published with sources
- Windows and Linux support, macOS not tested
- Safe use of UI audit skills in AI editors
- Provenance and package verification
- One engine for CLI, Action and skills
- A clean report is not a WCAG certificate
