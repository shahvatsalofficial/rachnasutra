// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Share cards, launch kit, listings, trending, demo GIF and growth page from data files.
import { writeFileSync } from 'node:fs';
import { pct } from '../bench/lib.mjs';
import { buildDemoGif } from './demo-gif.mjs';
import { DOCS, ROOT, at, fill, json, read, readJson, write } from './lib/check.mjs';

export const REPORT_TYPES = [
  ['json', 'JSON report', 'Machine-readable findings and evidence'],
  ['markdown', 'Markdown report', 'Readable summary for pull requests'],
  ['html', 'HTML report', 'Report a person can open in a browser'],
  ['sarif', 'SARIF report', 'Findings for code scanning'],
];

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function launchFacts(root = ROOT) {
  const bench = readJson('bench/results.json', root);
  const pkg = readJson('package.json', root);
  const seen = bench.seen.total;
  return {
    version: pkg.version,
    date: bench.date,
    cases: seen.cases,
    precision: pct(seen.precision),
    recall: pct(seen.recall),
  };
}

export function fillFacts(text, facts) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in facts)) throw new Error(`unknown launch fact ${k}`);
    return String(facts[k]);
  });
}

export function shareCard({ title, subtitle, facts }) {
  const stat = (x, n, label) => `<text x="${x}" y="470" font-size="64" font-weight="700" fill="#38BDF8">${xml(n)}</text><text x="${x}" y="510" font-size="24" fill="#F8FAFC">${xml(label)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="t d">
<title id="t">${xml(title)}</title>
<desc id="d">${xml(subtitle)}. Seen ACT cases ${facts.precision} precision and ${facts.recall} recall.</desc>
<rect width="1200" height="630" fill="#0F172A"/>
<rect x="0" y="0" width="1200" height="14" fill="#38BDF8"/>
<g font-family="Segoe UI, Helvetica, Arial, sans-serif">
<text x="80" y="110" font-size="32" font-weight="700" fill="#38BDF8">RachnaSutra AI</text>
<text x="80" y="230" font-size="56" font-weight="700" fill="#F8FAFC">${xml(title)}</text>
<text x="80" y="300" font-size="28" fill="#CBD5E1">${xml(subtitle)}</text>
${stat(80, facts.precision, 'seen precision')}
${stat(420, facts.recall, 'seen recall')}
${stat(760, String(facts.cases), 'seen ACT cases')}
<text x="80" y="585" font-size="22" fill="#94A3B8">Source: bench/results.json, ${xml(facts.date)}. Test-set scores only.</text>
</g>
</svg>
`;
}

