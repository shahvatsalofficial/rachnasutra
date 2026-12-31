// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Browser checks on 127.0.0.1 only: browser mode on the broken fixture, then the
// docs site at 390 and 1440 px for DOM, geometry, axe and links.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { BrowserMissing, runBrowserAudit, serve } from '../dist/browser.js';
import { HTML, at, flag, list, main, read, rootArg, unesc } from './lib/check.mjs';
import { MENU, THEMES } from './site.mjs';

export const PAGES = [...MENU.map(([, p]) => p), '00-overview.html', '11-deployment-and-ci.html', '33-gaps-and-flows.html'];
export const WIDTHS = [390, 1440];
export const LAYOUT_WIDTHS = [320, 390, 768, 1440];
export const GUTTER = 16;

/** Judge home gutter and page overflow. Pure, so a planted-bad result can be tested. */
export function judgeGutter(label, r) {
  const errors = [];
  for (const t of r.tight ?? []) errors.push(`${label}: ${t}`);
  if ((r.overflow ?? 0) > 1) errors.push(`${label}: ${r.overflow}px wider than the viewport`);
  return errors;
}

/** Visible headings, paragraphs and buttons closer than 16 px to either edge. Full-width bands are not measured. */
export function measureHome(doc = document) {
  const vw = doc.documentElement.clientWidth;
  const tight = [];
  for (const el of doc.querySelectorAll('h1, h2, h3, h4, p, button, a.btn')) {
    if (el.closest('[data-bleed]') && el.hasAttribute('data-bleed')) continue;
    const style = doc.defaultView.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') continue;
    const box = el.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) continue;
    const left = Math.round(box.left);
    const right = Math.round(vw - box.right);
    if (left < 16 || right < 16) {
      const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
      tight.push(`${el.tagName.toLowerCase()} "${text}" is ${left}px from the left and ${right}px from the right`);
    }
  }
  return { tight, overflow: doc.documentElement.scrollWidth - vw };
}

/** Judge one rendered page. Pure, so a planted-bad result can be tested. */
export function judgePage(label, r) {
  const errors = [];
  if (r.h1 !== 1) errors.push(`${label}: ${r.h1} h1 elements`);
  if (!r.main) errors.push(`${label}: no main content`);
  if (r.overflow > 1) errors.push(`${label}: ${r.overflow}px wider than the viewport`);
  if (r.brokenImages) errors.push(`${label}: ${r.brokenImages} broken image(s)`);
  if (r.wideDiagrams) errors.push(`${label}: ${r.wideDiagrams} diagram(s) wider than the viewport`);
  for (const v of r.violations) errors.push(`${label}: axe ${v}`);
  return errors;
}

/** Judge the site menu as a visitor reaches it from home. */
export function judgeMenu(label, r) {
  const errors = [];
  if (r.taps > 2) errors.push(`${label}: menu needs ${r.taps} taps`);
  if (r.shown !== MENU.length) errors.push(`${label}: ${r.shown} of ${MENU.length} menu entries shown`);
  if (r.clipped) errors.push(`${label}: ${r.clipped} menu entries off screen`);
  if (r.overlap) errors.push(`${label}: menu overlaps the theme picker`);
  return errors;
}

/** Judge one theme choice. */
export function judgeTheme(label, choice, scheme, r) {
  const want = choice === 'auto' ? scheme : choice;
  const errors = [];
  if (r.choice !== choice || r.theme !== want) errors.push(`${label}: ${choice} gave ${r.choice}/${r.theme}`);
  if (r.stored !== (choice === 'auto' ? null : choice)) errors.push(`${label}: ${choice} stored ${r.stored}`);
  if (r.overflow > 1) errors.push(`${label}: ${choice} is ${r.overflow}px wider than the viewport`);
  for (const v of r.violations) errors.push(`${label}: ${choice} axe ${v}`);
  return errors;
}

