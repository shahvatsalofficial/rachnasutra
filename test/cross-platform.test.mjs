// Line endings, encodings, odd file names and Windows-style paths give the same answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { loadConfig, runAudit } from '../dist/audit.js';
import { applyFixes, planFixes } from '../dist/fix.js';
import { renderSarif } from '../dist/report.js';

const tmp = (name = 'rs-x-') => mkdtempSync(path.join(tmpdir(), name));
const PAGE = ['<!doctype html>', '<html lang="en">', '<body>', '<!-- note -->', '<img src="a.png">', '<button></button>', '</body>', '</html>', ''];
const CSS = ['.a {', '  color: #aaa;', '  background: #fff;', '}', ''];
const mixed = (l) => l.map((x, i) => x + ['\r\n', '\n', '\r'][i % 3]).join('');
const utf16 = (l) => Buffer.from(`﻿${l.join('\r\n')}`, 'utf16le');
const SHAPES = {
  crlf: (l) => l.join('\r\n'),
  'cr only': (l) => l.join('\r'),
  mixed,
  'utf-8 with BOM': (l) => `﻿${l.join('\r\n')}`,
  'utf-16 little endian': utf16,
  'utf-16 big endian': (l) => utf16(l).swap16(),
};

async function audit(make) {
  const dir = tmp();
  writeFileSync(path.join(dir, 'i.html'), make(PAGE));
  writeFileSync(path.join(dir, 's.css'), make(CSS));
  const res = await runAudit(dir);
  return { files: res.filesScanned, found: res.findings.map((f) => `${f.rule} ${f.file}:${f.line} ${f.fingerprint}`) };
}

test('every line ending and encoding gives the same findings, lines and fingerprints as LF', async () => {
  const lf = await audit((l) => l.join('\n'));
  assert.ok(lf.found.some((f) => f.startsWith('RS-A11Y-001 i.html:5 ')));
  for (const [name, make] of Object.entries(SHAPES)) assert.deepEqual(await audit(make), lf, name);
});

test('a disable comment works in a file with CR line endings', async () => {
  const dir = tmp();
  writeFileSync(path.join(dir, 'i.html'), '<!-- rachnasutra-disable-next-line RS-A11Y-001 -- ok -->\r<img src="a.png">\r');
  const res = await runAudit(dir);
  assert.ok(!res.findings.some((f) => f.rule === 'RS-A11Y-001'));
  assert.equal(res.suppressed?.length, 1);
});

test('spaces, emoji, # and % in paths: reports use relative / paths and SARIF gives a valid URI', async () => {
  const dir = tmp('rs path ü ');
  const sub = path.join(dir, 'sub dir', '😀 #1 100%');
  mkdirSync(sub, { recursive: true });
  writeFileSync(path.join(sub, 'pa ge [x].html'), PAGE.join('\n'));
  const res = await runAudit(dir + path.sep);
  assert.equal(res.findings[0].file, 'sub dir/😀 #1 100%/pa ge [x].html');
  for (const r of renderSarif(res).runs[0].results) {
    const { uri } = r.locations[0].physicalLocation.artifactLocation;
    assert.match(uri, /^[A-Za-z0-9\-_.!~*'()%/]+$/);
    assert.equal(decodeURIComponent(uri), res.findings[0].file);
  }
});

test('exclude matches letter case, so a different case does not hide the file', async () => {
  const dir = tmp();
  mkdirSync(path.join(dir, 'sub', 'dir'), { recursive: true });
  writeFileSync(path.join(dir, 'sub', 'dir', 'x.html'), '<img src="a.png">');
  writeFileSync(path.join(dir, 'i.html'), '<img src="a.png">');
  const files = async (pattern) => {
    writeFileSync(path.join(dir, 'rachnasutra.config.json'), JSON.stringify({ exclude: [pattern] }));
    const res = await runAudit(dir, { config: await loadConfig(dir) });
    return [...new Set(res.findings.map((f) => f.file))].sort();
  };
  const different = await files('Sub/Dir');
  assert.ok(different.includes('sub/dir/x.html'), different.join(','));
  assert.ok(different.includes('i.html'));
  assert.deepEqual(await files('sub/dir'), ['i.html']);
});

test('exclude and .rachnasutraignore accept Windows backslashes and a leading ./', async () => {
  for (const write of [
    (dir) => writeFileSync(path.join(dir, 'rachnasutra.config.json'), '﻿{"exclude":[".\\\\sub\\\\dir"]}'),
    (dir) => writeFileSync(path.join(dir, '.rachnasutraignore'), '﻿# old\r.\\sub\\dir\\\r'),
  ]) {
    const dir = tmp();
    mkdirSync(path.join(dir, 'sub', 'dir'), { recursive: true });
    writeFileSync(path.join(dir, 'sub', 'dir', 'x.html'), '<img src="a.png">');
    writeFileSync(path.join(dir, 'i.html'), '<img src="a.png">');
    write(dir);
    const res = await runAudit(dir, { config: await loadConfig(dir) });
    assert.deepEqual([...new Set(res.findings.map((f) => f.file))], ['i.html']);
  }
});

test('fix keeps CRLF and CR line endings', async () => {
  for (const eol of ['\r\n', '\r']) {
    const dir = tmp();
    const file = path.join(dir, 'i.html');
    const page = ['<!doctype html>', '<html lang="en">', '<head>', '<meta name="viewport" content="width=device-width, user-scalable=no">', '</head>', '<body></body>', '</html>', ''];
    writeFileSync(file, page.join(eol));
    const { audit: before, patches } = await planFixes(dir);
    assert.equal(patches.length, 1, JSON.stringify(eol));
    await applyFixes(dir, before, patches);
    assert.equal(readFileSync(file, 'utf8'), page.join(eol).replace(', user-scalable=no', ''));
  }
});
