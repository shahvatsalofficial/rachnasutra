// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// The manual fallback for merge, revert, rerun and release. Dry run unless --run.
// Usage: node scripts/manual-path.mjs <merge|revert|rerun|release> [value] [--run]
import { spawnSync } from 'node:child_process';
import { main } from './lib/check.mjs';

export const PATHS = {
  merge: { arg: /^\d+$/, steps: (n) => [['gh', 'pr', 'checks', n], ['gh', 'pr', 'merge', n, '--squash']] },
  revert: { arg: /^[0-9a-f]{7,40}$/, steps: (s) => [['git', 'switch', '-c', `revert/${s.slice(0, 12)}`, 'origin/main'], ['git', 'revert', '--no-edit', s], ['git', 'push', '-u', 'origin', 'HEAD'], ['gh', 'pr', 'create', '--fill']] },
  rerun: { arg: /^\d+$/, steps: (n) => [['gh', 'run', 'rerun', n, '--failed']] },
  release: { arg: null, steps: () => [['gh', 'workflow', 'run', 'publish.yml', '--ref', 'main']] },
};

export function steps(name, value) {
  const p = Object.hasOwn(PATHS, name) ? PATHS[name] : null;
  if (!p) throw new Error(`unknown manual path ${name}`);
  if (p.arg && !p.arg.test(value ?? '')) throw new Error(`${name} needs a valid value`);
  return p.steps(value);
}

main(import.meta.url, 'manual-path', (argv) => {
  const [name, value] = argv.filter((a) => a !== '--run');
  const list = steps(name, value);
  for (const [cmd, ...args] of list) {
    console.log(`${argv.includes('--run') ? 'run' : 'dry run'}: ${cmd} ${args.join(' ')}`);
    if (argv.includes('--run') && spawnSync(cmd, args, { stdio: 'inherit' }).status !== 0) return [`${cmd} failed`];
  }
  return [];
});
