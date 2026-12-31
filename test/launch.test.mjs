// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { check, lintPost } from '../scripts/check-launch.mjs';
import { launchFacts } from '../scripts/build-launch.mjs';
import { fetchCounts, writeSnapshot } from '../scripts/growth-refresh.mjs';
import { refreshConfig, openRefreshPr } from '../scripts/refresh-pr.mjs';
import { refreshTrending } from '../scripts/trending-refresh.mjs';
import { at, node, read, readJson, write } from '../scripts/lib/check.mjs';
import { CHECKS } from '../scripts/run-checks.mjs';
import { mkdtempSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

test('launch check passes clean', () => {
  assert.ok(CHECKS.includes('check:launch'));
  assert.deepEqual(check().filter((e) => !e.startsWith('NOT_RUN')), []);
  assert.equal(node(['scripts/check-launch.mjs']).status, 0);
  assert.equal(node(['scripts/first-run.mjs']).status, 0);
});

test('planted launch problems exit 1', () => {
  const facts = launchFacts();
  const post = { id: 'x', limit: 20, titleLimit: 5, rules: 'https://example.com', title: 'Too long title', body: 'Please upvote this project today.' };
  const errors = lintPost(post, facts).join('\n');
  assert.match(errors, /title over/);
  assert.match(errors, /body over/);
  assert.match(errors, /unethical/);
  assert.match(errors, /author built/);
  const root = mkdtempSync(path.join(tmpdir(), 'rs-launch-'));
  try {
    for (const f of ['data', 'bench', 'package.json', 'README.md', 'docs/brand', 'docs/launch', 'docs/trending.md', '.github/workflows/trending.yml', '.github/workflows/growth.yml']) cpSync(at(f), at(f, root), { recursive: true });
    for (const f of ['documents/rachnasutra/35-launch-and-growth.md', 'documents/rachnasutra/06-audit-rules-reference.md', 'documents/rachnasutra/16-validation-and-benchmarks.md', 'documents/rachnasutra/11-deployment-and-ci.md', 'documents/rachnasutra/08-security-and-privacy.md', 'documents/rachnasutra/33-gaps-and-flows.md', 'documents/rachnasutra/26-support-matrix.md', 'documents/rachnasutra/21-ai-agent-safety.md', 'documents/rachnasutra/31-verify-this-package.md', 'documents/rachnasutra/03-architecture.md', 'documents/rachnasutra/09-legal-and-compliance.md', 'documents/rachnasutra/diagrams/chart-growth.svg', 'documents/rachnasutra/diagrams/chart-growth.light.svg', 'documents/rachnasutra/diagrams/chart-growth.dark.svg']) cpSync(at(f), at(f, root), { recursive: true });
    write('docs/brand/cards/release.svg', 'missing', root);
    const out = node(['scripts/check-launch.mjs', '--root', root]);
    assert.equal(out.status, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('badge stays off by default and adds plain text when asked', () => {
  const plain = node([at('dist/cli.js'), 'audit', 'fixtures/good-ui', '--no-report']);
  assert.equal(plain.status, 0);
  assert.equal(plain.stdout.includes('Checked with RachnaSutra'), false);
  const badged = node([at('dist/cli.js'), 'audit', 'fixtures/good-ui', '--no-report', '--badge']);
  assert.equal(badged.status, 0);
  assert.match(badged.stdout, /Checked with RachnaSutra/);
  assert.equal(read('docs/brand/demo.gif').length > 0, true);
});

test('refresh pull request config rejects bad input and skips a clean tree', () => {
  assert.ok(refreshConfig({}).errors.length >= 4);
  const ok = refreshConfig({ REFRESH_NAME: 'trending', REFRESH_TITLE: 'docs: refresh trending watchlist', REFRESH_BODY: 'Monthly watchlist refresh.', GITHUB_RUN_ID: '1', GITHUB_REPOSITORY: 'shahvatsalofficial/rachnasutra' });
  assert.deepEqual(ok.errors, []);
  const run = (cmd, args) => {
    if (cmd === 'git' && args[0] === 'diff') return { status: 0, stdout: '' };
    return { status: 0, stdout: '' };
  };
  assert.equal(openRefreshPr(ok, run, () => {}), 'unchanged');
});

test('trending refresh writes the injected date', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'rs-trend-'));
  try {
    for (const f of ['data', 'bench', 'package.json', 'README.md', 'docs/brand', 'docs/launch', 'docs/trending.md']) cpSync(at(f), at(f, root), { recursive: true });
    for (const f of ['documents/rachnasutra/35-launch-and-growth.md', 'documents/rachnasutra/diagrams/chart-growth.svg', 'documents/rachnasutra/diagrams/chart-growth.light.svg', 'documents/rachnasutra/diagrams/chart-growth.dark.svg']) cpSync(at(f), at(f, root), { recursive: true });
    refreshTrending(root, '2026-12-30');
    assert.equal(readJson('data/trending.json', root).refreshed, '2026-12-30');
    assert.match(read('docs/trending.md', root), /Refreshed 2026-12-30/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('growth refresh records public counts from a fake fetch', async () => {
  const sources = readJson('data/growth.json').sources;
  const fetchImpl = async (url) => {
    if (String(url).includes('api.github.com') && String(url).includes('traffic')) return { ok: false, status: 403, json: async () => ({}) };
    if (String(url).includes('api.github.com')) return { ok: true, status: 200, json: async () => ({ stargazers_count: 7, forks_count: 1 }) };
    return { ok: true, status: 200, json: async () => ({ downloads: 229 }) };
  };
  const counts = await fetchCounts(sources, fetchImpl, '');
  assert.deepEqual(counts, { stars: 7, forks: 1, clones: null, downloads: 229 });
  const growth = writeSnapshot({ snapshots: [] }, { date: '2026-12-30', ...counts });
  assert.equal(growth.snapshots[0].downloads, 229);
});
