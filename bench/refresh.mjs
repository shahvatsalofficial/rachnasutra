// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Scheduled refresh: re-measure, regenerate docs and open a pull request when numbers change.
import { at, main, node } from '../scripts/lib/check.mjs';
import { changedFiles, openPr } from '../scripts/lib/bot-pr.mjs';

export const STEPS = [['bench/run.mjs', '--if-changed'], ['bench/compare.mjs', '--if-changed']];

export function refresh({ run = (s) => node([at(s[0]), ...s.slice(1)]), files = changedFiles, open = openPr } = {}) {
  for (const s of STEPS) {
    const out = run(s);
    console.log(out.stdout.trim());
    if (out.status !== 0) throw new Error(`${s[0]} failed: ${out.stderr.trim()}`);
  }
  if (!files().length) { console.log('no change'); return null; }
  const docs = run(['scripts/build-docs.mjs']);
  if (docs.status !== 0) throw new Error(`docs build failed: ${docs.stderr.trim()}`);
  const url = open({ prefix: 'bench', title: 'Refresh benchmark and comparison results', body: 'The scheduled benchmark measured new numbers. Tables and charts were regenerated from the JSON.', files: files() });
  if (url) console.log(url);
  return url;
}

main(import.meta.url, 'bench-refresh', () => { refresh(); return []; });
