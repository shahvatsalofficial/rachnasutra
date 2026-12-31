# Audit rules reference

All rules are implemented in `src/rules.ts` and listed in `RULE_CATALOG`. Every rule has a true-positive and a false-positive path covered by the fixtures and tests. "Confirmed" means the rule emits high confidence; "review" means medium or low.

## Reading this reference

Each rule lists the trigger, the reason it matters, how to fix it, and what it cannot see. WCAG references are to WCAG 2.2.

## Accessibility

### RS-A11Y-001 Image has no alt attribute

- **Trigger:** an `<img>` with no `alt` attribute and no prop spread, that is not hidden (`aria-hidden`, `hidden`, `display:none`), not presentational (`role="presentation"` or `none`) and has no `title`, `aria-label` or `aria-labelledby`. The same rule fires for `role="img"` on a `div`, `span`, `svg`, `i` or `figure` when that element has no accessible name.
- **Why:** screen-reader users lose the information the image carries (1.1.1).
- **Fix:** add meaningful alt text, or `alt=""` if purely decorative.
- **Cannot see:** whether alt text is meaningful. **Confidence:** high.

### RS-A11Y-002 Document has no lang attribute

- **Trigger:** an `<html>` element in an `.html` file with no `lang` or an empty `lang=""`. `<html>` text inside `<pre>`, `<code>` or highlight blocks is ignored.
- **Why:** assistive technology may use wrong pronunciation (3.1.1).
- **Fix:** `<html lang="en">` or the correct code. **Confidence:** high.

### RS-A11Y-003 Viewport meta disables zoom

- **Trigger:** `user-scalable=no` or `maximum-scale` below 2 in the viewport meta.
- **Why:** low-vision users cannot zoom (1.4.4).
- **Fix:** remove the restriction. **Confidence:** high.

### RS-A11Y-004 Button or link has no accessible name

- **Trigger:** a `<button>` or `<a href>` whose content gives no name (empty, or only icons and images with empty alt) and which has no `aria-label`, `aria-labelledby`, `title` or `<label for>`. Hidden elements are skipped, and content that comes from templates (`{{ }}`, `{% %}`) or runtime localisation (`data-l10n-id`, `data-i18n`) is treated as unknown.
- **Why:** announced as just "button" or "link" (4.1.2, 2.4.4).
- **Fix:** visible text or an `aria-label`.
- **Cannot see:** content injected at runtime. **Confidence:** high when the element is empty, medium (review-required) when it has child elements but none provides a name.

### RS-A11Y-005 Form control has no programmatic label

- **Trigger:** `input` (except hidden, submit, button, reset, image), `select` or `textarea` with no `aria-label`, `aria-labelledby`, `title`, matching `<label for>` or `<label htmlFor>`, or wrapping `<label>`.
- **Why:** unnamed fields cannot be identified by assistive technology or voice control (1.3.1, 3.3.2, 4.1.2).
- **Fix:** add a visible label associated by `for`/`id`.
- **Cannot see:** labels supplied by wrapper components. **Confidence:** medium (review).

### RS-A11Y-006 Positive tabindex

- **Trigger:** `tabindex` of 1 or more.
- **Why:** overrides natural focus order (2.4.3).
- **Fix:** use `0` or `-1` and correct the DOM order. **Confidence:** high.

### RS-A11Y-007 Click handler on non-interactive element

- **Trigger:** `onclick` or `onClick` on `div`, `span`, `li`, `p`, `td` or `section` with no `role` and no `tabindex`.
- **Why:** not reachable or operable by keyboard (2.1.1, 4.1.2).
- **Fix:** use `<button>` or `<a href>`.
- **Cannot see:** delegated key handlers elsewhere. **Confidence:** high.

### RS-A11Y-008 Document has no title

- **Trigger:** an HTML document (an `<html>` element, a `<head>` or a doctype) with no non-empty `<title>` in the head area. Skipped when the head contains template syntax, which may include the title.
- **Why:** users cannot distinguish tabs or results (2.4.2). **Confidence:** high.

### RS-A11Y-009 Heading level skipped

- **Trigger:** in an `.html` file, a heading level more than one deeper than the previous (for example h1 to h3).
- **Why:** breaks the heading outline (1.3.1). **Confidence:** medium (review).

### RS-A11Y-010 Focus indicator removed

