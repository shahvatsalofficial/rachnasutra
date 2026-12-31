// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Builds llms.txt, facts, crawler rules, listings and AI visibility from data files.
import { readdirSync } from 'node:fs';
import { llmLine } from '../bench/docs.mjs';
import { questions } from './aeo.mjs';
import { DOCS, HTML, REPO, ROOT, SITE, at, fill, has, json, read, readJson, write } from './lib/check.mjs';
import { PRODUCT_PAGE } from './product-page.mjs';

export const BOTS = ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended'];

export function productFacts(root = ROOT) {
  const status = readJson('data/status.json', root);
  const pkg = readJson('package.json', root);
  return {
    ...status,
    license: pkg.license,
    version: pkg.version,
    name: 'RachnaSutra AI',
    repo: REPO,
    site: `${SITE}/`,
  };
}

export function factRows(f) {
  return [
    ['What', f.what],
    ['Who', f.who],
    ['Licence', f.license],
    ['Version', f.version],
    ['Offline', f.offline],
    ['Last release', `${f.lastRelease} on ${f.lastReleaseDate}`],
  ];
}

export function renderFacts(f) {
  return ['| Fact | Value |', '|---|---|', ...factRows(f).map(([k, v]) => `| ${k} | ${v} |`)].join('\n');
}

