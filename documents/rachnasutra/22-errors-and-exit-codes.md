# Errors, exit codes and output modes

Every error that the command line prints starts with a code like `RS-E001`. The code does not change between releases. Search this page for it.

## Exit codes

| Code | Meaning | What to do in CI |
|---|---|---|
| 0 | Done. For a gate: nothing at or above the threshold | Let the job pass |
| 1 | The gate found a finding at or above the threshold | Read the report; fix or baseline |
| 2 | Usage: a bad flag, value, command, path or config file | Fix the command line |
| 3 | Not available: browser mode without Playwright | Install Playwright, or use static mode |
| 4 | `verify` failed: the package is broken, or the project got worse than the saved report | Read the lines above the exit |
| 5 | An error, or a gate that could not see the whole project | Read the `RS-E` line |

A clean result is not a pass when the scan was partial. Exit 5 says so. Pass `--allow-partial` or `--allow-empty` only when you accept that.

## Error codes

### RS-E001: a command, flag, value or path was not valid

Cause: a typo, a flag that needs a value, a flag that does not apply to the command, a missing folder, `--changed` or `--staged` outside a git checkout, or `completion` without a shell.
Fix: read the message. It names the flag and often suggests the right spelling. `rachnasutra <command> --help` lists the flags of one command.

### RS-E002: the config file is missing, unreadable or invalid

Cause: `rachnasutra.config.json` is not valid JSON or has a key the tool does not know. The message gives file, line and column.
Fix: correct that line. `rachnasutra config validate` checks the file. The schema is `schemas/config.schema.json`.

### RS-E003: a baseline file was asked for and does not exist

Cause: `--baseline` or the `baseline` config key points to a file that is not there.
Fix: create it with `rachnasutra baseline`, or remove the flag or the key.

### RS-E010: an unexpected error

Cause: a bug, or something the tool did not expect, such as a file system error.
Fix: run again with `--verbose` and open an issue with the output. Do not paste source code or secrets.

### RS-E020: the gate could not see the whole project

Cause: the scan stopped at a file, size or time limit, some files could not be read, no supported file was found, or the run covered only files, stdin, or git changes.
Fix: raise `maxFiles`, `maxTotalBytes`, `timeBudgetMs` or `fileTimeLimitMs`, add `exclude` entries, or check the path. `--allow-partial` and `--allow-empty` accept the gap on purpose.

### RS-E021: the baseline was not written

Cause: the scan was not complete, so a baseline made from it would hide findings.
Fix: the same as RS-E020.

### RS-E022: a browser check did not run

Cause: Playwright, axe-core or Lighthouse failed on a page, for example the address did not load.
Fix: read the line after the code. A gate does not pass while a browser check is missing.

### RS-E030: no supported file was scanned

Cause: the path has no HTML, CSS, JSX or other supported file, or everything is excluded.
Fix: check the path and the `exclude` list.

### RS-E040: a saved report is not valid, or the project got worse

Cause: `verify --report` was given a file that is not a RachnaSutra report, or findings appeared that the report did not have.
Fix: use a report written by `audit --format json`. For new findings, fix them or write a new report.

## Output modes

- Output is plain text. The tool writes no colour, spinner or cursor codes, so `NO_COLOR` and `FORCE_COLOR` change nothing, and a screen reader reads each line once.
- `--quiet` (audit, accessibility, ci) prints no summary. A report on standard output (`--json`, `--format md`) and every error still print. The exit code is the result.
- `--json` prints JSON. Progress and errors go to standard error, so standard output stays clean for a pipe.
- `--verbose` adds a stack trace to an error.

## Shell completion

`rachnasutra completion bash|zsh|fish|powershell` prints a script. For bash: `source <(rachnasutra completion bash)`. For zsh: `source <(rachnasutra completion zsh)`. For fish: `rachnasutra completion fish | source`. For PowerShell: `rachnasutra completion powershell | Out-String | Invoke-Expression`. Add the line to your shell profile. The script completes command names and each command's flags; it does not complete paths or flag values.
