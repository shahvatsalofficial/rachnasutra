// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// MCP audit_url: browser mode against an app that is already running, local only unless allowed.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runBrowserAudit, type Loader } from './browser.js';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export async function auditUrl(value: string, opts: { allowRemote?: boolean; load?: Loader } = {}): Promise<unknown> {
  const fail = (error: string) => ({ isError: true, error, findings: [] });
  let url: URL;
  try { url = new URL(value); } catch { return fail('url must be a full address such as http://127.0.0.1:3000/'); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return fail('url must start with http:// or https://');
  if (!opts.allowRemote && !LOCAL_HOSTS.has(url.hostname)) return fail(`${url.hostname} is not a local address. Start the server with "mcp --allow-remote" to allow it.`);
  const out = await mkdtemp(path.join(tmpdir(), 'rachnasutra-url-'));
  try {
    const run = await runBrowserAudit(out, out, { url: url.href, routes: [url.pathname + url.search], load: opts.load, localOnly: !opts.allowRemote });
    // a run that could not check is never reported as a pass
    if (run.errors.length) return { isError: true, error: run.errors.join(' '), findings: run.findings };
    return { url: url.href, browser: run.channel, findings: run.findings, note: 'Automated checks only. Manual checks are still needed.' };
  } catch (e) {
    return fail((e as Error).message);
  } finally {
    await rm(out, { recursive: true, force: true });
  }
}
