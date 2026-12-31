// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// axe on every built docs HTML page, light and dark, at 390 and 1440 px.
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { serve } from '../dist/browser.js';
import { HTML, at, flag, main } from './lib/check.mjs';

export const WIDTHS = [390, 1440];
export const SCHEMES = ['light', 'dark'];

export function pages(dir) {
  return readdirSync(dir).filter((f) => f.endsWith('.html')).sort();
}

async function launch(chromium) {
  for (const channel of ['msedge', 'chrome', undefined]) {
    try { return await chromium.launch({ channel, headless: true }); } catch { /* next */ }
  }
  console.log('browser start-up failed; one retry recorded');
  return chromium.launch({ headless: true });
}

const CONCURRENCY = 4;

async function scan(browser, dir, names = pages(dir), widths = WIDTHS, schemes = SCHEMES) {
  const errors = [];
  if (!names.length) errors.push('NOT_RUN no built HTML pages');
  const { AxeBuilder } = await import('@axe-core/playwright');
  const site = await serve(dir);
  try {
    for (const width of widths) {
      for (const scheme of schemes) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          reducedMotion: 'reduce',
          colorScheme: scheme,
        });
        await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { errors.push(`external request ${r.request().url()}`); return r.abort(); });
        const queue = [...names];
        const workers = Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
          const page = await context.newPage();
          while (queue.length) {
            const name = queue.shift();
            if (!name) break;
            await page.goto(new URL(name, site.url).href, { waitUntil: 'domcontentloaded' });
            await page.evaluate((t) => {
              document.documentElement.setAttribute('data-theme-choice', t);
              document.documentElement.setAttribute('data-theme', t);
            }, scheme);
            // landmark-unique is tagged best-practice, so WCAG tags alone miss duplicate table names.
            const wcag = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
            const landmarks = await new AxeBuilder({ page }).withRules(['landmark-unique']).analyze();
            for (const v of [...wcag.violations, ...landmarks.violations]) errors.push(`${name}@${width} ${scheme}: axe ${v.id} (${v.nodes[0]?.target.join(' ')})`);
          }
          await page.close();
        });
        await Promise.all(workers);
        await context.close();
      }
    }
  } finally {
    await site.close();
  }
  return errors;
}

async function planted(browser) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-landmarks-'));
  const site = { close: async () => {} };
  try {
    writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html lang="en"><head><title>Planted</title></head><body><main><h1>Planted</h1><div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table><tr><th>A</th></tr></table></div><div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table><tr><th>B</th></tr></table></div></main></body></html>');
    const served = await serve(dir);
    site.close = served.close;
    const { AxeBuilder } = await import('@axe-core/playwright');
    const context = await browser.newContext({
      viewport: { width: 390, height: 900 },
      reducedMotion: 'reduce',
      colorScheme: 'light',
    });
    const page = await context.newPage();
    await page.goto(new URL('index.html', served.url).href, { waitUntil: 'domcontentloaded' });
    const axe = await new AxeBuilder({ page }).withRules(['landmark-unique']).analyze();
    await context.close();
    return axe.violations.filter((v) => v.id === 'landmark-unique').map((v) => `planted: axe ${v.id} (${v.nodes[0]?.target.join(' ')})`);
  } finally {
    await site.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

main(import.meta.url, 'check-landmarks', async () => {
  const htmlDir = at(HTML);
  const width = flag('--width');
  const scheme = flag('--scheme');
  const plantedOnly = flag('--planted-only') === true;
  const plantedBad = flag('--planted-bad') === true;
  const widths = typeof width === 'string' ? [Number(width)] : WIDTHS;
  const schemes = typeof scheme === 'string' ? [scheme] : SCHEMES;
  if (widths.some((w) => !WIDTHS.includes(w))) return [`NOT_RUN unknown width ${width}`];
  if (schemes.some((s) => !SCHEMES.includes(s))) return [`NOT_RUN unknown scheme ${scheme}`];
  const { chromium } = await import('playwright');
  const browser = await launch(chromium);
  try {
    if (plantedBad) {
      const found = await planted(browser);
      return found.length ? found : ['planted duplicate landmark did not fail axe'];
    }
    if (plantedOnly) {
      const found = await planted(browser);
      return found.length ? [] : ['planted duplicate landmark did not fail axe'];
    }
    const errors = await scan(browser, htmlDir, pages(htmlDir), widths, schemes);
    if (widths.length === WIDTHS.length && schemes.length === SCHEMES.length) {
      const found = await planted(browser);
      if (!found.length) errors.push('planted duplicate landmark did not fail axe');
    }
    return errors;
  } finally {
    await browser.close();
  }
});