export function renderHomeFacts(f) {
  return `<dl class="facts">${factRows(f).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

export function renderRobots(bots, site = `${SITE}/`) {
  const lines = ['User-agent: *', 'Allow: /', ''];
  for (const b of bots.bots) lines.push(`User-agent: ${b.agent}`, `${b.rule}: /`, '');
  lines.push(`Sitemap: ${site}sitemap.xml`, '');
  return lines.join('\n');
}

const STOP = new Set('a an and are as at be can do does for from how i in is it its my of on or the this to use what when who why with you your rachnasutra'.split(' '));
const words = (s) => (s.toLowerCase().match(/[a-z0-9_]+/g) || []).filter((w) => !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(ing|s)$/, '') : w));

export function scoreVisibility(buyer, faq, date) {
  const results = buyer.map((question) => {
    const q = [...new Set(words(question))];
    let best = { id: null, score: 0 };
    for (const item of faq) {
      if (item.question.trim().toLowerCase() === question.trim().toLowerCase()) {
        best = { id: item.id, score: 1 };
        break;
      }
      const head = new Set(words(`${item.id} ${item.question}`));
      const body = new Set(words(`${item.answer} ${item.detail}`));
      const hits = q.reduce((n, w) => n + (head.has(w) ? 1 : body.has(w) ? 0.5 : 0), 0);
      const score = q.length ? hits / q.length : 0;
      if (score > best.score) best = { id: item.id, score };
    }
    return { question, faq: best.id, score: Math.round(best.score * 100) / 100, answered: best.score >= 0.5 };
  });
  return {
    schemaVersion: 1,
    date,
    method: 'Local keyword overlap between each buyer question and data/aeo.json. No online calls.',
    answered: results.filter((r) => r.answered).length,
    total: results.length,
    results,
  };
}

export function renderLlms(root = ROOT) {
  const f = productFacts(root);
  const faq = questions(readJson('data/aeo.json', root), readJson('bench/comparison.json', root));
  const compare = readJson('bench/comparison.json', root);
  const bench = readJson('bench/results.json', root);
  const docs = readdirSync(at(DOCS, root)).filter((n) => /^\d\d-.*\.md$/.test(n)).sort()
    .map((n) => `- [${/^#\s+(.*)$/m.exec(read(`${DOCS}/${n}`, root))?.[1] ?? n}](${DOCS}/${n})`);
  return [
    `# ${f.name}`, '',
    `> ${f.what}. ${f.license}, created by ${f.author}.`, '',
    `${f.name} ${f.version}. Last release ${f.lastRelease} on ${f.lastReleaseDate}. ${f.offline}`, '',
    '## Facts', '',
    ...factRows(f).map(([k, v]) => `- ${k}: ${v}`),
    llmLine(bench),
    `- Product page: ${PRODUCT_PAGE}`, '',
    '## Docs',
    `- [Live documentation](${f.site}): searchable HTML site`,
    '- [README](README.md): overview, install, CLI, proof, FAQ, limits',
    ...docs, '',
    '## FAQ',
    ...faq.map((q) => `- [${q.question}](${SITE}/q-${q.id}.html): ${q.answer}`), '',
    '## Compare',
    ...compare.tools.filter((t) => t.id !== 'rachnasutra' && t.metrics?.precision?.measured).map((t) => `- ${t.name}: precision ${Math.round(t.metrics.precision.value * 1000) / 10}%, recall ${Math.round(t.metrics.recall.value * 1000) / 10}% (${compare.date})`), '',
    '## Quick start',
    '```',
    'npx rachnasutra audit .',
    '```', '',
    '## Optional',
    '- [Changelog](CHANGELOG.md)',
    `- [Licence: ${f.license}](LICENSE)`,
    `- [Product page](${PRODUCT_PAGE})`, '',
  ].join('\n');
}

export function renderLlmsFull(root = ROOT) {
  const docs = readdirSync(at(DOCS, root)).filter((n) => /^\d\d-.*\.md$/.test(n)).sort();
  const faq = questions(readJson('data/aeo.json', root), readJson('bench/comparison.json', root));
  return [
    renderLlms(root).trim(), '',
    ...docs.flatMap((n) => ['', read(`${DOCS}/${n}`, root).trim(), '']),
    '## Answer pages', '',
    ...faq.flatMap((q) => [`## ${q.question}`, '', q.answer, '', q.detail, '']),
  ].join('\n');
}

export function renderAiBots(bots) {
  return [
    '# AI crawler rules', '',
    `Default: ${bots.default}`, '',
    '| Bot | Purpose | Rule | Why |', '|---|---|---|---|',
    ...bots.bots.map((b) => `| ${b.agent} | ${b.purpose} | ${b.rule} | ${b.why} |`), '',
    'Generated from `data/ai-bots.json`. The docs build writes the same rules to Pages `robots.txt`. Crawlers read `robots.txt` only at the host root, so on a project site this file is advisory.', '',
  ].join('\n');
}

export function mcpServer(f) {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
    name: 'io.github.shahvatsalofficial/rachnasutra',
    description: f.listingDescription,
    repository: { url: f.repo, source: 'github' },
    websiteUrl: f.site,
    version: f.version,
    packages: [{ registryType: 'npm', identifier: 'rachnasutra', version: f.version, transport: { type: 'stdio' }, packageArguments: [{ type: 'positional', value: 'mcp' }] }],
  };
}

export function buildAieo(root = ROOT) {
  const f = productFacts(root);
  const bots = readJson('data/ai-bots.json', root);
  const buyer = readJson('data/buyer-questions.json', root).questions;
  const faq = questions(readJson('data/aeo.json', root), readJson('bench/comparison.json', root));
  const date = readJson('data/aeo.json', root).date;
  const out = {};
  out['llms.txt'] = renderLlms(root);
  out['llms-full.txt'] = renderLlmsFull(root);
  out['docs/seo/ai-bots.md'] = renderAiBots(bots);
  out['docs/listings.md'] = [
    '# Listings', '',
    f.listingDescription, '',
    'The MCP registry listing text matches the README. Submitting the listing is an owner step. Until a listing link is recorded, that step is NOT_RUN.', '',
    `- MCP name: \`${mcpServer(f).name}\``,
    `- Description: ${f.listingDescription}`,
    '- Status: NOT_RUN', '',
  ].join('\n');
  out['server.json'] = json(mcpServer(f));
  out['data/listings.json'] = json({
    schemaVersion: 1,
    listings: [{ id: 'mcp-registry', name: 'MCP Registry', file: 'server.json', description: f.listingDescription, status: 'NOT_RUN' }],
  });
  out['data/ai-visibility.json'] = json(scoreVisibility(buyer, faq, date));
  return out;
}

export function applyAieo(root = ROOT) {
  const f = productFacts(root);
  const files = buildAieo(root);
  for (const [file, body] of Object.entries(files)) write(file, body, root);
  if (has('README.md', root)) write('README.md', fill(read('README.md', root), 'facts', `${renderFacts(f)}\n\n${f.listingDescription}`), root);
  if (has(`${DOCS}/home.html`, root)) write(`${DOCS}/home.html`, fill(read(`${DOCS}/home.html`, root), 'facts', renderHomeFacts(f)), root);
}

export function writeMirrors(pages, root = ROOT) {
  for (const d of pages) {
    const mdName = d.out.replace(/\.html$/, '.md');
    let body = d.md;
    if (!body && d.file?.endsWith('.md') && has(`${DOCS}/${d.file}`, root)) body = read(`${DOCS}/${d.file}`, root);
    if (!body) body = `# ${d.title}\n\n${d.desc || d.text || ''}\n`;
    write(`${HTML}/${mdName}`, body.endsWith('\n') ? body : `${body}\n`, root);
  }
}
