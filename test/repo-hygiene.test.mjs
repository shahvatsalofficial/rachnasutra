import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(f, 'utf8');

test('README and the docs site show the logo', () => {
  const readme = read('README.md');
  assert.match(readme, /assets\/logo-horizontal-light\.svg/);
  assert.match(readme, /assets\/logo-horizontal-dark\.svg/);
  assert.match(readme, /alt="RachnaSutra AI logo"/);
  assert.equal(readme.includes('badge/tests-177'), false);
  const home = read('documents/rachnasutra/html/index.html');
  assert.match(home, /images\/logo\.svg/);
  assert.match(home, /rel="icon" href="images\/favicon\.svg"/);
});

test('every coding tool is told to delete files it no longer needs', () => {
  const agents = read('AGENTS.md');
  assert.match(agents, /deleted in the same change/);
  for (const file of [
    'CLAUDE.md',
    'GEMINI.md',
    '.github/copilot-instructions.md',
    '.cursor/rules/repo-hygiene.mdc',
    '.kiro/steering/repo-hygiene.md',
    '.agents/skills/repo-hygiene/SKILL.md',
  ]) {
    const text = read(file);
    assert.match(text, /AGENTS\.md|deleted in the same change/, file);
    assert.match(text, /logo\.svg/, file);
  }
});
