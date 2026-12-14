# Browser checks, frameworks, and the measured Lighthouse run

This page records what 0.18.0 added and the Lighthouse numbers measured on the live site.

## Lighthouse mobile

Measured with Chrome headless (`--form-factor=mobile`) on 2026-12-14, against the site that was already deployed. Scores are 0 to 100.

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home | 93 | 96 | 100 | 100 |
| Brand | 99 | 97 | 100 | 100 |
| FAQ | 100 | 96 | 100 | 100 |
| Rules | 91 | 97 | 100 | 100 |

All four categories are 90 or higher on these four pages. That is a lab score. It is not a WCAG 2.2 AA certificate and it is not a VPAT.

The home page still had three links whose accessible name disappeared at a narrow width (the logo wordmark is `display: none` under 420px, and the GitHub label is hidden under 820px). This release adds `aria-label` on those links. Those live scores were taken before that fix.

## Browser check

`rachnasutra browser-check` needs Playwright. It opens the folder's `index.html` on `127.0.0.1` and records:

- Tab order, and a stall when Tab stays on the same element
- Reflow at 640px and 320px, which is the usual stand-in for 200% and 400% zoom of a 1280px page
- Whether reduced motion, forced colors, and dark mode can be emulated
- Focus stops smaller than 24 by 24 CSS pixels
- One screenshot crop of the first focus stop

`visual compare` compares pixels, writes `diff.png`, and takes `--tolerance` from 0 to 255. `--mask` clears the text of the selectors you name before the screenshot. It is not a byte compare.

## Framework templates

| Framework | Level | What the scan does |
|---|---|---|
| HTML | Supported | Static HTML |
| JSX / TSX | Supported | Scanned as markup. Spreads are not executed |
| Vue | Partial | The template is kept. A bound `:alt` becomes `alt="bound"` so a real binding is not called a missing alt |
| Svelte | Partial | `{#if}` wrappers are removed. The inner markup is kept |
| Astro | Partial | The frontmatter fence is removed |
| Angular | Partial | `*ngIf` stays on the element. The element is still scanned |
| Solid and Qwik | Partial | Scanned as JSX |

The fixture check for Vue is one missing `alt` found and one bound `alt` left silent. That is one case, not a production corpus. No new ACT precision or recall was measured for these templates. The published ACT numbers stay the 0.2.0 table: precision 71%, recall 65% on the mapped rules. axe-core was ahead on that set (92% and 83%).

## The twenty new rules

Each new rule has a failing case, a passing case, and a limits line in the rules reference. They were not mapped to ACT rules. A finding count on a public repository was not re-run for this set. The older 12-repository study is unchanged.
