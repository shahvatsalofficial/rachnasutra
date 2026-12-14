// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import test from 'node:test';
import assert from 'node:assert/strict';
import { groupStories, readStoryIndex, storyUrl } from '../dist/stories.js';

const index = JSON.stringify({
  entries: {
    'button--primary': { id: 'button--primary', title: 'Button', name: 'Primary', type: 'story' },
    'button--docs': { id: 'button--docs', title: 'Button', name: 'Docs', type: 'docs' },
  },
});

test('story index skips docs and groups a failing story', () => {
  const entries = readStoryIndex(index);
  assert.deepEqual(entries, [{ id: 'button--primary', title: 'Button', name: 'Primary' }]);
  const groups = groupStories([
    { id: 'button--primary', title: 'Button', viewport: 320, theme: 'light', overflow: 0, axe: ['button-name'] },
    { id: 'button--primary', title: 'Button', viewport: 1440, theme: 'dark', overflow: 0, axe: [] },
  ]);
  assert.equal(groups[0].pass, false);
  assert.equal(groups[0].findings, 1);
  const url = new URL(storyUrl('http://127.0.0.1:9/', 'button--primary', 'dark'));
  assert.equal(url.pathname, '/iframe.html');
  assert.equal(url.searchParams.get('globals'), 'theme:dark');
});
