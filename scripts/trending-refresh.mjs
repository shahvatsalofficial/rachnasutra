// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Monthly watchlist refresh. Writes the date, then rebuilds launch files.
import { applyLaunch } from './build-launch.mjs';
import { ROOT, json, readJson, write } from './lib/check.mjs';

export function refreshDate(env = process.env) {
  const date = env.TRENDING_DATE || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`bad TRENDING_DATE ${date}`);
  return date;
}

export function refreshTrending(root = ROOT, date = refreshDate()) {
  const trending = readJson('data/trending.json', root);
  trending.refreshed = date;
  write('data/trending.json', json(trending), root);
  applyLaunch(root);
  return trending;
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/trending-refresh.mjs')) {
  try {
    const trending = refreshTrending();
    console.log(`trending-refresh: ${trending.topics.length} topics on ${trending.refreshed}`);
  } catch (err) {
    console.error(`trending-refresh: NOT_RUN ${err.message}`);
    process.exitCode = 1;
  }
}
