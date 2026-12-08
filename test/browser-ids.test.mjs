// Stable finding ids, one version, and browser mode driven by a stand-in browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { runAudit } from '../dist/audit.js';
import { VIEWPORTS, pageUrls, runBrowserAudit, saveScreenshot, serve } from '../dist/browser.js';
import { renderSarif } from '../dist/report.js';
import { compareToReport, validateReport } from '../dist/verify.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const tmp = (n) => mkdtemp(path.join(tmpdir(), `rachnasutra-${n}-`));
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });

test('ids come from fingerprints, stay stable and number identical findings', async () => {
  const r = await tmp('ids');
  await writeFile(path.join(r, 'App.jsx'), '<img src="a.png">\n<img src="a.png">\n<img src="b.png">\n');
  const first = await runAudit(r);
  const pick = (res) => res.findings.filter((f) => f.rule === 'RS-A11Y-001').map((f) => f.id);
  const [x, y, z] = pick(first);
  assert.equal(y, `${x}-2`);
  assert.notEqual(z, x);
  assert.equal(new Set(first.findings.map((f) => f.id)).size, first.findings.length);
  await writeFile(path.join(r, 'App.jsx'), '<p>moved down</p>\n<img src="b.png">\n');
  assert.deepEqual(pick(await runAudit(r)), [z], 'an untouched finding keeps its id');
  assert.equal(first.schemaVersion, '1.1.0');
  assert.deepEqual(validateReport(first), []);
});

test('verify counts identical findings: three, fix two, two resolved and one remaining', async () => {
  const r = await tmp('multi');
  await writeFile(path.join(r, 'App.jsx'), '<img src="a.png">\n'.repeat(3));
  const report = path.join(await tmp('base'), 'base.json');
  await writeFile(report, JSON.stringify(await runAudit(r)));
  await writeFile(path.join(r, 'App.jsx'), '<img src="a.png">\n');
  const { comparison } = await compareToReport(report, r);
  const alt = (list) => list.filter((f) => f.rule === 'RS-A11Y-001').length;
  assert.deepEqual([alt(comparison.resolved), alt(comparison.remaining), alt(comparison.introduced)], [2, 1, 0]);
});

test('a report saved by an earlier release still verifies', async () => {
  const r = await tmp('old');
  await writeFile(path.join(r, 'a.html'), '<img src="a.png">\n');
  const old = await runAudit(r);
  old.schemaVersion = '1.0.0';
  old.findings.forEach((f, i) => { f.id = `RS-${String(i + 1).padStart(4, '0')}`; });
  const file = path.join(r, 'old.json');
  await writeFile(file, JSON.stringify(old));
  const { errors, comparison } = await compareToReport(file, r);
  assert.deepEqual(errors, []);
  assert.equal(comparison.introduced.length + comparison.resolved.length, 0);
});

test('CLI, report and SARIF state the package version', async () => {
  const version = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8')).version;
  const res = await runAudit(path.join(REPO, 'fixtures', 'good-ui'));
  const versionOut = (env = {}) => spawnSync(process.execPath, [CLI, '--version'], { encoding: 'utf8', env: { ...process.env, ...env } }).stdout;
  assert.equal(versionOut().trim(), `RachnaSutra AI ${version}`);
  assert.equal(versionOut({ NO_COLOR: '1' }).trim(), `RachnaSutra AI ${version}`);
  assert.doesNotMatch(versionOut({ NO_COLOR: '1' }), /\u001b/);
  assert.equal(res.tool.version, version);
  assert.equal(renderSarif(res).runs[0].tool.driver.version, version);
});

test('the package asks for Node 22, ships no missing folder and evaluates no code strings', async () => {
  const pkg = JSON.parse(readFileSync(path.join(REPO, 'package.json'), 'utf8'));
  assert.equal(pkg.engines.node, '>=22');
  assert.ok(!pkg.files.includes('templates') && pkg.files.includes('sbom.cdx.json'));
  assert.doesNotMatch(await readFile(path.join(REPO, 'dist', 'browser.js'), 'utf8'), /new Function/);
});

