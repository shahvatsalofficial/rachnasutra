// The extra CI formats: well formed, deterministic, safe against hostile file names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { runAudit, toolVersion } from '../dist/audit.js';
import { renderCheckstyle, renderCsv, renderGitlab, renderJunit, renderPrComment, renderRdjson, renderSummary, STICKY_MARKER } from '../dist/formats.js';

const CLI = path.resolve('dist/cli.js');
const BROKEN = path.resolve('fixtures/intentionally-broken-ui');
const ALL = { junit: renderJunit, gitlab: renderGitlab, checkstyle: renderCheckstyle, rdjson: renderRdjson, csv: renderCsv, summary: renderSummary, 'pr-comment': renderPrComment };
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });

/** Every tag opens and closes in order and no bare & or < is left. */
function wellFormed(doc) {
  const open = [];
  const rest = doc.replace(/^<\?xml[^>]*\?>/, '').replace(/<(\/?)([\w-]+)((?:\s+[\w-]+="[^"<]*")*)\s*(\/?)>/g, (_, close, name, _a, self) => {
    if (close) assert.equal(open.pop(), name);
    else if (!self) open.push(name);
    return '';
  });
  assert.deepEqual(open, []);
  assert.doesNotMatch(rest, /<|&(?!(amp|lt|gt|quot|apos);)/);
}

const GOLDEN = ['junit', 'gitlab', 'checkstyle', 'rdjson', 'csv', 'summary'];
const stable = (s) => s.replaceAll(toolVersion(), 'VERSION').replace(/\r\n/g, '\n');

test('one small page keeps the same format bytes, apart from the tool version', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-g-'));
  writeFileSync(path.join(dir, 'i.html'), '<!doctype html>\n<html lang="en">\n<body>\n<img src="a.png">\n</body>\n</html>\n');
  const res = await runAudit(dir);
  assert.ok(res.findings.some((f) => f.rule === 'RS-A11Y-001'));
  for (const name of GOLDEN) {
    const got = stable(ALL[name](res));
    const file = path.join('test', 'golden', `${name}.txt`);
    assert.equal(got, readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), name);
  }
});

test('every format lists the same findings and gives the same bytes twice', async () => {
  const a = await runAudit(BROKEN);
  const b = await runAudit(BROKEN);
  const n = a.findings.length;
  assert.ok(n > 5);
  for (const [name, render] of Object.entries(ALL)) assert.equal(render(a), render(b), name);
  wellFormed(renderJunit(a));
  wellFormed(renderCheckstyle(a));
  assert.match(renderJunit(a), new RegExp(`<testsuite name="rachnasutra" tests="${n}" failures="${n}" errors="0" skipped="0">`));
  assert.equal(renderCheckstyle(a).match(/<error /g).length, n);
  const gitlab = JSON.parse(renderGitlab(a));
  assert.equal(new Set(gitlab.map((x) => x.fingerprint)).size, n);
  assert.ok(gitlab.every((x) => ['info', 'minor', 'major', 'critical', 'blocker'].includes(x.severity) && x.location.lines.begin >= 1));
  assert.equal(JSON.parse(renderRdjson(a)).diagnostics.length, n);
  assert.equal(renderCsv(a).split('\r\n').length, n + 1);
  assert.match(renderSummary(a), new RegExp(`^RachnaSutra: ${n} finding`));
});

test('hostile text cannot break XML, add a CSV formula or add a line', async () => {
  const res = await runAudit(BROKEN);
  res.findings = [{ ...res.findings[0], file: '=HYPERLINK("x")\n<a & \'b\'>\u0007\ud800.html', title: '"]]></failure>' }];
  wellFormed(renderJunit(res));
  wellFormed(renderCheckstyle(res));
  const csv = renderCsv(res).split('\r\n');
  assert.equal(csv.length, 2);
  assert.ok(csv[1].includes(`"'=HYPERLINK(""x"")`));
  assert.equal(renderSummary(res).split('\n').filter((l) => l.startsWith('- ')).length, 1);
});

test('empty, clean and baselined runs say so', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-f-'));
  const none = await runAudit(dir);
  assert.match(renderJunit(none), /errors="1"[\s\S]*No supported file was scanned/);
  assert.match(renderSummary(none), /No supported file was scanned/);
  writeFileSync(path.join(dir, 'a.css'), '.a { margin: 0; }\n');
  const clean = await runAudit(dir);
  assert.match(renderJunit(clean), /tests="1" failures="0" errors="0"/);
  assert.deepEqual(JSON.parse(renderGitlab(clean)), []);
  const old = await runAudit(BROKEN);
  for (const f of old.findings) f.baselineState = 'unchanged';
  assert.match(renderJunit(old), /failures="0" errors="0" skipped="[1-9]/);
});