export function growthChart(growth) {
  const rows = growth.snapshots;
  const max = Math.max(1, ...rows.map((s) => s.stars || 0));
  const bars = rows.map((s, i) => {
    const h = Math.round(((s.stars || 0) / max) * 120);
    const x = 40 + i * 48;
    return `<rect x="${x}" y="${160 - h}" width="28" height="${h}" fill="#38BDF8"/><text x="${x}" y="180" font-size="10" fill="#0F172A">${xml(s.date.slice(5))}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="200" viewBox="0 0 640 200" role="img" aria-labelledby="gt gd">
<title id="gt">GitHub stars by snapshot</title>
<desc id="gd">Public star counts from data/growth.json.</desc>
<rect width="640" height="200" fill="#F8FAFC"/>
${bars}
</svg>
`;
}

export function renderPost(post, facts) {
  return `# ${post.channel}\n\nCommunity rules: ${post.rules}\n\n${post.ruleNote}\n\n## Title\n\n${fillFacts(post.title, facts)}\n\n## Body\n\n${fillFacts(post.body, facts)}\n`;
}

export function buildLaunch(root = ROOT) {
  const facts = launchFacts(root);
  const launch = readJson('data/launch.json', root);
  const trending = readJson('data/trending.json', root);
  const growth = readJson('data/growth.json', root);
  const out = {};
  const cards = [['release', `Release ${facts.version}`, 'Offline UI and accessibility audit'], ...REPORT_TYPES];
  for (const [id, title, subtitle] of cards) out[`docs/brand/cards/${id}.svg`] = shareCard({ title, subtitle, facts });
  out['docs/launch/README.md'] = [
    '# Launch kit', '',
    'Generated from `data/launch.json` by `scripts/build-launch.mjs`. Numbers come from `bench/results.json`.', '',
    '## Ethics', '',
    ...launch.ethics.map((e) => `- ${e}`), '',
    '## Posts', '',
    ...launch.posts.map((p) => `- [${p.channel}](${p.id}.md)`), '',
    'Listings are not submitted by this repository. Status lives in [listings.md](listings.md).', '',
  ].join('\n');
  for (const p of launch.posts) out[`docs/launch/${p.id}.md`] = renderPost(p, facts);
  out['docs/launch/listings.md'] = [
    '# Listings', '',
    'Generated from `data/launch.json`. A listing stays NOT_RUN until a public proof URL is recorded.', '',
    '| Place | Kind | Status | Proof |', '|---|---|---|---|',
    ...launch.listings.map((l) => `| [${l.place}](${l.url}) | ${l.kind} | ${l.status} | ${l.proof || 'none yet'} |`), '',
    '## Ready-to-use text', '',
    launch.listingText, '',
  ].join('\n');
  out['docs/trending.md'] = [
    '# Trending watchlist', '',
    `Topics in this tool's area. Refreshed ${trending.refreshed} from \`data/trending.json\`. Each item has an answer page and a post idea.`, '',
    ...trending.topics.map((t, i) => `${i + 1}. ${t.topic}. Answer page: [${t.page}](../${DOCS}/${t.page}). Post idea: ${t.idea}.`), '',
  ].join('\n');
  const n = (v) => (v === null || v === undefined ? 'not available' : String(v));
  out[`${DOCS}/35-launch-and-growth.md`] = [
    '# Launch and growth', '',
    'Public growth numbers, share cards and the optional Checked with RachnaSutra badge. This site has no tracking.', '',
    '## Growth', '',
    'Counts come from `data/growth.json`, refreshed weekly from the GitHub and npm APIs.', '',
    '![GitHub stars by snapshot](diagrams/chart-growth.svg "Public star counts from data/growth.json.")', '',
    '| Date | Stars | Forks | Clones | npm downloads |', '|---|---|---|---|---|',
    ...growth.snapshots.map((s) => `| ${s.date} | ${n(s.stars)} | ${n(s.forks)} | ${n(s.clones)} | ${n(s.downloads)} |`), '',
    '## Share cards', '',
    `One card for the release and one for each report type. Each shows seen ACT precision ${facts.precision} and recall ${facts.recall} from \`bench/results.json\`.`, '',
    ...cards.map(([id, title]) => `- ${title}: \`docs/brand/cards/${id}.svg\``), '',
    '## Checked with RachnaSutra badge', '',
    'Off by default. Plain text, no tracking and no network call.', '',
    '```bash',
    'npx rachnasutra audit . --badge',
    '```', '',
    '## Watchlist', '',
    ...trending.topics.map((t) => `- ${t.topic}`), '',
  ].join('\n');
  const chart = growthChart(growth);
  out[`${DOCS}/diagrams/chart-growth.svg`] = chart;
  out[`${DOCS}/diagrams/chart-growth.light.svg`] = chart;
  out[`${DOCS}/diagrams/chart-growth.dark.svg`] = chart;
  return out;
}

export function applyLaunch(root = ROOT) {
  const files = buildLaunch(root);
  for (const [file, body] of Object.entries(files)) write(file, body, root);
  const gif = buildDemoGif(root);
  writeFileSync(at('docs/brand/demo.gif', root), gif);
  if (read('README.md', root).includes('<!-- gen:first-success -->')) {
    write('README.md', fill(read('README.md', root), 'first-success', [
      '## First success in 60 seconds', '',
      '1. Install Node.js 22 or newer.',
      '2. Run `npx rachnasutra audit fixtures/good-ui`.',
      '3. The command exits 0 on that clean fixture and writes no findings.', '',
      '![Terminal demo of the first-run audit](docs/brand/demo.gif)', '',
      'Optional plain-text badge: `npx rachnasutra audit . --badge`. Growth numbers and share cards: [Launch and growth](documents/rachnasutra/35-launch-and-growth.md).',
    ].join('\n')), root);
  }
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/build-launch.mjs')) applyLaunch();
