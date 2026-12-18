# Support matrix

What is tested, what is only expected to work, and what is not tried. "Tested" means it runs automatically on this repository.

## Node.js

| Version | Level |
|---|---|
| 22, 24, 26 | Supported. Tested on every pull request |
| 20 | Best effort. Tested on every pull request, but Node.js 20 is past its end of life; use 22 or newer |
| 18 and older | Not supported |

When a Node.js line reaches its end of life, it is dropped in a minor release and the changelog says so. Security fixes go to the latest `0.x` release only; see the [security policy](../../SECURITY.md).

## Operating systems

| System | Level |
|---|---|
| Linux (Ubuntu) | Tested on every pull request |
| Windows | Tested on every pull request |
| macOS | Expected to work, not tested: the macOS jobs were cancelled by the CI service before they started |
| Windows Subsystem for Linux | Expected to behave as Linux. Checked 2026-12-19: WSL is not installed on the maintainer PC. Ubuntu jobs are the Linux test. An issue that only asks for a WSL run, with no failing log, is closed |

## Browsers

Only browser mode needs one. It uses Chromium through Playwright, checked on Linux and Windows after each merge to the main branch. Other browser engines are not used. The HTML reports are plain files that open in any current browser.

## Package managers

| Tool | Level |
|---|---|
| npm | Tested: the packed package is installed and verified on every pull request |
| pnpm, Yarn, Bun | Checked 2026-12-19: none of these tools are installed on the maintainer PC. The package has no runtime dependencies and no install script. npm install of the packed tarball is the tested path. An issue that only asks to try another installer, with no failing log, is closed |

## Files and paths

| Input | Behaviour | Tested |
|---|---|---|
| LF, CRLF, CR and mixed line endings | Same findings and line numbers | Yes |
| UTF-8 with or without a byte order mark | Read | Yes |
| UTF-16 with a byte order mark | Read. `fix` does not rewrite these files | Reading: yes |
| UTF-16 without a byte order mark, other encodings | Not read as text, or read with wrong characters. Save as UTF-8 | No |
| Spaces, accents, emoji, `#` and `%` in names | Reports use paths relative to the project with `/`; SARIF addresses are percent-encoded | Yes |
| Backslashes in `exclude` and `.rachnasutraignore` | Same as `/` | Yes |
| Names that differ only in letter case | `exclude` is case-sensitive on every system, also on Windows and macOS. The check compares the path text, so it does not need a Mac | Yes |
| Symbolic links | Not followed | Yes |
