// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Monthly repo health issue: waiting updates and failed scheduled runs.
import { readFileSync } from 'node:fs';
import { flag, main } from './lib/check.mjs';
import { api, closeIssues, upsertIssue } from './lib/github.mjs';

export const LABEL = 'repo-health';

export function healthReport({ prs, runs, since }) {
  const waiting = prs.filter((p) => p.user?.login === 'dependabot[bot]' || p.labels?.some((l) => l.name === 'needs-attention'));
  const latest = new Map();
  for (const r of runs) {
    if (r.event !== 'schedule' || r.created_at < since) continue;
    const prev = latest.get(r.name);
    if (!prev || r.created_at > prev.created_at) latest.set(r.name, r);
  }
  const failed = [...latest.values()].filter((r) => r.conclusion && !['success', 'skipped'].includes(r.conclusion));
  if (!waiting.length && !failed.length) return null;
  const lines = ['Monthly repo health.', ''];
  if (waiting.length) lines.push('## Waiting updates', '', ...waiting.map((p) => `- #${p.number} ${p.title}`), '');
  if (failed.length) lines.push('## Failed scheduled runs', '', ...failed.map((r) => `- [${r.name}](${r.html_url}): ${r.conclusion}`), '');
  return lines.join('\n');
}

main(import.meta.url, 'repo-health', () => {
  const file = flag('--fixture');
  if (typeof file === 'string') {
    console.log(healthReport(JSON.parse(readFileSync(file, 'utf8'))) ?? 'nothing to report');
    return [];
  }
  const since = new Date(Date.now() - 31 * 864e5).toISOString();
  const prs = api('pulls?state=open&per_page=100');
  const runs = api(`actions/runs?event=schedule&per_page=100&created=>=${since.slice(0, 10)}`).workflow_runs;
  const body = healthReport({ prs, runs, since });
  if (body) upsertIssue(LABEL, 'Repo health', body);
  else closeIssues(LABEL, 'Nothing is waiting and no scheduled run is failing.');
  console.log(body ?? 'nothing to report');
  return [];
});
