# Benchmark results

Measured on version 0.22.0, 2026-12-31, commit 78551ef0c0186536ccf8c68e35402889490cdf1d.

233 pinned W3C ACT test cases (CC BY 4.0, ACT Rules Community Group). axe-core 4.14.1 in jsdom 26.1.0.

## Seen cases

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

## Held-out cases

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

## Against axe-core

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

## Rules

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
