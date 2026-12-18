#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Scorecard Code-Review for the last 30 commits, using the v5.7.0 rules.
// A changeset counts as approved when a different person approved it or merged it.
// An approved bot changeset is ignored. A self-merge does not count.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const COMMIT_DEPTH = 30;

/** @param {number} approved @param {number} total */
export function proportionalScore(approved, total) {
  if (total <= 0) return 0;
  return Math.floor((10 * approved) / total);
}

/**
 * @param {{ authorLogin?: string, authorIsBot?: boolean, mergedBy?: string, reviews?: { state?: string, login?: string }[] }} pr
 */
export function changesetApproved(pr) {
  const author = pr.authorLogin || '';
  if (!author) return false;
  const reviewed = (pr.reviews || []).some((r) => r.state === 'APPROVED' && r.login && r.login !== author);
  const mergedByOther = Boolean(pr.mergedBy && pr.mergedBy !== author);
  return reviewed || mergedByOther;
}

/**
 * Group commits the way Scorecard groups changesets.
 * @param {{ sha: string, pr: { number: number, authorLogin?: string, authorIsBot?: boolean, mergedBy?: string, reviews?: { state?: string, login?: string }[] } | null, authorLogin?: string, authorIsBot?: boolean }[]} commits
 */
export function scoreCommits(commits) {
  /** @type {Map<string, { skip: boolean, approved: boolean }>} */
  const groups = new Map();
  for (const commit of commits) {
    const key = commit.pr ? `pr:${commit.pr.number}` : `sha:${commit.sha}`;
    if (groups.has(key)) continue;
    const pr = commit.pr || {
      authorLogin: commit.authorLogin || '',
      authorIsBot: Boolean(commit.authorIsBot),
      reviews: [],
    };
    const approved = changesetApproved(pr);
    const bot = Boolean(pr.authorIsBot);
    groups.set(key, { skip: approved && bot, approved });
  }
  let nChanges = 0;
  let nApproved = 0;
  const unreviewed = [];
  for (const [key, group] of groups) {
    if (group.skip) continue;
    nChanges += 1;
    if (group.approved) nApproved += 1;
    else if (key.startsWith('pr:')) unreviewed.push(Number(key.slice(3)));
  }
  return {
    nApproved,
    nChanges,
    score: proportionalScore(nApproved, nChanges),
    unreviewed,
  };
}

/**
 * @param {Parameters<typeof scoreCommits>[0]} commits newest first
 * @param {Parameters<typeof scoreCommits>[0][number]} extra
 */
export function predict(commits, extra) {
  return scoreCommits([extra, ...commits].slice(0, COMMIT_DEPTH));
}

/** Smallest number of extra approvals that reaches minScore without adding changesets. */
export function approvalsNeeded(approved, total, minScore) {
  for (let add = 0; add <= total - approved; add += 1) {
    if (proportionalScore(approved + add, total) >= minScore) return add;
  }
  return total - approved + 1;
}

function gh(args, token) {
  const env = { ...process.env };
  if (token) env.GH_TOKEN = token;
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', env, maxBuffer: 20_000_000 }));
}

function codeReviewFloor(root = ROOT) {
  const floor = JSON.parse(readFileSync(path.join(root, 'docs/scorecard-floor.json'), 'utf8'));
  const min = floor.checks?.['Code-Review'];
  if (typeof min !== 'number') throw new Error('docs/scorecard-floor.json has no Code-Review floor');
  return min;
}

/**
 * @param {string} repo owner/name
 * @param {string} [token]
 * @param {number | null} [pullRequest]
 */
