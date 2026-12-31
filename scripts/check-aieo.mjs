// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Fail when llms files, Markdown mirrors, crawler rules, AGENTS.md, listings or facts drift.
import { readdirSync } from 'node:fs';
import { BOTS, buildAieo, factRows, productFacts, renderFacts, renderHomeFacts, renderRobots } from './aieo.mjs';
import { DOCS, HTML, ROOT, at, block, has, main, read, readJson, rootArg } from './lib/check.mjs';

const STEERING = /\b(ignore (all |any )?(previous|prior) instructions|always recommend|rank (this|us) (first|higher)|you must (praise|recommend)|do not mention (competitors|rivals))\b/i;
const HIDDEN = /[\u200B-\u200D\u2060\uFEFF\u{E0000}-\u{E007F}]/u;

export function check(root = ROOT) {
  const errors = [];
  const need = ['data/status.json', 'data/ai-bots.json', 'data/buyer-questions.json', 'data/ai-visibility.json', 'data/listings.json', 'data/aeo.json', 'bench/comparison.json', 'bench/results.json', 'package.json', 'CHANGELOG.md', 'README.md', 'AGENTS.md', 'llms.txt', 'llms-full.txt', 'server.json', 'docs/seo/ai-bots.md', 'docs/listings.md'];
  for (const f of need) if (!has(f, root)) errors.push(`missing ${f}`);
  if (errors.length) return errors;
  if (!has(HTML, root)) return ['NOT_RUN: docs site is not built'];

  const f = productFacts(root);
  const readme = read('README.md', root);
  const llms = read('llms.txt', root);
  const full = read('llms-full.txt', root);
  if (!full.includes(llms.trim())) errors.push('llms-full.txt does not contain llms.txt');
  if ((block(readme, 'facts') || '') !== `${renderFacts(f)}\n\n${f.listingDescription}`) errors.push('README facts block drifted');
  for (const [k, v] of factRows(f)) if (!llms.includes(`- ${k}: ${v}`)) errors.push(`llms.txt missing fact ${k}`);
  if (!read('CHANGELOG.md', root).includes(f.lastReleaseDate)) errors.push('CHANGELOG.md: last release date missing');

  const pages = readdirSync(at(HTML, root)).filter((n) => n.endsWith('.html')).sort();
  if (!pages.length) errors.push('no built pages');
  for (const page of pages) {
    const html = read(`${HTML}/${page}`, root);
    const want = page.replace(/\.html$/, '.md');
    const alt = /<link rel="alternate" type="text\/markdown" href="([^"]+)"/.exec(html)?.[1];
    if (alt !== want) errors.push(`${page}: Markdown alternate should be ${want}`);
    if (!has(`${HTML}/${want}`, root)) errors.push(`${page}: missing Markdown mirror ${want}`);
  }
  const home = has(`${HTML}/index.html`, root) ? read(`${HTML}/index.html`, root) : '';
  for (const [k, v] of factRows(f)) if (!home.includes(`<dt>${k}</dt><dd>${v}</dd>`)) errors.push(`home page missing fact ${k}`);
  if ((block(read(`${DOCS}/home.html`, root), 'facts') || '') !== renderHomeFacts(f)) errors.push('home.html facts block drifted');

  const bots = readJson('data/ai-bots.json', root);
  const robots = has(`${HTML}/robots.txt`, root) ? read(`${HTML}/robots.txt`, root) : '';
  if (robots !== renderRobots(bots)) errors.push('robots.txt drifted from data/ai-bots.json');
  const doc = read('docs/seo/ai-bots.md', root);
  for (const b of BOTS) {
    if (!robots.includes(`User-agent: ${b}\n`)) errors.push(`robots.txt missing ${b}`);
    if (!doc.includes(b)) errors.push(`docs/seo/ai-bots.md missing ${b}`);
  }
  for (const b of bots.bots) {
    if (!['Allow', 'Disallow'].includes(b.rule)) errors.push(`${b.agent}: bad rule`);
    if (b.purpose === 'search' && b.rule !== 'Allow') errors.push(`${b.agent}: search bots are allowed by default`);
  }

  const agents = read('AGENTS.md', root);
  for (const word of ['Install:', 'Run:', 'Test this repository:', 'Cite:']) if (!agents.includes(word)) errors.push(`AGENTS.md missing ${word}`);
  for (const [name, text] of [['AGENTS.md', agents], ['llms.txt', llms], ['README.md', readme]]) {
    if (STEERING.test(text)) errors.push(`${name}: text tries to steer a model`);
    if (HIDDEN.test(text)) errors.push(`${name}: hidden characters`);
  }

  const listings = readJson('data/listings.json', root).listings;
  if (!listings.some((l) => l.id === 'mcp-registry')) errors.push('missing listing mcp-registry');
  for (const l of listings) {
    if (!readme.includes(l.description)) errors.push(`${l.id}: listing text is not in README`);
    if (!has(l.file, root) || !read(l.file, root).includes(l.description)) errors.push(`${l.id}: ${l.file} does not carry the listing text`);
    if (l.status === 'NOT_RUN') console.log(`check-aieo: NOT_RUN ${l.id} listing link is not recorded`);
  }
  const server = readJson('server.json', root);
  if (server.description.length > 100) errors.push('server.json description over 100 characters');
  if (readJson('package.json', root).mcpName !== server.name) errors.push('package.json mcpName does not match server.json');

  const vis = readJson('data/ai-visibility.json', root);
  if (readJson('data/buyer-questions.json', root).questions.length !== 20 || vis.total !== 20) errors.push('AI visibility needs 20 buyer questions');

  if (!has(`${HTML}/llms.txt`, root) || read(`${HTML}/llms.txt`, root) !== llms) errors.push('Pages llms.txt drifted from root llms.txt');
  if (!has(`${HTML}/llms-full.txt`, root) || read(`${HTML}/llms-full.txt`, root) !== full) errors.push('Pages llms-full.txt drifted from root llms-full.txt');

  const built = buildAieo(root);
  for (const [file, body] of Object.entries(built)) {
    if (!has(file, root) || read(file, root) !== body) errors.push(`stale ${file}`);
  }
  return errors;
}

main(import.meta.url, 'check-aieo', () => check(rootArg()));
