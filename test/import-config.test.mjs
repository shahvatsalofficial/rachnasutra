// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { importConfigs, readImportDir, wcagLevel, MAX_IMPORT_URLS } from '../dist/import-config.js';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(REPO, 'dist', 'cli.js');
const tmp = (name) => mkdtemp(path.join(tmpdir(), `rachnasutra-${name}-`));
const cli = (cwd, args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd });

test('WCAG2AAA is AAA and WCAG2AA is AA', () => {
  assert.equal(wcagLevel('WCAG2AAA'), 'AAA');
  assert.equal(wcagLevel('WCAG2AA'), 'AA');
  assert.equal(wcagLevel('wcag22a'), 'A');
  assert.equal(wcagLevel('Section508'), null);
});

test('pa11y maps level, ignored rules and addresses without opening them', () => {
  const plan = importConfigs({
    pa11y: {
      name: '.pa11yci',
      text: JSON.stringify({
        defaults: { standard: 'WCAG2AA', ignore: ['color-contrast', 'notice', 'WCAG2AA.Principle1.Guideline1_1.1_1_1.H37'] },
        urls: ['https://example.com', { url: 'https://example.com', ignore: ['not-a-rule'] }, { url: 'https://example.com/about' }],
      }),
    },
  });
  assert.equal(plan.level, 'AA');
  assert.equal(plan.config.failOn, 'high');
  assert.deepEqual(plan.config.disableRules, ['RS-A11Y-001', 'RS-A11Y-013']);
  assert.deepEqual(plan.urls, ['https://example.com', 'https://example.com/about']);
  assert.match(plan.report, /does not open the addresses/);
  assert.match(plan.report, /not-a-rule/);
  assert.equal(plan.unmapped.some((row) => row.includes('notice')), false);
  assert.equal(plan.report.includes('https://example.com'), true);
});

test('AAA and Section 508 stay in the note and do not set failOn', () => {
  const plan = importConfigs({
    pa11y: { name: '.pa11yci', text: JSON.stringify({ defaults: { standard: 'WCAG2AAA' }, standard: 'Section508' }) },
  });
  assert.equal(plan.level, 'AAA');
  assert.equal(plan.config.failOn, undefined);
  assert.deepEqual(plan.standards, ['Section508']);
  assert.match(plan.report, /AAA was requested/);
  assert.match(plan.report, /Section508/);
});

test('axe tags and disabled rules map, and an enabled rule stays on', () => {
  const plan = importConfigs({
    axe: {
      name: 'axe.json',
      text: JSON.stringify({
        tags: ['wcag22aa'],
        runOnly: { type: 'tag', values: ['wcag2a'] },
        rules: { 'image-alt': { enabled: false }, label: { enabled: true } },
      }),
    },
  });
  assert.equal(plan.level, 'AA');
  assert.deepEqual(plan.config.disableRules, ['RS-A11Y-001']);
  assert.equal(plan.mapped.some((row) => row.from === 'label'), false);
});

test('Lighthouse min score sets failOn and an off category does not', () => {
  const on = importConfigs({
    lighthouse: { name: 'lighthouserc.json', text: JSON.stringify({ ci: { collect: { url: 'https://example.com/home' }, assert: { assertions: { 'categories:accessibility': ['error', { minScore: 0.9 }], 'color-contrast': 'off' } } } }) },
  });
  assert.equal(on.level, null);
  assert.equal(on.lighthouseMinScore, 0.9);
  assert.equal(on.config.failOn, 'high');
  assert.deepEqual(on.config.disableRules, ['RS-A11Y-013']);
  assert.deepEqual(on.urls, ['https://example.com/home']);

  const off = importConfigs({
    lighthouse: { name: '.lighthouserc.json', text: JSON.stringify({ ci: { collect: { url: ['https://example.com/a', 'https://example.com/a'] }, assert: { assertions: { 'categories:accessibility': 'off' } } } }) },
  });
  assert.equal(off.config.failOn, undefined);
  assert.deepEqual(off.urls, ['https://example.com/a']);
  assert.match(off.report, /categories:accessibility off/);
});

