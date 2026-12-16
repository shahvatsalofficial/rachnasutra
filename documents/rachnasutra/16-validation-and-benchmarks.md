# Validation and benchmarks

This page is for **RachnaSutra 0.20.0**. It answers one question: **how do we know the audit is right?** Test fixtures written by the author only prove the code does what the author intended. Independent checks are published too, including ones that make the tool look worse than expected. Every number below can be regenerated from the files named here. None of them is a guarantee on other code.

> **Important:** two measurements sit on this page. Do not mix them.
>
> - **Planted corpus, 2026-12-14, version 0.20.0.** Three local pages. RachnaSutra 0.20.0, axe-core 4.10.3, Lighthouse 13.6.0 and Pa11y 9.0.0 each caught the one planted check on each page (image name, page language, page title). Misses: none. axe-core ran only the mapped rules, on 127.0.0.1. This is not a score for the web.
> - **W3C ACT and the axe comparison, version 0.2.0.** Those tables were not re-run for 0.20.0. ACT precision stays **71%** and recall stays **65%** (first run 53% and 38%). On the seven shared rules, axe-core stays **92% / 83%** and RachnaSutra stays **81% / 73%**. Focus recall (`oj04fd`) stays **0%**. Text-contrast recall (`afw4f7`) stays **25%**. The real-world labels were made by the project author with AI assistance, not by an independent party.

## What 0.20.0 changed

| Change | Improvement | Still true |
|---|---|---|
| `rachnasutra benchmark` | Compares the three planted pages with a saved axe, Lighthouse and Pa11y run. The command does not open a browser. | Three pages. Not the ACT score. |
| Weekly corpus job | Re-audits those pages with RachnaSutra and reprints the saved columns. Not a required check. | It does not install axe, Lighthouse or Pa11y. A second `npm install` in that workflow dropped Pinned-Dependencies from 9 to 8 on `4891608`. The floor stayed 7.4. |
| Twenty rules in 0.18.0 | Each has a failing and a passing fixture. | They are not in the ACT table. No new precision number. |
| Browser mode | Renders `index.html`, saves a screenshot, and runs axe-core when Playwright is installed. | It does not replace the static axe comparison (92% / 83% against 81% / 73%). |
| `import` in 0.19.0 | Reads local pa11y, axe and Lighthouse JSON. | It does not open addresses. `.js` and `.cjs` configs are not executed. |
| OpenSSF Scorecard | Public floor is 7.4. A drop fails. | A score of 8 or higher is not required. Gold is not claimed. |

## Issues found, and what is still open

Issues the 0.2.0 ACT run found, later fixed in `fixtures/rule-cases.mjs`:

- A document with no `<head>` element, or an empty `lang=""`, was not reported.
- Images named by `title`, hidden with `aria-hidden`, or marked presentational were wrongly reported.
- Links and buttons whose only content is an empty-alt image or an icon were not reported, and hidden buttons were wrongly reported.
- A contrast pair was judged even when a `text-shadow`, opacity or gradient changed the real contrast.

False positives from the public-repo sample, also fixed with a regression case: input nested in a labelled button; `<html>` inside a documentation code sample; `:active` selectors reported as focus problems; pseudo-elements and icons reported as small targets; a button named by `<label for>`; SCSS interpolation breaking selector parsing; spacer elements reported as targets; names supplied by templates or runtime localisation.

Still open on 0.20.0:

- The ACT tables and the 92% / 83% axe comparison were not re-measured.
- Contrast recall is still 25%. Visible-focus recall is still 0%. Static analysis cannot compute those across the cascade.
- `role="img"` on a `div` is not recognised.
- A placeholder-only field is reported as `review-required`. ACT rule e086e5 accepts a placeholder as a name. That difference is deliberate.
- Autoplay cannot tell whether a video has an audio track, so that rule stays medium confidence.
- No blind re-test on a new set of repositories. No independent labeller. No screen-reader log. No keyboard-only walkthrough of the case study.

## Summary

| Evidence | What was done | Headline result |
|---|---|---|
| Per-rule tests | A failing and a passing input for every one of the 53 rules, plus false-positive guards | The twenty rules added in 0.18.0 have fixtures only. They were not added to the ACT table |
| W3C ACT test cases | 154 test cases from the ACT Rules Community Group, mapped to 10 rules | Precision 71%, recall 65% after fixes (53% and 38% on the first run) |
| axe-core comparison | The same 109 ACT cases run through axe-core 4.10.2 and RachnaSutra | axe-core is better: 92% precision and 83% recall, against 81% and 73% |
| Real-world audit | 12 public repositories, 1,360 files, 767 findings; 3 rounds of manual spot checks | Round 1: 77% strict precision, 93% lenient; seven false-positive patterns found and fixed |
| Before and after | A real template site: audit, fix, re-audit, axe-core and browser check | 14 findings resolved, 0 introduced; axe-core `link-name` violations 12 to 0 |
| Planted corpus | Three local pages, one planted check each, compared with axe-core 4.10.3, Lighthouse 13.6.0 and Pa11y 9.0.0 on 2026-12-14 | Each tool caught all three planted checks. This is not the ACT score |

