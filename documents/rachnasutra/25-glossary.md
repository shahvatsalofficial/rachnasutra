# Glossary

Each word in one plain sentence, with an example.

| Word | Meaning | Example |
|---|---|---|
| Accessibility | Making a page usable by people with disabilities | A blind user can buy a ticket |
| UI | User interface, the screens and controls a person uses | A button and a form are part of the UI |
| UX | User experience, how easy and clear the product is to use | A confusing checkout is a UX problem |
| README | The front page of a repository, written for people who just arrived | This project README starts with the install command |
| WCAG | Web Content Accessibility Guidelines, the main web accessibility standard | This project uses version 2.2, level AA, as a reference |
| Success criterion | One numbered rule inside WCAG | 1.4.3 Contrast (Minimum) |
| ARIA | Extra HTML attributes that tell assistive tools what something is | `aria-label="Close"` on an icon button |
| Screen reader | A program that reads the screen aloud or sends it to a braille display | NVDA on Windows, VoiceOver on a Mac |
| Contrast ratio | How different text and background are in brightness | Normal text needs at least 4.5:1 |
| Landmark | A marked region of a page that users can jump to | `<nav>` and `<main>` |
| Focus order | The order the Tab key moves through a page | Name field, then email field, then Send |
| axe | A popular free accessibility checker that runs in a browser | Browser mode can run axe-core |
| WAVE | Another free accessibility checker, made by WebAIM | You add it to your browser |
| Lighthouse | A checker from Google built into Chrome | It reports on speed and accessibility |
| ACR | Accessibility Conformance Report, a document saying how a product meets a standard | A buyer asks for one; RachnaSutra does not write it for you |
| VPAT | The common blank form used to write an ACR | Vendors fill it in by hand |
| Finding | One problem the tool reports | "Image has no alt attribute" at `index.html:11` |
| ID | A short name that identifies one thing | `RS-A11Y-001` is a rule ID |
| Confirmed | The tool saw or measured the problem | A contrast of 2.32:1 |
| Review required | A possible problem that a person should check | A field whose label may come from another file |
| False positive | A warning about code that is fine | A label added by a wrapper the tool cannot see |
| Coverage | The table of what was and was not checked | Screen reader testing: not run |
| Not run | A check that did not happen; it never counts as passed | Browser checks during a static audit |
| Baseline | A saved list of findings to compare with later | Fail only on problems added after today |
| Fingerprint | A short code that recognises the same finding between runs | `RS-aa4b8fdf` |
| Static analysis | Reading code without running it | A normal `audit` |
| Browser mode | Checking the page as a real browser shows it | `audit . --mode browser` |
| Reflow | Page content fitting a narrow screen without sideways scrolling | A page 320 pixels wide |
| Design token | A named design value you reuse | `--space-4: 16px` |
| Dark pattern | A design that pushes users into choices they did not want | A fake countdown timer |
| Vestibular disorder | A balance problem that moving things on screen can make worse | Large sliding animations cause dizziness |
| Core Web Vitals | Google's measures of loading speed, response and layout stability | Static mode does not measure them |
| CLI | Command line interface, a tool you run by typing in a terminal | `npx rachnasutra audit .` |
| MCP | Model Context Protocol, a way for an AI assistant to call local tools | The Claude plugin starts a local MCP server |
| Node.js | The free program that runs the tool | `node --version` shows yours |
| npm | The package manager that comes with Node.js | `npx` is part of it |
| CI | Continuous integration, checks that run by themselves on each change | A GitHub Actions job |
| Exit code | A number a command returns so scripts know what happened | 0 means passed, 1 means problems found |
| AI | Artificial intelligence, here an assistant that reads and writes code | Claude Code or Cursor |
| IDE | Integrated development environment, the app developers write code in | Visual Studio Code |
| API | A way for one program to talk to another | An API key is a password for it |
| Agent Skill | A folder with instructions that teach an AI assistant a task | `rachnasutra-audit` |
| Prime | The skill that picks which other skills a task needs | `rachnasutra-prime` |
| Host adapter | The part that installs skills where a given assistant looks for them | `--host cursor` |
| Install manifest | The list of files the installer wrote, used for safe removal | `.rachnasutra/install-manifest.json` |
| Native mode | The AI assistant does the thinking with its own model | Using a skill inside your IDE |
| HTML | The language that gives a web page its structure | `<button>Send</button>` |
| CSS | The language that gives a web page its look | `color: #333` |
| JSX | A way to write page structure inside JavaScript | Used by React |
| TSX | JSX written in TypeScript, a stricter form of JavaScript | A file ending in `.tsx` |
| MDX | Markdown text that can include JSX | Common in documentation sites |
| JSON | A plain text format for data that programs read | `latest.json` |
| SARIF | Static Analysis Results Interchange Format, a report format for code scanners | GitHub code scanning accepts it |
