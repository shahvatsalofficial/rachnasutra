// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report-only runner for scheduled live checks. It records the result and always exits 0.
import { appendFileSync } from 'node:fs';
import { node } from './check.mjs';

export function summarize(name, status, output) {
  const state = status === 0 ? 'PASS' : /NOT_RUN/.test(output) ? 'NOT_RUN' : 'DRIFT';
  return `### ${name}: ${state}\n\n\`\`\`\n${output.trim().slice(0, 4000)}\n\`\`\`\n`;
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/lib/report.mjs')) {
  const [name, ...cmd] = process.argv.slice(2);
  const res = node(cmd, { env: process.env });
  const text = summarize(name, res.status, `${res.stdout}${res.stderr}`);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `status=${res.status === 0 ? 'pass' : 'drift'}\n`);
}