- **Trigger:** a rule that sets `outline: none` or `0` without a `box-shadow` replacement, whose selector concerns focus (`:focus`) or has no `:active`, `:hover`, `:disabled` or pseudo-element part, and is not a `:focus-visible` selector. Comments and SCSS interpolation are removed before the selector is read.
- **Why:** keyboard users cannot see focus (2.4.7).
- **Cannot see:** replacement styles in other rules. **Confidence:** high, lowered to medium when the project has any `:focus-visible` rule.

### RS-A11Y-011 Hover styles without focus styles

- **Trigger:** the project has `:hover` rules and no `:focus` or `:focus-visible` rules.
- **Why:** unequal feedback for keyboard users (2.4.7). **Confidence:** medium (review).

### RS-A11Y-012 Media autoplays without muted or controls

- **Trigger:** `<video>` or `<audio>` with `autoplay`, no `muted`, no `controls`.
- **Why:** uncontrolled audio interferes with screen readers (1.4.2).
- **Cannot see:** whether the media has an audio track or plays for under 3 seconds. **Confidence:** medium (review).

### RS-A11Y-013 Text contrast below minimum (measured)

- **Trigger:** a rule block, or an inline style, with literal text and background colours whose ratio is below 4.5:1 (3:1 for large text). CSS Color 4 notations in sRGB are read, see-through text is blended with the background, and `var()` is followed when the name has one value on `:root`. Tailwind `dark:` pairs are a second theme. Simple SCSS and Less variables in the same file are resolved. The title names the theme that failed. Disabled controls are exempt.
- **Why:** low-vision users cannot read the text (1.4.3).
- **Fix:** darken text or lighten background to reach the threshold.
- **Skipped when** the same rule has `text-shadow`, `opacity`, a gradient, `filter`, `mix-blend-mode` or a background image, because the real contrast then differs from the declared pair.
- **Cannot see:** the cascade, inherited colours, variables that a theme redefines, `color-mix()`, wide-gamut colours and see-through backgrounds. The coverage row counts the pairs that could not be measured. **Confidence:** high for the declared pair.

### RS-A11Y-014 Interactive target below 24x24 CSS px

- **Trigger:** a selector naming a button, btn, link or `[role=button]` with an explicit width or height under 24 px. Pseudo-elements (`::before`, `::after`) and names containing spacer, separator, divider or splitter are skipped.
- **Why:** hard to hit for users with tremor or on touch (2.5.8).
- **Cannot see:** padding that enlarges the target. **Confidence:** low (review).

### RS-A11Y-015 No main landmark

- **Trigger:** an HTML document (with `<html>`, `<head>` or a doctype) that has a `<body>` and no `<main>` or `role="main"`. Skipped when the body uses template placeholders such as `{{ content }}` or `<slot>`.
- **Why:** users cannot skip to primary content (1.3.1, 2.4.1).
- **Cannot see:** layouts that inject `<main>`. **Confidence:** medium (review).

### RS-A11Y-016 Duplicate id

- **Trigger:** the same `id` value appears twice in one file, outside code samples and template placeholders.
- **Why:** labels and `aria-labelledby` can point at the wrong element (1.3.1, 4.1.2). **Confidence:** high. In template and JSX files, a repeat that can sit in another branch of a condition is low severity and review-required.
- **Cannot see:** the same id split across included files.

### RS-A11Y-017 Frame has no title

- **Trigger:** an `<iframe>` with no non-empty `title`, `aria-label` or `aria-labelledby`, and no prop spread.
- **Why:** the frame is announced with no name (4.1.2, 2.4.1). **Confidence:** high.

### RS-A11Y-018 Navigation with no skip link

- **Trigger:** an HTML document contains `<nav>` and no `href` that starts with `#`.
- **Why:** keyboard users cannot skip repeated navigation (2.4.1). **Confidence:** medium (review).
- **Cannot see:** a skip link that lives in another layout file.

### RS-A11Y-019 Email or telephone field has no autocomplete

- **Trigger:** `input type="email"` or `type="tel"` with no `autocomplete` attribute.
- **Why:** browsers cannot identify the input purpose (1.3.5). **Confidence:** medium (review).
- **Cannot see:** other personal fields such as a name typed as `type="text"`.

### RS-A11Y-020 Heading has no text

- **Trigger:** an `h1`–`h6` whose content has no text and no accessible name.
- **Why:** the heading outline has an empty entry (2.4.6, 1.3.1). **Confidence:** medium (review).

### RS-A11Y-021 Control border contrast below 3:1

