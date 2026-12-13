// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { get } from 'node:http';
import { auditCache, changedPaths } from '../dist/cache.js';
import { runAudit } from '../dist/audit.js';
import { diffFindings, renderWatchPage, startLocalReport } from '../dist/watch.js';

test('changed paths follow the cache, and only those files are audited', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'rachnasutra-watch-'));
  await writeFile(path.join(root, 'bad.html'), '<img src="a.png">');
  await writeFile(path.join(root, 'ok.html'), '<img src="a.png" alt="Cup">');
  const first = await changedPaths(root);
  assert.deepEqual(first.sort(), ['bad.html', 'ok.html']);
  const limited = await runAudit(root, { only: new Set(['ok.html']) });
  assert.equal(limited.findings.some((f) => f.rule === 'RS-A11Y-001'), false);
  await auditCache(root);
  assert.deepEqual(await changedPaths(root), []);
  await writeFile(path.join(root, 'bad.html'), '<img src="a.png">\n');
  assert.deepEqual(await changedPaths(root), ['bad.html']);
});

test('watch page stays on this machine and keeps the filter in the page', async () => {
  const html = renderWatchPage([{ fingerprint: 'a', rule: 'RS-A11Y-001', file: 'a.html', line: 1, title: 'Missing alt' }]);
  assert.equal(html.includes('http://'), false);
  assert.equal(html.includes('https://'), false);
  assert.match(html, /sessionStorage/);
  assert.equal(html.includes('location.reload'), false);
  const server = await startLocalReport(html);
  try {
    const body = await new Promise((resolve, reject) => {
      get({ hostname: '127.0.0.1', port: server.port, path: '/' }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      }).on('error', reject);
    });
    assert.match(body, /Missing alt/);
  } finally {
    await server.close();
  }
  assert.deepEqual(diffFindings([{ fingerprint: 'a', rule: 'R', file: 'a', title: 'A' }], []).resolved.map((f) => f.fingerprint), ['a']);
});