/** Local links in the built site that point at nothing. */
export function brokenLinks(dir = HTML) {
  const errors = [];
  for (const f of list(dir).filter((x) => x.endsWith('.html') && !x.includes('/samples/'))) {
    const html = read(f);
    for (const [, href] of html.matchAll(/(?:href|src)="([^"#?]+)(?:[#?][^"]*)?"/g)) {
      const h = unesc(href);
      if (/^(https?:|mailto:|data:|\/\/)/.test(h)) continue;
      const target = path.posix.join(path.posix.dirname(f), decodeURI(h));
      if (!existsSync(at(target))) errors.push(`${f}: broken link ${h}`);
    }
  }
  return errors;
}

async function launch(chromium) {
  for (const channel of ['msedge', 'chrome', undefined]) {
    try { return await chromium.launch({ channel, headless: true }); } catch { /* next */ }
  }
  console.log('browser start-up failed; one retry recorded');
  return chromium.launch({ headless: true });
}

async function layoutErrors(browser, htmlDir, shots) {
  const errors = [];
  const site = await serve(htmlDir);
  try {
    for (const width of LAYOUT_WIDTHS) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: 'light' });
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { errors.push(`external request ${r.request().url()}`); return r.abort(); });
      const page = await context.newPage();
      for (const name of PAGES) {
        await page.goto(new URL(name, site.url).href, { waitUntil: 'load' });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (name === 'index.html') {
          const home = await page.evaluate(measureHome);
          errors.push(...judgeGutter(`${name}@${width}`, home));
        } else if (overflow > 1) {
          errors.push(`${name}@${width}: ${overflow}px wider than the viewport`);
        }
      }
      if (shots) await page.screenshot({ path: path.join(shots, `layout-${width}.png`) });
      await context.close();
    }
  } finally {
    await site.close();
  }
  return errors;
}

