// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Weekly public growth counts. Writes data/growth.json from GitHub and npm APIs.
import { applyLaunch } from './build-launch.mjs';
import { ROOT, json, readJson, write } from './lib/check.mjs';

export function growthDate(env = process.env) {
  const date = env.GROWTH_DATE || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`bad GROWTH_DATE ${date}`);
  return date;
}

export async function fetchCounts(sources, fetchImpl = fetch, token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN) {
  const headers = { 'user-agent': 'rachnasutra-growth' };
  if (token) headers.authorization = `Bearer ${token}`;
  const gh = await fetchImpl(sources.stars, { headers });
  const npm = await fetchImpl(sources.downloads, { headers: { 'user-agent': 'rachnasutra-growth' } });
  if (!gh.ok || !npm.ok) throw new Error(`GitHub ${gh.status} npm ${npm.status}`);
  const repo = await gh.json();
  const dl = await npm.json();
  let clones = null;
  try {
    const traffic = await fetchImpl(sources.clones, { headers });
    if (traffic.ok) {
      const body = await traffic.json();
      if (Number.isInteger(body.count) && body.count >= 0) clones = body.count;
    }
  } catch { /* clones stay null when the traffic API cannot be read */ }
  const stars = repo.stargazers_count;
  const forks = repo.forks_count;
  const downloads = dl.downloads;
  for (const [k, v] of [['stars', stars], ['forks', forks], ['downloads', downloads]]) {
    if (!Number.isInteger(v) || v < 0) throw new Error(`bad ${k}`);
  }
  return { stars, forks, clones, downloads };
}

export function writeSnapshot(growth, snap) {
  const i = growth.snapshots.findIndex((s) => s.date === snap.date);
  if (i >= 0) growth.snapshots[i] = snap;
  else growth.snapshots.push(snap);
  return growth;
}

export async function refreshGrowth(root = ROOT, { date = growthDate(), fetchImpl = fetch, token } = {}) {
  const growth = readJson('data/growth.json', root);
  const counts = await fetchCounts(growth.sources, fetchImpl, token);
  writeSnapshot(growth, { date, ...counts });
  write('data/growth.json', json(growth), root);
  applyLaunch(root);
  return growth.snapshots.find((s) => s.date === date);
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/growth-refresh.mjs')) {
  try {
    const snap = await refreshGrowth(ROOT, { date: growthDate() });
    console.log(`growth-refresh: stars ${snap.stars} forks ${snap.forks} downloads ${snap.downloads} on ${snap.date}`);
  } catch (err) {
    console.error(`growth-refresh: NOT_RUN ${err.message}`);
    process.exitCode = 1;
  }
}
