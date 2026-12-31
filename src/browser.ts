import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { redact } from './redact.js';
import type { Finding, Severity } from './types.js';

export class BrowserMissing extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BrowserMissing';
  }
}

const INSTALL = 'npm install --save-dev playwright @axe-core/playwright lighthouse && npx playwright install chromium';

/** Loads an optional package at run time; tests pass their own loader. */
export type Loader = (specifier: string) => Promise<Record<string, unknown>>;
const dyn: Loader = (specifier) => import(specifier) as Promise<Record<string, unknown>>;

export const VIEWPORTS = [320, 390, 768, 1024, 1440];

type Page = {
  goto: (url: string, opts?: { waitUntil?: 'load' | 'domcontentloaded' | 'networkidle' }) => Promise<unknown>;
  screenshot: (opts: { path: string; fullPage?: boolean }) => Promise<Buffer>;
  setViewportSize: (size: { width: number; height: number }) => Promise<void>;
  evaluate: (script: string) => Promise<unknown>;
  close: () => Promise<void>;
};
type Route = { request: () => { url: () => string }; continue: () => Promise<void>; abort: () => Promise<void> };
type PwContext = { newPage: () => Promise<Page>; close: () => Promise<void>; route: (pattern: string, handler: (route: Route) => Promise<void>) => Promise<void> };
type PwBrowser = { newContext: () => Promise<PwContext>; close: () => Promise<void> };

async function loadPlaywright(load: Loader): Promise<{ chromium: { launch: (opts?: Record<string, unknown>) => Promise<PwBrowser> } }> {
  try {
    return await load('playwright') as { chromium: { launch: (opts?: Record<string, unknown>) => Promise<PwBrowser> } };
  } catch {
    throw new BrowserMissing(`Playwright is not installed. No browser was launched. Install it with: ${INSTALL}`);
  }
}

async function launchBrowser(port: number, load: Loader): Promise<{ browser: PwBrowser; channel: string }> {
  const { chromium } = await loadPlaywright(load);
  const args = [`--remote-debugging-port=${port}`];
  try {
    return { browser: await chromium.launch({ channel: 'msedge', headless: true, args }), channel: 'msedge' };
  } catch {
    try {
      return { browser: await chromium.launch({ headless: true, args }), channel: 'chromium' };
    } catch (e) {
      throw new BrowserMissing(`Playwright is installed but no browser binary launched (${(e as Error).message}). Run: npx playwright install chromium`);
    }
  }
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.wasm': 'application/wasm',
};

/** A port the operating system reports as free right now. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const addr = s.address();
      s.close(() => resolve(typeof addr === 'object' && addr ? addr.port : 0));
    });
  });
}

/** Local static server for the page under test. */
export function serve(dir: string): Promise<{ url: string; close: () => Promise<void> }> {
  const root = path.resolve(dir);
  const server = createServer(async (req, res) => {
    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname);
    } catch {
      res.statusCode = 400;
      res.end();
      return;
    }
    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const abs = path.resolve(root, rel);
    if (abs !== root && !abs.startsWith(root + path.sep)) {
      res.statusCode = 403;
      res.end();
      return;
    }
    // a client-side route has no file of its own: answer with the app shell
    const candidates = path.extname(abs) ? [abs] : [abs, path.join(abs, 'index.html'), path.join(root, 'index.html')];
    for (const file of candidates) {
      try {
        const buf = await readFile(file);
        res.setHeader('content-type', MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream');
        res.end(buf);
        return;
      } catch {
        // try the next candidate
      }
    }
    res.statusCode = 404;
    res.end();
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({ url: `http://127.0.0.1:${port}/`, close: () => new Promise((done) => server.close(() => done())) });
    });
  });
}

