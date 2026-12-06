// SARIF for Code Scanning: rule ids, WCAG tags, help links that point at a real docs section.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import path from 'node:path';

import { runAudit } from '../dist/audit.js';
import { renderSarif, ruleHelpUri, ruleTags } from '../dist/report.js';
import { RULE_CATALOG } from '../dist/rules.js';

const BROKEN = path.resolve('fixtures/intentionally-broken-ui');
const RULES_DOC = readFileSync('documents/rachnasutra/06-audit-rules-reference.md', 'utf8');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

test('tags carry the category and one wcag tag per success criterion', () => {
  assert.deepEqual(ruleTags('accessibility', 'WCAG 4.1.2, 2.4.4'), ['accessibility', 'wcag', 'wcag412', 'wcag244']);
  assert.deepEqual(ruleTags('accessibility', 'WCAG 2.2: 1.4.3 Contrast (Minimum)'), ['accessibility', 'wcag', 'wcag143']);
  assert.deepEqual(ruleTags('performance'), ['performance']);
});

test('every rule links to a heading that exists in the rules reference', () => {
  const headings = new Set([...RULES_DOC.matchAll(/^#{2,4} (.+)$/gm)].map((m) => slug(m[1])));
  for (const r of RULE_CATALOG) {
    const uri = ruleHelpUri(r.id, r.title);
    assert.match(uri, /^https:\/\/shahvatsalofficial\.github\.io\/rachnasutra\/06-audit-rules-reference\.html#[a-z0-9-]+$/);
    assert.ok(headings.has(uri.split('#')[1]), `${r.id} has no heading "${r.id} ${r.title}"`);
  }
});

test('the SARIF log has the fields Code Scanning needs', async () => {
  const sarif = renderSarif(await runAudit(BROKEN));
  assert.equal(sarif.version, '2.1.0');
  const [run] = sarif.runs;
  assert.ok(run.results.length > 0);
  const ids = new Set(run.tool.driver.rules.map((r) => r.id));
  assert.equal(ids.size, run.tool.driver.rules.length, 'rule ids are unique');
  for (const rule of run.tool.driver.rules) {
    assert.ok(rule.shortDescription.text && rule.helpUri && Array.isArray(rule.properties.tags), rule.id);
  }
  for (const res of run.results) {
    assert.ok(ids.has(res.ruleId), res.ruleId);
    assert.ok(['error', 'warning', 'note'].includes(res.level));
    assert.ok(res.message.text);
    const loc = res.locations[0].physicalLocation;
    assert.ok(loc.artifactLocation.uri && !loc.artifactLocation.uri.startsWith('/') && loc.region.startLine >= 1);
  }
  assert.ok(run.tool.driver.rules.some((r) => r.properties.tags.includes('wcag')), 'a WCAG tag is present');
});

test('the Code Scanning example workflow is pinned, least-privilege and uses export', () => {
  const y = readFileSync('examples/github-code-scanning.yml', 'utf8');
  assert.match(y, /export --format sarif/);
  assert.match(y, /security-events: write/);
  assert.match(y, /^permissions:\n {2}contents: read$/m);
  const uses = [...y.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
  assert.ok(uses.length >= 3);
  for (const u of uses) assert.match(u, /@[0-9a-f]{40}$/, `${u} is not pinned to a commit`);
});

test('the SARIF log passes the official SARIF 2.1.0 schema', async () => {
  const validate = new Ajv({ strict: false, allErrors: true }).compile(JSON.parse(readFileSync('test/schemas/sarif-2.1.0.json', 'utf8')));
  const res = await runAudit(BROKEN);
  const withBaseline = { ...res, findings: res.findings.map((f, i) => (i === 0 ? { ...f, baselineState: 'new' } : f)) };
  for (const r of [res, withBaseline]) {
    const log = renderSarif(r);
    assert.ok(validate(log), JSON.stringify(validate.errors?.slice(0, 3)));
  }
});
