// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { appendFileSync } from 'node:fs';
import { ROOT, npm, readJson, write } from './lib/check.mjs';

const step = process.argv[2];
if (step === 'version') appendFileSync(process.env.GITHUB_OUTPUT, `version=${readJson('package.json').version}\n`);
else if (step === 'sbom') {
  const out = npm(['sbom', '--sbom-format', 'cyclonedx', '--omit', 'dev'], { cwd: ROOT });
  if (out.status !== 0) throw new Error(out.stderr);
  write('sbom.cdx.json', out.stdout);
} else throw new Error(`unknown step ${step}`);