- **Trigger:** a button, link or form-control selector with a literal border colour and a literal background in the same rule, ratio under 3:1.
- **Why:** the control edge can disappear (1.4.11). **Confidence:** medium (review).
- **Cannot see:** focus rings, icons, or colours from another rule.

### RS-A11Y-022 Empty lang on a part of the page

- **Trigger:** an element other than `<html>` has `lang=""`.
- **Why:** that passage can be pronounced with the wrong language (3.1.2). **Confidence:** high.
- **Cannot see:** a missing `lang` on a foreign phrase. Only an empty value is flagged. The page language is RS-A11Y-002.

### RS-A11Y-013 also reads utility colours

- **Trigger, in addition to CSS colour pairs:** one `class` or `className` with both `text-[#hex]` and `bg-[#hex]`, or a JSX `style={{ color, background }}` object with two literal colours.
- **Cannot see:** Tailwind named colours (`text-gray-400`), opacity modifiers, CSS variables and spreads. **Confidence:** medium (review).

## Responsive

### RS-RESP-001 No viewport meta tag

- **Trigger:** an HTML document with `<head>` and no viewport meta.
- **Why:** mobile browsers render a zoomed-out desktop layout (1.4.10). **Confidence:** high.

### RS-RESP-002 Fixed width can overflow narrow viewports

- **Trigger:** `width` of 600 px or more with no `max-width` in the same rule.
- **Why:** forces horizontal scrolling on small screens (1.4.10).
- **Cannot see:** parent constraints and media queries. **Confidence:** medium (review).

### RS-RESP-003 No responsive CSS found

- **Trigger:** styles exist but contain no `@media`, `@container`, `clamp(`, `auto-fit`, `auto-fill` or `flex-wrap`.
- **Why:** a layout with no adaptive rules often breaks on phones and at high zoom (1.4.10).
- **Cannot see:** utility frameworks such as Tailwind. **Confidence:** medium (review).

## Visual

### RS-VIS-001 Very small text

- **Trigger:** `font-size` below 12 px. **Why:** readability. **Confidence:** high; severity low.

## Performance

### RS-PERF-001 Image without width and height

- **Trigger:** `<img>` missing `width` or `height` and not using `aspect-ratio`.
- **Why:** layout shift while loading. **Confidence:** medium (review).

### RS-PERF-002 Oversized image asset

- **Trigger:** an image file larger than `imageBudgetKb` (default 500). **Confidence:** high.
- **Why:** large images slow the page on slow or metered connections.

### RS-A11Y-042 Blur with no reduced-transparency fallback

- **Trigger:** a rule uses `backdrop-filter` with no solid background in that rule and no `prefers-reduced-transparency` anywhere in scanned CSS.
- **Why:** text over a blurred, see-through surface can be unreadable for people with low vision.
- **Cannot see:** a fallback set in another rule or by script. **Confidence:** medium.

### RS-A11Y-043 Lost in forced colours

- **Trigger:** a focus style hides the outline and shows focus only with `box-shadow`, or a rule sets `forced-color-adjust: none`.
- **Why:** forced-colours mode removes shadows, so focus can disappear.
- **Cannot see:** a visible outline added by another rule. **Confidence:** medium.

### RS-A11Y-044 Fixed bar may cover focus

- **Trigger:** a sticky or fixed bar at the top or bottom, and no `scroll-padding` or `scroll-margin` anywhere. WCAG 2.4.11.
- **Why:** a focused control can scroll under the bar.
- **Cannot see:** scroll offsets set by script. **Confidence:** medium.

## Motion

### RS-MOT-001 No prefers-reduced-motion handling

- **Trigger:** CSS animations or transitions exist and no `prefers-reduced-motion` appears anywhere in scanned CSS.
- **Why:** motion can cause discomfort for users with vestibular disorders. WCAG 2.3.3 is a AAA criterion, so this is best practice.
- **Cannot see:** JavaScript-driven motion. **Confidence:** high.

## Design system

### RS-TOK-001 Hard-coded colours, no design tokens

- **Trigger:** 12 or more distinct hex colours and no CSS custom properties.
- **Why:** theming and brand changes become costly. **Confidence:** medium (review).

## Content and trust

### RS-CONT-001 Vague link text

- **Trigger:** link text exactly "click here", "here", "read more", "more", "link" or "learn more" without `aria-label` (2.4.4). **Confidence:** high.
- **Why:** people who list links by name cannot tell where "here" goes (2.4.4).

### RS-CONT-002 Placeholder text present

- **Trigger:** "lorem ipsum" or "dolor sit amet". **Confidence:** high.
- **Why:** filler text left in a page shows the content is unfinished.