function finding(rule: string, category: Finding['category'], title: string, severity: Severity, file: string, excerpt: string): Finding {
  const fingerprint = createHash('sha256').update(`${rule}|${file}|${excerpt}`).digest('hex').slice(0, 12);
  const shown = redact(excerpt).slice(0, 240);
  return {
    id: '',
    rule,
    category,
    title: redact(title),
    severity,
    confidence: 'high',
    status: 'confirmed',
    platform: 'web',
    file,
    line: 1,
    evidence: [{ path: file, line: 1, excerpt: shown }],
    user_impact: 'A rendered-page check reported this. Static source rules cannot see it.',
    recommended_fix: category === 'responsive'
      ? 'Find the element wider than the viewport and let it wrap, shrink or scroll inside its own box.'
      : 'Open the page in a browser and fix the cited element. Re-run with --mode browser.',
    verification: 'Re-run `rachnasutra audit --mode browser`.',
    limitations: category === 'responsive'
      ? 'Measured as page width beyond the viewport at one height. The element causing it is not identified.'
      : 'Line number is the page, not the source line. axe-core owns the rule id.',
    fingerprint,
  };
}

const AXE_SEV: Record<string, Severity> = { critical: 'critical', serious: 'high', moderate: 'medium', minor: 'low' };

export interface BrowserOptions {
  /** A site that is already running. Without it the folder is served locally. */
  url?: string;
  /** Paths on that origin, for example ["/", "/about"]. */
  routes?: string[];
  /** Only save a screenshot: no axe, viewport sweep or Lighthouse. */
  screenshotOnly?: boolean;
  /** Abort every request that leaves this machine. Lighthouse is skipped: it loads the page outside this filter. */
  localOnly?: boolean;
  /** CSS selectors painted flat before the screenshot. The text is cleared. */
  mask?: string[];
  load?: Loader;
}

export interface BrowserRun {
  channel: string;
  screenshot: string;
  findings: Finding[];
  lighthouse: string;
  /** Checks that did not run. They are not findings, and a gate must not pass over them. */
  errors: string[];
  pages: number;
}

/** Resolve routes against the base address and refuse any that leave its origin. */
export function pageUrls(base: string, routes: string[] = ['/']): { url: string; route: string }[] {
  const origin = new URL(base);
  if (origin.protocol !== 'http:' && origin.protocol !== 'https:') throw new Error(`--url must start with http:// or https://, not "${base}".`);
  return routes.map((r) => {
    const url = new URL(r, origin);
    if (url.origin !== origin.origin) throw new Error(`Route "${r}" is not on ${origin.origin}.`);
    return { url: url.href, route: url.pathname };
  });
}

