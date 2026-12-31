// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Check the generated rachnasutra-action repository files.
import { ACTION_FILES, ACTION_REPO, buildActionRepo } from './build-action-repo.mjs';
import { PRODUCT_PAGE } from './product-page.mjs';
import { ROOT, SITE, has, list, main, read, readJson, rootArg } from './lib/check.mjs';

export function checkActionRepo(root = ROOT) {
  const errors = [];
  if (!has(ACTION_REPO, root)) return [`missing ${ACTION_REPO}`];
  const files = list(ACTION_REPO, root).map((f) => f.slice(ACTION_REPO.length + 1));
  const yml = files.filter((f) => f === 'action.yml' || f.endsWith('/action.yml'));
  if (yml.length !== 1 || yml[0] !== 'action.yml') errors.push(`need exactly one root action.yml, found ${yml.join(', ') || 'none'}`);
  for (const f of files) {
    if (f.startsWith('.github/') || f.includes('workflow')) errors.push(`unrelated file ${f}`);
    if (!ACTION_FILES.includes(f)) errors.push(`unrelated file ${f}`);
  }
  for (const f of ACTION_FILES) if (!files.includes(f)) errors.push(`missing ${f}`);
  if (errors.length) return errors;
  const built = buildActionRepo(root);
  for (const f of ACTION_FILES) {
    if (read(`${ACTION_REPO}/${f}`, root) !== built[f]) errors.push(`stale ${ACTION_REPO}/${f}`);
  }
  const manifest = read(`${ACTION_REPO}/action.yml`, root);
  if (!/^name: .+/m.test(manifest)) errors.push('action.yml missing name');
  if (!/^description: .+/m.test(manifest)) errors.push('action.yml missing description');
  if (!/^branding:\n {2}icon: .+\n {2}color: .+/m.test(manifest)) errors.push('action.yml missing branding');
  const readme = read(`${ACTION_REPO}/README.md`, root);
  if (!readme.includes('```yaml')) errors.push('README missing copy-paste example');
  if (!readme.includes('## Inputs') || !readme.includes('## Outputs')) errors.push('README missing inputs or outputs');
  for (const link of ['https://github.com/shahvatsalofficial/rachnasutra', `${SITE}/`, PRODUCT_PAGE]) {
    if (!readme.includes(link)) errors.push(`README missing ${link}`);
  }
  const version = readJson('package.json', root).version;
  if (!readme.includes(`version: ${version}`)) errors.push(`README example version is not ${version}`);
  return errors;
}

main(import.meta.url, 'check-action-repo', () => checkActionRepo(rootArg()));
