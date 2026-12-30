// A failing and a passing input for each false positive and false negative fixed in the rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runAudit } from '../dist/audit.js';
import { composite, parseColor } from '../dist/color.js';

async function audit(files) {
  const r = await mkdtemp(path.join(tmpdir(), 'rachnasutra-acc-'));
  for (const [name, text] of Object.entries(files)) await writeFile(path.join(r, name), text);
  return runAudit(r);
}
const hits = async (files, rule) => (await audit(files)).findings.filter((f) => f.rule === rule);
const count = async (files, rule) => (await hits(files, rule)).length;

test('CSS Color 4 notations parse to sRGB', () => {
  const rgb = (v) => {
    const c = parseColor(v);
    return c && [c.r, c.g, c.b];
  };
  for (const v of ['red', '#f00', '#ff0000ff', 'rgb(255 0 0)', 'rgb(100% 0% 0%)', 'rgb(255, 0, 0)', 'hsl(0 100% 50%)', 'hsl(0deg, 100%, 50%)', 'hsl(1turn 100% 50%)', 'hwb(0 0% 0%)', 'color(srgb 1 0 0)']) {
    assert.deepEqual(rgb(v), [255, 0, 0], v);
  }
  // reference values for sRGB red from the CSS Color 4 conversions
  for (const v of ['lab(54.29 80.81 69.89)', 'lch(54.29 106.84 40.86)', 'oklab(0.62796 0.22486 0.12585)', 'oklch(0.62796 0.25768 29.234)']) {
    for (const [i, want] of [255, 0, 0].entries()) assert.ok(Math.abs(rgb(v)[i] - want) <= 1, `${v} gave ${rgb(v)}`);
  }
  assert.deepEqual(rgb('rebeccapurple'), [102, 51, 153]);
  assert.deepEqual(rgb('hwb(0 60% 60%)'), [128, 128, 128]);
  assert.equal(parseColor('rgb(0 0 0 / 50%)').a, 0.5);
  assert.equal(parseColor('#00000080').a.toFixed(2), '0.50');
  for (const v of ['inherit', 'currentColor', 'var(--a)', 'color-mix(in srgb, red, blue)', 'color(display-p3 1 0 0)', 'rgb(1 2)', 'rgb(a b c)', 'constructor']) assert.equal(parseColor(v), null, v);
});

test('see-through text is blended with its background', async () => {
  assert.deepEqual(composite(parseColor('rgb(0 0 0 / 50%)'), parseColor('white')), { r: 128, g: 128, b: 128 });
  assert.equal(await count({ 'a.css': '.a{color:rgb(0 0 0 / 40%);background:#fff}' }, 'RS-A11Y-013'), 1);
  assert.equal(await count({ 'a.css': '.a{color:rgb(0 0 0 / 80%);background:#fff}' }, 'RS-A11Y-013'), 0);
});

test('modern colour notations are measured', async () => {
  assert.equal(await count({ 'a.css': '.a{color:hsl(0 0% 70%);background:white}' }, 'RS-A11Y-013'), 1);
  assert.equal(await count({ 'a.css': '.a{color:oklch(0.3 0.05 260);background:white}' }, 'RS-A11Y-013'), 0);
});

test('var() resolves from :root, with fallbacks', async () => {
  const bad = ':root{--ink:#aaa;--paper:#fff}.a{color:var(--ink);background:var(--paper)}';
  assert.equal(await count({ 'a.css': bad }, 'RS-A11Y-013'), 1);
  assert.equal(await count({ 'a.css': bad.replace('#aaa', '#222') }, 'RS-A11Y-013'), 0);
  assert.equal(await count({ 'a.css': '.a{color:var(--missing, #aaa);background:#fff}' }, 'RS-A11Y-013'), 1);
});

test('a variable that a theme redefines is not guessed, and coverage says so', async () => {
  const res = await audit({ 'a.css': ':root{--ink:#aaa}.dark{--ink:#eee}.a{color:var(--ink);background:#fff}.b{color:inherit;background:#000}' });
  assert.equal(res.findings.filter((f) => f.rule === 'RS-A11Y-013').length, 0);
  assert.match(res.coverage.find((c) => c.category === 'accessibility (static)').detail, /2 colour pair\(s\) could not be measured/);
});