test('an existing failOn is kept and disable lists are joined', () => {
  const plan = importConfigs({
    pa11y: { name: '.pa11yci', text: JSON.stringify({ defaults: { standard: 'WCAG2A', ignore: ['html-has-lang'] } }) },
    existing: JSON.stringify({ $schema: 'keep', failOn: 'low', disableRules: ['RS-A11Y-013'] }),
  });
  assert.equal(plan.config.failOn, 'low');
  assert.equal(plan.config.$schema, 'keep');
  assert.deepEqual(plan.config.disableRules, ['RS-A11Y-002', 'RS-A11Y-013']);
  assert.equal(plan.changed, true);
});

test('bad JSON and a missing config are errors', () => {
  assert.throws(() => importConfigs({ axe: { name: 'axe.json', text: '[' } }), /not JSON/);
  assert.throws(() => importConfigs({ axe: { name: 'axe.json', text: '[]' } }), /JSON object/);
  assert.throws(() => importConfigs({}), /No pa11y, axe, or Lighthouse/);
});

test('the address list stops at the cap', () => {
  const urls = Array.from({ length: MAX_IMPORT_URLS + 2 }, (_, i) => `https://example.com/${i}`);
  const plan = importConfigs({ pa11y: { name: '.pa11yci', text: JSON.stringify({ urls }) } });
  assert.equal(plan.urls.length, MAX_IMPORT_URLS);
  assert.equal(plan.urlsTruncated, true);
});

test('a folder read skips scripts and rejects a script-only folder', async () => {
  const both = await tmp('import-both');
  await writeFile(path.join(both, '.pa11yci'), '{}\n');
  await writeFile(path.join(both, 'lighthouserc.js'), 'module.exports = {}\n');
  const sources = await readImportDir(both);
  assert.equal(sources.pa11y.name, '.pa11yci');
  assert.deepEqual(sources.scriptsSkipped, ['lighthouserc.js']);
  const onlyScript = await tmp('import-script');
  await writeFile(path.join(onlyScript, 'axe.config.js'), 'module.exports = {}\n');
  await assert.rejects(readImportDir(onlyScript), /not executed/);
  await assert.rejects(readImportDir(await tmp('import-empty')), /No pa11y, axe, or Lighthouse/);
});

test('import --apply writes the config and the side-by-side note', async () => {
  const root = await tmp('import-cli');
  await writeFile(path.join(root, 'axe.json'), JSON.stringify({ tags: ['wcag2aa'], rules: { 'button-name': { enabled: false } } }));
  const preview = cli(root, ['import', root]);
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /Nothing was written/);
  const applied = cli(root, ['import', root, '--apply', '--yes']);
  assert.equal(applied.status, 0, applied.stderr);
  const config = JSON.parse(await readFile(path.join(root, 'rachnasutra.config.json'), 'utf8'));
  assert.equal(config.failOn, 'high');
  assert.deepEqual(config.disableRules, ['RS-A11Y-004']);
  const note = await readFile(path.join(root, 'rachnasutra-import.md'), 'utf8');
  assert.match(note, /does not open the addresses/);
  assert.match(note, /RS-A11Y-004/);
});

test('the example workflow runs import and the module does not open a socket', () => {
  const example = readFileSync(path.join(REPO, 'examples', 'import-config.yml'), 'utf8');
  assert.match(example, /npx rachnasutra import \. --apply --yes/);
  assert.match(example, /actions\/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1/);
  const source = readFileSync(path.join(REPO, 'src', 'import-config.ts'), 'utf8');
  assert.doesNotMatch(source, /node:(http|https|net|dns)/);
  const handbook = readFileSync(path.join(REPO, 'documents', 'rachnasutra', '11-deployment-and-ci.md'), 'utf8');
  assert.match(handbook, /RS-A11Y-013/);
  assert.match(handbook, /does not open/);
});
