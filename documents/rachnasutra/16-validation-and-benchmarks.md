# Validation and benchmarks

This page answers one question: **how do we know the audit is right?** Test fixtures written by the author only prove the code does what the author intended. Independent checks are published too, including ones that make the tool look worse than expected. Every number below can be regenerated from the files named here. None of them is a guarantee on other code.

## Current benchmark

The ACT Rules Community Group publishes machine-readable test cases ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) with expected outcomes `passed`, `failed` and `inapplicable`. A pinned, checksummed copy is in `bench/cases/act.json`. Each case page is audited in static mode. A `failed` case where our rule fires is a true positive; a `passed` or `inapplicable` case where it fires is a false positive. The tables and charts in this section are generated from `bench/results.json`.

<!-- gen:bench -->
Measured on version 0.22.0, 2026-12-31, commit 78551ef0c0186536ccf8c68e35402889490cdf1d. [Source data](https://github.com/shahvatsalofficial/rachnasutra/blob/main/bench/results.json).

| Benchmark | Cases | Precision / recall |
|---|---|---|
| Seen ACT cases (10 ACT rules, used to fix rules earlier) | 154 | 73% / 73% |
| Held-out ACT cases (7 ACT rules, never used to fix rules) | 79 | 67% / 55% |
| RachnaSutra on the 10 ACT rules shared with axe-core | 146 | 80% / 73% |
| axe-core 4.14.1 on the same cases | 146 | 94% / 89% |
| Rules measured | 16 of 74 | the rest are listed as not measured |

![Precision and recall on the seen and held-out cases](diagrams/chart-bench-summary.svg "Seen and held-out results, generated from bench/results.json.")

### Seen cases

These ACT rules were used to find and fix defects in earlier releases, so this is not a blind result.

![Precision and recall for each seen ACT rule](diagrams/chart-act.svg "Seen ACT cases.")

| ACT rule | RachnaSutra rule | Cases | Precision | Recall |
|---|---|---|---|---|
| 23a2a8 Image has non-empty accessible name | RS-A11Y-001 | 18 | 100% | 60% |
| b5c3f8 HTML page has lang attribute | RS-A11Y-002 | 7 | 100% | 100% |
| 2779a5 HTML page has non-empty title | RS-A11Y-008 | 11 | 83% | 100% |
| b4f0c3 Meta viewport allows for zoom | RS-A11Y-003 | 11 | 100% | 75% |
| 97a4e1 Button has non-empty accessible name | RS-A11Y-004 | 17 | 80% | 80% |
| c487ae Link has non-empty accessible name | RS-A11Y-004 | 28 | 90% | 82% |
| e086e5 Form field has non-empty accessible name | RS-A11Y-005 | 17 | 60% | 43% |
| 80f0bf Audio or video avoids automatically playing audio | RS-A11Y-012 | 8 | 40% | 100% |
| afw4f7 Text has minimum contrast | RS-A11Y-013 | 28 | 46% | 63% |
| oj04fd Element in sequential focus order has visible focus | RS-A11Y-010 | 9 | n/a | 0% |
| **All** | | 154 | 73% | 73% |

### Held-out cases

These ACT rules were mapped in 0.21.0 and no rule was changed to fit them. They are kept apart from the seen cases.

![Precision and recall for each held-out ACT rule](diagrams/chart-held-out.svg "Held-out ACT cases.")

| ACT rule | RachnaSutra rule | Cases | Precision | Recall |
|---|---|---|---|---|
| 3ea0c8 Id attribute value is unique | RS-A11Y-016 | 10 | 60% | 100% |
| cae760 Iframe element has non-empty accessible name | RS-A11Y-017 | 10 | 80% | 100% |
| ffd0e9 Heading has non-empty accessible name | RS-A11Y-020 | 15 | 75% | 38% |
| 59796f Image button has non-empty accessible name | RS-A11Y-029 | 12 | 50% | 100% |
| b40fd1 Document has a landmark with non-repeated content | RS-A11Y-015 | 8 | 67% | 67% |
| ye5d6e Document has an instrument to move focus to non-repeated content | RS-A11Y-018 | 12 | n/a | 0% |
| aizyf1 Link is descriptive | RS-CONT-001 | 12 | 100% | 20% |
| **All** | | 79 | 67% | 55% |

### Against axe-core

axe-core 4.14.1 ran in jsdom 26.1.0 on the same cases, limited to the matching rules. axe-core, which reads a real DOM, is more accurate on these cases. RachnaSutra reads source files without a browser, offline and in CI, including JSX and template files.

![RachnaSutra and axe-core precision and recall on shared ACT rules](diagrams/chart-vs-axe.svg "Same cases, both tools.")

| ACT rule | Cases | RachnaSutra precision / recall | axe-core precision / recall |
|---|---|---|---|
| 23a2a8 Image has non-empty accessible name | 18 | 100% / 60% | 100% / 80% |
| b5c3f8 HTML page has lang attribute | 7 | 100% / 100% | 67% / 100% |
| 2779a5 HTML page has non-empty title | 11 | 83% / 100% | 83% / 100% |
| b4f0c3 Meta viewport allows for zoom | 11 | 100% / 75% | 100% / 100% |
| 97a4e1 Button has non-empty accessible name | 17 | 80% / 80% | 100% / 80% |
| c487ae Link has non-empty accessible name | 28 | 90% / 82% | 100% / 91% |
| e086e5 Form field has non-empty accessible name | 17 | 60% / 43% | 100% / 57% |
| cae760 Iframe element has non-empty accessible name | 10 | 80% / 100% | 100% / 100% |
| ffd0e9 Heading has non-empty accessible name | 15 | 75% / 38% | 100% / 100% |
| 59796f Image button has non-empty accessible name | 12 | 50% / 100% | 100% / 100% |
| **All shared** | 146 | 80% / 73% | 94% / 89% |

### Every rule

16 of 74 rules have an ACT match. The others are marked not measured with a reason. Each of them still has a failing and a passing fixture.

| Rule | What it checks | Status | Detail |
|---|---|---|---|
| RS-A11Y-001 | Image has no alt attribute | measured | ACT 23a2a8 (seen) |
| RS-A11Y-002 | Document has no lang attribute | measured | ACT b5c3f8 (seen) |
| RS-A11Y-003 | Viewport meta disables zoom | measured | ACT b4f0c3 (seen) |
| RS-A11Y-004 | Button or link has no accessible name | measured | ACT 97a4e1, c487ae (seen) |
| RS-A11Y-005 | Form control has no programmatic label | measured | ACT e086e5 (seen) |
| RS-A11Y-006 | Positive tabindex | not measured | no ACT rule checks the same condition |
| RS-A11Y-007 | Click handler on non-interactive element | not measured | no ACT rule checks the same condition |
| RS-A11Y-008 | Document has no title | measured | ACT 2779a5 (seen) |
| RS-A11Y-009 | Heading level skipped | not measured | no ACT rule checks the same condition |
| RS-A11Y-010 | Focus indicator removed | measured | ACT oj04fd (seen) |
| RS-A11Y-011 | Hover styles without focus styles | not measured | no ACT rule checks the same condition |
| RS-A11Y-012 | Media autoplays without muted or controls | measured | ACT 80f0bf (seen) |
| RS-A11Y-013 | Text contrast below minimum (measured) | measured | ACT afw4f7 (seen) |
| RS-A11Y-014 | Interactive target below 24x24 CSS px | not measured | target size needs a rendered layout and no ACT rule maps to it |
| RS-A11Y-015 | No main landmark | measured | ACT b40fd1 (held-out) |
| RS-A11Y-016 | Duplicate id | measured | ACT 3ea0c8 (held-out) |
| RS-A11Y-017 | Frame has no title | measured | ACT cae760 (held-out) |
| RS-A11Y-018 | Navigation with no skip link | measured | ACT ye5d6e (held-out) |
| RS-A11Y-019 | Email or telephone field has no autocomplete | not measured | no ACT rule checks the same condition |
| RS-A11Y-020 | Heading has no text | measured | ACT ffd0e9 (held-out) |
| RS-A11Y-021 | Control border contrast below 3:1 | not measured | no ACT rule checks the same condition |
| RS-A11Y-022 | Empty lang on a part of the page | not measured | ACT rule de46e4 checks invalid lang values; this rule checks only an empty lang |
| RS-RESP-001 | No viewport meta tag | not measured | responsive rule; no ACT rule checks this condition |
| RS-RESP-002 | Fixed width can overflow narrow viewports | not measured | responsive rule; no ACT rule checks this condition |
| RS-A11Y-042 | Blur with no reduced-transparency fallback | not measured | no ACT rule checks the same condition |
| RS-A11Y-043 | Lost in forced colours | not measured | no ACT rule checks the same condition |
| RS-A11Y-044 | Fixed bar may cover focus | not measured | no ACT rule checks the same condition |
| RS-RESP-003 | No responsive CSS found | not measured | responsive rule; no ACT rule checks this condition |
| RS-VIS-001 | Very small text | not measured | visual rule; no ACT rule checks this condition |
| RS-PERF-001 | Image without width and height | not measured | performance rule; no ACT rule checks this condition |
| RS-PERF-002 | Oversized image asset | not measured | performance rule; no ACT rule checks this condition |
| RS-MOT-001 | No prefers-reduced-motion handling | not measured | motion rule; no ACT rule checks this condition |
| RS-TOK-001 | Hard-coded colours, no design tokens | not measured | design-system rule; no ACT rule checks this condition |
| RS-CONT-001 | Vague link text | measured | ACT aizyf1 (held-out) |
| RS-CONT-002 | Placeholder text present | not measured | content rule; no ACT rule checks this condition |
| RS-TRUST-001 | Urgency or scarcity wording needs review | not measured | trust rule; no ACT rule checks this condition |
| RS-I18N-001 | Document has mixed language and no html lang | not measured | content rule; no ACT rule checks this condition |
| RS-I18N-002 | Physical left or right style in a right-to-left file | not measured | content rule; no ACT rule checks this condition |
| RS-I18N-003 | Fixed pixel width near long text | not measured | responsive rule; no ACT rule checks this condition |
| RS-I18N-004 | Image alt is a sentence | not measured | content rule; no ACT rule checks this condition |
| RS-A11Y-023 | Marquee element | not measured | no ACT rule checks the same condition |
| RS-A11Y-024 | Blinking text | not measured | no ACT rule checks the same condition |
| RS-A11Y-025 | Autofocus moves focus on load | not measured | no ACT rule checks the same condition |
| RS-A11Y-026 | New window with no warning | not measured | no ACT rule checks the same condition |
| RS-A11Y-027 | Data table has no header cell | not measured | no ACT rule checks the same condition |
| RS-A11Y-028 | Interactive control nested inside another | not measured | no ACT rule checks the same condition |
| RS-A11Y-029 | Image input has no alt | measured | ACT 59796f (held-out) |
| RS-A11Y-030 | aria-hidden on main content | not measured | no ACT rule checks the same condition |
| RS-A11Y-031 | Link does not go anywhere | not measured | no ACT rule checks the same condition |
| RS-A11Y-032 | Select has no label | not measured | shares ACT rule e086e5 with RS-A11Y-005, which already scores those cases |
| RS-A11Y-033 | Fieldset has no legend | not measured | no ACT rule checks the same condition |
| RS-A11Y-034 | accesskey can steal a shortcut | not measured | no ACT rule checks the same condition |
| RS-A11Y-035 | Invalid ARIA role | not measured | no ACT rule checks the same condition |
| RS-A11Y-036 | Invalid ARIA attribute or value | not measured | no ACT rule checks the same condition |
| RS-A11Y-037 | Focusable content inside aria-hidden | not measured | no ACT rule checks the same condition |
| RS-A11Y-038 | Label points at a missing id | not measured | no ACT rule checks the same condition |
| RS-A11Y-039 | Video has no captions track | not measured | no ACT rule checks the same condition |
| RS-A11Y-040 | Page refreshes or redirects on a timer | not measured | no ACT rule checks the same condition |
| RS-A11Y-041 | List contains a child that is not a list item | not measured | no ACT rule checks the same condition |
| RS-DQ-001 | More than one h1 | not measured | content rule; no ACT rule checks this condition |
| RS-DQ-002 | Justified text | not measured | visual rule; no ACT rule checks this condition |
| RS-DQ-003 | Font size in points | not measured | visual rule; no ACT rule checks this condition |
| RS-PERF-003 | Parser-blocking script in the head | not measured | performance rule; no ACT rule checks this condition |
| RS-PERF-004 | Large data-URI image | not measured | performance rule; no ACT rule checks this condition |
| RS-RESP-004 | Viewport width is a fixed pixel count | not measured | responsive rule; no ACT rule checks this condition |
| RS-MOT-002 | Infinite animation and no reduced-motion escape | not measured | motion rule; no ACT rule checks this condition |
| RS-CONT-003 | Image alt is a file name | not measured | content rule; no ACT rule checks this condition |
| RS-DQ-004 | Transition animates every property | not measured | visual rule; no ACT rule checks this condition |
| RS-DQ-005 | Bounce or overshoot easing on UI motion | not measured | motion rule; no ACT rule checks this condition |
| RS-DQ-006 | Gradient clipped to text | not measured | visual rule; no ACT rule checks this condition |
| RS-DQ-007 | Card nested inside another card | not measured | visual rule; no ACT rule checks this condition |
| RS-DQ-008 | Letter spacing is very wide | not measured | visual rule; no ACT rule checks this condition |
| RS-DQ-009 | Too many font families | not measured | visual rule; no ACT rule checks this condition |
| RS-DQ-010 | Hard-coded colour beside a design token | not measured | design-system rule; no ACT rule checks this condition |
<!-- /gen:bench -->

### Known and accepted gaps

- **Contrast and visible focus** need a rendered page; static analysis cannot compute them across the cascade. These rules only judge literal colour pairs and are labelled accordingly.
- **Placeholder-only form fields:** ACT rule e086e5 accepts a placeholder as an accessible name. RachnaSutra reports it as `review-required` because WCAG practice (3.3.2) treats a placeholder as a weak label. This is a deliberate policy difference and appears as false alarms in the table.
- **Autoplay:** whether a video has an audio track cannot be known statically, so the rule is medium confidence.
- Elements built from role attributes (for example `role="img"` on a `div`) are not yet recognised.
- Browser mode can call axe-core when Playwright is installed. That call does not change these static numbers.

## Defects earlier runs found

Issues the 0.2.0 ACT run found, later fixed in `fixtures/rule-cases.mjs`:

- A document with no `<head>` element, or an empty `lang=""`, was not reported.
- Images named by `title`, hidden with `aria-hidden`, or marked presentational were wrongly reported.
- Links and buttons whose only content is an empty-alt image or an icon were not reported, and hidden buttons were wrongly reported.
- A contrast pair was judged even when a `text-shadow`, opacity or gradient changed the real contrast.

False positives from the public-repo sample, also fixed with a regression case: input nested in a labelled button; `<html>` inside a documentation code sample; `:active` selectors reported as focus problems; pseudo-elements and icons reported as small targets; a button named by `<label for>`; SCSS interpolation breaking selector parsing; spacer elements reported as targets; names supplied by templates or runtime localisation.

The 0.2.0 run and its case lists stay in [act.md](../../benchmarks/results/act.md) and [act-vs-axe.md](../../benchmarks/results/act-vs-axe.md) as history.

## Planted corpus

`fixtures/benchmark-corpus` holds three pages: an image with no alt, a page with no language, and a page with no title. `rachnasutra benchmark` prints caught and missed checks. It does not open a browser. `node benchmarks/corpus-compare.mjs --live --write` also runs axe-core in jsdom, Lighthouse and Pa11y against `127.0.0.1`. The 2026-12-14 run caught every planted check in all four tools. axe-core was limited to the mapped rules. Raw counts of other findings are in `benchmarks/results/corpus.json`. A weekly GitHub Actions job re-audits the pages with RachnaSutra, reprints the saved axe, Lighthouse and Pa11y columns, and uploads `benchmarks/results/corpus.md`. It does not install those tools. `npm install` in that workflow dropped Pinned-Dependencies from 9 to 8. That job is not a required check. These three pages do not replace the ACT numbers above.

## Per-rule tests

`fixtures/rule-cases.mjs` holds one failing and one passing input for each rule and a set of inputs that look wrong but are correct. `test/rules.test.mjs` asserts all of them, and `npm run examples` regenerates [Rule examples](15-rule-examples.md) from the same data, so the published examples cannot drift from the tested behaviour. A test also fails if a rule is added to the catalogue without a case. `fixtures/rule-corpus` is the folder form of that corpus, including comment, template and framework variants. `npm run check:corpus` fails when a pair is missing or the rule id and line snapshot drifts.

## Real-world audit of public repositories

![Findings per audited public repository](diagrams/chart-repos.svg "A big count is not a verdict on a project.")

Twelve public repositories were cloned at depth 1 and audited statically; no code from them was executed.

| Repository | Files scanned | Findings |
|---|---|---|
| ColorlibHQ/AdminLTE | 168 | 103 |
| jgthms/bulma | 536 | 450 |
| twbs/bootstrap | 284 | 98 |
| mozilla/pdf.js | 74 | 90 |
| reactjs/react.dev | 115 | 10 |
| shadcn-ui/taxonomy | 97 | 2 |
| vercel/commerce | 46 | 2 |
| startbootstrap/startbootstrap-clean-blog | 15 | 4 |
| startbootstrap/startbootstrap-agency | 13 | 2 |
| h5bp/html5-boilerplate | 2 | 4 |
| gatsbyjs/gatsby-starter-blog | 3 | 1 |
| alphagov/accessible-autocomplete | 7 | 1 |
| **Total** | 1,360 | 767 |

Commits and per-rule counts are in [real-world.md](../../benchmarks/results/real-world.md). A large count is not a verdict on a project: several are documentation sites, test pages and design-system demos with deliberately minimal markup.

### Manual precision check

![Manual precision check per round: true positives, context-dependent and false positives](diagrams/chart-real-world.svg "Labels by the author with AI assistance; not independent.")

Findings were sampled at random (seeded, up to 6 per rule) and each was read in its source context. Labels: **TP** (real pattern, plausible concern), **CD** (context-dependent: template, runtime text, intentional demo, or a policy difference) and **FP** (wrong claim or mis-parse).

| Round | What was sampled | Labelled | TP | CD | FP | Strict precision | Lenient precision |
|---|---|---|---|---|---|---|---|
| 1 | All rules, before any fix | 95 | 73 | 15 | 7 | 77% | 93% |
| 2 | 7 rules changed after round 1 | 33 | 17 | 13 | 3 | 52% | 91% |
| 3 | 3 rules changed after round 2 | 13 | 7 | 6 | 0 | 54% | 100% |

Strict precision counts only TP; lenient counts TP and CD. Round 2 and 3 cover only the rules that were changed, which are the hardest ones, so their percentages are lower than round 1 and are not comparable with it.

False positives found, and fixed, with a regression case each: input nested in a labelled button; `<html>` inside a documentation code sample; `:active` selectors reported as focus problems; pseudo-elements and icons reported as small targets; a button named by `<label for>`; SCSS interpolation breaking selector parsing; spacer elements reported as targets; names supplied by templates or runtime localisation.

### Honest limits of this check

- The labeller is the project author with AI assistance, not an independent reviewer. Samples and labels are published so anyone can disagree (`benchmarks/results/real-world-sample-round*.json`, `real-world-labels-round*.json`).
- Samples are small. Treat percentages as indicative.
- Because the fixes were informed by this corpus, it is no longer blind for the rules that changed. A new set of repositories would be needed for a blind re-test.
- Recall on real code was not measured, because there is no ground truth list of every issue in these repositories.

## Before-and-after case study

A built page set from the MIT-licensed *Clean Blog* template (startbootstrap/startbootstrap-clean-blog) was audited, fixed by hand, and re-audited. Details and the diff: [case-studies/clean-blog](../../case-studies/clean-blog/README.md).

| Step | Result |
|---|---|
| Baseline static audit | 31 findings, including 12 social-media links with no accessible name and 2 pages with no main landmark |
| Fixes | `aria-label` on the 12 links, icons hidden from assistive technology, `<main>` added on the 2 pages (a 172-line diff) |
| `rachnasutra verify --report` | baseline 31, now 17: **14 resolved, 17 remaining, 0 introduced** |
| axe-core on the same pages | `link-name` violations 12 before, 0 after |
| Real browser (Chromium pane) | 3 links per page had empty names before and are named after; 1 `<main>` after |
| Not done | No screen reader test, no keyboard-only walkthrough, no visual review |

The 17 remaining findings were reviewed and deliberately not changed: ten focus-outline rules and five contrast rules sit in unused framework classes of the compiled Bootstrap CSS, and the other two are placeholder text on the About page and a missing image width and height on the post page.

## What is still missing

| Gap | Why it matters | Status |
|---|---|---|
| Contrast and focus | Need a rendered page | Open. Static rules only judge literal colour pairs |
| `role="img"` on a non-img element | Those images can be missed | Open |
| Placeholder used as a name | Counts as a false alarm against ACT e086e5 | Deliberate. Stays `review-required` |
| Blind re-test on new repositories | Current repository numbers were used to improve the rules | Planned. Held-out ACT cases are a first step |
| Independent labelling | Removes author bias | Open |
| Screen reader and keyboard walkthrough | The case study did not do them | Open |
| Runtime evidence | Browser mode renders `index.html`, saves a screenshot, and runs axe-core | Implemented when Playwright is installed. Does not change the static axe comparison |
| Live host smoke tests | Skills are only structurally verified | See [Host smoke tests](17-host-smoke-tests.md) |

## Reproduce

```bash
npm ci
npm run bench          # ACT and axe-core on the pinned cases, writes bench/results.json and bench/results.md
npm run docs           # regenerate the tables and charts
npm run check:bench    # offline: docs match the JSON and accuracy has not fallen
npm run examples       # regenerate rule examples
# real-world audit: clone repositories into a folder (one subfolder each), then
node benchmarks/real-world.mjs <corpusDir> <seed> && node benchmarks/adjudicate.mjs
```

The benchmark tools are pinned in `bench/tools/package.json`. The weekly **Benchmark** workflow runs the same command and opens a pull request when the numbers change. It also checks whether the published ACT cases changed, and only reports that. Every pull request runs `npm run check:bench`, which fails when a number here or in the README differs from `bench/results.json`, or when precision or recall falls on the pinned cases.

The list of repositories and commits used is in [real-world.md](../../benchmarks/results/real-world.md).
