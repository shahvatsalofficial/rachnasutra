# Privacy

RachnaSutra AI has no telemetry, no account and no API key. This page says what each part reads, writes and sends.

## Data flow

```text
                      your machine
  +-------------------------------------------------------+
  |  project files --read--> rachnasutra --write--> reports|
  |                              |                         |
  |  browser mode only: local server on 127.0.0.1          |
  |                      <--> your own browser             |
  +------------------------------|-------------------------+
                                 | browser mode only: requests the
                                 v pages and their resources make
                              the network
```

## By mode

| Part | Reads | Writes | Sends |
|---|---|---|---|
| Static audit, reports, verify, baseline, history | Source files under the path you give | Report files, the baseline file | Nothing |
| `fix --suggest` | Source files | Nothing | Nothing |
| `fix --apply` | Source files | The files in the diff you confirmed | Nothing |
| `skills install` and `uninstall` | The target project | Skill files and an install manifest in it | Nothing |
| Browser mode and `visual` | The project, or the `--url` you give | Screenshots and reports | The browser loads the page, including anything the page itself requests from other servers |
| Agent skills | Whatever your AI host lets the agent read | Only what you approve | Your AI host sends that content to its model provider under your agreement with them |
| MCP server mode | Not built | | |

## What reports contain

Reports hold file paths and short source excerpts. Known secret patterns are masked, and unusual ones can pass through. `--no-excerpts` leaves source text out and `--redact-paths` hides paths. Treat a report as sensitive as the source.

## How this is checked

A test runs the command line with every outgoing connection, DNS lookup and `fetch` made to fail. Another test checks that the audit reports load nothing from another server, and that the documentation HTML has no third-party `script` or `img` tags until the visitor accepts analytics. These tests do not cover browser mode, whose traffic depends on the page you test, or the AI host that runs the skills.

Questions in plain words: [FAQ](documents/rachnasutra/14-faq-and-glossary.md).

## Claims

RachnaSutra AI does not say that a product is compliant with WCAG, the ADA, Section 508 or EN 301 549. Automated checks cover only a part of WCAG, and manual review is needed.

## The documentation site

The site is served by GitHub Pages, which keeps its own access logs. Theme choice stays in your browser's local storage.

Optional visit counting uses Google Tag Manager (`GTM-5B9T9DKQ`) and Google Analytics 4 (`G-NCE7N2K8JZ`, stream **RachnaSutra**, stream URL `https://shahvatsalofficial.github.io/rachnasutra/`, stream ID `16573740234`). Those scripts load only after you press **Accept** on the consent bar. **Decline** keeps them off. Your choice is stored as `rs-analytics` in local storage. Footer **Cookie settings** opens the bar again. The CLI still has no telemetry and still makes no network call in a static audit.
