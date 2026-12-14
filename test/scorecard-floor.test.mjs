import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareFloor, extractResult, loadFloor, round1 } from '../scripts/scorecard-floor.mjs';

test('extracts OpenSSF JSON (api.securityscorecards.dev shape)', () => {
  const r = extractResult({
    date: '2026-12-14T16:43:44Z',
    repo: { name: 'github.com/shahvatsalofficial/rachnasutra', commit: '72a4ff2' },
    score: 7.4,
    checks: [
      { name: 'Pinned-Dependencies', score: 9 },
      { name: 'Fuzzing', score: 0 },
      { name: 'Branch-Protection', score: -1 },
    ],
  });
  assert.equal(r.score, 7.4);
  assert.equal(r.checks['Pinned-Dependencies'], 9);
  assert.equal(r.checks['Branch-Protection'], -1);
  assert.equal(r.commit, '72a4ff2');
});

test('extracts Scorecard SARIF properties.scorecard', () => {
  const r = extractResult({
    runs: [{
      properties: {
        scorecard: {
          score: 7.4,
          commit: 'abc',
          date: '2026-12-14',
          checks: [{ name: 'License', score: 10 }],
        },
      },
      results: [{
        ruleId: 'Token-Permissions',
        properties: { score: 10 },
      }],
    }],
  });
  assert.equal(r.score, 7.4);
  assert.equal(r.checks.License, 10);
  assert.equal(r.checks['Token-Permissions'], 10);
});

test('fails a drop, allows an equal score, and notices a rise', () => {
  const floor = { minScore: 7.4, checks: { License: 10, Fuzzing: 0, 'Branch-Protection': -1 } };
  const drop = compareFloor(floor, { score: 7.3, checks: { License: 10, Fuzzing: 0, 'Branch-Protection': -1 } });
  assert.deepEqual(drop.problems, ['overall 7.3 is below floor 7.4']);
  const checkDrop = compareFloor(floor, { score: 7.4, checks: { License: 9, Fuzzing: 0, 'Branch-Protection': -1 } });
  assert.deepEqual(checkDrop.problems, ['check License 9 is below floor 10']);
  const same = compareFloor(floor, { score: 7.4, checks: { License: 10, Fuzzing: 0, 'Branch-Protection': -1 } });
  assert.equal(same.problems.length, 0);
  assert.equal(same.notices.length, 0);
  const rise = compareFloor(floor, { score: 7.6, checks: { License: 10, Fuzzing: 1, 'Branch-Protection': 3 } });
  assert.equal(rise.problems.length, 0);
  assert.ok(rise.notices.some((n) => n.includes('overall 7.6')));
  assert.ok(rise.notices.some((n) => n.includes('Fuzzing')));
  const missing = compareFloor(floor, { score: 7.4, checks: { License: 10 } });
  assert.ok(missing.problems.some((p) => p.includes('Fuzzing missing')));
});

test('committed floor is the 2026-12-14 public result and cannot be lowered in silence', () => {
  const floor = loadFloor();
  assert.equal(round1(floor.minScore), 7.4);
  assert.equal(floor.commit, '72a4ff2cf64d607a2ea486773a6f2839661d79e4');
  assert.equal(Object.keys(floor.checks).length, 18);
  assert.equal(floor.checks['Code-Review'], 3);
  assert.equal(floor.checks.SAST, 9);
  assert.equal(floor.checks['Pinned-Dependencies'], 9);
  assert.equal(floor.checks['Signed-Releases'], -1);
  assert.equal(floor.checks['Branch-Protection'], -1);
  assert.equal(floor.checks.Fuzzing, 0);
  assert.equal(floor.checks.Maintained, 0);
  assert.equal(floor.checks.License, 10);
  assert.match(floor.policy, /Never lower/);
  assert.match(floor.policy, /8 or higher is not required/);
});
