// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline checks for GitHub About text, the README opening, the social preview and community files.
import { readFileSync } from 'node:fs';
import { ROOT, SITE, at, has, main, read, readJson, rootArg } from './lib/check.mjs';

export const FILE = 'docs/seo/repo-metadata.json';
export const PREVIEW = 'docs/brand/social-preview.png';
const COMMUNITY = ['CITATION.cff', 'LICENSE', 'SECURITY.md', 'CONTRIBUTING.md', '.github/ISSUE_TEMPLATE/bug.yml', '.github/ISSUE_TEMPLATE/docs.yml', '.github/ISSUE_TEMPLATE/false-positive.yml', '.github/ISSUE_TEMPLATE/rule-request.yml'];

export function pngSize(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export function checkMeta(meta) {
  const errors = [];
  if (typeof meta?.description !== 'string' || meta.description.length < 40 || meta.description.length > 350) errors.push('description must be 40 to 350 characters');
  if (!/UI\/UX audit/i.test(meta?.description ?? '')) errors.push('description misses UI/UX audit');
  if (!/\boffline\b/i.test(meta?.description ?? '')) errors.push('description misses offline');
  if (meta?.homepage !== `${SITE}/`) errors.push('homepage must be the GitHub Pages site');
  const topics = meta?.topics;
  if (!Array.isArray(topics) || topics.length < 10 || topics.length > 20) errors.push('topics must number 10 to 20');
  else if (new Set(topics).size !== topics.length || topics.some((t) => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(t))) errors.push('topics must be unique lowercase names');
  return errors;
}

export function checkReadme(text) {
  const errors = [];
  const h1 = [...text.replace(/```[\s\S]*?```/g, '').matchAll(/^# .+$/gm)];
  if (h1.length !== 1) errors.push(`README has ${h1.length} H1 headings`);
  else if (!/UI\/UX audit/i.test(h1[0][0])) errors.push('README H1 misses UI/UX audit');
  const body = text.split('\n').filter((l) => l.trim() && !l.startsWith('#') && !l.startsWith('<') && !l.startsWith('[![') && !l.startsWith('![') && !l.startsWith('**') && !l.startsWith('>') && !l.startsWith('<!--'));
  const sentences = body.join(' ').split(/(?<=\.)\s+/).filter(Boolean);
  const lead = sentences.slice(0, 2).join(' ');
  if (sentences.length < 2) errors.push('README needs two opening sentences');
  for (const need of [/UI\/UX audit/i, /front-end|teams|developers/i, /report|evidence/i]) if (!need.test(lead)) errors.push(`README opening misses ${need}`);
  if (!/^npx rachnasutra audit \.$/m.test(text)) errors.push('README has no one-line install command');
  if (!/^## Contents$/m.test(text)) errors.push('README has no table of contents');
  if (!/\[!\[npm\]/.test(text)) errors.push('README has no badges');
  if (!text.includes('30-comparison.html') && !text.includes('### Compare')) errors.push('README has no Compare link');
  if (!text.includes('16-validation-and-benchmarks') && !text.includes('### Benchmarks')) errors.push('README has no Benchmarks link');
  if (!/!\[[^\]]+\]\([^)]+\.(?:png|gif)\)/.test(text)) errors.push('README has no screenshot');
  return errors;
}

export function check(root = ROOT) {
  if (!has(FILE, root)) return [`${FILE}: missing`];
  const errors = checkMeta(readJson(FILE, root));
  errors.push(...checkReadme(read('README.md', root)));
  const keywords = has('docs/seo/keywords.md', root) ? read('docs/seo/keywords.md', root) : '';
  const about = `${readJson(FILE, root).description}\n${read('README.md', root)}\n${has('documents/rachnasutra/html/index.html', root) ? read('documents/rachnasutra/html/index.html', root) : ''}`;
  for (const phrase of ['UI/UX audit', 'accessibility audit', 'WCAG']) {
    if (!keywords.includes(phrase)) errors.push(`docs/seo/keywords.md: missing ${phrase}`);
    if (!about.toLowerCase().includes(phrase.toLowerCase())) errors.push(`phrase missing from About, README or Pages: ${phrase}`);
  }
  if (!has(PREVIEW, root)) errors.push(`${PREVIEW}: missing`);
  else {
    const size = pngSize(readFileSync(at(PREVIEW, root)));
    if (!size || size.width !== 1280 || size.height !== 640) errors.push(`${PREVIEW}: size is ${size ? `${size.width}x${size.height}` : 'not a PNG'}`);
  }
  const home = has('documents/rachnasutra/html/index.html', root) ? read('documents/rachnasutra/html/index.html', root) : '';
  if (!home) errors.push('NOT_RUN: docs home is not built');
  else if (!home.includes(`${SITE}/images/social-preview.png`)) errors.push('home og:image does not use the social preview');
  for (const f of COMMUNITY) if (!has(f, root)) errors.push(`${f}: missing`);
  const version = readJson('package.json', root).version;
  const notes = read('CHANGELOG.md', root);
  if (!notes.includes(`## ${version}`) || !/What changed for me:/.test(notes)) errors.push('CHANGELOG release notes miss What changed for me');
  return errors;
}

main(import.meta.url, 'check-repo-metadata', () => check(rootArg()));
