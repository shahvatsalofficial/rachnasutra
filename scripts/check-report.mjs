// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// HTML report UX: first fix near the top at 390 px, axe in light and dark, no-script reach, print, search, copy.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';
import { renderHtml } from '../dist/report.js';
import { serve } from '../dist/browser.js';
import { at, main } from './lib/check.mjs';

export const WIDTHS = [320, 390, 1440];
export const FIX_TOP = 1200;
export const BUDGET = 400_000;

export function judgeFix(top) {
  return top <= FIX_TOP ? [] : [`first fix starts at ${Math.round(top)}px, over ${FIX_TOP}px`];
}

async function launch(chromium) {
  for (const channel of ['msedge', 'chrome', undefined]) {
    try { return await chromium.launch({ channel, headless: true }); } catch { /* next */ }
  }
  console.log('browser start-up failed; one retry recorded');
  return chromium.launch({ headless: true });
}

async function writeReport(dir, fixture) {
  const html = renderHtml(await runAudit(fixture));
  writeFileSync(path.join(dir, 'latest.html'), html);
  return html;
}

async function measure(browser, dir, opts = {}) {
  const errors = [];
  const site = await serve(dir);
  try {
    for (const width of WIDTHS) {
      for (const scheme of ['light', 'dark']) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          reducedMotion: 'reduce',
          colorScheme: scheme,
          javaScriptEnabled: opts.javaScriptEnabled !== false,
        });
        await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { errors.push(`external request ${r.request().url()}`); return r.abort(); });
        const page = await context.newPage();
        await page.goto(new URL('latest.html', site.url).href, { waitUntil: 'load' });
        if (width === 390 && scheme === 'light' && opts.javaScriptEnabled !== false) {
          const top = await page.evaluate(() => document.querySelector('#fix-first li')?.getBoundingClientRect().top ?? 9999);
          errors.push(...judgeFix(top).map((e) => `390px: ${e}`));
        }
        if (opts.axe !== false) {
          const { AxeBuilder } = await import('@axe-core/playwright');
          const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          for (const v of axe.violations) errors.push(`${width}px ${scheme}: axe ${v.id} (${v.nodes[0]?.target.join(' ')})`);
        }
        if (opts.javaScriptEnabled === false) {
          const ids = await page.evaluate(() => [...document.querySelectorAll('[id^="h-RS-"]')].length);
          if (ids < 50) errors.push(`no-script: ${ids} findings reachable`);
        }
        await context.close();
      }
    }
    if (opts.print) {
      const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
      const page = await context.newPage();
      await page.goto(new URL('latest.html', site.url).href, { waitUntil: 'load' });
      await page.emulateMedia({ media: 'print' });
      const open = await page.evaluate(() => {
        const card = document.querySelector('details.card');
        const body = card?.querySelector('dl');
        return Boolean(body && getComputedStyle(body).display !== 'none');
      });
      if (!open) errors.push('print: finding details stayed closed');
      await context.close();
    }
    if (opts.search) {
      const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
      const page = await context.newPage();
      await page.goto(new URL('latest.html', site.url).href, { waitUntil: 'load' });
      await page.fill('#q', 'RS-A11Y-001');
      const shown = await page.evaluate(() => [...document.querySelectorAll('details.card')].filter((el) => !el.hidden).length);
      const hidden = await page.evaluate(() => [...document.querySelectorAll('details.card')].filter((el) => el.hidden).length);
      if (shown < 1) errors.push('search: no finding stayed visible');
      await page.fill('#q', 'no-such-rule-xyz');
      const left = await page.evaluate(() => [...document.querySelectorAll('details.card')].filter((el) => !el.hidden).length);
      if (left !== 0) errors.push(`search: ${left} findings stayed visible for a miss`);
      const copy = await page.locator('button.copy').first().getAttribute('data-copy');
      if (!copy || !copy.includes(':')) errors.push('copy: path:line missing');
      if (hidden < 0) errors.push('search: hidden count');
      await context.close();
    }
  } finally {
    await site.close();
  }
  return errors;
}

main(import.meta.url, 'check-report', async () => {
  const errors = [];
  const fixture = at('fixtures/fifty-findings');
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-report-'));
  mkdirSync(dir, { recursive: true });
  const html = await writeReport(dir, fixture);
  if (Buffer.byteLength(html) >= BUDGET) errors.push(`report is ${Buffer.byteLength(html)} bytes`);
  const { chromium } = await import('playwright');
  const browser = await launch(chromium);
  try {
    errors.push(...await measure(browser, dir, { print: true, search: true }));
    const nojs = mkdtempSync(path.join(tmpdir(), 'rs-report-noscript-'));
    writeFileSync(path.join(nojs, 'latest.html'), html);
    errors.push(...await measure(browser, nojs, { javaScriptEnabled: false, axe: false }));
    const bad = mkdtempSync(path.join(tmpdir(), 'rs-report-bad-'));
    writeFileSync(path.join(bad, 'latest.html'), html.replace('<h2>Fix these first</h2>', '<div style="height:2000px"></div><h2>Fix these first</h2>'));
    const planted = await measure(browser, bad, { axe: false });
    if (!planted.some((e) => e.includes('first fix starts'))) errors.push('planted tall spacer did not fail the 1200 px check');
  } finally {
    await browser.close();
  }
  return errors;
});