/** Launch a real browser, save a screenshot, then run axe-core, a viewport sweep and Lighthouse. */
export async function runBrowserAudit(root: string, outDir: string, opts: BrowserOptions = {}): Promise<BrowserRun> {
  const load = opts.load ?? dyn;
  if (!opts.url) {
    try {
      await readFile(path.join(root, 'index.html'));
    } catch {
      throw new BrowserMissing(`No index.html in ${root}. Nothing was rendered. Use --url for a running site.`);
    }
  }
  const debugPort = await freePort();
  const { browser, channel } = await launchBrowser(debugPort, load);
  const site = opts.url ? undefined : await serve(root);
  const pages = pageUrls(opts.url ?? site!.url, opts.routes);
  await mkdir(outDir, { recursive: true });
  const screenshot = path.join(outDir, 'screenshot.png');
  const findings: Finding[] = [];
  const errors: string[] = [];
  let lighthouse = 'Lighthouse did not run.';
  try {
    const context = await browser.newContext();
    if (opts.localOnly) await context.route('**/*', (route) => (/^(?:data:|blob:|https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$))/i.test(route.request().url()) ? route.continue() : route.abort()));
    const page = await context.newPage();
    for (const [i, target] of pages.entries()) {
      // without --url or routes the finding keeps pointing at the file that was served
      const file = opts.url || opts.routes ? target.route : 'index.html';
      await page.goto(target.url, { waitUntil: 'load' });
      if (opts.mask?.length) {
        await page.evaluate(`(${JSON.stringify(opts.mask)}).forEach((sel) => { for (const el of document.querySelectorAll(sel)) { el.textContent = ''; el.setAttribute('style', 'background:#111;color:#111'); } })`);
      }
      if (i === 0) await page.screenshot({ path: screenshot, fullPage: true });
      if (opts.screenshotOnly) break;
      try {
        const axeMod = await load('@axe-core/playwright') as { AxeBuilder: new (o: { page: Page }) => { analyze: () => Promise<{ violations: { id: string; impact?: string; help: string; nodes: { html: string }[] }[] }> } };
        const result = await new axeMod.AxeBuilder({ page }).analyze();
        for (const v of result.violations) {
          const excerpt = v.nodes[0]?.html || v.help;
          findings.push(finding(`axe/${v.id}`, 'accessibility', `${v.help} (${v.nodes.length} node${v.nodes.length === 1 ? '' : 's'})`, AXE_SEV[v.impact ?? ''] ?? 'medium', file, excerpt));
        }
      } catch (e) {
        errors.push(`axe did not run on ${target.route}: ${(e as Error).message.split('\n')[0]}`);
      }
      for (const width of VIEWPORTS) {
        await page.setViewportSize({ width, height: 800 });
        const extra = Number(await page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'));
        if (extra > 0) {
          findings.push(finding('browser/overflow', 'responsive', `Page is ${extra}px wider than a ${width}px viewport`, 'medium', file, `horizontal overflow at ${width}px`));
        }
      }
      await page.setViewportSize({ width: 1280, height: 720 });
    }
    if (!opts.screenshotOnly && !opts.localOnly) {
      try {
        const lhMod = await load('lighthouse') as { default: (url: string, flags: Record<string, unknown>) => Promise<{ lhr?: { categories?: Record<string, { score: number | null }> } }> };
        let timer: NodeJS.Timeout | undefined;
        const lh = await Promise.race([
          lhMod.default(pages[0].url, { logLevel: 'error', output: 'json', port: debugPort, onlyCategories: ['performance', 'accessibility'] }),
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 60_000); }),
        ]).finally(() => clearTimeout(timer));
        const perf = lh.lhr?.categories?.performance?.score;
        const a11y = lh.lhr?.categories?.accessibility?.score;
        lighthouse = `Lighthouse performance ${perf == null ? 'n/a' : Math.round(perf * 100)}, accessibility ${a11y == null ? 'n/a' : Math.round(a11y * 100)}. Lab only. Not a field measurement.`;
      } catch {
        lighthouse = 'Lighthouse package is not installed or did not finish.';
      }
    }
    await page.close();
    await context.close();
  } finally {
    await browser.close();
    await site?.close();
  }
  return { channel, screenshot, findings, lighthouse, errors, pages: opts.screenshotOnly ? 1 : pages.length };
}

/** Print one HTML string to a PDF. Needs Playwright. Exit path: BrowserMissing when it is absent. */
export async function htmlToPdf(html: string, dest: string, load: Loader = dyn): Promise<void> {
  const pw = await loadPlaywright(load);
  const browser = await pw.chromium.launch();
  try {
    const context = await browser.newContext();
    const page = await context.newPage() as Page & { setContent: (html: string, opts?: { waitUntil?: 'load' }) => Promise<void>; pdf: (opts: { path: string }) => Promise<Buffer> };
    await page.setContent(html, { waitUntil: 'load' });
    await mkdir(path.dirname(dest), { recursive: true });
    await page.pdf({ path: dest });
    await page.close();
    await context.close();
  } finally {
    await browser.close();
  }
}

export async function saveScreenshot(root: string, dest: string, opts: BrowserOptions = {}): Promise<{ channel: string; file: string }> {
  const run = await runBrowserAudit(root, path.dirname(dest), { ...opts, screenshotOnly: true });
  await mkdir(path.dirname(dest), { recursive: true });
  const buf = await readFile(run.screenshot);
  await writeFile(dest, buf);
  return { channel: run.channel, file: dest };
}

/** Bind 127.0.0.1 only. Pass a string, or `{ html }` so a later audit can replace the page without a reload. */
export function startLocalReport(html: string | { html: string }): Promise<{ port: number; close: () => Promise<void> }> {
  const current = (): string => (typeof html === 'string' ? html : html.html);
  const server = createServer((req, res) => {
    const urlPath = req.url?.split('?')[0];
    if (urlPath !== '/' && urlPath !== '/index.html') {
      res.statusCode = 404;
      res.end('not found');
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(current());
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        port,
        close: () => new Promise((done, fail) => server.close((err) => (err ? fail(err) : done()))),
      });
    });
  });
}