### RS-TRUST-001 Urgency or scarcity wording needs review

- **Trigger:** phrases such as "only N left", "act now", "hurry", "limited time offer", "N people viewing".
- **Why:** false urgency is a dark pattern. The wording alone does not prove the claim false, so this is info severity, low confidence.

## Language and direction

### RS-I18N-001 Document has mixed language and no html lang

- **Trigger:** the file mixes Latin letters with Gujarati or Devanagari and the `html` element has no `lang`.
- **Why:** a screen reader needs the page language before it can pick a voice (3.1.1). This check does not prove the language is wrong.

### RS-I18N-002 Physical left or right style in a right-to-left file

- **Trigger:** `dir="rtl"` or `direction: rtl` is present, and a rule uses `margin-left`, `margin-right`, `padding-left`, `padding-right`, `text-align: left` or `text-align: right`.
- **Why:** physical sides stay on the left of the screen when the page direction flips (1.3.2). Logical properties follow the direction.

### RS-I18N-003 Fixed pixel width near long text

- **Trigger:** `width: Npx` sits within 300 characters of a text node longer than 40 characters.
- **Why:** a fixed width clips translated text that is longer than the English source (1.4.4). `max-width` is not flagged.

### RS-I18N-004 Image alt is a sentence

- **Trigger:** an `alt` has 8 or more words and no URL or shell pipe.
- **Why:** a long alt is read as a paragraph every time the image is reached (1.1.1). A short name is not flagged. This is not a screen-reader test.

### RS-A11Y-023 Marquee element

- **Trigger:** a `marquee` element.
- **Why:** text that moves on its own is hard to read (2.2.2).
- **Fix:** use a normal paragraph.
- **Cannot see:** movement from a script.

### RS-A11Y-024 Blinking text

- **Trigger:** a `blink` element or `text-decoration: blink`.
- **Why:** blinking text is hard to read (2.2.2).
- **Fix:** remove the blink.
- **Cannot see:** a CSS animation that flashes. That is RS-MOT-002.

### RS-A11Y-025 Autofocus moves focus on load

- **Trigger:** an `autofocus` attribute.
- **Why:** focus jumps before the person has seen the page (2.4.3).
- **Fix:** remove `autofocus`.
- **Cannot see:** a script that calls `focus()` on load.

### RS-A11Y-026 New window with no warning

- **Trigger:** `target="_blank"` without `rel` containing `noopener`.
- **Why:** a new window can confuse keyboard and screen reader users, and the opened page can reach the opener (3.2.5).
- **Fix:** add `rel="noopener"` and say in the link text that it opens a new window.
- **Cannot see:** whether the visible words already warn the person.

### RS-A11Y-027 Data table has no header cell

- **Trigger:** a `table` that has `td` and no `th`.
- **Why:** cells without headers have no relationship (1.3.1).
- **Fix:** add `th` cells, or stop using a table for layout.
- **Cannot see:** a header cell after the first 4000 characters. `role="presentation"` is not an exception.

### RS-A11Y-028 Interactive control nested inside another

- **Trigger:** an `a` or `button` whose content, before its end tag, contains another `a` or `button`.
- **Why:** nested controls have no single name (4.1.2).
- **Fix:** place the second control beside the first.
- **Cannot see:** an end tag more than 2000 characters after the opening tag.

### RS-A11Y-029 Image input has no alt

- **Trigger:** `input type="image"` with no non-empty `alt` or `aria-label`.
- **Why:** the button has no name (1.1.1).
- **Fix:** add an `alt` that says what the button does.
- **Cannot see:** a name from `aria-labelledby`.

### RS-A11Y-030 aria-hidden on main content

- **Trigger:** `aria-hidden="true"` on `main`, `body`, or `h1`.
- **Why:** screen readers skip content people can see (1.3.1).
- **Fix:** remove `aria-hidden` from those elements.
- **Cannot see:** `aria-hidden` on a child inside `main`.

### RS-A11Y-031 Link does not go anywhere

- **Trigger:** `href="#"` or `href="javascript:"`.
- **Why:** the control has no destination (2.1.1).
- **Fix:** use a real URL, or a `button` for a script.
- **Cannot see:** a hash that points at an id, such as `#main`. That is not flagged.

### RS-A11Y-032 Select has no label

