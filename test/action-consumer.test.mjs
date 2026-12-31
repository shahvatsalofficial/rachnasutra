// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validate } from '../action/run.mjs';
import { EXAMPLE_FILES, checkExample, checkManifest, judge, pack, parseExample, runConsumer } from '../scripts/check-action.mjs';
import { node, read, readJson } from '../scripts/lib/check.mjs';

const { version } = readJson('package.json');

test('action.yml declares inputs, outputs and a pinned release', () => {
  const yml = read('action/action.yml');
  assert.deepEqual(checkManifest(yml, version), []);
  assert.ok(checkManifest(yml.replace('  path:', '  folder:'), version).length);
  assert.ok(checkManifest(`${yml}      run: node dist/cli.js ci\n`, version).length);
  assert.ok(checkManifest(yml, '9.9.9').length);
});

test('Action inputs are validated', () => {
  const ws = mkdtempSync(path.join(tmpdir(), 'rs-ws-'));
  try {
    mkdirSync(path.join(ws, 'app'));
    assert.equal(validate({ target: 'app', version }, ws).failOn, 'confirmed-critical');
    assert.throws(() => validate({ failOn: 'all', version }, ws), /fail-on/);
    assert.throws(() => validate({ version: 'latest' }, ws), /version/);
    assert.throws(() => validate({ target: '..', version }, ws), /inside the workspace/);
    assert.throws(() => validate({ target: 'missing', version }, ws), /not a folder/);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test('the documented Action example runs in a project outside the repository', () => {
  const base = mkdtempSync(path.join(tmpdir(), 'rs-doc-'));
  try {
    const tarball = pack(base);
    const examples = EXAMPLE_FILES.map((f) => {
      assert.deepEqual(checkExample(f, read(f), version), []);
      return parseExample(read(f));
    });
    for (const ex of examples) assert.equal(ex.yaml, examples[0].yaml);
    assert.ok(checkExample('x', read('README.md').replace(`action@v${version}`, 'action@main'), version).length);
    const { inputs } = examples[0];
    const clean = runConsumer('good-ui', tarball, inputs, base);
    assert.deepEqual(judge('clean', clean, 0), []);
    assert.ok(judge('planted', clean, 1).length);
    assert.deepEqual(judge('broken', runConsumer('intentionally-broken-ui', tarball, inputs, base), 1), []);
    const bad = runConsumer('good-ui', tarball, { ...inputs, 'fail-on': 'nope' }, base);
    assert.equal(bad.status, 2);
    assert.equal(bad.outputs['exit-code'], '2');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('CI runs the Action consumer on Windows and Linux', () => {
  const ci = read('.github/workflows/ci.yml');
  const job = ci.split(/^  action-consumer:$/m)[1];
  assert.ok(job);
  assert.match(job, /os: \[ubuntu-latest, windows-latest\]/);
  assert.match(job, /uses: \.\/action/);
  assert.match(job, /npm run check:action/);
  assert.equal(node(['scripts/action-consumer.mjs', 'nope'], { env: { ...process.env, RUNNER_TEMP: tmpdir() } }).status, 1);
});
