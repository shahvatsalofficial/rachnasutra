// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Proves the GitHub Action works in a project that has no RachnaSutra source.
// Offline: installs from a packed tarball.
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT, at, flag, main, node, npm, packed, read, readJson, section } from './lib/check.mjs';

export const EXAMPLE_FILES = ['action/README.md', 'README.md', 'documents/rachnasutra/11-deployment-and-ci.md'];

export function checkManifest(yml, version) {
  const errors = [];
  for (const name of ['fail-on', 'path', 'version']) if (!new RegExp(`^  ${name}:$`, 'm').test(yml.split(/^outputs:/m)[0])) errors.push(`action.yml: missing input ${name}`);
  const outputs = yml.split(/^outputs:/m)[1]?.split(/^runs:/m)[0] ?? '';
  for (const name of ['sarif-path', 'exit-code']) if (!new RegExp(`^  ${name}:$`, 'm').test(outputs)) errors.push(`action.yml: missing output ${name}`);
  if (/dist\/cli\.js/.test(yml)) errors.push('action.yml: runs dist/cli.js from the caller workspace');
  if (!yml.includes('node "$RS_ACTION_PATH/run.mjs"')) errors.push('action.yml: does not run its own run.mjs');
  const pinned = /^  version:\n(?: {4}.*\n)*? {4}default: (\S+)$/m.exec(yml)?.[1];
  if (pinned !== version) errors.push(`action.yml: default version ${pinned} is not ${version}`);
  for (const m of yml.matchAll(/uses: (\S+)/g)) if (!/@[0-9a-f]{40}$/.test(m[1])) errors.push(`action.yml: ${m[1]} is not pinned to a commit`);
  return errors;
}

/** Read the documented example: the uses line and its with inputs. */
export function parseExample(md) {
  const body = section(md, 'GitHub Action');
  if (body === null) return null;
  const yaml = /```yaml\n([\s\S]*?)```/.exec(body)?.[1];
  if (!yaml) return null;
  const uses = /uses: shahvatsalofficial\/rachnasutra\/action@(\S+)/.exec(yaml)?.[1];
  const inputs = {};
  const withBlock = /uses: shahvatsalofficial\/rachnasutra\/action@\S+\n\s+with:\n((?:\s{8,}[\w-]+: .*\n?)+)/.exec(yaml)?.[1] ?? '';
  for (const m of withBlock.matchAll(/([\w-]+): (.+)/g)) inputs[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, '');
  return { uses, inputs, yaml };
}

export function checkExample(file, md, version) {
  const ex = parseExample(md);
  if (!ex) return [`${file}: no GitHub Action example`];
  const errors = [];
  if (ex.uses !== `v${version}`) errors.push(`${file}: example uses @${ex.uses}, expected @v${version}`);
  if (ex.inputs.version !== version) errors.push(`${file}: example version is ${ex.inputs.version}`);
  for (const k of ['fail-on', 'path']) if (!ex.inputs[k]) errors.push(`${file}: example lacks ${k}`);
  return errors;
}

export function pack(dest) {
  const out = npm(['pack', '--ignore-scripts', '--json', '--pack-destination', dest], { cwd: ROOT });
  if (out.status !== 0) throw new Error(`npm pack failed: ${out.stderr}`);
  return path.join(dest, packed(out.stdout).filename);
}

export function runConsumer(fixture, tarball, inputs, base) {
  const project = mkdtempSync(path.join(base, 'project-'));
  cpSync(at(`fixtures/${fixture}`), project, { recursive: true });
  const output = path.join(base, `${path.basename(project)}.out`);
  const res = node([at('action/run.mjs')], {
    cwd: project,
    env: { ...process.env, GITHUB_WORKSPACE: project, GITHUB_OUTPUT: output, RUNNER_TEMP: base, RACHNASUTRA_ACTION_TARBALL: tarball, RS_FAIL_ON: inputs['fail-on'], RS_PATH: inputs.path, RS_VERSION: inputs.version },
  });
  const outputs = Object.fromEntries((existsSync(output) ? readFileSync(output, 'utf8') : '').trim().split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  const sarif = outputs['sarif-path'] ? path.join(project, outputs['sarif-path']) : null;
  return { status: res.status, outputs, sarif: sarif && existsSync(sarif) ? JSON.parse(readFileSync(sarif, 'utf8')) : null, log: `${res.stdout}${res.stderr}` };
}

export function judge(label, r, want) {
  const errors = [];
  if (r.status !== want) errors.push(`${label}: exit ${r.status}, expected ${want}. ${r.log.slice(0, 300)}`);
  if (r.outputs['exit-code'] !== String(want)) errors.push(`${label}: exit-code output ${r.outputs['exit-code']}`);
  if (!r.sarif?.runs?.length) errors.push(`${label}: SARIF missing`);
  return errors;
}

main(import.meta.url, 'check-action', () => {
  const { version } = readJson('package.json');
  const errors = checkManifest(read('action/action.yml'), version);
  for (const f of EXAMPLE_FILES) errors.push(...checkExample(f, read(f), version));
  if (errors.length) return errors;
  const base = mkdtempSync(path.join(tmpdir(), 'rs-consumer-'));
  try {
    const given = flag('--tarball');
    const tarball = typeof given === 'string' ? path.resolve(given) : pack(base);
    const { inputs } = parseExample(read('README.md'));
    errors.push(...judge('clean fixture', runConsumer('good-ui', tarball, inputs, base), 0));
    errors.push(...judge('broken fixture', runConsumer('intentionally-broken-ui', tarball, inputs, base), 1));
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
  return errors;
});
