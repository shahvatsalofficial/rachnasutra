import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  approvalsNeeded,
  changesetApproved,
  gateProblems,
  predict,
  proportionalScore,
  scoreCommits,
} from '../scripts/scorecard-code-review.mjs';

const human = (number, approved, mergedBy = '') => ({
  sha: `sha-${number}`,
  pr: {
    number,
    authorLogin: 'shahvatsalofficial',
    authorIsBot: false,
    mergedBy: mergedBy || 'shahvatsalofficial',
    reviews: approved ? [{ state: 'APPROVED', login: 'vatsalshah-ai' }] : [],
  },
});

const bot = (number) => ({
  sha: `bot-${number}`,
  pr: {
    number,
    authorLogin: 'dependabot',
    authorIsBot: true,
    mergedBy: 'vatsalshah-ai',
    reviews: [],
  },
});

test('integer score matches Scorecard v5.7.0', () => {
  assert.equal(proportionalScore(3, 21), 1);
  assert.equal(proportionalScore(6, 21), 2);
  assert.equal(proportionalScore(7, 21), 3);
  assert.equal(proportionalScore(6, 20), 3);
  assert.equal(proportionalScore(0, 0), 0);
});

test('the 2026-12-18 window is 3/21 and four more approvals restore the floor', () => {
  const commits = [
    ...[78, 77, 76, 75, 74, 73, 72, 71, 70, 69, 68, 67, 66, 65, 61, 60, 59, 58].map((n) => human(n, false)),
    bot(64),
    bot(63),
    bot(62),
    human(57, true),
    human(56, false, 'vatsalshah-ai'),
    human(55, false, 'vatsalshah-ai'),
  ];
  const low = scoreCommits(commits);
  assert.equal(low.nApproved, 3);
  assert.equal(low.nChanges, 21);
  assert.equal(low.score, 1);
  assert.equal(approvalsNeeded(low.nApproved, low.nChanges, 3), 4);
  const restored = scoreCommits(commits.map((commit) => (
    [78, 77, 76, 75].includes(commit.pr.number) ? human(commit.pr.number, true) : commit
  )));
  assert.equal(restored.nApproved, 7);
  assert.equal(restored.nChanges, 21);
  assert.equal(restored.score, 3);
});

test('self-approval and a same-person merge do not count', () => {
  assert.equal(changesetApproved({
    authorLogin: 'shahvatsalofficial',
    mergedBy: 'shahvatsalofficial',
    reviews: [{ state: 'APPROVED', login: 'shahvatsalofficial' }],
  }), false);
  assert.equal(changesetApproved({
    authorLogin: 'shahvatsalofficial',
    mergedBy: 'vatsalshah-ai',
    reviews: [],
  }), true);
  assert.equal(changesetApproved({ authorLogin: '', reviews: [] }), false);
});

test('an approved bot is ignored and an unapproved bot counts', () => {
  const result = scoreCommits([
    bot(1),
    {
      sha: 'open-bot',
      pr: { number: 2, authorLogin: 'dependabot', authorIsBot: true, mergedBy: 'dependabot', reviews: [] },
    },
    human(3, true),
  ]);
  assert.equal(result.nApproved, 1);
  assert.equal(result.nChanges, 2);
  assert.deepEqual(result.unreviewed, [2]);
});

test('a human pull request without another reviewer is rejected even when the score would stay', () => {
  const predicted = { score: 3, nApproved: 7, nChanges: 22, unreviewed: [9] };
  const extra = { pr: human(9, false).pr };
  const problems = gateProblems(predicted, extra, 3);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /Pull request 9/);
  assert.equal(gateProblems(predicted, { pr: human(9, true).pr }, 3).length, 0);
  assert.equal(gateProblems({ score: 1, nApproved: 3, nChanges: 21, unreviewed: [78] }, { pr: bot(4).pr }, 3).length, 1);
});

test('a reviewed pull request can hold the score and an unreviewed one is scored on its own', () => {
  const main = [human(1, true), human(2, true), human(3, false)];
  const held = predict(main, human(9, true));
  assert.equal(held.score, proportionalScore(3, 4));
  const dropped = predict(main, human(9, false));
  assert.equal(dropped.nApproved, 2);
  assert.equal(dropped.nChanges, 4);
});
