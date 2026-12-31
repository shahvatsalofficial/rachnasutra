// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report-only Lighthouse on the local docs home page. Not a pull request gate.
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from '../dist/browser.js';
import { HTML, at } from './lib/check.mjs';

const site = await serve(at(HTML));
try {
  const lighthouse = (await import('lighthouse')).default;
  const chromeLauncher = await import('chrome-launcher');
  const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless', '--disable-gpu'] });
  try {
    const result = await lighthouse(site.url, { port: chrome.port, output: 'json', onlyCategories: ['performance', 'accessibility', 'seo'] });
    mkdirSync(at('tmp'), { recursive: true });
    const scores = Object.fromEntries(Object.entries(result.lhr.categories).map(([k, v]) => [k, Math.round((v.score ?? 0) * 100)]));
    writeFileSync(at('tmp/lighthouse-docs.json'), `${JSON.stringify({ url: site.url, scores }, null, 2)}\n`);
    console.log(`lighthouse-docs: ${JSON.stringify(scores)}`);
  } finally {
    await chrome.kill();
  }
} catch (err) {
  console.log(`lighthouse-docs: NOT_RUN ${err.message}`);
} finally {
  await site.close();
}