- **Trigger:** a `select` with no `aria-label`, `aria-labelledby`, `title`, matching `label for`, or wrapping `label` within 200 characters.
- **Why:** the person hears a combo box and not the question (1.3.1, 4.1.2).
- **Fix:** add a `label` whose `for` matches the `select` id.
- **Cannot see:** a wrapping label that starts more than 200 characters earlier.

### RS-A11Y-033 Fieldset has no legend

- **Trigger:** a `fieldset` with no `legend`.
- **Why:** the group has no name (1.3.1).
- **Fix:** add a `legend` as the first child.
- **Cannot see:** a legend more than 4000 characters after the fieldset, or a legend rendered at runtime.

### RS-A11Y-034 accesskey can steal a shortcut

- **Trigger:** an `accesskey` attribute.
- **Why:** a single letter can block a screen reader shortcut (2.1.4).
- **Fix:** remove `accesskey`, or provide a way to turn it off.
- **Cannot see:** which letters the person's screen reader already uses.

### RS-A11Y-035 Invalid ARIA role

- **Trigger:** a `role` value that is not in the dated WAI-ARIA 1.2 list in `data/aria.json`.
- **Why:** assistive technology cannot tell what the control is (4.1.2).
- **Fix:** use a valid role, or a native HTML element.
- **Cannot see:** a role supplied only at runtime. Template values such as `role={name}` are skipped.

### RS-A11Y-036 Invalid ARIA attribute or value

- **Trigger:** an `aria-*` name that is not in the dated list, or a value the attribute does not allow.
- **Why:** assistive technology ignores a misspelled attribute or an illegal value (4.1.2).
- **Fix:** use a WAI-ARIA attribute and a value from the spec.
- **Cannot see:** a value supplied only at runtime. `aria-checked={x}` is skipped.

### RS-A11Y-037 Focusable content inside aria-hidden

- **Trigger:** a focusable element, or a focusable child, inside `aria-hidden="true"`.
- **Why:** keyboard users can land on a control that a screen reader skips (4.1.2, 2.4.3).
- **Fix:** remove `aria-hidden`, or take the control out of the tab order.
- **Cannot see:** focus set only by script. Nested custom elements are not expanded.

### RS-A11Y-038 Label points at a missing id

- **Trigger:** a `label` whose `for` or `htmlFor` does not match an id in the same file.
- **Why:** the label is not tied to a control (1.3.1, 3.3.2).
- **Fix:** point the label at the control id, or wrap the control.
- **Cannot see:** an id that lives in another file. A fragment without `html` is review-required. Template values are skipped.

### RS-A11Y-039 Video has no captions track

- **Trigger:** a `video` with no `<track kind="captions">`.
- **Why:** people who cannot hear the audio miss the speech (1.2.2).
- **Fix:** add a captions track, or mark a silent decorative video `muted`.
- **Cannot see:** captions supplied only at runtime. A muted video is treated as decorative.

### RS-A11Y-040 Page refreshes or redirects on a timer

- **Trigger:** `<meta http-equiv="refresh">`.
- **Why:** the page can change before the person finishes reading (2.2.1).
- **Fix:** remove the refresh. Let the person choose when to leave.
- **Cannot see:** a refresh started only by script.

### RS-A11Y-041 List contains a child that is not a list item

- **Trigger:** a `ul` or `ol` whose direct child is not `li`, `script` or `template`.
- **Why:** a screen reader may not announce the list (1.3.1).
- **Fix:** put every direct child in an `li`.
- **Cannot see:** items inserted only by script. A template expression inside the list is review-required.

### RS-DQ-001 More than one h1

- **Trigger:** two or more `h1` elements in one file.
- **Why:** the page outline has two tops (1.3.1).
- **Fix:** keep one `h1`. Use `h2` for sections.
- **Cannot see:** a component file that is not a full page. The second `h1` is still flagged.

### RS-DQ-002 Justified text

- **Trigger:** `text-align: justify`.
- **Why:** uneven word gaps are harder to read (1.4.8).
- **Fix:** use `left` or `start`.
- **Cannot see:** justification that comes from a class in another file.

### RS-DQ-003 Font size in points

- **Trigger:** `font-size` with a `pt` unit.
- **Why:** point sizes may not follow the person's text-size setting (1.4.4).
- **Fix:** use `rem` or `px` on screen.
- **Cannot see:** the difference between a screen rule and a print rule. Both are flagged.

The next seven rules run only with the `design-quality` preset. Each finding is low and review-required.

### RS-DQ-004 Transition animates every property