export interface FocusStop {
  tag: string;
  text: string;
  w: number;
  h: number;
}

export interface BrowserV2Result {
  channel: string;
  focus: FocusStop[];
  /** True when Tab stays on the same element three times in a row. */
  trap: boolean;
  /** 640px is the 200% reflow width of a 1280px page. 320px is the 400% width. */
  reflow: { label: string; width: number; overflow: boolean }[];
  media: { reducedMotion: boolean; forcedColors: boolean; dark: boolean };
  smallTargets: FocusStop[];
  crop: string | null;
}

type RichPage = Omit<Page, 'screenshot'> & {
  keyboard: { press: (key: string) => Promise<void> };
  emulateMedia: (opts: { reducedMotion?: 'reduce' | 'no-preference'; colorScheme?: 'dark' | 'light'; forcedColors?: 'active' | 'none' }) => Promise<void>;
  screenshot: (opts: { path?: string; fullPage?: boolean; clip?: { x: number; y: number; width: number; height: number } }) => Promise<Buffer>;
};

/** Keyboard order, zoom reflow, media emulation, target size, one crop. Needs Playwright. */
export async function runBrowserV2(root: string, outDir: string): Promise<BrowserV2Result> {
  const debugPort = await freePort();
  const { browser, channel } = await launchBrowser(debugPort, dyn);
  const site = await serve(root);
  await mkdir(outDir, { recursive: true });
  try {
    const context = await browser.newContext();
    const page = await context.newPage() as RichPage;
    await page.goto(site.url, { waitUntil: 'load' });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark', forcedColors: 'active' });
    const media = await page.evaluate(`({
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      forcedColors: matchMedia('(forced-colors: active)').matches,
      dark: matchMedia('(prefers-color-scheme: dark)').matches
    })`) as BrowserV2Result['media'];
    await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light', forcedColors: 'none' });
    const focus: FocusStop[] = [];
    let trap = false;
    let last = '';
    let repeat = 0;
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(`(() => {
        const el = document.activeElement;
        if (!el || el === document.body || el === document.documentElement) return null;
        const r = el.getBoundingClientRect();
        return { tag: el.tagName.toLowerCase(), text: (el.innerText || el.getAttribute('aria-label') || '').slice(0, 80), w: Math.round(r.width), h: Math.round(r.height), key: el.tagName + '|' + (el.id || '') + '|' + (el.getAttribute('href') || '') };
      })()`) as (FocusStop & { key: string }) | null;
      if (!stop) break;
      if (stop.key === last) {
        repeat++;
        if (repeat >= 2) trap = true;
      } else {
        last = stop.key;
        repeat = 0;
      }
      if (focus.some((f) => `${f.tag}|${f.text}` === `${stop.tag}|${stop.text}`) && i > focus.length) break;
      focus.push({ tag: stop.tag, text: stop.text, w: stop.w, h: stop.h });
    }
    const reflow: BrowserV2Result['reflow'] = [];
    for (const [label, width] of [['200%', 640], ['400%', 320]] as const) {
      await page.setViewportSize({ width, height: 800 });
      const extra = Number(await page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'));
      reflow.push({ label, width, overflow: extra > 1 });
    }
    const smallTargets = focus.filter((f) => f.w > 0 && f.h > 0 && (f.w < 24 || f.h < 24));
    let crop: string | null = null;
    const target = focus.find((f) => f.w > 0 && f.h > 0);
    if (target) {
      const box = await page.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(target.tag)});
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.max(1, r.width), height: Math.max(1, r.height) };
      })()`) as { x: number; y: number; width: number; height: number } | null;
      if (box) {
        crop = path.join(outDir, 'crop.png');
        await page.screenshot({ path: crop, clip: box });
      }
    }
    await page.close();
    await context.close();
    return { channel, focus, trap, reflow, media, smallTargets, crop };
  } finally {
    await browser.close();
    await site.close();
  }
}
