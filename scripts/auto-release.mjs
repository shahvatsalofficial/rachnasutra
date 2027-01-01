// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// After a green ci-gate on main: create the tag and GitHub release for a new
// version, then start publish.yml with workflow_dispatch.
import { flag, gh, main, read, readJson } from './lib/check.mjs';
import { api, repo } from './lib/github.mjs';
import { changelogSection, decide, gather } from './release-decision.mjs';

// The .intoto.jsonl is written by release.yml; a missing file stops the release instead of shipping unsigned.
export const RELEASE_ASSETS = ['rachnasutra-vscode.vsix', 'rachnasutra-vscode.vsix.intoto.jsonl'];

export function releasePlan(facts, tagExists) {
  if (facts.published === true) return { action: 'none', reason: `${facts.version} is already published` };
  const errors = decide({ ...facts, ref: 'refs/heads/main' });
  if (errors.length) return { action: 'stop', reason: errors.join('; ') };
  if (tagExists) return { action: 'stop', reason: `tag v${facts.version} exists but the version is not on npm` };
  return { action: 'release', tag: `v${facts.version}`, notes: changelogSection(facts.changelog, facts.version) };
}

function tagExists(tag) {
  try { api(`git/ref/tags/${tag}`); return true; } catch (e) {
    if (/404|Not Found/.test(e.message)) return false;
    throw e;
  }
}

main(import.meta.url, 'auto-release', () => {
  const sha = process.env.RELEASE_SHA;
  const facts = gather(sha);
  const pkg = readJson('package.json');
  facts.changelog = read('CHANGELOG.md');
  const plan = releasePlan(facts, facts.published === true ? false : tagExists(`v${pkg.version}`));
  console.log(`${plan.action}: ${plan.reason ?? plan.tag}`);
  if (plan.action === 'stop') return [plan.reason];
  if (plan.action === 'none' || flag('--dry-run')) return [];
  gh(['release', 'create', plan.tag, '--repo', repo(), '--target', sha, '--title', plan.tag, '--notes-file', '-'], { input: plan.notes });
  gh(['release', 'upload', plan.tag, ...RELEASE_ASSETS, '--repo', repo(), '--clobber']);
  gh(['workflow', 'run', 'publish.yml', '--repo', repo(), '--ref', plan.tag]);
  console.log(`started publish.yml on ${plan.tag}`);
  return [];
});
