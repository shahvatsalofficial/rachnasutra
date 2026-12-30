import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { RULE_CATALOG } from '../dist/rules.js';
import { RULE_HELP } from '../dist/rule-help.js';
import { explainRule } from '../dist/explain.js';
import { buildMatrix, WCAG_22, renderChecklistMarkdown } from '../dist/wcag.js';

const cli = (...a) => execFileSync(process.execPath, ['dist/cli.js', ...a], { encoding: 'utf8' });

test('every rule has help text and a documented trigger', () => {
  for (const r of RULE_CATALOG) {
    assert.ok(RULE_HELP[r.id], `${r.id} has no RULE_HELP entry`);
    const e = explainRule(r.id);
    assert.ok(e.trigger && e.why, `${r.id} is missing trigger or why in the rules reference`);
  }
});

test('explain prints one rule, --json parses, unknown id fails', () => {
  assert.match(cli('explain', 'rs-a11y-001'), /Who is affected/);
  assert.equal(JSON.parse(cli('explain', 'RS-A11Y-003', '--json')).id, 'RS-A11Y-003');
  assert.throws(() => cli('explain', 'RS-NOPE-1'), (e) => e.status === 2);
  assert.ok(cli('explain', '--list').split('\n').length >= RULE_CATALOG.length);
});

test('coverage matrix lists 55 WCAG 2.2 A/AA criteria and never says Automated', () => {
  assert.equal(WCAG_22.length, 55);
  assert.ok(!WCAG_22.some((c) => c.num === '4.1.1'));
  const rows = buildMatrix();
  assert.equal(rows.find((r) => r.num === '1.1.1').state, 'Partial');
  assert.equal(rows.find((r) => r.num === '1.2.2').state, 'Partial');
  assert.equal(rows.find((r) => r.num === '1.2.1').state, 'Manual');
  assert.ok(rows.every((r) => r.state !== 'Automated'));
  assert.match(renderChecklistMarkdown(), /Sign-off/);
});
