<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- Copyright 2026 Vatsal Shah -->

# RachnaSutra for VS Code

Local editor extension. It runs the same static engine as the CLI, including Vue, Svelte and Astro files. Diagnostics use the CLI rule id and line. A quick fix applies a safe fixer when one exists, or inserts a `rachnasutra-disable-next-line` comment. Each diagnostic links to the rule page.

CI builds a `.vsix` under the byte budget. The Marketplace listing is not done. This extension stays private until the owner publishes it. Open VSX publish is also not done.

Load a built `.vsix` with **Extensions: Install from VSIX...**, or launch an Extension Development Host with this folder as the extension. The scan makes no network call.
