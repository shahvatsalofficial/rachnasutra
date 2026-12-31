// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fails on high severity zizmor findings. Lower findings are reported only.
import { readFileSync } from 'node:fs';
import { flag, main } from './lib/check.mjs';

export function judge(sarif) {
  const runs = sarif?.runs;
  if (!Array.isArray(runs) || !runs.length) return { errors: ['NOT_RUN: no zizmor results'], notes: [] };
  const errors = [];
  const notes = [];
  for (const run of runs) {
    for (const r of run.results ?? []) {
      const sev = r.properties?.['zizmor/severity'];
      const where = r.locations?.[0]?.physicalLocation?.artifactLocation?.uri ?? '?';
      const line = `${r.ruleId} (${sev ?? r.level}) in ${where}`;
      if (sev === 'High' || (!sev && r.level === 'error')) errors.push(line);
      else notes.push(line);
    }
  }
  return { errors, notes };
}

main(import.meta.url, 'check-zizmor', () => {
  const file = flag('--sarif');
  const path = typeof file === 'string' ? file : process.env.ZIZMOR_SARIF;
  if (!path) return ['NOT_RUN: no SARIF file'];
  const { errors, notes } = judge(JSON.parse(readFileSync(path, 'utf8')));
  for (const n of notes) console.log(`reported: ${n}`);
  return errors;
});