- **Trigger:** `transition: all` or `transition-property: all`.
- **Why:** every property moves, including layout, which can hide a state change.
- **Fix:** name the properties that should move, such as opacity or transform.
- **Cannot see:** a transition set only by script.

### RS-DQ-005 Bounce or overshoot easing on UI motion

- **Trigger:** a `cubic-bezier` whose y control point is below 0 or above 1.
- **Why:** bounce motion can feel noisy and can bother people sensitive to movement.
- **Fix:** keep the curve control points between 0 and 1.
- **Cannot see:** a spring set only in script.

### RS-DQ-006 Gradient clipped to text

- **Trigger:** `background-clip: text` together with a gradient in the same file.
- **Why:** gradient text often fails contrast on part of each letter.
- **Fix:** use a solid text colour that meets contrast.
- **Cannot see:** the rendered contrast of each letter.

### RS-DQ-007 Card nested inside another card

- **Trigger:** an element with class `card` inside another element with class `card`.
- **Why:** nested cards add extra boxes and make the page look stacked.
- **Fix:** keep one card surface. Use spacing or a heading for the inner group.
- **Cannot see:** a card class named only at runtime.

### RS-DQ-008 Letter spacing is very wide

- **Trigger:** `letter-spacing` of `0.2em` or more, or `4px` or more.
- **Why:** very wide tracking makes words harder to read.
- **Fix:** keep letter spacing near the default.
- **Cannot see:** tracking from a utility class in another file.

### RS-DQ-009 Too many font families

- **Trigger:** more than three named `font-family` values in one file. Generic families are ignored.
- **Why:** many typefaces make the page look assembled from unrelated parts.
- **Fix:** keep two or three families.
- **Cannot see:** fonts loaded only by a webfont link.

### RS-DQ-010 Hard-coded colour beside a design token

- **Trigger:** the file defines a custom property and also sets a literal colour on a colour property.
- **Why:** a literal colour next to tokens drifts when the theme changes.
- **Fix:** replace the literal colour with the matching custom property.
- **Cannot see:** a colour that only exists in an image.

### RS-PERF-003 Parser-blocking script in the head

- **Trigger:** a `script` in `head` without `defer`, `async`, `type="module"`, or a JSON type.
- **Why:** parsing waits for the script.
- **Fix:** add `defer`, or move the script to the end of `body`.
- **Cannot see:** whether the script is required for the first paint. It is still flagged.

### RS-PERF-004 Large data-URI image

- **Trigger:** a `data:image` URL whose base64 text is 500 characters or more.
- **Why:** the image cannot be cached on its own.
- **Fix:** save it as a file.
- **Cannot see:** the decoded byte size. The check is the text length.

### RS-RESP-004 Viewport width is a fixed pixel count

- **Trigger:** a viewport meta `width` set to a number, such as `width=980`.
- **Why:** a phone then shows a shrunken desktop page (1.4.10).
- **Fix:** use `width=device-width`.
- **Cannot see:** a fixed width that comes from CSS. That is RS-RESP-002.

### RS-MOT-002 Infinite animation and no reduced-motion escape

- **Trigger:** `animation-iteration-count: infinite` in a file that never mentions `prefers-reduced-motion`.
- **Why:** people who asked for less motion still get movement (2.3.3).
- **Fix:** add `@media (prefers-reduced-motion: reduce)` with `animation: none`.
- **Cannot see:** a reduced-motion rule in a different file.

### RS-CONT-003 Image alt is a file name

- **Trigger:** an `alt` that ends in `.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.webp`, or `.avif`.
- **Why:** a screen reader reads the file name instead of a description (1.1.1).
- **Fix:** describe the picture, or use `alt=""` when it is decorative.
- **Cannot see:** a file name that is also a real phrase. It is still flagged.

## Severity summary

| Severity | Rules (default) |
|---|---|
| high | A11Y-001, 003, 004, 005, 007, 010, 013 (below 3:1), 028, 029, 030, 032 |
| medium | A11Y-002, 006, 008, 011, 012, 013, 014, 023, 024, 027, 031, 033; RESP-001, 002, 003, 004; PERF-002, 004; MOT-001, 002; I18N-001, 002 |
| low | A11Y-009, 015, 025, 026, 034; VIS-001; PERF-001, 003; TOK-001; CONT-001, 002, 003; DQ-001, 002, 003; I18N-003, 004 |
| info | TRUST-001 |

## Disabling a rule

Add its ID to `disableRules` in `rachnasutra.config.json`. Unknown IDs are rejected by `config validate`. Disable only when you have a reason you can document.
