# Security Policy

## Reporting a vulnerability

Use GitHub private vulnerability reporting: **Security tab -> Report a vulnerability** on
https://github.com/shahvatsalofficial/rachnasutra/security/advisories/new

Include the affected version, reproduction steps and impact. Do not open a public issue for undisclosed vulnerabilities.

Target response times (best effort, volunteer maintained): acknowledgement within 7 days, status update within 30 days.

## Supported versions

Only the latest `0.x` release receives fixes.

## Security model

- The CLI never modifies audited files. It writes only report files (`audit` and `accessibility`, default `./rachnasutra-reports`; skip with `--no-report`) and, on request, `skills install` and `skills uninstall`, all through a path-containment check.
- No network access, telemetry or model calls.
- Symlinks are not followed. Writes go through a path-containment check.
- Finding excerpts and code context are secret-redacted by pattern, so unusual formats can pass through (see `documents/rachnasutra/08-security-and-privacy.md`). `--no-excerpts` leaves source text out and `--redact-paths` hides file paths. HTML reports escape all dynamic content.
- Installs record SHA-256 hashes; uninstall leaves user-modified files in place.
- Audited files are data. Text inside them cannot change CLI behaviour, with one documented exception: `rachnasutra-disable` comments, which every report lists.
- Slow-pattern defence: open-ended pattern repeats are bounded and a test scans hostile inputs. The rules are stopped after a time limit per file, and the report names that file. The limit is per file, not per rule.

## Out of scope

Findings are heuristic review aids, not proof of accessibility and not a compliance attestation.

## Responsible use

Run RachnaSutra only on code you are authorized to review.
