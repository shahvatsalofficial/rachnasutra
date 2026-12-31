// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Cross-platform smoke checks for the test job.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pack } from './check-action.mjs';
import { ROOT, at, main, node, npm, readJson } from './lib/check.mjs';

const cli = (...args) => node([at('dist/cli.js'), ...args]);

main(import.meta.url, 'ci-smoke', () => {
  const errors = [];
  const expect = (label, res, want) => { if (res.status !== want) errors.push(`${label}: exit ${res.status}, expected ${want}. ${(res.stderr || res.stdout || '').slice(0, 400)}`); };
  expect('docs', node([at('scripts/build-docs.mjs')]), 0);
  const diff = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: ROOT, encoding: 'utf8' });
  expect('git status', diff, 0);
  if (diff.stdout.trim()) errors.push(`generated files are stale:\n${diff.stdout.slice(0, 800)}`);
  expect('good fixture', cli('audit', 'fixtures/good-ui', '--no-report', '--fail-on', 'info'), 0);
  expect('first-run', node([at('scripts/first-run.mjs')]), 0);
  expect('broken fixture', cli('audit', 'fixtures/intentionally-broken-ui', '--no-report', '--fail-on', 'high'), 1);
  expect('broken fixture gate', cli('ci', 'fixtures/intentionally-broken-ui', '--no-report', '--fail-on=high'), 1);
  expect('production dependencies', npm(['ls', '--omit=dev', '--depth=0'], { cwd: ROOT }), 0);
  const sbom = npm(['sbom', '--sbom-format', 'cyclonedx', '--omit', 'dev'], { cwd: ROOT });
  expect('sbom', sbom, 0);
  if (JSON.parse(sbom.stdout || '{}').bomFormat !== 'CycloneDX') errors.push('sbom is not CycloneDX');
  const base = mkdtempSync(path.join(tmpdir(), 'rs-smoke-'));
  try {
    const tarball = pack(base);
    const consumer = path.join(base, 'consumer');
    mkdirSync(consumer);
    writeFileSync(path.join(consumer, 'package.json'), '{"private":true}\n');
    expect('install tarball', npm(['install', '--offline', '--ignore-scripts', '--no-audit', '--no-fund', tarball], { cwd: consumer }), 0);
    const installed = path.join(consumer, 'node_modules', 'rachnasutra', 'dist', 'cli.js');
    expect('installed verify', node([installed, 'verify'], { cwd: consumer }), 0);
    const v = node([installed, '--version'], { cwd: consumer });
    if (!v.stdout.includes(readJson('package.json').version)) errors.push(`installed version ${v.stdout.trim()}`);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
  return errors;
});
