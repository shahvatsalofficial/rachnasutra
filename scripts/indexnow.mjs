// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report-only IndexNow ping after a docs deploy. Never fails the caller.
import { SITE, has, read } from './lib/check.mjs';

const keyFile = 'docs/seo/indexnow-key.txt';
if (!has(keyFile)) {
  console.log('indexnow: NOT_RUN no docs/seo/indexnow-key.txt');
  process.exit(0);
}
const key = read(keyFile).trim();
if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
  console.log('indexnow: NOT_RUN key file is not a valid IndexNow key');
  process.exit(0);
}
const body = JSON.stringify({ host: 'shahvatsalofficial.github.io', key, keyLocation: `${SITE}/indexnow-key.txt`, urlList: [`${SITE}/`, `${SITE}/sitemap.xml`] });
try {
  const res = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
  console.log(`indexnow: HTTP ${res.status}`);
} catch (err) {
  console.log(`indexnow: NOT_RUN ${err.message}`);
}
