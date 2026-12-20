#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Enable auto-merge for a Dependabot pull request only when the diff is a
// patch or minor dependency bump and touches no product source.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED = /^(package\.json|package-lock\.json|\.github\/workflows\/[^/]+\.ya?ml)$/;
const LOCK_LINE = /^\s*"(?:version|resolved|integrity|[^"]+)":\s*"[^"]*",?\s*$/;
const USES_LINE = /^\s*(?:- )?uses: ([^@\s]+)@([0-9a-f]{40}) # v(\d+\.\d+\.\d+)\s*$/;

/** @param {string} version */
export function parseSemver(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(version);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

/** Patch, or minor when the major is above 0. A 0.x minor is treated as breaking. */
export function isSafeBump(from, to) {
  const before = parseSemver(from);
  const after = parseSemver(to);
  if (!before || !after) return false;
  if (after.major !== before.major) return false;
  if (before.major === 0 && after.minor !== before.minor) return false;
  if (after.minor !== before.minor) return after.minor > before.minor;
  return after.patch >= before.patch;
}

/**
 * @param {string[]} files
 * @param {string} diff
 */
export function reviewDependabotDiff(files, diff) {
  if (!files.length) return { ok: false, reason: 'pull request changes no files' };
  for (const file of files) {
    if (!ALLOWED.test(file)) return { ok: false, reason: `unexpected file ${file}` };
  }
  const lines = diff.split(/\r?\n/);
  /** @type {string[]} */
  const removedVersions = [];
  /** @type {string[]} */
  const addedVersions = [];
  /** @type {string[]} */
  const removedUses = [];
  /** @type {string[]} */
  const addedUses = [];
  let file = '';
  for (const line of lines) {
    if (line.startsWith('+++ b/')) {
      file = line.slice(6);
      continue;
    }
    if (!line.startsWith('+') && !line.startsWith('-')) continue;
    if (line.startsWith('+++') || line.startsWith('---')) continue;
    const body = line.slice(1);
    if (file === 'package-lock.json' || file === 'package.json') {
      if (file === 'package.json' && /^\s*"version":/.test(body) && !/devDependencies|dependencies/.test(body)) {
        // The package's own version line is checked by pairing below only when it changes.
      }
      const version = /^\s*"version":\s*"([^"]+)"/.exec(body);
      if (version) {
        if (file === 'package.json') return { ok: false, reason: 'package version changed' };
        (line.startsWith('-') ? removedVersions : addedVersions).push(version[1]);
        continue;
      }
      if (file === 'package-lock.json' && LOCK_LINE.test(body)) continue;
      if (file === 'package.json' && /^\s*"[^"]+":\s*"[^"]+",?\s*$/.test(body)) continue;
      return { ok: false, reason: `unexpected ${file} line: ${body.trim()}` };
    }
    if (file.startsWith('.github/workflows/')) {
      const uses = USES_LINE.exec(body);
      if (!uses) return { ok: false, reason: `unexpected workflow line: ${body.trim()}` };
      (line.startsWith('-') ? removedUses : addedUses).push(`${uses[1]}@${uses[3]}`);
      continue;
    }
  }
  if (removedVersions.length !== addedVersions.length) {
    return { ok: false, reason: 'dependency version lines do not pair' };
  }
  for (let i = 0; i < removedVersions.length; i += 1) {
    if (!isSafeBump(removedVersions[i], addedVersions[i])) {
      return { ok: false, reason: `unsafe bump ${removedVersions[i]} -> ${addedVersions[i]}` };
    }
  }
  if (removedUses.length !== addedUses.length) {
    return { ok: false, reason: 'workflow pin lines do not pair' };
  }
  for (let i = 0; i < removedUses.length; i += 1) {
    const [beforeAction, beforeVersion] = splitPin(removedUses[i]);
    const [afterAction, afterVersion] = splitPin(addedUses[i]);
    if (beforeAction !== afterAction) return { ok: false, reason: `action changed ${beforeAction} -> ${afterAction}` };
    if (!isSafeBump(beforeVersion, afterVersion)) {
      return { ok: false, reason: `unsafe action bump ${beforeVersion} -> ${afterVersion}` };
    }
  }
  return { ok: true, reason: 'patch or minor dependency bump' };
}

/** GITHUB_TOKEN cannot merge a pull request that changes a workflow file. */
export function needsWorkflowToken(files) {
  return files.some((file) => file.startsWith('.github/workflows/'));
}

function splitPin(pin) {
  const at = pin.lastIndexOf('@');
  return [pin.slice(0, at), pin.slice(at + 1)];
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 20_000_000 });
}

function main() {
  const repo = process.env.GITHUB_REPOSITORY || '';
  const number = Number(process.env.PR_NUMBER || '');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) throw new Error('GITHUB_REPOSITORY is not owner/name');
  if (!Number.isInteger(number) || number < 1) throw new Error('PR_NUMBER is not a positive integer');
  const pr = JSON.parse(gh(['api', `repos/${repo}/pulls/${number}`]));
  if (pr.user?.login !== 'dependabot[bot]') {
    console.log('skip: pull request is not from dependabot[bot]');
    return;
  }
  const files = gh(['api', `repos/${repo}/pulls/${number}/files`, '--paginate', '--jq', '.[].filename'])
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const diff = gh(['pr', 'diff', String(number), '--repo', repo]);
  const review = reviewDependabotDiff(files, diff);
  if (!review.ok) {
    console.log(`skip: ${review.reason}`);
    return;
  }
  if (needsWorkflowToken(files)) {
    console.log('skip: workflow file change needs a token with workflow permission');
    return;
  }
  const sha = pr.head?.sha;
  if (!/^[0-9a-f]{40}$/.test(sha || '')) throw new Error('pull request head sha is missing');
  gh(['pr', 'merge', String(number), '--repo', repo, '--auto', '--squash', '--match-head-commit', sha]);
  console.log(`auto-merge enabled for #${number} at ${sha}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
