// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Scheduled dependency audit. Opens one issue on findings and closes it when clean.
import { ROOT, main, npm } from './lib/check.mjs';
import { closeIssues, upsertIssue } from './lib/github.mjs';

export function findings(report) {
  const v = report?.metadata?.vulnerabilities;
  if (!v) return ['NOT_RUN: npm audit returned no report'];
  return ['moderate', 'high', 'critical'].filter((k) => v[k] > 0).map((k) => `${v[k]} ${k}`);
}

main(import.meta.url, 'audit-report', () => {
  const out = npm(['audit', '--json'], { cwd: ROOT });
  let report = null;
  try { report = JSON.parse(out.stdout); } catch { /* handled below */ }
  const problems = findings(report);
  const sig = npm(['audit', 'signatures'], { cwd: ROOT });
  if (sig.status !== 0) problems.push('registry signature check failed');
  if (!problems.length) {
    closeIssues('dependency-audit', 'npm audit is clean again.');
    return [];
  }
  upsertIssue('dependency-audit', 'Dependency audit found problems', `The scheduled dependency audit found:\n\n${problems.map((p) => `- ${p}`).join('\n')}\n\nRun \`npm audit\` for details.`);
  console.log(problems.join('\n'));
  return [];
});
