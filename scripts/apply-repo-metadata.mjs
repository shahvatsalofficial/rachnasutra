// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Sets the GitHub About text, homepage and topics from docs/seo/repo-metadata.json.
// Dry run unless --apply is given.
import { flag, gh, main, readJson } from './lib/check.mjs';
import { repo } from './lib/github.mjs';
import { FILE, checkMeta } from './check-repo-metadata.mjs';

main(import.meta.url, 'apply-repo-metadata', () => {
  const meta = readJson(FILE);
  const errors = checkMeta(meta);
  if (errors.length) return errors;
  const name = repo();
  console.log(`${name}: ${meta.description}`);
  console.log(`homepage ${meta.homepage}`);
  console.log(`topics ${meta.topics.join(', ')}`);
  if (!flag('--apply')) {
    console.log('dry run; pass --apply to set the live repository');
    return [];
  }
  gh(['api', '-X', 'PATCH', `repos/${name}`, '-f', `description=${meta.description}`, '-f', `homepage=${meta.homepage}`]);
  gh(['api', '-X', 'PUT', `repos/${name}/topics`, '-f', `names[]=${meta.topics[0]}`, ...meta.topics.slice(1).flatMap((t) => ['-f', `names[]=${t}`])]);
  console.log('applied');
  return [];
});