test('disabled controls are exempt from contrast', async () => {
  const pair = 'color:#aaa;background:#fff';
  for (const selector of ['button:disabled', '.btn[disabled]', '.btn.is-disabled', '[aria-disabled="true"]']) {
    assert.equal(await count({ 'a.css': `${selector}{${pair}}` }, 'RS-A11Y-013'), 0, selector);
  }
  for (const selector of ['button', 'button:not(:disabled)', '.a:disabled, .b']) {
    assert.equal(await count({ 'a.css': `${selector}{${pair}}` }, 'RS-A11Y-013'), 1, selector);
  }
  assert.equal(await count({ 'a.html': `<button disabled style="${pair}">Save</button>` }, 'RS-A11Y-013'), 0);
  assert.equal(await count({ 'a.html': `<button style="${pair}">Save</button>` }, 'RS-A11Y-013'), 1);
  assert.equal(await count({ 'A.tsx': 'export const A = () => <button disabled className="text-gray-400 bg-white">x</button>;' }, 'RS-A11Y-013'), 0);
  assert.equal(await count({ 'A.tsx': 'export const A = () => <button className="text-gray-400 bg-white">x</button>;' }, 'RS-A11Y-013'), 1);
});

test('a duplicate id in two branches is downgraded for review', async () => {
  const branched = await hits({ 'A.tsx': 'export const A = ({ on }) => (on ? (<div id="x">a</div>) : (<div id="x">b</div>));' }, 'RS-A11Y-016');
  assert.deepEqual(branched.map((f) => [f.severity, f.status]), [['low', 'review-required']]);
  const liquid = await hits({ 'a.liquid': '{% if a %}<div id="x"></div>{% else %}<div id="x"></div>{% endif %}' }, 'RS-A11Y-016');
  assert.deepEqual(liquid.map((f) => f.severity), ['low']);
  const plain = await hits({ 'A.tsx': 'export const A = () => (<div><p id="x">a</p><p id="x">b</p></div>);' }, 'RS-A11Y-016');
  assert.deepEqual(plain.map((f) => f.severity), ['high']);
});

test('htmlFor names its own control only', async () => {
  const src = (inputs) => ({ 'A.tsx': `export const A = ({ id }) => (<form><label htmlFor="a">A</label>${inputs}</form>);` });
  assert.equal(await count(src('<input id="a" />'), 'RS-A11Y-005'), 0);
  assert.equal(await count(src('<input id="a" /><input id="b" />'), 'RS-A11Y-005'), 1);
  assert.equal(await count({ 'A.tsx': 'export const A = ({ id }) => (<><label htmlFor={id}>A</label><input id={id} /></>);' }, 'RS-A11Y-005'), 0);
  assert.equal(await count({ 'A.tsx': 'export const A = ({ n }) => (<><label htmlFor={`f-${n}`}>A</label><input id={`f-${n}`} /></>);' }, 'RS-A11Y-005'), 0);
});

test('inline style text applies the large-text contrast exemption', async () => {
  const large = '<div style="color:#888888;background:#ffffff;font-size:24px;font-weight:bold">x</div>';
  const normal = '<div style="color:#888888;background:#ffffff;font-size:16px">x</div>';
  const bigBad = '<div style="color:#999999;background:#ffffff;font-size:24px;font-weight:bold">x</div>';
  // #888888 on white is 3.54:1: passes the 3:1 large-text threshold but fails 4.5:1 normal text.
  assert.equal(await count({ 'a.html': large }, 'RS-A11Y-013'), 0);
  assert.equal(await count({ 'a.html': normal }, 'RS-A11Y-013'), 1);
  // #999999 on white is 2.85:1, below even the large-text 3:1 threshold.
  assert.equal(await count({ 'a.html': bigBad }, 'RS-A11Y-013'), 1);
});
