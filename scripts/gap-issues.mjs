// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report only: checks that each gap's GitHub issue still exists and is open.
import { gh, main, readJson } from './lib/check.mjs';
import { repo } from './lib/github.mjs';

export function judge(gaps, live) {
  return gaps.flatMap((g) => {
    const i = live.find((x) => x.url === g.issue);
    if (!i) return [`${g.id}: ${g.issue} not found`];
    return i.state === 'OPEN' ? [] : [`${g.id}: ${g.issue} is ${i.state}`];
  });
}

main(import.meta.url, 'gap-issues', () => judge(readJson('data/gaps.json').gaps, JSON.parse(gh(['issue', 'list', '--repo', repo(), '--state', 'all', '--limit', '500', '--json', 'url,state']))));