export function loadWindow(repo, token, pullRequest = null) {
  const [owner, name] = repo.split('/');
  const query = `query {
    repository(owner: "${owner}", name: "${name}") {
      defaultBranchRef {
        target {
          ... on Commit {
            history(first: ${COMMIT_DEPTH}) {
              nodes {
                oid
                author { user { login } }
                associatedPullRequests(first: 5) {
                  nodes {
                    number
                    author { __typename login }
                    mergedBy { login }
                    reviews(first: 30) { nodes { state author { login } } }
                  }
                }
              }
            }
          }
        }
      }
      ${pullRequest ? `pullRequest(number: ${Number(pullRequest)}) {
        number
        author { __typename login }
        mergedBy { login }
        reviews(first: 30) { nodes { state author { login } } }
      }` : ''}
    }
  }`;
  const data = gh(['api', 'graphql', '-f', `query=${query}`], token);
  const repoData = data.data.repository;
  const nodes = repoData.defaultBranchRef.target.history.nodes;
  const commits = nodes.map((node) => {
    const pr = (node.associatedPullRequests.nodes || []).find((item) => item.mergedBy) || node.associatedPullRequests.nodes[0] || null;
    return {
      sha: node.oid,
      authorLogin: node.author?.user?.login || '',
      pr: pr ? mapPr(pr) : null,
    };
  });
  const extra = repoData.pullRequest
    ? { sha: `pr-${repoData.pullRequest.number}`, pr: mapPr(repoData.pullRequest) }
    : null;
  return { commits, extra };
}

function mapPr(pr) {
  return {
    number: pr.number,
    authorLogin: pr.author?.login || '',
    authorIsBot: pr.author?.__typename === 'Bot',
    mergedBy: pr.mergedBy?.login || '',
    reviews: (pr.reviews?.nodes || []).map((review) => ({ state: review.state, login: review.author?.login || '' })),
  };
}

/**
 * @param {{ score: number }} predicted
 * @param {{ pr: { number: number, authorIsBot?: boolean, authorLogin?: string, mergedBy?: string, reviews?: { state?: string, login?: string }[] } } | null} extra
 * @param {number} min
 */
export function gateProblems(predicted, extra, min) {
  const problems = [];
  if (extra && !extra.pr.authorIsBot && !changesetApproved(extra.pr)) {
    problems.push(`Pull request ${extra.pr.number} has no approving review from someone other than the author.`);
  }
  if (predicted.score < min) problems.push(report(predicted, min, 'Predicted Code-Review'));
  return problems;
}

function report(result, min, label) {
  const lines = [
    `${label} ${result.nApproved}/${result.nChanges} score ${result.score}. Floor is ${min}.`,
  ];
  if (result.score < min) {
    const need = approvalsNeeded(result.nApproved, result.nChanges, min);
    lines.push(`Need ${need} more changeset${need === 1 ? '' : 's'} approved by someone other than the author.`);
    if (result.unreviewed.length) lines.push(`Unreviewed pull requests: ${result.unreviewed.join(', ')}.`);
    lines.push('Do not lower the Code-Review floor.');
  }
  return lines.join('\n');
}

function assertRepo(repo) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) throw new Error('GITHUB_REPOSITORY is not owner/name');
  return repo;
}

function main() {
  const repo = assertRepo(process.env.GITHUB_REPOSITORY || 'shahvatsalofficial/rachnasutra');
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';
  const pullRequest = process.env.PR_NUMBER ? Number(process.env.PR_NUMBER) : null;
  if (pullRequest !== null && (!Number.isInteger(pullRequest) || pullRequest < 1)) {
    throw new Error('PR_NUMBER is not a positive integer');
  }
  const min = codeReviewFloor();
  const { commits, extra } = loadWindow(repo, token, pullRequest);
  const current = scoreCommits(commits);
  if (!extra) {
    const text = report(current, min, 'Code-Review window');
    if (current.score < min) {
      console.error(text);
      process.exit(1);
    }
    console.log(text);
    return;
  }
  // A human squash adds one commit. Dependabot merge commits add the merge plus the bump.
  const slots = extra.pr.authorIsBot ? [extra, { ...extra, sha: `${extra.sha}-bump` }] : [extra];
  const predicted = scoreCommits([...slots, ...commits].slice(0, COMMIT_DEPTH));
  const problems = gateProblems(predicted, extra, min);
  if (problems.length) {
    for (const problem of problems) console.error(problem);
    console.error(report(current, min, 'Current main'));
    process.exit(1);
  }
  console.log(report(predicted, min, `Code-Review if pull request ${extra.pr.number} merges`));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
