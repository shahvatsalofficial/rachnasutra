// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report only: says whether a newer release of a compared tool is on npm.
import { main, npm, readJson } from '../scripts/lib/check.mjs';

export function newer(pinned, latest) {
  return Object.entries(pinned).filter(([n, v]) => latest[n] && latest[n] !== v).map(([n, v]) => `${n} ${latest[n]} is out; the comparison uses ${v}`);
}

main(import.meta.url, 'competitor-versions', () => {
  const { jsdom, ...pinned } = readJson('bench/tools/package.json').dependencies;
  const latest = {};
  for (const n of Object.keys(pinned)) {
    const out = npm(['view', n, 'version']);
    if (out.status !== 0) throw new Error(`could not read ${n} from npm`);
    latest[n] = out.stdout.trim();
  }
  return newer(pinned, latest);
});
