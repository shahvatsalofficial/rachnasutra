import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { runAudit } from '../dist/audit.js';
import { PARTIAL_NOTICE, RULE_SET, renderHtml, renderMarkdown, renderSarif } from '../dist/report.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const BROKEN = path.join(REPO, 'fixtures', 'intentionally-broken-ui');

// preloaded into the CLI: any attempt to reach the network is recorded and fails the process
const GUARD = `
import net from 'node:net';
import dns from 'node:dns';
const stop = (what) => () => { process.stderr.write('NETWORK ' + what + '\\n'); process.exit(97); };
net.Socket.prototype.connect = stop('connect');
dns.lookup = stop('lookup');
dns.promises.lookup = stop('lookup');
globalThis.fetch = stop('fetch');
`;

test('no command in static mode reaches the network', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'rachnasutra-offline-'));
  const guard = path.join(dir, 'guard.mjs');
  await writeFile(guard, GUARD);
  const run = (args, script = CLI) => spawnSync(process.execPath, ['--import', pathToFileURL(guard).href, script, ...args], { encoding: 'utf8', cwd: dir });
  const probe = path.join(dir, 'probe.mjs');
  await writeFile(probe, "await fetch('http://127.0.0.1:9/');\n");
  assert.equal(run([], probe).status, 97, 'the guard itself works');
  const report = path.join(dir, 'rachnasutra-reports', 'latest.json');
  for (const args of [['audit', BROKEN], ['accessibility', BROKEN], ['ci', BROKEN], ['export', BROKEN], ['design-system', 'inspect', BROKEN], ['baseline', BROKEN, '--dry-run'], ['plan-fixes', '--report', report], ['verify', '--report', report, BROKEN], ['history', path.dirname(report)], ['fix', BROKEN], ['init', BROKEN], ['doctor', BROKEN], ['skills', 'install', '--host', 'claude', '--dry-run'], ['verify']]) {
    const out = run(args);
    assert.notEqual(out.status, 97, `${args.join(' ')}: ${out.stderr}`);
    assert.notEqual(out.status, 5, `${args.join(' ')}: ${out.stderr}`);
  }
});

test('only browser mode imports a network module', async () => {
  for (const name of await readdir(path.join(REPO, 'dist'))) {
    if (!name.endsWith('.js') || name === 'browser.js') continue;
    const code = await readFile(path.join(REPO, 'dist', name), 'utf8');
    assert.doesNotMatch(code, /from ['"](?:node:)?(?:http2?|https|net|tls|dns|dgram)['"]|\bfetch\(/, name);
  }
});

// something the browser loads by itself; ordinary links and canonical addresses are not loaded
const REMOTE = /<(?:script|img|iframe|source|video|audio|embed)\b[^<>]*\ssrc(?:set)?\s*=\s*["']?(?:https?:)?\/\/|<link\b(?![^<>]*rel=["']canonical)[^<>]*\shref\s*=\s*["']?(?:https?:)?\/\/|@import[^;]{0,200}\/\/|url\(\s*["']?(?:https?:)?\/\//i;

test('reports and the documentation HTML load nothing from another server until consent', async () => {
  assert.match('<img src="https://x.example/a.png">', REMOTE);
  assert.doesNotMatch(renderHtml(await runAudit(path.join(REPO, 'fixtures', 'good-ui'))), REMOTE);
  const site = path.join(REPO, 'documents', 'rachnasutra', 'html');
  for (const name of await readdir(site)) {
    if (!name.endsWith('.html')) continue;
    // code samples are escaped, so only real markup can match
    // Google scripts are injected by docs-script.js after Accept, not as static tags
    assert.doesNotMatch(await readFile(path.join(site, name), 'utf8'), REMOTE, name);
  }
  const script = await readFile(path.join(REPO, 'scripts', 'docs-script.js'), 'utf8');
  assert.match(script, /GTM-5B9T9DKQ/);
  assert.match(script, /G-NCE7N2K8JZ/);
  assert.match(script, /rs-analytics/);
  assert.match(script, /consent-accept/);
  assert.match(await readFile(path.join(REPO, 'PRIVACY.md'), 'utf8'), /GTM-5B9T9DKQ/);
});

test('every audit report states its limits, version, rule set and date', async () => {
  const res = await runAudit(BROKEN);
  for (const text of [renderMarkdown(res), renderHtml(res)]) {
    for (const part of [PARTIAL_NOTICE, res.tool.version, RULE_SET, res.generatedAt, 'Not checked: browser runtime']) assert.ok(text.includes(part), part);
  }
  assert.equal(renderSarif(res).runs[0].properties.notice, PARTIAL_NOTICE);
  assert.ok(spawnSync(process.execPath, [CLI, 'audit', BROKEN, '--no-report'], { encoding: 'utf8' }).stdout.includes(PARTIAL_NOTICE));
});

test('no document claims that a product is compliant', async () => {
  const files = ['README.md', 'README.gu.md', 'llms.txt', 'PRIVACY.md', ...(await readdir(path.join(REPO, 'documents', 'rachnasutra'))).filter((n) => n.endsWith('.md')).map((n) => `documents/rachnasutra/${n}`)];
  for (const name of files) {
    for (const line of (await readFile(path.join(REPO, name), 'utf8')).split('\n')) {
      if (!/\b(?:ADA|WCAG|Section 508|EN 301 549)[- ](?:\d\.\d )?(?:AA )?compliant\b/i.test(line)) continue;
      // a question or a denial is not a claim
      assert.match(line, /\?|\bno\b|\bnot\b|never/i, `${name}: ${line}`);
    }
  }
});
