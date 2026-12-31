// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Starts the workflows that follow ci-gate. Only a passed gate can publish or deploy.
import { gh, main } from './lib/check.mjs';

export function followUps({ event, ref, pr, author, sha, gate = 'success' }) {
  const out = [];
  const onMain = (event === 'push' || event === 'workflow_dispatch') && ref === 'refs/heads/main' && /^[0-9a-f]{40}$/.test(sha ?? '');
  if (event === 'pull_request' && author === 'dependabot[bot]' && /^\d+$/.test(pr ?? '')) out.push(['dependabot-automerge.yml', { pr }]);
  if (gate !== 'success') {
    if (onMain) out.push(['safety-net.yml', {}]);
    return out;
  }
  if (onMain) out.push(['pages.yml', { sha }], ['release.yml', { sha }], ['safety-net.yml', {}]);
  return out;
}

main(import.meta.url, 'after-gate', () => {
  const e = process.env;
  for (const [workflow, inputs] of followUps({ event: e.GITHUB_EVENT_NAME, ref: e.GITHUB_REF, pr: e.PR_NUMBER, author: e.PR_AUTHOR, sha: e.GITHUB_SHA, gate: e.GATE_RESULT ?? 'unknown' })) {
    gh(['workflow', 'run', workflow, '--repo', e.GITHUB_REPOSITORY, '--ref', 'main', ...Object.entries(inputs).flatMap(([k, v]) => ['-f', `${k}=${v}`])]);
    console.log(`started ${workflow}`);
  }
  return [];
});
