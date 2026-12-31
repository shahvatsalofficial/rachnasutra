# FAQ: questions in plain words

Short answers. Each one links to a page with more detail. New to a word? See the [glossary](25-glossary.md). Something not working? See [troubleshooting](24-troubleshooting.md).

## Frequently asked questions

### What does the GitHub page say this tool is?

The About line says it is an offline UI/UX audit and accessibility audit. The README starts with the same answer, then shows a sample report and the one-line command. More: [README](../../README.md).

### Where is the docs site listed for search?

Each docs page has its own title, description and share card. The sitemap lists every real page. Search tools can read the same facts from the page. More: [overview](00-overview.md).

### How do I find my way around the docs site?

Every page has the same menu at the top. On a phone, tap Site menu first. You can also search, or pick the Auto, Light, Dark or Mix theme. More: [overview](00-overview.md).

### What does the tool not do yet?

We keep a list of known gaps. Each one says why it is missing and what you can do now. More: [known gaps](33-gaps-and-flows.md#known-gaps).

### How is the tool built?

One engine reads your files and writes reports. The browser mode, the GitHub Action and the agent skills all use that same engine. More: [architecture](03-architecture.md).

### How does it compare with other tools?

We run it next to axe-core, Lighthouse and Pa11y on the same test pages and publish the scores. RachnaSutra reads your source files and needs no running page. More: [comparison](30-comparison.md).

### How accurate are the checks?

We test the rules on public W3C test pages and publish the score. Some pages were kept aside, so the score on them is a fair test. We also show how axe-core does on the same pages. More: [benchmarks](16-validation-and-benchmarks.md#current-benchmark).

### Does it work on a Mac?

It should, but macOS is not tested. Every change is tested on Windows and Linux only. More: [support matrix](26-support-matrix.md).

### How is the project checked for security problems?

Each change is scanned for code flaws, leaked secrets, unsafe build files and licences that are not allowed. A weekly scan looks for known flaws in the tools we use. More: [security checks](08-security-and-privacy.md#security-checks).

### Do dependency updates merge by themselves?

Only safe ones. A small update that passes every check can merge on its own. A risky or failed update stays open with a label and a note that says why. More: [dependency updates](../../CONTRIBUTING.md#dependency-updates).

### What happens if the main branch breaks?

One issue is opened and nothing is released. If a bot made the change, a pull request undoes it once the checks pass. The issue closes when the branch is green again. More: [safety net](11-deployment-and-ci.md#safety-net).

### How does a new version reach npm?

When the version number goes up on the main branch, the build runs every check. If all pass, a workflow makes the release and sends it to npm. A last step installs it and checks that it works. More: [how a release happens](11-deployment-and-ci.md#how-a-release-happens).

### What must pass before a change is merged?

Every check in the build must pass. One last step, called `ci-gate`, looks at all of them. If any check failed or stopped, the change cannot be merged. More: [how this repo protects itself](11-deployment-and-ci.md#how-this-repo-protects-itself).

### Is there a GitHub Action?

Yes. Add one step to a workflow in your own project. It installs a fixed release, checks your code and writes a report file. More: [GitHub Action](11-deployment-and-ci.md#github-action).

### Does the docs site track me?

No. The docs site has no tracking and loads nothing from other sites. Your theme choice stays in your own browser. GitHub Pages, which hosts the site, keeps its own logs. More: [privacy](../../PRIVACY.md).

### What do other checkers catch on the sample pages?

`npx rachnasutra benchmark` reads three sample pages and compares this tool with a saved axe, Lighthouse and Pa11y run. On that run, each tool caught the planted problem on every page. That is not a score for every page on the web. More: [validation](16-validation-and-benchmarks.md).

### Can I bring an old checker config?

Yes. `npx rachnasutra import .` reads a pa11y file, an axe rules file and a Lighthouse file. It writes your config and a side-by-side note. It does not open the page addresses. Add `--apply` to save the files. More: [deployment](11-deployment-and-ci.md).

### Can the project score fall?

No. A saved floor is the lowest allowed public score. A new result may match that floor or go higher. A lower result fails the check. A target of 8 out of 10 is not required. More: [deployment](11-deployment-and-ci.md).

### Does watch use the network?

No. `npx rachnasutra watch . --once` checks files that changed and prints how many findings are new. Leave off `--once` and the report stays on 127.0.0.1. macOS is not in CI. More: [comparison](30-comparison.md).

### What is RachnaSutra AI?

A free tool that reads your web page code and lists design and accessibility problems. It shows the file, the line, the column and how to fix each one. It also comes with guides, called skills, for AI coding assistants. More: [first 15 minutes](18-quick-tour.md).

### Can it write a conformance report?

Run `npx rachnasutra acr .`. It writes two draft files, `acr.md` and `acr.html`. Evidence lines link to the audit report. A check with no automation stays Not Evaluated until a person signs it with `--signoff`. It is not a VPAT and it does not say the site conforms. More: [deployment](11-deployment-and-ci.md).

### How do I compare two audits?

Run `npx rachnasutra compare before.json after.json`. It writes which findings went away, which are new, and which remain. The page shows a content hash. More: [deployment](11-deployment-and-ci.md).

### How do I report a bug without sending my code?

Run `npx rachnasutra support-bundle .`. It writes a local zip with the tool version and the config. Secrets are removed. It asks before it writes, and it never uploads the file. More: [deployment](11-deployment-and-ci.md).

### Where is the logo?

The logo files are in the project. A light page uses the light logo. A dark page uses the dark logo. Do not draw a new one. More: [brand](29-brand.md).

### What does it cost?

Nothing. It is open source under the Apache-2.0 licence, also for paid work. There is no paid plan, account or key. If you use the skills, your AI assistant may have its own price. More: [legal](09-legal-and-compliance.md).

### How do I try it?

Install Node.js 22 or newer. Open a terminal in your project folder and run `npx rachnasutra audit .` (the dot means "this folder"). Then open `rachnasutra-reports/latest.html` in a browser. More: [first 15 minutes](18-quick-tour.md).

### How do I set it up in my project?

Run `npx rachnasutra init`. It shows what it would add: a settings file and a script. Nothing changes until you add `--apply` and type yes. Then `npx rachnasutra doctor` checks that all is ready. More: [setup](05-user-guide.md).

### How do I see findings on the pull request line?

Write a SARIF report and upload it with GitHub's `upload-sarif` step. GitHub then marks each finding on the exact line, with the WCAG tag and a link to the rule. The report is made on your runner and nothing is sent anywhere. Copy: [GitHub Code Scanning example](https://github.com/shahvatsalofficial/rachnasutra/blob/main/examples/github-code-scanning.yml). Other tools: [CI recipes](27-ci-recipes.md).

### Can I get one comment on my pull request, not many?

Yes. Call the shared workflow from your own workflow. It posts one comment with a short table and the top problems, then edits that same comment on every push. On a pull request from a fork there is no comment (the token is read-only) and the result is in the job summary. Turn the comment off with `comment: false`. Copy: [reusable workflow call](https://github.com/shahvatsalofficial/rachnasutra/blob/main/examples/github-reusable-call.yml). For a weekly check that keeps one tracking issue, see the [weekly audit example](https://github.com/shahvatsalofficial/rachnasutra/blob/main/examples/github-weekly-audit.yml).

### Who reviews a pull request?

The maintainer reviews it and decides. An outside reviewer, vatsalshah-ai, is also asked to look at every change. That person does not merge code and does not publish a release. More: [governance](../../GOVERNANCE.md).

### How can I help?

Tell us when a result is wrong, with a few lines that show it. You can also fix a page that confused you, or add a check. Ask first if the change is big. More: [community](28-community.md).

### Do I need an API key or an AI subscription?

No, not for the command line tool. The skills are different: they run inside an AI coding assistant, so you need that assistant. You never need a RachnaSutra account. More: [skills and agents](07-skills-and-agents.md).

### Does it send my code anywhere?

The command line tool does not send your code and does not track you. The docs site does not track you either. Browser mode loads the page you point it at, like any browser. If you use the skills, your AI provider sees what the assistant reads. More: [privacy](../../PRIVACY.md).

### Does it work without internet?

Yes, once it is installed. A normal check reads files on your computer and makes no network calls. You need internet to download it the first time, and browser mode may load things your page asks for. More: [privacy](../../PRIVACY.md).

### Will it change my files?

A check never changes your source files. It only writes report files. The `fix` command can change files, but it shows the changes first and waits for you to type `yes`. More: [user guide](05-user-guide.md).

### What does it check?

It has 74 rules. Examples: pictures with no text description, buttons with no name, text that is hard to read against its background, and pages that block zoom. It reads the code. It does not look at the screen. More: [rules](06-audit-rules-reference.md).

### What does it not check?

It cannot hear a screen reader, use your keyboard, or judge if words make sense. It does not see content that appears only while the page runs. Each report has a table of what was and was not checked. More: [legal limits](09-legal-and-compliance.md).

### Will it make my site WCAG compliant?

No tool can promise that. WCAG is the main web accessibility standard. RachnaSutra finds some common problems and shows how to fix them. You still need tests by people, best with users who rely on assistive tools. More: [legal](09-legal-and-compliance.md).

### How do I read a result?

Each line shows an ID, how serious it is, how sure the tool is, the rule, the file, line and column, and a short title. In the HTML report, start with "Fix these first". More: [user guide](05-user-guide.md).

### What do "confirmed" and "review-required" mean?

"Confirmed" means the tool saw or measured the problem in your code. Fix it. "Review-required" means it might be a problem, so a person should look. For example, another part of your code may already handle it. More: [first 15 minutes](18-quick-tour.md).

### What does "0 findings" mean?

Only that the rules found nothing in the files they read. It does not mean the page is accessible. Check the coverage table, then test by hand with a keyboard, zoom and a screen reader. More: [user guide](05-user-guide.md).

### How do I fix the top 3 problems?

Open the HTML report and read "Fix these first". Each item says what to change and how to check it. For an ordered list, run `npx rachnasutra plan-fixes --report rachnasutra-reports/latest.json`. It changes nothing. More: [first 15 minutes](18-quick-tour.md).

### How do I know my fix worked?

Run `npx rachnasutra verify --report rachnasutra-reports/latest.json .` after your change. It lists what is fixed, what is left and what is new. Do this before you run a new audit, because a new audit replaces that file. More: [user guide](05-user-guide.md).

### Can it fix problems for me?

Only a few with one safe answer, such as a page that blocks zoom. Run `npx rachnasutra fix .` to see the changes. Add `--apply` to make them. Text for pictures, labels and colours need a person. More: [user guide](05-user-guide.md).

### What is a false positive, and what do I do?

It is a warning about code that is actually fine. You can silence one with a comment that names the rule and gives a reason. Please also report it, so the rule can improve. More: [silence a finding](20-adopt-legacy.md).

### How do I report a bug?

Open an issue on the [GitHub issues page](https://github.com/shahvatsalofficial/rachnasutra/issues). Say what you ran, what you saw and your Node.js version. Add a tiny code sample. Never paste passwords, keys or private code. More: [troubleshooting](24-troubleshooting.md).

### How do I install the Claude Code plugin?

Add the marketplace with `claude plugin marketplace add shahvatsalofficial/rachnasutra`, then run `claude plugin install rachnasutra@rachnasutra`. That loads the 13 skills and the local MCP server. Build the checkout first with `npm run build` when you install from source. More: [skills](07-skills-and-agents.md).

### Does it work in Visual Studio Code?

Yes. The editor extension runs the same static engine as the command line, including Vue, Svelte and Astro files. It underlines findings, offers a safe fix when one exists, and links the rule page. CI builds a package. The Marketplace listing is not done. More: [CI setup](11-deployment-and-ci.md).

### How do I turn on the design-quality rules?

Add `"extends": "design-quality"` to the config, or pass `--preset design-quality`. Those seven rules stay off by default. Each finding is low and needs a review. They fail a gate only if you raise the fail level to low. More: [rules](06-audit-rules-reference.md).

### Can I run it with pre-commit?

Yes. Add the four-line recipe from the README to `.pre-commit-config.yaml`. The hook runs on the same file types the command line reads and passes those names to the CLI. A high finding fails the commit. The scan stays offline. More: [CI setup](11-deployment-and-ci.md).

### How do I use it in CI?

CI means checks that run by themselves on each change. Add the step `npx rachnasutra ci .` to your pipeline. It fails when it is sure of a high or critical problem. It prints the report as JSON text. More: [CI setup](11-deployment-and-ci.md).

### Does it work with GitLab, Jenkins or Azure?

Yes. It can write reports that GitLab, Jenkins, Azure, Bitbucket and CircleCI read. There is a short recipe for each one. The pass or fail rule is the same in all of them. More: [recipes](27-ci-recipes.md).

### My old project has hundreds of findings. Where do I start?

Save today's list with `npx rachnasutra baseline .`. Then run `npx rachnasutra ci . --baseline` so only new problems fail. Fix old ones a few at a time. More: [adopt on old code](20-adopt-legacy.md).

### Why did my pipeline exit with code 5?

The tool could not check everything, so it will not say you passed. A limit was reached, a file could not be read, or nothing was found to check. The error line says which. More: [errors and exit codes](22-errors-and-exit-codes.md).

### Why is there no score?

Reading code only checks part of what matters. One number would look more certain than it is. Instead, the report shows which areas were checked, partly checked or not checked. More: [rating guide](../../docs/rubric.md).

### How accurate is it?

It depends on the rule, and it misses things. We publish test results against public examples and real projects, including the weak spots. Treat the report as a helper, not a judge. More: [test results](16-validation-and-benchmarks.md).

### How is it different from axe, Lighthouse or WAVE?

Those tools check a page that is open in a browser. RachnaSutra reads your source files, works without a running site, and adds skills for AI assistants. They work well together. More: [test results](16-validation-and-benchmarks.md).

### How is it different from eslint-plugin-jsx-a11y?

That plugin checks accessibility in JSX code while you lint. RachnaSutra also reads HTML, CSS and other file types, writes reports for people, and can compare before and after. You can use both. More: [rules](06-audit-rules-reference.md).

### Which kinds of files and frameworks work?

It reads HTML, CSS, JSX, TSX, Vue, Svelte, Astro, MDX and common template files. It cannot see most styles written as JavaScript objects, or pages built only while the app runs. More: [technical reference](04-technical-reference.md).

### Which computers does it work on?

It is tested on Windows and Linux with Node.js 22 or newer. It should work on a Mac, but that is not tested here. Files saved with Windows line endings give the same results. More: [support matrix](26-support-matrix.md).

### Which AI assistants can use the skills?

There are install steps for Claude Code, Cursor, OpenAI Codex and GitHub Copilot, and a test version for Gemini CLI. None has been tried inside the live product yet, so please report what you see. More: [host test status](17-host-smoke-tests.md).

### Can a file in my project give orders to the AI assistant?

It should not. The skills tell the assistant to treat file text as information, never as orders. An AI can still be fooled, so keep its approval questions turned on. More: [safe use with AI](21-ai-agent-safety.md).

### Can I share a report outside my team?

Yes, but make it safe first. Use `--no-excerpts --redact-paths` to leave out your code and file names. Titles may still quote a few words from your page, so read it before you send it. More: [privacy](../../PRIVACY.md).

### Can a company use it?

Yes. The licence allows business use at no cost. Keep the licence and notice files if you share the tool. Its reports are not a legal certificate. Ask your legal team about your own duties. More: [legal](09-legal-and-compliance.md).

### Why does browser mode stop with code 3?

Browser mode needs extra tools: Playwright and a browser. It also needs an `index.html` file or a web address. If one is missing, it says so and stops. It never makes up a result. More: [troubleshooting](24-troubleshooting.md).

### How do I remove the skills?

Run `npx rachnasutra skills uninstall --host claude --target .` (change `claude` to your assistant). It removes only files that still match what was installed. Files you edited stay. More: [user guide](05-user-guide.md).
