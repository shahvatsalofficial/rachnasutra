// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Installs a published version in an empty folder and runs `rachnasutra verify`.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { flag, main, node, npm } from './lib/check.mjs';
import { upsertIssue } from './lib/github.mjs';

export function failureIssue(version, detail) {
  return {
    title: `rachnasutra@${version} failed its post-publish check`,
    body: `The published package did not install and pass \`rachnasutra verify\`.\n\n\`\`\`\n${detail.slice(0, 2000)}\n\`\`\`\n\nIf the release is broken, deprecate it:\n\n\`\`\`\nnpm deprecate rachnasutra@${version} "Broken release. Use a later version."\n\`\`\`\n\nThen publish a patch release.\n`,
  };
}

export function verifySpec(spec, version, extra = []) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-published-'));
  try {
    writeFileSync(path.join(dir, 'package.json'), '{"private":true}\n');
    const inst = npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-online', ...extra, spec], { cwd: dir });
    if (inst.status !== 0) return `install failed: ${inst.stderr}`;
    const root = path.join(dir, 'node_modules', 'rachnasutra');
    const got = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;
    if (got !== version) return `installed ${got}, expected ${version}`;
    const res = node([path.join(root, 'dist', 'cli.js'), 'verify'], { cwd: dir });
    return res.status === 0 ? null : `verify exited ${res.status}: ${res.stdout}${res.stderr}`;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

main(import.meta.url, 'verify-published', async () => {
  const version = process.env.PUBLISHED_VERSION;
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) return ['PUBLISHED_VERSION missing'];
  const tarball = flag('--tarball');
  if (typeof tarball === 'string') {
    const err = verifySpec(path.resolve(tarball), version, ['--offline']);
    return err ? [err] : [];
  }
  // The registry can take a moment to list a new version.
  for (let i = 0; i < 12 && npm(['view', `rachnasutra@${version}`, 'version', '--prefer-online']).status !== 0; i++) await sleep(10_000);
  const err = verifySpec(`rachnasutra@${version}`, version);
  if (!err) return [];
  const issue = failureIssue(version, err);
  upsertIssue('release-failed', issue.title, issue.body);
  return [err];
});
