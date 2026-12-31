// The FAQ stays plain, complete and the same in the README, the docs site and faq.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseFaq, withFaq } from '../scripts/faq.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (...p) => readFileSync(path.join(REPO, ...p), 'utf8').replace(/\r\n/g, '\n');
const DOCS = ['documents', 'rachnasutra'];
const faq = parseFaq(read(...DOCS, '14-faq-and-glossary.md'));

/** The words a reader reads: no code, no link targets, no "More:" pointer. */
const prose = (answer) => answer.replace(/ More: .*$/, '').replace(/`[^`]*`/g, 'this').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
const words = (text) => text.match(/[A-Za-z0-9'-]+/g) ?? [];
const syllables = (word) => Math.max(1, (word.toLowerCase().replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g) ?? []).length);
/** Flesch-Kincaid grade level. A rough measure, good enough to catch drift. */
function grade(text) {
  const w = words(text);
  const sentences = Math.max(1, (text.match(/[.?!](\s|$|")/g) ?? []).length);
  return 0.39 * (w.length / sentences) + 11.8 * (w.reduce((n, x) => n + syllables(x), 0) / w.length) - 15.59;
}

test('there are at least 25 questions and the required topics are covered', () => {
  assert.ok(faq.length >= 25, `${faq.length} questions`);
  const asked = faq.map((f) => f.question).join('\n');
  for (const topic of [/What is RachnaSutra/, /send my code/, /not check/, /read a result/, /false positive/, /top 3/, /in CI/, /report a bug/]) assert.match(asked, topic);
  assert.equal(new Set(faq.map((f) => f.question)).size, faq.length, 'no repeated question');
});

test('every answer is under 80 words, links to more, and reads at about 8th-grade level', () => {
  for (const f of faq) {
    assert.ok(words(f.answer.replace(/\]\([^)]*\)/g, ']')).length < 80, `too long: ${f.question}`);
    assert.match(f.answer, /\]\([^)]+\)/, `no link: ${f.question}`);
    assert.ok(grade(prose(f.answer)) <= 11, `hard to read (grade ${grade(prose(f.answer)).toFixed(1)}): ${f.question}`);
  }
  const average = faq.reduce((n, f) => n + grade(prose(f.answer)), 0) / faq.length;
  assert.ok(average <= 8, `average grade ${average.toFixed(1)}`);
});

test('no jargon words, and every short form used is in the glossary', () => {
  const banned = /\b(leverag\w*|utili[sz]\w*|seamless\w*|robust\w*|heuristic\w*|deterministic\w*|orchestrat\w*|paradigm\w*|facilitat\w*|comprehensive|cutting-edge|best-in-class)\b/i;
  const glossary = read(...DOCS, '25-glossary.md').split('\n').filter((l) => l.startsWith('| ')).map((l) => l.split('|')[1]).join(' ');
  for (const f of faq) {
    const text = `${f.question} ${prose(f.answer)}`;
    assert.doesNotMatch(text, banned, f.question);
    for (const [short] of text.matchAll(/\b[A-Z]{2,}\b/g)) assert.match(glossary, new RegExp(`\\b${short}\\b`), `"${short}" is not in the glossary (${f.question})`);
  }
  for (const term of ['WCAG', 'ARIA', 'Contrast ratio', 'Landmark', 'Focus order', 'axe', 'Screen reader', 'ACR']) assert.match(glossary, new RegExp(`\\b${term}\\b`), term);
});

test('the README, the docs page and faq.json all come from the one FAQ source', async () => {
  const { questions } = await import('../scripts/aeo.mjs');
  const aeo = questions().map((q) => ({ question: q.question, answer: `${q.answer} ${q.detail} More: [${q.source}](${q.source.replace('.html', '.md')}).` }));
  const readme = read('README.md');
  assert.equal(withFaq(readme, aeo), readme, 'run npm run docs');
  const page = read(...DOCS, 'html', '14-faq-and-glossary.html');
  // Match id in any attribute order (<details id=…> or <details class=… id=…>).
  assert.equal([...page.matchAll(/<details\b[^>]*\bid="/g)].length, faq.length);
  const data = JSON.parse(read(...DOCS, 'html', 'faq.json'));
  assert.deepEqual(data.map((d) => d.question), aeo.map((f) => f.question));
  assert.ok(data.length >= 15 && data.length <= 30);
  for (const d of data) for (const [, href] of d.answer.matchAll(/\]\(([^)]+)\)/g)) assert.match(href, /^https:\/\//, d.question);
});

test('links in the plain-language pages point at files that exist', () => {
  for (const name of ['14-faq-and-glossary.md', '23-role-guides.md', '24-troubleshooting.md', '25-glossary.md']) {
    for (const [, href] of read(...DOCS, name).matchAll(/\]\(([^)\s]+)\)/g)) {
      if (!/^(https?:|#)/.test(href)) assert.ok(existsSync(path.join(REPO, ...DOCS, href.split('#')[0])), `${name}: ${href}`);
    }
  }
});

test('the tutorial numbers match a real run on the sample project', async () => {
  const { runAudit } = await import('../dist/audit.js');
  const res = await runAudit(path.join(REPO, 'fixtures', 'intentionally-broken-ui'));
  const count = (s) => res.findings.filter((f) => f.severity === s).length;
  const line = `Scanned ${res.filesScanned} file(s). ${res.findings.length} finding(s): ${['critical', 'high', 'medium', 'low', 'info'].map((s) => `${count(s)} ${s}`).join(', ')}.`;
  assert.ok(read(...DOCS, '18-quick-tour.md').includes(line), line);
});
