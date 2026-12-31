// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Decides the ci-gate result from the `needs` context.
import { readFileSync } from 'node:fs';
import { flag, main } from './lib/check.mjs';

export const REQUIRED = ['test', 'coverage', 'workflow-lint', 'dependency-review', 'zizmor', 'secret-scan', 'licences', 'codeql', 'browser', 'landmarks', 'vscode', 'precommit', 'docker', 'action-consumer'];

/** Jobs that may be skipped, and the events on which that is allowed. */
export const ALLOW_SKIP = { 'dependency-review': ['push', 'workflow_dispatch'] };

export function gate(needs, event, required = REQUIRED, allow = ALLOW_SKIP) {
  if (!needs || typeof needs !== 'object' || !Object.keys(needs).length) return ['NOT_RUN: no job results'];
  const errors = [];
  for (const job of required) if (!needs[job]) errors.push(`${job}: missing from ci-gate`);
  for (const [job, info] of Object.entries(needs)) {
    const result = info?.result;
    if (result === 'success') continue;
    if (result === 'skipped' && allow[job]?.includes(event)) continue;
    errors.push(`${job}: ${result ?? 'NOT_RUN'}`);
  }
  return errors;
}

main(import.meta.url, 'ci-gate', () => {
  const file = flag('--needs');
  const raw = typeof file === 'string' ? readFileSync(file, 'utf8') : process.env.NEEDS;
  if (!raw) return ['NOT_RUN: NEEDS is empty'];
  const event = flag('--event');
  return gate(JSON.parse(raw), typeof event === 'string' ? event : process.env.GITHUB_EVENT_NAME);
});
