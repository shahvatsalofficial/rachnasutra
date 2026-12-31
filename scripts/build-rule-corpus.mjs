// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Writes fixtures/rule-corpus from the rule cases and records the snapshot.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';
import { OPT_IN_RULES } from '../dist/design-quality.js';
import { RULE_CASES } from '../fixtures/rule-cases.mjs';
import { EXTRA_CASES } from '../fixtures/rule-corpus-extra.mjs';
import { ROOT, at, json } from './lib/check.mjs';

export const CORPUS = 'fixtures/rule-corpus';

export const slug = (name) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function folderName(kind, name) {
  return name ? `${kind}--${slug(name)}` : kind;
}

function writeFiles(dir, files, binaries = {}) {
  mkdirSync(dir, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const file = path.join(dir, rel);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
  for (const [rel, size] of Object.entries(binaries)) writeFileSync(path.join(dir, rel), Buffer.alloc(size));
}

function hits(res, rule) {
  return res.findings.filter((f) => f.rule === rule).map((f) => ({ rule: f.rule, file: f.file.replace(/\\/g, '/'), line: f.line })).sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

export async function build(root = ROOT) {
  const corpus = at(CORPUS, root);
  rmSync(corpus, { recursive: true, force: true });
  mkdirSync(corpus, { recursive: true });
  const snapshot = {};
  const cases = [
    ...RULE_CASES.map((c) => ({ rule: c.rule, name: c.name, find: true, files: c.bad, binaries: c.badBinary })),
    ...RULE_CASES.map((c) => ({ rule: c.rule, name: c.name, find: false, files: c.good, binaries: c.goodBinary })),
    ...EXTRA_CASES,
  ];
  for (const c of cases) {
    const kind = c.find ? 'must-find' : 'must-not-find';
    const rel = `${c.rule}/${folderName(kind, c.name)}`;
    const dir = path.join(corpus, rel);
    writeFiles(dir, c.files, c.binaries);
    snapshot[rel.replace(/\\/g, '/')] = hits(await runAudit(dir, { config: OPT_IN_RULES.has(c.rule) ? { exclude: [], disableRules: [], extends: 'design-quality' } : undefined }), c.rule);
  }
  writeFileSync(path.join(corpus, 'snapshot.json'), json(snapshot));
  return snapshot;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.dirname, 'build-rule-corpus.mjs')) {
  const snapshot = await build();
  console.log(`rule-corpus: wrote ${Object.keys(snapshot).length} folders`);
}
