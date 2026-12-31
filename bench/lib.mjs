// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Scoring helpers for the pinned benchmark.
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';
import { read, readJson } from '../scripts/lib/check.mjs';

export function loadCases(root) {
  const pin = readJson('bench/cases/pin.json', root);
  if (pin.file !== 'bench/cases/act.json') throw new Error('benchmark pin points at an unexpected file');
  const text = read(pin.file, root);
  const sum = createHash('sha256').update(text).digest('hex');
  if (sum !== pin.sha256) throw new Error(`benchmark cases checksum ${sum} does not match ${pin.sha256}`);
  const { cases } = JSON.parse(text);
  if (!Array.isArray(cases) || cases.length !== pin.cases || !cases.length) throw new Error('benchmark case count does not match the pin');
  return { pin, cases };
}

export const empty = () => ({ TP: 0, FP: 0, FN: 0, TN: 0 });
export function tally(t, expected, fired) {
  const want = expected === 'failed';
  t[want ? (fired ? 'TP' : 'FN') : fired ? 'FP' : 'TN']++;
  return t;
}
export const add = (a, b) => ({ TP: a.TP + b.TP, FP: a.FP + b.FP, FN: a.FN + b.FN, TN: a.TN + b.TN });
const ratio = (n, d) => (d ? Math.round((n / d) * 1000) / 1000 : null);
export const score = (t) => ({ ...t, cases: t.TP + t.FP + t.FN + t.TN, precision: ratio(t.TP, t.TP + t.FP), recall: ratio(t.TP, t.TP + t.FN) });
export const pct = (x) => (x === null || x === undefined ? 'n/a' : `${Math.round(x * 100)}%`);

export const fires = (m, findings) => findings.some((f) => f.rule === m.ours && (!m.title || f.title.includes(m.title)));

/** Audit every case once in static mode. */
export async function auditCases(cases) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-bench-'));
  const out = new Map();
  try {
    for (const c of cases) {
      writeFileSync(path.join(dir, 'index.html'), c.html);
      const res = await runAudit(dir, { config: { exclude: [], disableRules: [] } });
      out.set(c.id, res.findings.map((f) => ({ rule: f.rule, title: f.title })));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return out;
}

export function scoreCorpus(mapping, cases, hit) {
  const rows = mapping.map((m) => {
    const t = empty();
    for (const c of cases) if (c.act === m.act) tally(t, c.expected, hit(m, c));
    return { act: m.act, name: m.name, ours: m.ours, ...score(t) };
  });
  return { rows, total: score(rows.reduce(add, empty())) };
}

/** Precision or recall that fell from `before` to `after`. */
export function regressions(label, before, after) {
  const errors = [];
  const pairs = [['total', before.total, after.total], ...before.rows.map((r) => [r.act, r, after.rows.find((x) => x.act === r.act)])];
  for (const [id, a, b] of pairs) {
    if (!b) { errors.push(`${label} ${id}: missing`); continue; }
    for (const k of ['precision', 'recall']) {
      if (a[k] !== null && (b[k] === null || b[k] < a[k])) errors.push(`${label} ${id}: ${k} fell from ${pct(a[k])} to ${pct(b[k])}`);
    }
  }
  return errors;
}
