<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- Copyright 2026 Vatsal Shah -->

# Demo app

This folder is a small static page: `index.html`, `styles.css`, and `Card.jsx`. It contains 15 documented UI issues. The list is `expected-findings.json`. Each `rule` value is a catalog id from RachnaSutra.

Captioned GIFs are not in this folder.

## What is wrong

| id | file | rule | title |
| --- | --- | --- | --- |
| demo-01 | index.html | RS-A11Y-002 | Document has no lang attribute |
| demo-02 | index.html | RS-A11Y-008 | Document has no title |
| demo-03 | index.html | RS-A11Y-003 | Viewport meta disables zoom |
| demo-04 | index.html | RS-A11Y-015 | No main landmark |
| demo-05 | index.html | RS-A11Y-018 | Navigation with no skip link |
| demo-06 | index.html | RS-A11Y-009 | Heading level skipped |
| demo-07 | index.html | RS-A11Y-001 | Image has no alt attribute |
| demo-08 | styles.css | RS-A11Y-010 | Focus indicator removed |
| demo-09 | styles.css | RS-RESP-002 | Fixed width can overflow narrow viewports |
| demo-10 | styles.css | RS-VIS-001 | Very small text |
| demo-11 | styles.css | RS-A11Y-014 | Interactive target below 24x24 CSS px |
| demo-12 | Card.jsx | RS-A11Y-004 | Button or link has no accessible name |
| demo-13 | Card.jsx | RS-A11Y-005 | Form control has no programmatic label |
| demo-14 | Card.jsx | RS-A11Y-006 | Positive tabindex |
| demo-15 | Card.jsx | RS-A11Y-007 | Click handler on non-interactive element |

The page shell omits `lang` and `<title>`, sets `user-scalable=no`, has a `<nav>` with no in-page skip link, jumps from `h1` to `h3`, has no `<main>`, and uses an image with width and height but no `alt`.

The stylesheet removes the focus outline, sets a 960px width with no `max-width` on that rule, uses 10px text, and sizes `button` to 16px. A wrapping flex row is present so the sheet is not entirely fixed.

`Card.jsx` has an empty button, a text field with no label, `tabindex="3"`, and a click handler on a `div`.

## Check

From the RachnaSutra-AI directory, after `npx tsc -p tsconfig.json`:

```
node dist/cli.js audit examples/demo-app
```

That command writes a report. The check in `test/demo-015.test.mjs` reads this folder in memory and does not need a report file.
