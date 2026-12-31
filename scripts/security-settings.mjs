// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Checks repository security settings. --apply turns them on.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { flag, gh, main } from './lib/check.mjs';
import { repo } from './lib/github.mjs';

export const WANTED = {
  secretScanning: true,
  pushProtection: true,
  dependabotAlerts: true,
  dependabotSecurityUpdates: true,
  privateVulnerabilityReporting: true,
  defaultToken: 'read',
};

export function compare(live) {
  if (!live || typeof live !== 'object') return ['NOT_RUN: no settings'];
  return Object.entries(WANTED).flatMap(([k, v]) => {
    if (live[k] === undefined || live[k] === null) return [`NOT_RUN ${k}: unreadable`];
    return live[k] === v ? [] : [`${k}: expected ${v}, found ${live[k]}`];
  });
}

const get = (p) => JSON.parse(gh(['api', `repos/${repo()}${p}`]));
const tryGet = (fn) => { try { return fn(); } catch { return null; } };

function readLive() {
  const sa = tryGet(() => get('').security_and_analysis) ?? {};
  const on = (k) => (sa[k] ? sa[k].status === 'enabled' : null);
  const alerts = spawnSync('gh', ['api', '-i', `repos/${repo()}/vulnerability-alerts`], { encoding: 'utf8' });
  const code = /HTTP\/\S+ (\d+)/.exec(alerts.stdout ?? '')?.[1];
  return {
    secretScanning: on('secret_scanning'),
    pushProtection: on('secret_scanning_push_protection'),
    dependabotAlerts: code === '204' ? true : code === '404' ? false : null,
    dependabotSecurityUpdates: tryGet(() => get('/automated-security-fixes').enabled),
    privateVulnerabilityReporting: tryGet(() => get('/private-vulnerability-reporting').enabled),
    defaultToken: tryGet(() => get('/actions/permissions/workflow').default_workflow_permissions),
  };
}

function applyAll() {
  const put = (p) => gh(['api', '--method', 'PUT', `repos/${repo()}${p}`]);
  gh(['api', '--method', 'PATCH', `repos/${repo()}`, '--input', '-'], { input: JSON.stringify({ security_and_analysis: { secret_scanning: { status: 'enabled' }, secret_scanning_push_protection: { status: 'enabled' } } }) });
  put('/vulnerability-alerts');
  put('/automated-security-fixes');
  put('/private-vulnerability-reporting');
  gh(['api', '--method', 'PUT', `repos/${repo()}/actions/permissions/workflow`, '-f', 'default_workflow_permissions=read']);
}

main(import.meta.url, 'security-settings', () => {
  const file = flag('--live');
  if (typeof file === 'string') return compare(JSON.parse(readFileSync(file, 'utf8')));
  if (flag('--apply') === true) applyAll();
  return compare(readLive());
});
