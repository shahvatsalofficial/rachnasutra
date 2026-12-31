// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Runs every offline repository check. CI runs this on Windows and Linux.
import { main, node, npm, readJson } from './lib/check.mjs';

export const CHECKS = ['check:repo-settings', 'check:delivery', 'check:bench', 'check:compare', 'check:architecture', 'check:corpus', 'check:plugin', 'check:site-data', 'check:site', 'check:seo', 'check:repo-metadata', 'check:aeo', 'check:product-page', 'check:aieo', 'check:launch', 'check:action-repo'];

export function runAll(names, scripts, run) {
  const errors = [];
  for (const name of names) {
    if (!scripts[name]) { errors.push(`NOT_RUN ${name}: no such package script`); continue; }
    const res = run(name, scripts[name]);
    if (res.status !== 0) errors.push(`${name} failed:\n${(res.stderr || res.stdout || '').trim()}`);
    else console.log(`${name}: ok`);
  }
  return errors;
}

main(import.meta.url, 'checks', () => runAll(CHECKS, readJson('package.json').scripts, (name, cmd) => (cmd.startsWith('node ') ? node(cmd.slice(5).split(' ')) : npm(['run', name]))));
