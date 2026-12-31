// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Weekly report of live GitHub metadata. Never fails a pull request.
import { SITE, readJson } from './lib/check.mjs';
import { api, repo } from './lib/github.mjs';
import { FILE } from './check-repo-metadata.mjs';

const want = readJson(FILE);
const live = api('');
const topics = api('topics');
const drift = [];
if (live.description !== want.description) drift.push('description');
if (live.homepage !== want.homepage) drift.push('homepage');
const got = [...(topics.names ?? [])].sort().join(',');
if (got !== [...want.topics].sort().join(',')) drift.push('topics');
console.log(drift.length ? `repo-metadata: DRIFT ${drift.join(', ')}` : 'repo-metadata: live settings match');
console.log(`pages ${SITE}/`);
try {
  const html = await fetch(`https://github.com/${repo()}`, { headers: { 'user-agent': 'rachnasutra-metadata-report' } }).then((r) => r.text());
  console.log(/social-preview|repository-images|opengraph/.test(html) ? 'social preview: a custom card is referenced' : 'social preview: default card may still show');
} catch (err) {
  console.log(`social preview: NOT_RUN ${err.message}`);
}
for (const topic of want.topics.slice(0, 3)) {
  try {
    const res = await fetch(`https://github.com/topics/${topic}`, { headers: { 'user-agent': 'rachnasutra-metadata-report' } });
    console.log(`topic ${topic}: HTTP ${res.status}`);
  } catch (err) {
    console.log(`topic ${topic}: NOT_RUN ${err.message}`);
  }
}
