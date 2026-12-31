// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Write .pre-commit-hooks.yaml from the CLI supported extension list.
import { pathToFileURL } from 'node:url';
import { ROOT, at, main } from './lib/check.mjs';

export async function supportedExt(root = ROOT) {
  const { SUPPORTED_EXT } = await import(pathToFileURL(at('dist/rules.js', root)).href);
  return SUPPORTED_EXT;
}

export function hookYaml(exts) {
  const body = exts.map((e) => e.slice(1)).join('|');
  return `# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Vatsal Shah
- id: rachnasutra
  name: RachnaSutra
  description: Static UI and accessibility audit of the listed files.
  entry: rachnasutra-hook
  language: node
  pass_filenames: true
  files: \\.(${body})$
`;
}

main(import.meta.url, 'build-precommit', async () => {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(at('.pre-commit-hooks.yaml'), hookYaml(await supportedExt()));
  return [];
});
