// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report-only compare of the Action default version and npm latest.
import { read, readJson } from './lib/check.mjs';

export function actionDefault(yml) {
  return /^  version:\n(?: {4}.*\n)*? {4}default: (\S+)$/m.exec(yml)?.[1] ?? null;
}

export function judgeVersions({ pkg, action, npmVersion, npmOk }) {
  if (!npmOk) return { state: 'NOT_RUN', line: 'action-npm: NOT_RUN npm cannot be reached' };
  if (!action) return { state: 'DRIFT', line: 'action-npm: DRIFT action.yml has no default version' };
  if (pkg !== action) return { state: 'DRIFT', line: `action-npm: DRIFT package ${pkg} action ${action}` };
  if (npmVersion !== action) return { state: 'DRIFT', line: `action-npm: DRIFT action ${action} npm ${npmVersion}` };
  return { state: 'PASS', line: `action-npm: package ${pkg} action ${action} npm ${npmVersion}` };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/action-npm-report.mjs')) {
  const pkg = readJson('package.json').version;
  const action = actionDefault(read('action/action.yml'));
  try {
    const res = await fetch('https://registry.npmjs.org/rachnasutra/latest', { headers: { 'user-agent': 'rachnasutra-action-npm' } });
    if (!res.ok) {
      const out = judgeVersions({ pkg, action, npmOk: false });
      console.log(out.line);
      process.exitCode = 1;
    } else {
      const body = await res.json();
      const out = judgeVersions({ pkg, action, npmVersion: body.version, npmOk: true });
      console.log(out.line);
      if (out.state !== 'PASS') process.exitCode = 1;
    }
  } catch (err) {
    console.log(`action-npm: NOT_RUN ${err.message}`);
    process.exitCode = 1;
  }
}
