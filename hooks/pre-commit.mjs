// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

const MAX_LIST = 200_000;
const MAX_FILES = 5_000;
const MAX_NAME = 4_096;

function parseFileList(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_LIST) return null;
  const files = [];
  for (const part of raw.split(',')) {
    const name = part.trim();
    if (!name) continue;
    if (name.length > MAX_NAME || name.includes('\0') || name.includes('\n') || name.includes('\r')) return null;
    files.push(name);
    if (files.length > MAX_FILES) return null;
  }
  return files;
}

function filesFlag(argv) {
  const index = argv.indexOf('--files');
  if (index < 0) return [];
  const raw = argv[index + 1];
  if (raw === undefined || raw.startsWith('--')) return [];
  return parseFileList(raw);
}

const argv = process.argv.slice(2);
const started = performance.now();
const files = filesFlag(argv);
const parsedMs = performance.now() - started;
if (files === null) process.exit(2);

// --self-test only parses the comma list. It must not spawn an audit.
// The printed time is the parse, not Node process startup.
if (argv.includes('--self-test')) {
  process.stdout.write(`parsed=${files.length} ms=${parsedMs.toFixed(3)}\n`);
  process.exit(0);
}

if (files.length === 0) process.exit(0);

const { spawnSync } = await import('node:child_process');
const path = await import('node:path');
const { fileURLToPath } = await import('node:url');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'dist', 'cli.js');
const run = spawnSync(process.execPath, [cli, 'ci', '--fail-on', 'confirmed-critical'], {
  cwd: root,
  stdio: 'inherit',
});
process.exit(run.status === null ? 1 : run.status);
