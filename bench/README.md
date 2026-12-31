# Pinned benchmark

`npm run bench` audits the pinned W3C ACT test cases and runs axe-core on the shared ones. It writes `results.json` and `results.md`.

| File | Role |
|---|---|
| `mapping.json` | ACT rule to RachnaSutra rule. `seen` cases were used to fix rules; `heldOut` cases were not |
| `cases/act.json` | Pinned ACT test cases by the ACT Rules Community Group, CC BY 4.0. Not part of the npm package |
| `cases/pin.json` | SHA-256 and source commit of the cases |
| `compare.mjs` | Measures axe-core, Lighthouse and Pa11y into `comparison.json` |
| `browser-tools.mjs` | Runs Lighthouse and Pa11y shards on 127.0.0.1 |
| `competitors.json` | Documented facts and public sources for each tool |
| `tools/` | Pinned axe-core, jsdom, Lighthouse and Pa11y, installed only for benchmarks |
| `fetch-cases.mjs` | Reports changes in the published cases; `--write` pins a new copy |
| `docs.mjs` | Tables and charts generated from `results.json` |
| `refresh.mjs` | Scheduled refresh that opens a pull request on change |

Do not change a rule to fit a held-out case. If one is used for a fix, move it to `seen`.
