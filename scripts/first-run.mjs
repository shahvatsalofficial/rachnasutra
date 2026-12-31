// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Runs the README first-run path. Exit 0 on the clean fixture.
import { main, node, at } from './lib/check.mjs';

main(import.meta.url, 'first-run', () => {
  const res = node([at('dist/cli.js'), 'audit', 'fixtures/good-ui', '--no-report']);
  if (res.status !== 0) return [`first-run exit ${res.status}: ${(res.stderr || res.stdout || '').slice(0, 300)}`];
  return [];
});
