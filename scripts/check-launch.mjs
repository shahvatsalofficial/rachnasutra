// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Lint launch posts, listings, share cards, trending, growth and the demo GIF.
import { readdirSync, statSync } from 'node:fs';
import { buildLaunch, fillFacts, launchFacts, REPORT_TYPES } from './build-launch.mjs';
import { DOCS, ROOT, at, has, main, read, readJson, rootArg } from './lib/check.mjs';

export const HYPE = /\b(revolutionary|game[- ]chang\w*|blazing(ly)?|world[- ]class|best[- ]in[- ]class|unmatched|ultimate|cutting[- ]edge|groundbreaking|10x|insane(ly)?|magic(al)?|guaranteed|bulletproof|seamless(ly)?)\b/i;
export const UNETHICAL = /\b(buy(ing)? (github )?stars|star[- ]for[- ]star|swap stars|upvote (this|me|us)|please upvote|vote ring|sock ?puppet|fake accounts?)\b/i;

export function lintPost(post, facts) {
  const errors = [];
  const title = fillFacts(post.title, facts);
  const body = fillFacts(post.body, facts);
  if (title.length > post.titleLimit) errors.push(`${post.id}: title over ${post.titleLimit}`);
  if (body.length > post.limit) errors.push(`${post.id}: body over ${post.limit}`);
  const text = `${title}\n${body}`;
  const hype = HYPE.exec(text);
  if (hype) errors.push(`${post.id}: hype word "${hype[0]}"`);
  const bad = UNETHICAL.exec(text);
  if (bad) errors.push(`${post.id}: unethical growth text "${bad[0]}"`);
  if (!/\bI (built|made|am the author)\b/.test(body)) errors.push(`${post.id}: must say the author built the tool`);
  if (!/^https:\/\//.test(post.rules || '')) errors.push(`${post.id}: missing community rules link`);
  const allowed = new Set([...Object.values(facts).map(String), ...Object.values(facts).map((v) => String(v).replace('%', ''))]);
  const stripped = text.replace(/Apache-2\.0/g, '').replace(/https?:\/\/\S+/g, '').replace(/\d{4}-\d{2}-\d{2}/g, '');
  for (const num of stripped.match(/\d+(?:\.\d+)*/g) || []) {
    if (!allowed.has(num) && !allowed.has(num.replace('%', ''))) errors.push(`${post.id}: number ${num} is not in a data file`);
  }
  return errors;
}

export function check(root = ROOT) {
  const errors = [];
  for (const f of ['data/launch.json', 'data/trending.json', 'data/growth.json', 'bench/results.json', 'package.json', 'README.md']) {
    if (!has(f, root)) errors.push(`missing ${f}`);
  }
  if (errors.length) return errors;
  const facts = launchFacts(root);
  const launch = readJson('data/launch.json', root);
  const ids = new Set(launch.posts.map((p) => p.id));
  for (const need of ['show-hn', 'devto', 'linkedin', 'product-hunt']) if (!ids.has(need)) errors.push(`missing launch post ${need}`);
  if (!launch.posts.some((p) => p.id.startsWith('reddit-'))) errors.push('missing Reddit launch post');
  for (const p of launch.posts) {
    try { errors.push(...lintPost(p, facts)); } catch (e) { errors.push(`${p.id}: ${e.message}`); }
  }
  const ethics = (launch.ethics || []).join(' ').toLowerCase();
  for (const word of ['bought stars', 'star-for-star', 'vote rings', 'fake accounts']) if (!ethics.includes(word)) errors.push(`ethics missing ${word}`);
  const kinds = new Set(launch.listings.map((l) => l.kind));
  for (const k of ['awesome-list', 'directory', 'launch-site', 'newsletter', 'podcast']) if (!kinds.has(k)) errors.push(`listings missing ${k}`);
  for (const place of ['AlternativeTo', 'Product Hunt', 'StackShare']) if (!launch.listings.some((l) => l.place === place)) errors.push(`listings missing ${place}`);
  for (const l of launch.listings) {
    if (!['NOT_RUN', 'ready', 'submitted', 'listed', 'declined'].includes(l.status)) errors.push(`${l.id}: bad status ${l.status}`);
    if (l.status === 'listed' && !/^https:\/\//.test(l.proof || '')) errors.push(`${l.id}: listed without proof URL`);
    if (l.status === 'NOT_RUN') console.log(`check-launch: NOT_RUN ${l.id} submission link is not recorded`);
  }
  const trending = readJson('data/trending.json', root);
  if (trending.topics.length !== 10) errors.push(`trending needs 10 topics, has ${trending.topics.length}`);
  for (const t of trending.topics) {
    if (!t.idea) errors.push(`trending ${t.id}: missing post idea`);
    if (!has(`${DOCS}/${t.page}`, root)) errors.push(`trending ${t.id}: missing answer page ${t.page}`);
  }
  const growth = readJson('data/growth.json', root);
  if (!Array.isArray(growth.snapshots) || !growth.snapshots.length) errors.push('growth.json has no snapshots');
  for (const s of growth.snapshots || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) errors.push('growth snapshot bad date');
    for (const k of ['stars', 'forks', 'downloads']) if (!Number.isInteger(s[k]) || s[k] < 0) errors.push(`growth ${s.date}: bad ${k}`);
    if (s.clones !== null && (!Number.isInteger(s.clones) || s.clones < 0)) errors.push(`growth ${s.date}: bad clones`);
  }
  const cards = has('docs/brand/cards', root) ? readdirSync(at('docs/brand/cards', root)) : [];
  for (const id of ['release', ...REPORT_TYPES.map((r) => r[0])]) {
    if (!cards.includes(`${id}.svg`)) { errors.push(`missing share card ${id}`); continue; }
    const svg = read(`docs/brand/cards/${id}.svg`, root);
    if (!svg.includes('width="1200" height="630"')) errors.push(`share card ${id} is not 1200x630`);
    if (!svg.includes(facts.precision) || !svg.includes(facts.recall)) errors.push(`share card ${id} missing benchmark numbers`);
  }
  if (!has('docs/brand/demo.gif', root)) errors.push('missing docs/brand/demo.gif');
  else if (statSync(at('docs/brand/demo.gif', root)).size >= 3 * 1024 * 1024) errors.push('demo GIF is 3 MB or larger');
  const readme = read('README.md', root);
  if (!readme.includes('## First success in 60 seconds')) errors.push('README missing first success path');
  if (!readme.includes('npx rachnasutra audit fixtures/good-ui')) errors.push('README missing first-run command');
  if (!has('docs/launch/README.md', root) || !read('docs/launch/README.md', root).includes('No bought stars')) errors.push('docs/launch/README.md missing ethics');
  if (!has('docs/trending.md', root)) errors.push('missing docs/trending.md');
  if (!has(`${DOCS}/35-launch-and-growth.md`, root)) errors.push('missing launch and growth page');
  const listingLimit = launch.listingLimit ?? 160;
  if ((launch.listingText || '').length > listingLimit) errors.push(`listing text over ${listingLimit}`);
  for (const [file, slug] of [['.github/workflows/trending.yml', 'trending'], ['.github/workflows/growth.yml', 'growth']]) {
    if (!has(file, root)) { errors.push(`missing ${file}`); continue; }
    const wf = read(file, root);
    if (!wf.includes('scripts/refresh-pr.mjs')) errors.push(`${file}: does not open a pull request`);
    if (!wf.includes('pull-requests: write')) errors.push(`${file}: missing pull-requests write`);
    if (!wf.includes(`REFRESH_NAME: ${slug}`)) errors.push(`${file}: missing REFRESH_NAME ${slug}`);
  }
  const built = buildLaunch(root);
  for (const [file, body] of Object.entries(built)) {
    if (!has(file, root) || read(file, root) !== body) errors.push(`stale ${file}`);
  }
  return errors;
}

main(import.meta.url, 'check-launch', () => check(rootArg()));
