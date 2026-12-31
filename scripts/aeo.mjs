// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Answer-first questions. Numbers are filled from bench/comparison.json.
import { readJson } from './lib/check.mjs';

const pct = (n) => `${Math.round(n * 1000) / 10}%`;

export function metrics(compare = readJson('bench/comparison.json')) {
  const tool = (id) => compare.tools.find((t) => t.id === id)?.metrics ?? {};
  const ours = tool('rachnasutra');
  const axe = tool('axe-core');
  const lh = tool('lighthouse');
  const pa = tool('pa11y');
  return {
    date: compare.date,
    ourPrecision: pct(ours.precision.value),
    ourRecall: pct(ours.recall.value),
    axePrecision: pct(axe.precision.value),
    axeRecall: pct(axe.recall.value),
    lhPrecision: pct(lh.precision.value),
    lhRecall: pct(lh.recall.value),
    pa11yPrecision: pct(pa.precision.value),
    pa11yRecall: pct(pa.recall.value),
  };
}

export function questions(data = readJson('data/aeo.json'), compare = readJson('bench/comparison.json')) {
  const m = metrics(compare);
  return data.questions.map((q) => ({
    ...q,
    answer: q.answer.replace(/\{\{(\w+)\}\}/g, (_, k) => m[k] ?? ''),
    date: data.date,
  }));
}

export const leadWords = (answer) => answer.trim().split(/\s+/).filter(Boolean).length;
