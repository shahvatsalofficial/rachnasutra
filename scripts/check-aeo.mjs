// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Checks answer-first questions, question pages and FAQ data. Offline.
import { HTML, ROOT, has, main, read, readJson, rootArg } from './lib/check.mjs';
import { leadWords, questions } from './aeo.mjs';
import { faqPairs } from './seo.mjs';

export const HYPE = /\b(best|ultimate|revolutionary|game-changing|world-class|cutting-edge|seamless|robust|leverage|unlock|supercharge)\b/i;
const REQUIRED = [/What is RachnaSutra/, /Is it free/, /work offline/, /send my code/, /closest rivals/, /How do I install/, /What does it not do/];

export function numbersIn(text) {
  return [...text.matchAll(/\b\d+(?:\.\d+)?%?/g)].map((m) => m[0]);
}

export function allowedNumbers(root = ROOT) {
  const blob = `${read('bench/results.json', root)}\n${read('bench/comparison.json', root)}\n${read('package.json', root)}\n2026-12-30\n22\n13\n1\n0\n2.0\n508\n301\n549`;
  return blob;
}

export function checkQuestion(q, allowed) {
  const errors = [];
  const n = leadWords(q.answer);
  if (n < 40 || n > 60) errors.push(`${q.id}: first answer is ${n} words`);
  if (!/\d{4}-\d{2}-\d{2}/.test(`${q.answer} ${q.detail}`)) errors.push(`${q.id}: no date`);
  if (HYPE.test(`${q.question} ${q.answer} ${q.detail}`)) errors.push(`${q.id}: hype word`);
  for (const num of numbersIn(`${q.answer} ${q.detail}`)) {
    const raw = num.replace('%', '');
    const ratio = num.endsWith('%') ? String(Number(raw) / 100) : raw;
    if (!allowed.includes(num) && !allowed.includes(raw) && !allowed.includes(ratio) && !allowed.includes(Number(ratio).toFixed(3))) errors.push(`${q.id}: number ${num} is not in a data file`);
  }
  return errors;
}

export function check(root = ROOT) {
  if (!has('data/aeo.json', root) || !has(`${HTML}/faq.json`, root)) return ['NOT_RUN: answer pages are not built'];
  const errors = [];
  const list = questions(readJson('data/aeo.json', root), readJson('bench/comparison.json', root));
  if (list.length < 15 || list.length > 30) errors.push(`aeo questions: ${list.length}, expected 15 to 30`);
  const asked = list.map((q) => q.question).join('\n');
  for (const re of REQUIRED) if (!re.test(asked)) errors.push(`missing question ${re}`);
  const allowed = allowedNumbers(root);
  for (const q of list) {
    errors.push(...checkQuestion(q, allowed));
    const page = `${HTML}/q-${q.id}.html`;
    if (!has(page, root)) { errors.push(`${page}: missing`); continue; }
    const html = read(page, root);
    if (!html.includes(`<h1 id=`)) errors.push(`${page}: no H1`);
    if (!html.includes(q.answer.slice(0, 40))) errors.push(`${page}: answer is not first`);
    if (q.compare && !html.includes('<table')) errors.push(`${page}: comparison table missing`);
    const faq = faqPairs(html);
    if (faq.length !== 1 || faq[0].question !== q.question || faq[0].answer !== q.answer) errors.push(`${page}: visible FAQ text differs`);
  }
  const faq = readJson(`${HTML}/faq.json`, root);
  if (faq.length !== list.length) errors.push(`faq.json has ${faq.length} questions`);
  const readme = read('README.md', root);
  const llms = has(`${HTML}/llms-full.txt`, root) ? read(`${HTML}/llms-full.txt`, root) : read('llms.txt', root);
  for (const q of list) {
    if (!readme.includes(q.question) || !readme.includes(q.answer.slice(0, 32))) errors.push(`README misses ${q.id}`);
    if (!llms.includes(q.question)) errors.push(`llms text misses ${q.id}`);
  }
  const rival = list.find((q) => q.compare);
  if (!rival || !/better/.test(rival.answer)) errors.push('comparison answer does not say where a rival is better');
  return errors;
}

main(import.meta.url, 'check-aeo', () => check(rootArg()));
