# Guides by role

One short guide for each kind of reader. New here? Do the [first 15 minutes](18-quick-tour.md) first.

## Designer

You want to know what to change in the design.

1. Ask a developer to run the audit and send you `latest.html`. It opens in any browser.
2. Read "Fix these first", then the findings about contrast, focus outlines, text size and motion.
3. Run `npx rachnasutra design-system inspect .` to see every colour, font size and spacing value in use.

Your job that the tool cannot do: judge hierarchy, wording and whether the flow makes sense.

## Front-end developer

You want to fix and not break things again.

1. `npx rachnasutra audit .`
2. Fix confirmed critical and high findings first. `npx rachnasutra fix .` shows the few patches that are safe to automate.
3. `npx rachnasutra verify --report rachnasutra-reports/latest.json .` proves what changed.
4. Add `npx rachnasutra ci .` to your pipeline. For old code, start with a [baseline](20-adopt-legacy.md).

## QA tester

You want to know what is left for people to test.

1. Open the coverage table in the report. Everything marked partial or not run is yours.
2. Use only the keyboard on each key task. Watch the focus outline and the focus order.
3. Zoom to 200% and check a 320 pixel wide screen.
4. Try one screen reader, such as NVDA or VoiceOver.

A clean report never replaces these tests.

## Accessibility lead

You want evidence you can defend.

1. Read [test results](16-validation-and-benchmarks.md) to learn how often each kind of check is right.
2. Use confirmed findings as ticket evidence: file, line, success criterion and fix.
3. Keep `latest.json` from each release to compare. `npx rachnasutra history <folder>` summarises saved reports.
4. Do not present the report as a conformance statement or an ACR. See [legal](09-legal-and-compliance.md).

## AI assistant user

You want your assistant to review and fix safely.

1. `npx rachnasutra skills install --host claude --target . --dry-run` shows what would be written. Use your own [host name](05-user-guide.md).
2. Run it again without `--dry-run`.
3. Ask: "Use rachnasutra-prime to review this project's UI. Stay read-only."
4. Read the plan before you approve edits, then ask it to verify. See [safe use with AI](21-ai-agent-safety.md).
