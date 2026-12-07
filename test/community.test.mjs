// Community files: they exist, issue forms are complete and every local link resolves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const FORMS = '.github/ISSUE_TEMPLATE';
// the labels that exist on the repository; GitHub silently drops an unknown one
const LABELS = ['bug', 'false positive', 'rule request', 'documentation'];

test('every issue form has a name, a description, a known label and unique field ids', () => {
  const forms = readdirSync(FORMS).filter((f) => f !== 'config.yml');
  assert.deepEqual(forms.sort(), ['bug.yml', 'docs.yml', 'false-positive.yml', 'rule-request.yml']);
  for (const f of forms) {
    const text = readFileSync(path.join(FORMS, f), 'utf8');
    assert.match(text, /^name: \S/m, f);
    assert.match(text, /^description: \S/m, f);
    assert.ok(LABELS.includes(text.match(/^labels: \[([^\]]+)\]/m)?.[1]), f);
    const ids = [...text.matchAll(/^ {4}id: (\S+)/gm)].map((m) => m[1]);
    assert.ok(ids.length && new Set(ids).size === ids.length, f);
    assert.doesNotMatch(text, /\t/, f);
  }
});

test('community files are shipped and their local links resolve', () => {
  const shipped = JSON.parse(readFileSync('package.json', 'utf8')).files;
  const files = ['CONTRIBUTING.md', 'CODE_OF_CONDUCT.md', 'SUPPORT.md', 'GOVERNANCE.md', 'documents/rachnasutra/28-community.md'];
  for (const f of files) {
    if (!f.startsWith('documents/')) assert.ok(shipped.includes(f), `${f} is missing from package.json files`);
    for (const [, link] of readFileSync(f, 'utf8').matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
      if (!/^https?:/.test(link)) assert.ok(existsSync(path.join(path.dirname(f), link)), `${f} -> ${link}`);
    }
  }
  assert.match(readFileSync('.github/PULL_REQUEST_TEMPLATE.md', 'utf8'), /README[\s\S]*FAQ[\s\S]*CHANGELOG/);
  assert.match(readFileSync('.github/CODEOWNERS', 'utf8'), /@shahvatsalofficial @vatsalshah-ai/);
  assert.match(readFileSync('GOVERNANCE.md', 'utf8'), /External reviewer/);
  assert.match(readFileSync('GOVERNANCE.md', 'utf8'), /vatsalshah-ai/);
});
