// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Runs Lighthouse or Pa11y on pinned ACT cases served from 127.0.0.1.
// The browser cannot reach any other host.
// Usage: node bench/browser-tools.mjs <lighthouse|pa11y> <shard> <shards> <out.json>
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { at, json, main, readJson, write } from '../scripts/lib/check.mjs';
import { loadCases } from './lib.mjs';
import { tools } from './run.mjs';

export const shared = (mapping) => [...mapping.seen, ...mapping.heldOut].filter((m) => m.axe.length && m.pa11y.length);

export function chromePath() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const found = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium-browser', '/usr/bin/chromium'].find(existsSync);
  if (!found) throw new Error('Chrome or Edge was not found. Set CHROME_PATH.');
  return found;
}

const ARGS = ['--no-sandbox', '--disable-gpu', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'];

export function jobsFor(rules, cases, shard, shards) {
  return rules.flatMap((m) => cases.filter((c) => c.act === m.act).map((c) => ({ m, c }))).filter((_, i) => i % shards === shard);
}

async function lighthouseRunner() {
  const dir = at('bench/tools/node_modules/lighthouse');
  const { snapshot } = await import(pathToFileURL(path.join(dir, 'core/index.js')).href);
  const req = createRequire(path.join(dir, 'package.json'));
  const core = (await import(pathToFileURL(req.resolve('puppeteer-core')).href)).default;
  const browser = await core.launch({ executablePath: chromePath(), args: ARGS });
  const page = await browser.newPage();
  const config = { extends: 'lighthouse:default', settings: { disableFullPageScreenshot: true } };
  return {
    browser,
    async hit(m, url) {
      await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      const res = await snapshot(page, { config, flags: { onlyAudits: m.axe, logLevel: 'error', output: 'json' } });
      const audits = res?.lhr?.audits ?? {};
      for (const id of m.axe) if (!audits[id] || audits[id].scoreDisplayMode === 'error') throw new Error(`Lighthouse did not run ${id}`);
      return m.axe.some((id) => audits[id].score === 0);
    },
  };
}

async function pa11yRunner(t) {
  const run = t.load('pa11y');
  const browser = await t.load('puppeteer').launch({ executablePath: chromePath(), args: ARGS });
  const page = await browser.newPage();
  return {
    browser,
    async hit(m, url) {
      await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      const res = await run(url, { runners: ['htmlcs'], browser, page, ignoreUrl: true, timeout: 30000 });
      return res.issues.some((i) => m.pa11y.some((f) => i.code.includes(f)));
    },
  };
}

export async function runShard(name, shard, shards) {
  const { cases } = loadCases();
  const jobs = jobsFor(shared(readJson('bench/mapping.json')), cases, shard, shards);
  const byId = new Map(jobs.map(({ c }) => [c.id, c]));
  const server = createServer((req, res) => {
    const c = byId.get((req.url ?? '').slice(1));
    res.writeHead(c ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
    res.end(c ? c.html : '');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const runner = name === 'lighthouse' ? await lighthouseRunner() : await pa11yRunner(tools());
  const out = {};
  try {
    for (const { m, c } of jobs) out[c.id] = await runner.hit(m, `http://127.0.0.1:${server.address().port}/${c.id}`);
  } finally {
    await runner.browser.close();
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
  return out;
}

main(import.meta.url, 'browser-tools', async ([name, shard, shards, file]) => {
  const s = Number(shard);
  const n = Number(shards);
  if (!['lighthouse', 'pa11y'].includes(name) || !Number.isInteger(n) || n < 1 || n > 16 || !Number.isInteger(s) || s < 0 || s >= n) throw new Error('bad arguments');
  if (!/^tmp\/[\w-]+\.json$/.test(file ?? '')) throw new Error('output must be tmp/<name>.json');
  write(file, json(await runShard(name, s, n)));
  return [];
});