test('cli: every format goes to stdout or to its own file, and the gate exit code does not change', () => {
  const out = mkdtempSync(path.join(tmpdir(), 'rs-o-'));
  const names = ['junit', 'gitlab', 'checkstyle', 'rdjson', 'csv', 'summary', 'pr-comment'];
  for (const f of names) {
    const r = cli('ci', BROKEN, '--format', f);
    assert.equal(r.status, 1, f);
    assert.ok(r.stdout.length > 20, f);
    assert.equal(cli('export', BROKEN, '--format', f).stdout, r.stdout, f);
  }
  mkdirSync(out, { recursive: true });
  assert.equal(cli('audit', BROKEN, '--format', names.join(','), '--out', out).status, 0);
  assert.deepEqual(readdirSync(out).sort(), ['latest.checkstyle.xml', 'latest.csv', 'latest.gitlab.json', 'latest.junit.xml', 'latest.pr-comment.md', 'latest.rdjson', 'latest.summary.txt']);
  assert.equal(cli('history', out).status, 2, 'CI files are not mistaken for audit reports');
  assert.equal(cli('export', BROKEN, '--format', 'nope').status, 2);
  assert.match(readFileSync(path.join(out, 'latest.csv'), 'utf8'), /^"id","rule"/);
});

test('every command in the recipe page runs and writes the file the pipeline reads', () => {
  const page = readFileSync('documents/rachnasutra/27-ci-recipes.md', 'utf8');
  for (const heading of ['## GitLab', '## Azure Pipelines', '## Jenkins', '## Bitbucket Pipelines', '## CircleCI']) {
    assert.ok(page.includes(heading), heading);
  }
  const commands = [...page.matchAll(/npx --yes rachnasutra ([^'|\r\n]+)/g)].map((m) => m[1].trim());
  assert.ok(commands.length >= 8, String(commands.length));
  for (const command of commands) {
    const dir = mkdtempSync(path.join(tmpdir(), 'rs-r-'));
    writeFileSync(path.join(dir, 'i.html'), '<!doctype html><html lang="en"><title>t</title><img src="a.png">');
    const r = spawnSync(process.execPath, [CLI, ...command.split(' ')], { cwd: dir, encoding: 'utf8' });
    assert.equal(r.status, command.startsWith('export') ? 0 : 1, `${command}\n${r.stderr}`);
    const out = command.match(/--out (\S+)/)?.[1];
    if (!out) continue;
    const written = readdirSync(path.join(dir, out));
    const wanted = [...page.matchAll(new RegExp(`${out}/(latest[\\w.]+)`, 'g'))].map((m) => m[1]);
    if (out === 'reports') assert.ok(written.every((f) => wanted.includes(f)), `${command}: ${written}`);
    else assert.deepEqual(written, ['latest.junit.xml'], command);
    // Stand-in for the host UI. GitLab reads code-quality JSON. Azure, Jenkins, Bitbucket and CircleCI read JUnit XML.
    if (command.includes('--format gitlab')) {
      const items = JSON.parse(readFileSync(path.join(dir, out, 'latest.gitlab.json'), 'utf8'));
      assert.ok(items.length >= 1, command);
      for (const item of items) {
        assert.equal(typeof item.description, 'string', command);
        assert.equal(typeof item.check_name, 'string', command);
        assert.equal(typeof item.fingerprint, 'string', command);
        assert.ok(['info', 'minor', 'major', 'critical', 'blocker'].includes(item.severity), command);
        assert.equal(typeof item.location?.path, 'string', command);
        assert.ok(item.location.lines.begin >= 1, command);
      }
    }
    if (command.includes('--format junit')) {
      const xml = readFileSync(path.join(dir, out, 'latest.junit.xml'), 'utf8');
      assert.match(xml, /<testsuites\b/, command);
      assert.match(xml, /<testsuite\b/, command);
      assert.match(xml, /<testcase\b[\s\S]*<failure\b/, command);
    }
  }
});

test('pr-comment: marker first, short, plain, and repository text stays inert', async () => {
  const res = await runAudit(BROKEN);
  const body = renderPrComment(res);
  assert.ok(body.startsWith(`${STICKY_MARKER}\n`));
  assert.equal(body.split(STICKY_MARKER).length, 2, 'the marker appears once');
  assert.ok(body.length < 3500);
  assert.match(body, /problems to look at/);
  assert.match(body, /Manual review is needed/);
  res.findings = res.findings.map((f, i) => ({ ...f, file: i ? f.file : 'a`b\n[x](https://evil.example).html', title: i ? f.title : `@octocat #1 <img src=x onerror=1> [y](http://z) | \n${STICKY_MARKER}` }));
  const hostile = renderPrComment(res);
  assert.equal(hostile.split(STICKY_MARKER).length, 2, 'text from the repository cannot add a second marker');
  assert.doesNotMatch(hostile, /<img|@octocat/);
  assert.doesNotMatch(hostile.replace(/`[^`]*`/g, ''), /[^\\]\]\(http/, 'no live link outside a code span');
  const many = { ...res, findings: Array.from({ length: 400 }, (_, i) => ({ ...res.findings[1], file: `f${'x'.repeat(200)}${i}.html`, title: 'T'.repeat(300) })) };
  assert.ok(renderPrComment(many).length < 3600);
});

test('pr-comment: clean and baselined runs say so', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'rs-p-'));
  writeFileSync(path.join(dir, 'a.css'), '.a { margin: 0; }\n');
  assert.match(renderPrComment(await runAudit(dir)), /no new problems/);
  const old = await runAudit(BROKEN);
  for (const f of old.findings) f.baselineState = 'unchanged';
  assert.match(renderPrComment(old), /no new problems[\s\S]*accepted in the baseline/);
});