test('local server: module scripts, SVG images and client-side routes', async () => {
  const r = await tmp('spa');
  await writeFile(path.join(r, 'index.html'), '<div id="app"></div><script type="module" src="app.mjs"></script><img src="logo.svg" alt="">');
  await writeFile(path.join(r, 'app.mjs'), 'export default 1;\n');
  await writeFile(path.join(r, 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  const site = await serve(r);
  try {
    const type = async (p) => (await fetch(`${site.url}${p}`)).headers.get('content-type');
    assert.match(await type('app.mjs'), /^text\/javascript/);
    assert.equal(await type('logo.svg'), 'image/svg+xml');
    const route = await fetch(`${site.url}settings/profile`);
    assert.equal(route.status, 200);
    assert.match(await route.text(), /id="app"/);
    assert.equal((await fetch(`${site.url}missing.js`)).status, 404, 'a missing file is not the app shell');
  } finally {
    await site.close();
  }
});

/** A stand-in for Playwright, axe and Lighthouse that records what was asked of it. */
function fakeBrowser({ axe = 'ok', overflowBelow = 0 } = {}) {
  const seen = { visited: [], widths: [], lighthouse: 0 };
  let width = 1280;
  const page = {
    goto: async (url) => { seen.visited.push(url); },
    screenshot: async ({ path: file }) => { await writeFile(file, 'png'); return Buffer.from('png'); },
    setViewportSize: async (size) => { width = size.width; seen.widths.push(size.width); },
    evaluate: async () => (width < overflowBelow ? 24 : 0),
    close: async () => {},
  };
  const browser = { newContext: async () => ({ newPage: async () => page, close: async () => {} }), close: async () => {} };
  const load = async (name) => {
    if (name === 'playwright') return { chromium: { launch: async () => browser } };
    if (name === 'lighthouse') return { default: async () => { seen.lighthouse++; return { lhr: { categories: {} } }; } };
    if (axe === 'broken') throw new Error('axe exploded');
    return { AxeBuilder: class { async analyze() { return { violations: [{ id: 'image-alt', impact: 'critical', help: 'Images need alt', nodes: [{ html: '<img>' }] }] }; } } };
  };
  return { seen, load };
}

test('browser mode visits every route at five widths and reports overflow', async () => {
  const out = await tmp('shots');
  const { seen, load } = fakeBrowser({ overflowBelow: 400 });
  const run = await runBrowserAudit('.', out, { url: 'http://localhost:3000', routes: ['/', '/about'], load });
  assert.deepEqual(seen.visited, ['http://localhost:3000/', 'http://localhost:3000/about']);
  assert.deepEqual(seen.widths.filter((w) => w !== 1280), [...VIEWPORTS, ...VIEWPORTS]);
  assert.deepEqual(VIEWPORTS, [320, 390, 768, 1024, 1440]);
  const overflow = run.findings.filter((f) => f.rule === 'browser/overflow');
  assert.deepEqual(overflow.map((f) => `${f.file} ${f.title}`), ['/', '/about'].flatMap((p) => [320, 390].map((w) => `${p} Page is 24px wider than a ${w}px viewport`)));
  assert.equal(run.findings.filter((f) => f.rule === 'axe/image-alt').length, 2);
  assert.equal(seen.lighthouse, 1);
  assert.equal(run.pages, 2);
});

test('an axe failure is a tool error, not a finding, and a screenshot runs nothing else', async () => {
  const out = await tmp('axe');
  const broken = fakeBrowser({ axe: 'broken' });
  const run = await runBrowserAudit('.', out, { url: 'http://localhost:3000', load: broken.load });
  assert.deepEqual(run.findings, []);
  assert.match(run.errors[0], /axe did not run on \/: axe exploded/);
  const shot = fakeBrowser();
  await saveScreenshot('.', path.join(out, 'baseline.png'), { url: 'http://localhost:3000', load: shot.load });
  assert.equal(shot.seen.lighthouse, 0);
  assert.deepEqual(shot.seen.widths, []);
});

test('routes stay on one origin and bad addresses are usage errors', () => {
  assert.throws(() => pageUrls('http://localhost:3000', ['https://example.com/x']), /not on/);
  assert.throws(() => pageUrls('file:///etc/passwd'), /http/);
  const good = path.join(REPO, 'fixtures', 'good-ui');
  assert.equal(cli('audit', good, '--mode', 'browser', '--url', 'ftp://x').status, 2);
  assert.equal(cli('audit', good, '--url', 'http://localhost:1').status, 2, '--url without browser mode');
  assert.match(cli('audit', '--help').stdout, /--routes/);
});
