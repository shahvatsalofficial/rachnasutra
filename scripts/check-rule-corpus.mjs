// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Accuracy corpus: every rule has a must-find and must-not-find folder, and the snapshot matches.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';
import { OPT_IN_RULES } from '../dist/design-quality.js';
import { RULE_CATALOG } from '../dist/rules.js';

const auditConfig = (rule) => (OPT_IN_RULES.has(rule) ? { exclude: [], disableRules: [], extends: 'design-quality' } : undefined);
import { CORPUS } from './build-rule-corpus.mjs';
import { at, main, rootArg } from './lib/check.mjs';

function hits(res, rule) {
  return res.findings.filter((f) => f.rule === rule).map((f) => ({ rule: f.rule, file: f.file.replace(/\\/g, '/'), line: f.line })).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

export async function check(root = rootArg()) {
  const errors = [];
  const corpus = at(CORPUS, root);
  const snapFile = path.join(corpus, 'snapshot.json');
  if (!existsSync(corpus) || !existsSync(snapFile)) return ['NOT_RUN rule corpus or snapshot is missing'];
  const snapshot = JSON.parse(readFileSync(snapFile, 'utf8'));
  const rules = readdirSync(corpus, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  for (const r of RULE_CATALOG) {
    if (!rules.includes(r.id)) errors.push(`${r.id}: no corpus folder`);
    else {
      const kids = readdirSync(path.join(corpus, r.id));
      if (!kids.includes('must-find')) errors.push(`${r.id}: missing must-find`);
      if (!kids.includes('must-not-find')) errors.push(`${r.id}: missing must-not-find`);
    }
  }
  for (const id of rules) if (!RULE_CATALOG.some((r) => r.id === id)) errors.push(`${id}: corpus folder is not a catalogued rule`);
  for (const id of rules) {
    for (const name of readdirSync(path.join(corpus, id)).sort()) {
      const rel = `${id}/${name}`;
      const dir = path.join(corpus, id, name);
      const expectFind = name === 'must-find' || name.startsWith('must-find--');
      const expectQuiet = name === 'must-not-find' || name.startsWith('must-not-find--');
      if (!expectFind && !expectQuiet) {
        errors.push(`${rel}: folder name must start with must-find or must-not-find`);
        continue;
      }
      const got = hits(await runAudit(dir, { config: auditConfig(id) }), id);
      if (expectFind && !got.length) errors.push(`${rel}: must-find produced no ${id} finding`);
      if (expectQuiet && got.length) errors.push(`${rel}: must-not-find produced ${got.map((h) => `${h.file}:${h.line}`).join(', ')}`);
      const want = snapshot[rel];
      if (!want) errors.push(`${rel}: missing from snapshot`);
      else if (JSON.stringify(want) !== JSON.stringify(got)) errors.push(`${rel}: snapshot drift`);
    }
  }
  for (const key of Object.keys(snapshot)) if (!existsSync(path.join(corpus, key))) errors.push(`${key}: snapshot entry has no folder`);
  return errors;
}

main(import.meta.url, 'check-rule-corpus', () => check());
