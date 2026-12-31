#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report only, on a schedule: every source behind the comparison page still answers.
import { main, readJson } from './lib/check.mjs';

export async function deadLinks(tools, get = fetch) {
  const urls = [...new Set(tools.flatMap((t) => [t.source, ...(t.claims ?? []).map((x) => x.source)]))];
  const results = await Promise.all(urls.map(async (url) => {
    try {
      const res = await get(url, { redirect: 'follow', signal: AbortSignal.timeout(20_000) });
      return res.ok ? null : `${url} answered ${res.status}`;
    } catch (e) {
      return `${url} did not answer (${e.message})`;
    }
  }));
  return results.filter(Boolean);
}

main(import.meta.url, 'compare-links', () => deadLinks(readJson('bench/comparison.json').tools));
