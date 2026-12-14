// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

// Compare the planted corpus with RachnaSutra, and, with --live, with axe-core, Lighthouse and Pa11y.
// --live stays on 127.0.0.1. It does not fetch the sample pages.
// axe-core and jsdom: node_modules, or BENCH_MODULES.
// Pa11y: BENCH_MODULES. Lighthouse: this repo's devDependency. Chrome: CHROME_PATH or a known browser path.
// --write updates benchmarks/results/corpus.json and corpus.md.

import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';
import { judgeCheck, renderBenchmark } from '../dist/benchmark.js';

const root = path.resolve(import.meta.dirname, '..');
const corpusDir = path.join(root, 'fixtures', 'benchmark-corpus');
const manifest = JSON.parse(readFileSync(path.join(corpusDir, 'corpus.json'), 'utf8'));
const live = process.argv.includes('--live');
const write = process.argv.includes('--write');

function loadModule(name) {
  const bases = [process.env.BENCH_MODULES, root].filter(Boolean);
  const errors = [];
  for (const base of bases) {
    try {
      return createRequire(path.join(base, 'package.json'))(name);
    } catch (e) {
      errors.push((e).message);
    }
  }
  throw new Error(`${name} is not installed. ${errors[0] ?? ''}`);
}

function chromePath() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium',
  ];
  return candidates.find((file) => existsSync(file));
}

async function axeOn(html, ids) {
  const axe = loadModule('axe-core');
  const { JSDOM, VirtualConsole } = loadModule('jsdom');
  const virtualConsole = new VirtualConsole();
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole });
  dom.window.eval(axe.source);
  const result = await dom.window.axe.run(dom.window.document, { runOnly: { type: 'rule', values: ids }, resultTypes: ['violations'] });
  dom.window.close();
  return { version: String(axe.version), ids: result.violations.map((row) => row.id) };
}

function listen(dir) {
  const server = createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url ?? '/', 'http://127.0.0.1').pathname).replace(/^\/+/, '');
    const file = path.resolve(dir, name);
    const rootResolved = path.resolve(dir);
    if (file !== rootResolved && !file.startsWith(rootResolved + path.sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    try {
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function lighthouseOn(url, browserPath) {
  const lighthouse = (await import('lighthouse')).default;
  const { launch } = await import('chrome-launcher');
  const chrome = await launch({ chromePath: browserPath, chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
  try {
    const result = await lighthouse(url, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['accessibility'] });
    const audits = result?.lhr?.audits ?? {};
    const ids = Object.entries(audits).filter(([, audit]) => audit.score === 0).map(([id]) => id);
    return { version: String(result?.lhr?.lighthouseVersion ?? ''), ids };
  } finally {
    await chrome.kill();
  }
}

async function pa11yOn(url, browserPath) {
  const pa11y = loadModule('pa11y');
  const result = await pa11y(url, {
    runners: ['htmlcs'],
    timeout: 60000,
    chromeLaunchConfig: { executablePath: browserPath, args: ['--no-sandbox', '--disable-gpu'] },
  });
  const version = String(loadModule('pa11y/package.json').version ?? 'pa11y');
  return { version, ids: result.issues.map((issue) => String(issue.code)) };
}

const audit = await runAudit(corpusDir);
const oursByFile = new Map();
for (const finding of audit.findings) {
  const rel = String(finding.file).split('\\').join('/');
  const list = oursByFile.get(rel) ?? [];
  list.push(finding.rule);
  oursByFile.set(rel, list);
}

const tools = {
  ours: { ran: true, version: audit.tool.version },
  axe: { ran: false, error: live ? undefined : 'pass --live to run axe-core' },
  lighthouse: { ran: false, error: live ? undefined : 'pass --live to run Lighthouse' },
  pa11y: { ran: false, error: live ? undefined : 'pass --live to run Pa11y' },
};

const axeIds = new Map();
const lighthouseIds = new Map();
const pa11yIds = new Map();

if (live) {
  try {
    let version = '';
    for (const page of manifest.pages) {
      const html = readFileSync(path.join(corpusDir, page.file), 'utf8');
      const hit = await axeOn(html, page.checks.map((check) => check.axe));
      version = hit.version;
      axeIds.set(page.file, hit.ids);
    }
    tools.axe = { ran: true, version };
  } catch (e) {
    tools.axe = { ran: false, error: (e).message };
  }

  const browserPath = chromePath();
  if (!browserPath) {
    const reason = 'Chrome or Edge was not found. Set CHROME_PATH.';
    tools.lighthouse = { ran: false, error: reason };
    tools.pa11y = { ran: false, error: reason };
  } else {
    const server = await listen(corpusDir);
    const port = server.address().port;
    try {
      let lhVersion = '';
      let pa11yVersion = '';
      for (const page of manifest.pages) {
        const url = `http://127.0.0.1:${port}/${page.file}`;
        try {
          const hit = await lighthouseOn(url, browserPath);
          lhVersion = hit.version;
          lighthouseIds.set(page.file, hit.ids);
        } catch (e) {
          tools.lighthouse = { ran: false, error: (e).message };
        }
        try {
          const hit = await pa11yOn(url, browserPath);
          pa11yVersion = hit.version;
          pa11yIds.set(page.file, hit.ids);
        } catch (e) {
          tools.pa11y = { ran: false, error: (e).message };
        }
      }
      if (lighthouseIds.size === manifest.pages.length) tools.lighthouse = { ran: true, version: lhVersion };
      if (pa11yIds.size === manifest.pages.length) tools.pa11y = { ran: true, version: pa11yVersion };
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  }
}

const pages = manifest.pages.map((page) => ({
  file: page.file,
  oursRules: [...new Set(oursByFile.get(page.file) ?? [])].sort(),
  axeIds: axeIds.has(page.file) ? axeIds.get(page.file) : null,
  lighthouseIds: lighthouseIds.has(page.file) ? lighthouseIds.get(page.file) : null,
  pa11yCodes: pa11yIds.has(page.file) ? pa11yIds.get(page.file) : null,
  checks: page.checks.map((check) => judgeCheck(
    check,
    oursByFile.get(page.file) ?? [],
    axeIds.has(page.file) ? axeIds.get(page.file) : null,
    lighthouseIds.has(page.file) ? lighthouseIds.get(page.file) : null,
    pa11yIds.has(page.file) ? pa11yIds.get(page.file) : null,
  )),
}));

const report = { generatedAt: new Date().toISOString(), pages, tools };
const markdown = renderBenchmark(report);
process.stdout.write(`${markdown}\n`);
if (write) {
  const dir = path.join(root, 'benchmarks', 'results');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'corpus.json'), `${JSON.stringify(report, null, 2)}\n`);
  writeFileSync(path.join(dir, 'corpus.md'), markdown);
  process.stderr.write(`Wrote benchmarks/results/corpus.json and corpus.md\n`);
}
if (live && (!tools.axe.ran || !tools.lighthouse.ran || !tools.pa11y.ran)) process.exitCode = 1;
