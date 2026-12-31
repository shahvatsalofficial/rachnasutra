# Troubleshooting

Find what you see, then do the fix. Every error line starts with a code such as `RS-E001`; the full list is in [errors and exit codes](22-errors-and-exit-codes.md).

## Install and start

| What you see | Why | Fix |
|---|---|---|
| `npx` is not recognised | Node.js is not installed, or the terminal was open during the install | Install Node.js, then open a new terminal |
| An error about the Node.js version | Your Node.js is too old | Run `node --version`; use 22 or newer |
| The download fails | No network, or a company proxy blocks npm | Ask your IT team for the npm proxy settings |

## Audit results

| What you see | Why | Fix |
|---|---|---|
| `Scanned 0 file(s)` | No supported files in that path, or all are excluded | Check the path and `exclude` in the config file |
| `truncated` is true | A limit was reached, or the scan was a file, stdin, changed or staged run | Scan the folder, raise `maxFiles`, or pass `--allow-partial` on a gate |
| `Not listed: N finding(s)` | A report lists 15 findings per rule and file | Fix some and run again, or use a baseline, which lists all |
| Many "no label" findings in a component library | A wrapper adds the labels | Treat them as review-required, or silence with a reason |
| A warning you think is wrong | A false positive | [Silence it with a reason](20-adopt-legacy.md) and [report it](https://github.com/shahvatsalofficial/rachnasutra/issues) |

## Exit codes and gates

| What you see | Why | Fix |
|---|---|---|
| Exit code 1 | The gate found a problem at or above the threshold | Read the report; fix it or accept it in a baseline |
| Exit code 2 | A wrong command, flag, path or config file | Read the `RS-E` line; run `npx rachnasutra <command> --help` |
| Exit code 3 | Browser mode could not start | Install Playwright and a browser; give an `index.html` or `--url` |
| Exit code 4 | `verify` found new problems, or the package check failed | Read the lines above the exit |
| Exit code 5, `Gate not passed` | The scan was partial or empty | Raise `maxFiles` or `timeBudgetMs`, or check the path. `--allow-partial` and `--allow-empty` accept the gap on purpose |
| `ci` prints a long block of text | That is the JSON report | Save it: `npx rachnasutra ci . > rachnasutra.json` |

## Skills

| What you see | Why | Fix |
|---|---|---|
| `Blocked: N conflicting file(s)` | You edited installed skills | Look with `--dry-run`; `--force` overwrites and keeps a backup |
| The assistant does not use the skills | It looks in a different folder, or needs a restart | Check `--host`, restart the assistant, and run `npx rachnasutra doctor .` |

## Still stuck

Run the command again with `--verbose`, then open an [issue](https://github.com/shahvatsalofficial/rachnasutra/issues) with the command, your Node.js version, your operating system and a tiny example. Do not post passwords, keys or private code.
