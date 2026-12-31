// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Applies .github/rulesets/*.json. Dry run unless --apply is given.
import { readFileSync } from 'node:fs';
import { REPO_NAME, checkFiles, drift, liveRulesets, wanted } from './check-repo-settings.mjs';
import { flag, gh, main } from './lib/check.mjs';

export function plan(expected, live) {
  return expected.flatMap((rs) => {
    const found = live.find((l) => l.name === rs.name);
    if (!found) return [{ method: 'POST', path: `repos/${REPO_NAME}/rulesets`, body: rs }];
    if (!drift([rs], [found]).length) return [];
    return [{ method: 'PUT', path: `repos/${REPO_NAME}/rulesets/${found.id}`, body: rs }];
  });
}

export function apply(steps, write) {
  for (const s of steps) write(s);
  return steps.length;
}

main(import.meta.url, 'apply-ruleset', () => {
  const errors = checkFiles();
  if (errors.length) return errors;
  const file = flag('--live');
  const doApply = flag('--apply') === true;
  if (doApply && typeof file === 'string') return ['--apply cannot be used with --live'];
  const live = typeof file === 'string' ? JSON.parse(readFileSync(file, 'utf8')) : liveRulesets();
  const steps = plan(wanted(), live);
  for (const s of steps) console.log(`${doApply ? 'apply' : 'dry run'}: ${s.method} ${s.path} (${s.body.name})`);
  if (!steps.length) console.log('nothing to change');
  if (doApply) {
    apply(steps, (s) => gh(['api', '--method', s.method, s.path, '--input', '-'], { input: JSON.stringify(s.body) }));
    return drift(wanted(), liveRulesets());
  }
  return [];
});
