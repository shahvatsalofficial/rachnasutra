// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report-only local scoring of 20 buyer questions. Never fails a pull request.
import { scoreVisibility } from './aieo.mjs';
import { questions } from './aeo.mjs';
import { readJson } from './lib/check.mjs';

const date = readJson('data/aeo.json').date;
const buyer = readJson('data/buyer-questions.json').questions;
const faq = questions();
const scored = scoreVisibility(buyer, faq, date);
const saved = readJson('data/ai-visibility.json');
if (saved.answered !== scored.answered || saved.total !== scored.total) {
  console.log(`ai-visibility: DRIFT saved ${saved.answered}/${saved.total}, now ${scored.answered}/${scored.total}`);
  process.exitCode = 1;
} else console.log(`ai-visibility: ${scored.answered} of ${scored.total} answered on ${date}`);
