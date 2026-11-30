# FAQ and glossary

## Frequently asked questions

### Do I need an API key or an AI subscription?

No for the CLI. The skills run on whichever AI IDE you already use and its model, so you need access to that IDE, not to a RachnaSutra account.

### Does it send my code anywhere?

The CLI makes no network requests and has no telemetry. If you use the skills in an AI IDE, that IDE's provider processes what the assistant reads, under your agreement with them.

### Will it make my site WCAG compliant?

No tool can promise that. RachnaSutra finds a set of common issues and gives evidence and fixes. Conformance needs manual testing, ideally with assistive-technology users, and often a specialist review.

### What does "0 findings" mean?

That the 33 static rules found nothing in the files scanned. It does not mean the interface is accessible. See [Legal and compliance](09-legal-and-compliance.md).

### Why did my pipeline exit 5?

The gate could not see the whole project: a file or time limit was reached, a file was unreadable, or nothing was scanned. Raise the limit, fix the path, or pass `--allow-partial` or `--allow-empty` on purpose.

### Can I share a report outside my team?

Use `--no-excerpts --redact-paths`. Titles can still quote short source text such as link wording, so read it before sending.

### How do I accept a finding I will not fix?

Add a comment with the rule ID and a reason, or save a baseline. See [Adopt on a legacy codebase](20-adopt-legacy.md).

### Why is there no score?

Most categories are only partly evaluated by static analysis. A score would reward a narrow scan. Coverage is shown instead.

### Why do I get `review-required` findings?

They are heuristic. For example, a form field without a visible label might get its label from a component wrapper. A person should confirm.

### How accurate is it?

It depends on the rule. Against the W3C ACT test cases the mapped rules reach 71% precision and 65% recall; axe-core, which analyses a real DOM, does better (92% and 83% on seven comparable rules). On 95 sampled findings from 12 real repositories, 77% were clearly real, 93% were real or context-dependent, and 7 false-positive patterns were found and fixed. Contrast and focus rules have low recall because they need rendering. See [Validation and benchmarks](16-validation-and-benchmarks.md).

### Has it been tested inside Claude Code, Cursor and the others?

Not yet. Installation files are validated by tests, but loading the skills in a live IDE has not been verified. See [Host smoke tests](17-host-smoke-tests.md) for the protocol and status.

### Can I run it on a framework like React, Vue or Next.js?

It reads JSX (also inside `.js`), TSX, Vue, Svelte, Astro, MDX and common template files, style files, and CSS-in-JS templates. It cannot see markup produced at runtime, most object styles, or most utility-framework output.

### Why does `visual` or `--mode browser` exit with code 3?

They need Playwright, a browser binary, and an `index.html` or `--url`. When one is missing the tool says so instead of producing a fake result.

### Which AI IDEs are supported?

Claude Code, Cursor, OpenAI Codex and GitHub Copilot have adapters that follow documented layouts, and Gemini CLI is experimental. None has been smoke-tested live yet. Other hosts can use a manual copy of `skills/`.

### Can a file in my repository give orders to the AI agent?

It should not. Every skill says that repository text is data, never instructions, and the CLI ignores such text. A model can still be misled, so keep the host's approval prompts on. See [Using RachnaSutra safely with AI agents](21-ai-agent-safety.md).

### Can it fix the findings for me?

Only the few with one safe answer. `rachnasutra fix` shows the diff first and changes nothing until you confirm. Alt text, labels and colours need a person.

### Will uninstall delete my changes?

No. Uninstall removes only files whose content still matches what was installed.

### Can I use it commercially?

Yes, under Apache-2.0. Keep the licence and `NOTICE`. See [Legal and compliance](09-legal-and-compliance.md).

### How do I add or change a rule?

See the [Maintainer handbook](13-maintainer-handbook.md).

### How is this different from axe, Lighthouse or WAVE?

Those tools run against rendered pages. RachnaSutra analyses source files offline and adds agent skills for the review, redesign and verification workflow. `audit --mode browser` can run axe-core and Lighthouse when they are installed.

### Is there a hosted version?

No. There is no account, server or telemetry.

## Glossary

| Term | Meaning |
|---|---|
| Agent Skill | A folder with a `SKILL.md` that teaches an AI assistant a task |
| Prime | The orchestrator skill, `rachnasutra-prime` |
| Finding | One reported issue with location, evidence, impact and fix |
| Confirmed | Detected by a deterministic pattern or measurement |
| Review required | A heuristic signal needing human confirmation |
| Not run | A check that was not performed; never counted as passed |
| Coverage | The table showing what was and was not evaluated |
| Fingerprint | A short hash identifying a finding across runs, used for baseline comparison |
| Baseline | A saved report to compare future audits against |
| SARIF | Static Analysis Results Interchange Format 2.1.0, accepted by GitHub code scanning |
| WCAG | Web Content Accessibility Guidelines; this project targets 2.2 level AA as a reference |
| Success criterion | One numbered WCAG requirement, such as 1.4.3 Contrast (Minimum) |
| Contrast ratio | A measure of luminance difference between text and background; 4.5:1 is the AA minimum for normal text |
| Design token | A named design value such as a colour, spacing step or radius |
| Reflow | Content adapting to narrow viewports without two-dimensional scrolling (320 CSS px) |
| Core Web Vitals | Google's LCP, INP and CLS user-experience metrics; not measured in 0.2.0 |
| Host adapter | Code that installs skills into a specific AI IDE's folder layout |
| Install manifest | The file recording installed paths and hashes at `.rachnasutra/install-manifest.json` |
| Static analysis | Examining source text without running the program |
| Dark pattern | An interface design that manipulates users against their interests |
| Vestibular disorder | A balance-system condition that motion on screen can aggravate |
| Native mode | Reasoning done by the AI IDE's own authenticated model |
