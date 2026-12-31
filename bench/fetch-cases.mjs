// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Downloads the mapped W3C ACT test cases. Writes a new pinned copy only with --write.
// Without --write it reports whether the published cases changed.
import { createHash } from 'node:crypto';
import { flag, has, json, main, read, readJson, write } from '../scripts/lib/check.mjs';

const BASE = 'https://act-rules.github.io';
export const CASES = 'bench/cases/act.json';
export const PIN = 'bench/cases/pin.json';
export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

async function get(url) {
  if (!url.startsWith(`${BASE}/`)) throw new Error(`unexpected case address ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.text();
}

main(import.meta.url, 'fetch-cases', async () => {
  const map = readJson('bench/mapping.json');
  const ids = new Set([...map.seen, ...map.heldOut].map((m) => m.act));
  const index = JSON.parse(await get(`${BASE}/testcases.json`));
  const wanted = index.testcases.filter((t) => ids.has(t.ruleId));
  const cases = [];
  for (let i = 0; i < wanted.length; i += 16) {
    cases.push(...await Promise.all(wanted.slice(i, i + 16).map(async (t) => ({ id: t.testcaseId, act: t.ruleId, title: t.testcaseTitle, expected: t.expected, html: (await get(t.url)).replace(/\r\n/g, '\n') }))));
  }
  cases.sort((a, b) => (a.act + a.id < b.act + b.id ? -1 : 1));
  const body = json({ source: `${BASE}/testcases.json`, license: 'CC BY 4.0', attribution: 'ACT Rules Community Group, https://act-rules.github.io/', cases });
  const sum = sha256(body);
  if (flag('--write') === true) {
    write(CASES, body);
    write(PIN, json({ file: CASES, sha256: sum, cases: cases.length, sourceCommit: String(flag('--source-commit') ?? 'unknown'), fetched: String(flag('--date') ?? new Date().toISOString().slice(0, 10)) }));
    return [];
  }
  const pinned = has(PIN) ? readJson(PIN).sha256 : null;
  if (!pinned || sha256(read(CASES)) !== pinned) return ['pinned copy does not match its checksum'];
  if (pinned !== sum) return [`published ACT cases changed: ${sum}`];
  console.log('published ACT cases match the pinned copy');
  return [];
});
