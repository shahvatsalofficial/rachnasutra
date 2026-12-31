// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// The docs site menu and the generated changelog page.
import { DOCS, SITE } from './lib/check.mjs';

export const CHANGELOG_PAGE = `${DOCS}/34-changelog.md`;
export const MENU = [
  ['Home', 'index.html'],
  ['Benchmarks', '16-validation-and-benchmarks.html'],
  ['Compare', '30-comparison.html'],
  ['Architecture', '03-architecture.html'],
  ['FAQ', '14-faq-and-glossary.html'],
  ['Trust and security', '08-security-and-privacy.html'],
  ['Changelog', '34-changelog.html'],
  ['Roadmap', '12-roadmap-and-status.html'],
];
export const THEMES = ['auto', 'light', 'dark', 'mix'];
export const liveUrl = (page) => (page === 'index.html' ? `${SITE}/` : `${SITE}/${page}`);
export const readmeMenu = () => MENU.map(([l, p]) => `[${l}](${liveUrl(p)})`).join(' · ');

export function changelogPage(md) {
  const body = md.replace(/\r\n/g, '\n').replace(/^# .*\n/, '').replace(/^## Unreleased\n+(?=## )/m, '')
    .replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (_, p) => (p.startsWith(`${DOCS}/`) ? `](${p.slice(DOCS.length + 1)})` : `](../../${p})`));
  return `# Changelog\n\nThis page is generated from \`CHANGELOG.md\`.\n\n${body.trim()}\n`;
}