## Planted corpus

`fixtures/benchmark-corpus` holds three pages: an image with no alt, a page with no language, and a page with no title. `rachnasutra benchmark` prints caught and missed checks. It does not open a browser. `node benchmarks/corpus-compare.mjs --live --write` also runs axe-core in jsdom, Lighthouse and Pa11y against `127.0.0.1`. The 2026-12-14 run caught every planted check in all four tools. axe-core was limited to the mapped rules. Raw counts of other findings are in `benchmarks/results/corpus.json`. A weekly GitHub Actions job re-audits the pages with RachnaSutra, reprints the saved axe, Lighthouse and Pa11y columns, and uploads `benchmarks/results/corpus.md`. It does not install those tools. `npm install` in that workflow dropped Pinned-Dependencies from 9 to 8. That job is not a required check. These three pages do not replace the ACT numbers above.

## 1. Per-rule tests

`fixtures/rule-cases.mjs` holds one failing and one passing input for each rule and a set of inputs that look wrong but are correct. `test/rules.test.mjs` asserts all of them, and `npm run examples` regenerates [Rule examples](15-rule-examples.md) from the same data, so the published examples cannot drift from the tested behaviour. A test also fails if a rule is added to the catalogue without a case.

## 2. W3C ACT Rules test cases

![Precision and recall for each mapped ACT rule](diagrams/chart-act.svg "Current precision and recall per ACT rule.")

![Precision and recall before and after fixing defects the benchmark found](diagrams/chart-act-before-after.svg "Not a blind result: the fixes were informed by the failing cases.")

The ACT Rules Community Group publishes machine-readable test cases (CC BY 4.0) with expected outcomes `passed`, `failed` and `inapplicable`. Ten ACT rules map to ten RachnaSutra checks. Each case page is audited in static mode. A `failed` case where our rule fires is a true positive; a `passed` or `inapplicable` case where it fires is a false positive.

### First run, before any change

| ACT rule | Cases | TP | FN | FP | TN | Precision | Recall |
|---|---|---|---|---|---|---|---|
| 23a2a8 Image has non-empty accessible name | 18 | 3 | 2 | 6 | 7 | 33% | 60% |
| b5c3f8 HTML page has lang attribute | 7 | 2 | 2 | 0 | 3 | 100% | 50% |
| 2779a5 HTML page has non-empty title | 11 | 0 | 5 | 0 | 6 | n/a | 0% |
| b4f0c3 Meta viewport allows for zoom | 11 | 3 | 1 | 0 | 7 | 100% | 75% |
| 97a4e1 Button has non-empty accessible name | 17 | 4 | 1 | 2 | 10 | 67% | 80% |
| c487ae Link has non-empty accessible name | 28 | 2 | 9 | 0 | 17 | 100% | 18% |
| e086e5 Form field has non-empty accessible name | 17 | 2 | 5 | 2 | 8 | 50% | 29% |
| 80f0bf Audio or video avoids automatically playing audio | 8 | 2 | 0 | 3 | 3 | 40% | 100% |
| afw4f7 Text has minimum contrast | 28 | 2 | 6 | 5 | 15 | 29% | 25% |
| oj04fd Element in sequential focus order has visible focus | 9 | 0 | 1 | 0 | 8 | n/a | 0% |
| **All mapped** | 154 | 20 | 32 | 18 | 84 | 53% | 38% |

### What the first run revealed

The benchmark exposed real defects, not only expected limits of static analysis:

- A document with no `<head>` element, or an empty `lang=""`, was not reported.
- Images named by `title`, hidden with `aria-hidden`, or marked presentational were wrongly reported.
- Links and buttons whose only content is an empty-alt image or an icon were not reported, and hidden buttons were wrongly reported.
- A contrast pair was judged even when a `text-shadow`, opacity or gradient changed the real contrast.

These were fixed and each has a permanent regression case in `fixtures/rule-cases.mjs`.

### After the fixes

| ACT rule | Cases | TP | FN | FP | TN | Precision | Recall |
|---|---|---|---|---|---|---|---|
| 23a2a8 Image has non-empty accessible name | 18 | 2 | 3 | 2 | 11 | 50% | 40% |
| b5c3f8 HTML page has lang attribute | 7 | 4 | 0 | 0 | 3 | 100% | 100% |
| 2779a5 HTML page has non-empty title | 11 | 5 | 0 | 1 | 5 | 83% | 100% |
| b4f0c3 Meta viewport allows for zoom | 11 | 3 | 1 | 0 | 7 | 100% | 75% |
| 97a4e1 Button has non-empty accessible name | 17 | 4 | 1 | 1 | 11 | 80% | 80% |
| c487ae Link has non-empty accessible name | 28 | 9 | 2 | 1 | 16 | 90% | 82% |
| e086e5 Form field has non-empty accessible name | 17 | 3 | 4 | 2 | 8 | 60% | 43% |
| 80f0bf Audio or video avoids automatically playing audio | 8 | 2 | 0 | 3 | 3 | 40% | 100% |
| afw4f7 Text has minimum contrast | 28 | 2 | 6 | 4 | 16 | 33% | 25% |
| oj04fd Element in sequential focus order has visible focus | 9 | 0 | 1 | 0 | 8 | n/a | 0% |
| **All mapped** | 154 | 34 | 18 | 14 | 88 | 71% | 65% |

