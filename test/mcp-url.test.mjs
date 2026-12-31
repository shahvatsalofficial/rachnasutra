// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auditUrl } from '../dist/mcp-url.js';

const noPlaywright = async () => { throw new Error('not installed'); };

test('a public address is rejected without the flag, and no browser is loaded', async () => {
  for (const url of ['https://example.com/', 'http://127.0.0.1.example.com/', 'file:///etc/passwd', 'nope']) {
    const out = await auditUrl(url, { load: () => assert.fail('browser must not start') });
    assert.equal(out.isError, true, url);
  }
});

test('without Playwright the tool is an error, never an empty pass', async () => {
  const out = await auditUrl('http://127.0.0.1:1/', { load: noPlaywright });
  assert.equal(out.isError, true);
  assert.match(out.error, /Playwright is not installed/);
});