async function plantedLayout(browser) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-layout-'));
  try {
    cpSync(at(HTML, rootArg()), dir, { recursive: true });
    const css = path.join(dir, 'docs.css');
    writeFileSync(css, `${readFileSync(css, 'utf8')}\n.wrap,.hero,.home-main{padding-left:0!important;padding-right:0!important}\n`);
    const errors = await layoutErrors(browser, dir);
    return errors.length ? [] : ['planted zero padding did not fail the home gutter check'];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main(import.meta.url, 'check-browser', async () => {
  const layoutOnly = flag('--layout-only') === true;
  const htmlDir = at(HTML, rootArg());
  const shots = process.env.SHOTS || at('tmp/shots');
  mkdirSync(shots, { recursive: true });
  const errors = layoutOnly ? [] : brokenLinks();
  const { chromium } = await import('playwright');
  const browser = await launch(chromium);
  if (layoutOnly) {
    try {
      errors.push(...await layoutErrors(browser, htmlDir, shots));
      errors.push(...await plantedLayout(browser));
    } finally {
      await browser.close();
    }
    return errors;
  }
  // Lighthouse is left to the scheduled browser workflow.
  const load = (s) => (s === 'lighthouse' ? Promise.reject(new Error('skipped on pull requests')) : import(s));
  let run;
  try { run = await runBrowserAudit(at('fixtures/intentionally-broken-ui'), path.join(shots, 'fixture'), { load }); } catch (e) {
    if (!(e instanceof BrowserMissing)) throw e;
    console.log('browser start-up failed; one retry recorded');
    run = await runBrowserAudit(at('fixtures/intentionally-broken-ui'), path.join(shots, 'fixture'), { load });
  }
  errors.push(...run.errors.map((e) => `NOT_RUN ${e}`));
  if (!run.findings.some((f) => f.rule.startsWith('axe/'))) errors.push('broken fixture produced no axe findings');
  if (!statSync(run.screenshot).size) errors.push('fixture screenshot is empty');

  const { AxeBuilder } = await import('@axe-core/playwright');
  const site = await serve(htmlDir);
  try {
    for (const width of WIDTHS) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: 'light' });
      await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => { errors.push(`external request ${r.request().url()}`); return r.abort(); });
      const page = await context.newPage();
      page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
      for (const name of PAGES) {
        await page.goto(new URL(name, site.url).href, { waitUntil: 'load' });
        const r = await page.evaluate(() => ({
          h1: document.querySelectorAll('h1').length,
          main: Boolean(document.querySelector('main')),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          brokenImages: [...document.images].filter((i) => i.complete && i.currentSrc && i.naturalWidth === 0).length,
          wideDiagrams: [...document.querySelectorAll('img[src*="diagrams/"]')].filter((i) => i.getBoundingClientRect().right > document.documentElement.clientWidth + 1).length,
        }));
        if (name === '03-architecture.html') {
          for (const theme of ['light', 'dark']) {
            const shown = await page.evaluate(async (t) => {
              document.documentElement.setAttribute('data-theme', t);
              const imgs = [...document.querySelectorAll(`img.t-${t}[src*="diagrams/arch-"]`)];
              await Promise.all(imgs.map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); }));
              return imgs.filter((i) => i.offsetWidth > 0 && i.naturalWidth > 0).length;
            }, theme);
            if (shown !== 3) errors.push(`${name}@${width}: ${shown} of 3 architecture diagrams shown in ${theme}`);
          }
          await page.evaluate(() => { document.getElementById('theme').value = 'light'; document.getElementById('theme').dispatchEvent(new Event('change')); window.scrollTo(0, 0); });
          // the theme switch fades button colours; axe must not read them half way
          await page.evaluate(() => Promise.all(document.getAnimations().map((x) => x.finished.catch(() => {}))));
        }
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        r.violations = axe.violations.map((v) => `${v.id} (${v.nodes[0]?.target.join(' ')})`);
        errors.push(...judgePage(`${name}@${width}`, r));
        await page.screenshot({ path: path.join(shots, `${name.replace('.html', '')}-${width}.png`) });
      }
      await page.goto(new URL('index.html', site.url).href, { waitUntil: 'load' });
      const toggle = page.locator('.nav-btn');
      let taps = 1;
      if (await toggle.isVisible()) { await toggle.click(); taps++; }
      const menu = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const links = [...document.querySelectorAll('#topnav a')].map((a) => a.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
        const t = document.getElementById('theme').getBoundingClientRect();
        return {
          shown: links.length,
          clipped: links.filter((b) => b.left < -1 || b.right > vw + 1).length,
          overlap: links.some((b) => b.left < t.right && b.right > t.left && b.top < t.bottom && b.bottom > t.top),
        };
      });
      errors.push(...judgeMenu(`index.html@${width}`, { taps, ...menu }));
      await page.screenshot({ path: path.join(shots, `menu-${width}.png`) });
      await page.locator('#topnav a', { hasText: 'Changelog' }).click();
      await page.waitForURL(/34-changelog\.html$/);

      const name = 'index.html';
      {
        for (const [choice, scheme] of [...THEMES.map((t) => [t, 'light']), ['auto', 'dark']]) {
          await page.emulateMedia({ colorScheme: scheme });
          await page.selectOption('#theme', choice);
          await page.reload({ waitUntil: 'load' });
          const r = await page.evaluate(() => ({
            choice: document.documentElement.getAttribute('data-theme-choice'),
            theme: document.documentElement.getAttribute('data-theme'),
            stored: localStorage.getItem('rs-theme'),
            overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          }));
          const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
          r.violations = axe.violations.map((v) => `${v.id} (${v.nodes[0]?.target.join(' ')})`);
          errors.push(...judgeTheme(`${name}@${width}`, choice, scheme, r));
          await page.screenshot({ path: path.join(shots, `${name.replace('.html', '')}-${choice}-${scheme}-${width}.png`) });
        }
        await page.emulateMedia({ colorScheme: 'light' });
      }
      await context.close();
    }
  } finally {
    await browser.close();
    await site.close();
  }
  return errors;
});