> **Important:** the fixes were made after reading the failing test cases, so the second table is **not a blind result**. It shows the defects were real and are fixed; it does not predict accuracy on unseen pages.

### Known and accepted gaps

- **Contrast (25% recall) and visible focus (0%)** need a rendered page; static analysis cannot compute them across the cascade. These rules only judge literal colour pairs and are labelled accordingly.
- **Placeholder-only form fields:** ACT rule e086e5 accepts a placeholder as an accessible name. RachnaSutra reports it as `review-required` because WCAG practice (3.3.2) treats a placeholder as a weak label. This is a deliberate policy difference and appears as false alarms in the table.
- **Autoplay:** whether a video has an audio track cannot be known statically, so the rule is medium confidence.
- Elements built from role attributes (for example `role="img"` on a `div`) are not yet recognised.

Full lists of missed and false-alarm cases: [act.md](../../benchmarks/results/act.md).

## 3. Comparison with axe-core

![RachnaSutra and axe-core precision and recall on seven ACT rules](diagrams/chart-vs-axe.svg "axe-core is more accurate; RachnaSutra works on source files, offline.")

axe-core 4.10.2 (run in jsdom) and RachnaSutra were run on the same inputs for the seven rules both can express.

| ACT rule | Cases | RachnaSutra P / R | axe-core P / R |
|---|---|---|---|
| 23a2a8 Image has non-empty accessible name | 18 | 50% / 40% | 100% / 80% |
| b5c3f8 HTML page has lang attribute | 7 | 100% / 100% | 67% / 100% |
| 2779a5 HTML page has non-empty title | 11 | 83% / 100% | 83% / 100% |
| b4f0c3 Meta viewport allows for zoom | 11 | 100% / 75% | 100% / 100% |
| 97a4e1 Button has non-empty accessible name | 17 | 80% / 80% | 100% / 80% |
| c487ae Link has non-empty accessible name | 28 | 90% / 82% | 100% / 91% |
| e086e5 Form field has non-empty accessible name | 17 | 60% / 43% | 100% / 43% |
| **All seven** | 109 | 81% / 73% | 92% / 83% |

**Reading:** axe-core, which analyses a real DOM, is more accurate than RachnaSutra's source-text rules on this 0.2.0 set, as expected. RachnaSutra runs on source files without a browser, in CI, offline, on JSX and template files axe-core cannot load. Browser mode can call axe-core when Playwright is installed. That call does not replace the table above.

On 509 real HTML files the two tools agreed on most findings; the differences are published in [act-vs-axe.md](../../benchmarks/results/act-vs-axe.md). Many "axe-only" language and title results come from partial template files, where jsdom invents an `<html>` element that the source does not contain, so they should not be read as RachnaSutra misses. The 29 "RachnaSutra-only" form-label results are mostly placeholder-only inputs (the policy difference above).

## 4. Real-world audit of public repositories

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

## 5. Before-and-after case study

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

## 6. What is still missing

| Gap | Why it matters | Status on 0.20.0 |
|---|---|---|
| ACT and axe tables not re-run | The 71% / 65% and 92% / 83% figures are from 0.2.0 | Open. Do not read the planted corpus as a replacement |
| Contrast 25% recall, focus 0% recall | Needs a rendered page | Open. Static rules only judge literal colour pairs |
| `role="img"` on a non-img element | Those images can be missed | Open |
| Placeholder used as a name | Counts as a false alarm against ACT e086e5 | Deliberate. Stays `review-required` |
| Blind re-test on new repositories | Current numbers were used to improve the rules | Planned |
| Independent labelling | Removes author bias | Open |
| Screen reader and keyboard walkthrough | The case study did not do them | Open |
| Runtime evidence | Browser mode renders `index.html`, saves a screenshot, and runs axe-core | Implemented when Playwright is installed. Does not change the static axe comparison |
| Live host smoke tests | Skills are only structurally verified | See [Host smoke tests](17-host-smoke-tests.md) |
| Weekly live axe, Lighthouse and Pa11y refresh | Would show whether those tools still catch the planted checks | Not in CI. The job reprints the 2026-12-14 columns. A local `--live` run still exists |

## Reproduce

```bash
npm install && npm test
npm run examples                             # regenerate rule examples
node benchmarks/act.mjs                      # ACT benchmark (needs network)
# axe-core comparison (installs axe-core and jsdom in a throwaway folder):
mkdir /tmp/rs-bench && cd /tmp/rs-bench && npm init -y && npm install axe-core@4.10.2 jsdom@25.0.1 && cd -
BENCH_MODULES=/tmp/rs-bench node benchmarks/axe-compare.mjs
# real-world audit: clone repositories into a folder (one subfolder each), then
node benchmarks/real-world.mjs <corpusDir> <seed> && node benchmarks/adjudicate.mjs
```

The list of repositories and commits used is in [real-world.md](../../benchmarks/results/real-world.md).
