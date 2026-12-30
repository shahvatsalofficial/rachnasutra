# Reddit r/webdev

Community rules: https://www.reddit.com/r/webdev/about/rules

Disclose that you made it and keep self-promotion within the community rules.

## Title

I made an offline UI and accessibility audit CLI (Apache-2.0)

## Body

Disclosure: I built this.

RachnaSutra reads HTML, CSS and common component files, then writes a report with file and line evidence. A static audit makes no network call.

Seen ACT cases: 70% precision and 73% recall on 154 cases, measured 2026-12-30.

Run npx rachnasutra audit fixtures/good-ui to see a clean first run. Feedback on false positives is welcome.
