// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Helpers for the CI job that calls the real Action through `uses: ./action`.
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pack } from './check-action.mjs';
import { at } from './lib/check.mjs';

const env = process.env;
const temp = env.RUNNER_TEMP;
const kept = path.join(temp, 'clean.sarif');

function sarif(file) {
  if (!file || !existsSync(file)) throw new Error(`SARIF missing: ${file}`);
  const report = JSON.parse(readFileSync(file, 'utf8'));
  if (!report.runs?.length) throw new Error(`SARIF has no runs: ${file}`);
  return report;
}

const step = process.argv[2];
if (step === 'prepare') {
  const tarball = pack(temp);
  appendFileSync(env.GITHUB_ENV, `RACHNASUTRA_ACTION_TARBALL=${tarball}\n`);
  mkdirSync(at('consumer'), { recursive: true });
  cpSync(at('fixtures/good-ui'), at('consumer/clean'), { recursive: true });
  cpSync(at('fixtures/intentionally-broken-ui'), at('consumer/broken'), { recursive: true });
} else if (step === 'keep') {
  sarif(env.CLEAN_SARIF);
  copyFileSync(env.CLEAN_SARIF, kept);
} else if (step === 'verify') {
  if (env.CLEAN_CODE !== '0') throw new Error(`clean exit-code ${env.CLEAN_CODE}`);
  if (env.BROKEN_CODE !== '1') throw new Error(`broken exit-code ${env.BROKEN_CODE}`);
  sarif(kept);
  const broken = sarif(env.BROKEN_SARIF);
  if (!broken.runs[0].results?.length) throw new Error('broken SARIF has no results');
  console.log('action-consumer: ok');
} else {
  throw new Error(`unknown step ${step}`);
}
