// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Runs the RachnaSutra Action. Installs a pinned release into a temporary folder,
// scans the caller's project and reports the SARIF path and exit code.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const LEVELS = ['confirmed-critical', 'critical', 'high', 'medium', 'low', 'info'];
const OUT_DIR = 'rachnasutra-reports';

export class InputError extends Error {}

export function validate({ failOn = 'confirmed-critical', target = '.', version }, workspace) {
  if (!LEVELS.includes(failOn)) throw new InputError(`fail-on must be one of ${LEVELS.join(', ')}.`);
  if (typeof version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)) throw new InputError('version must be an exact release such as 0.21.0.');
  if (typeof target !== 'string' || !target || target.length > 1024 || /[\0\r\n]/.test(target)) throw new InputError('path must be a folder inside the workspace.');
  const root = realpathSync(workspace);
  const resolved = path.resolve(root, target);
  if (!existsSync(resolved) || !statSync(resolved).isDirectory()) throw new InputError(`path ${target} is not a folder.`);
  const real = realpathSync(resolved);
  const rel = path.relative(root, real);
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) throw new InputError('path must stay inside the workspace.');
  return { failOn, target: real, version, root };
}

function npmCli() {
  const dir = path.dirname(process.execPath);
  const found = [path.join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js'), path.join(dir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')].find(existsSync);
  if (!found) throw new Error('npm was not found next to Node.js.');
  return found;
}

/** Install the release in a private folder so the caller's package.json is never touched. */
export function install(version, tempRoot, tarball) {
  const home = mkdtempSync(path.join(tempRoot, 'rachnasutra-action-'));
  try {
    return { home, cli: installInto(home, version, tarball) };
  } catch (err) {
    rmSync(home, { recursive: true, force: true });
    throw err;
  }
}

function installInto(home, version, tarball) {
  writeFileSync(path.join(home, 'package.json'), '{"private":true}\n');
  let spec = `rachnasutra@${version}`;
  const extra = [];
  if (tarball) {
    spec = path.resolve(tarball);
    if (!spec.endsWith('.tgz') || !existsSync(spec)) throw new InputError('RACHNASUTRA_ACTION_TARBALL must name a local .tgz file.');
    extra.push('--offline');
  }
  const out = spawnSync(process.execPath, [npmCli(), 'install', '--no-save', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', ...extra, spec], { cwd: home, encoding: 'utf8' });
  if (out.status !== 0) throw new Error(`Could not install rachnasutra ${version}: ${(out.stderr || '').trim().slice(0, 400)}`);
  const pkgDir = path.join(home, 'node_modules', 'rachnasutra');
  const pkg = JSON.parse(readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
  if (pkg.name !== 'rachnasutra' || pkg.version !== version) throw new Error(`Installed ${pkg.name}@${pkg.version}, expected rachnasutra@${version}.`);
  return path.join(pkgDir, 'dist', 'cli.js');
}

function setOutput(env, name, value) {
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

export function run(env = process.env) {
  const workspace = env.GITHUB_WORKSPACE || process.cwd();
  let code = 5;
  let home;
  try {
    const input = validate({ failOn: env.RS_FAIL_ON || 'confirmed-critical', target: env.RS_PATH || '.', version: env.RS_VERSION }, workspace);
    const tempRoot = env.RUNNER_TEMP || tmpdir();
    mkdirSync(tempRoot, { recursive: true });
    const installed = install(input.version, tempRoot, env.RACHNASUTRA_ACTION_TARBALL);
    home = installed.home;
    const outDir = path.join(input.root, OUT_DIR);
    if (lstatSync(outDir, { throwIfNoEntry: false })?.isSymbolicLink()) throw new InputError(`${OUT_DIR} must not be a link.`);
    const sarif = path.join(outDir, 'latest.sarif');
    rmSync(sarif, { force: true });
    const out = spawnSync(process.execPath, [installed.cli, 'ci', input.target, '--fail-on', input.failOn, '--format', 'sarif', '--out', outDir], { cwd: input.root, stdio: 'inherit' });
    code = Number.isInteger(out.status) ? out.status : 5;
    if (existsSync(sarif)) setOutput(env, 'sarif-path', `${OUT_DIR}/latest.sarif`);
    else if (code === 0) code = 5;
  } catch (err) {
    console.error(`RachnaSutra Action: ${err.message}`);
    code = err instanceof InputError ? 2 : 5;
  } finally {
    if (home) rmSync(home, { recursive: true, force: true });
  }
  setOutput(env, 'exit-code', String(code));
  return code;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) process.exitCode = run();
