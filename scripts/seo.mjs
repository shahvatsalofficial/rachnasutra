// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Titles, descriptions, structured data and share cards for the docs site.
import { REPO, SITE, esc, unesc } from './lib/check.mjs';

export const HOME_TITLE = 'RachnaSutra AI: UI/UX and accessibility audit';
export const HOME_DESC = 'Free offline UI/UX audit and accessibility audit for front-end code. WCAG-oriented rules, file and line evidence, and a CI gate. No API key.';
export const FAMILY = [
  ['AccessSutra', 'https://github.com/shahvatsalofficial/accesssutra-ai'],
  ['EvalSutra', 'https://github.com/shahvatsalofficial/evalsutra'],
  ['IntentSutra', 'https://github.com/shahvatsalofficial/intentsutra-ai'],
  ['GovernSutra', 'https://github.com/shahvatsalofficial/governsutra-ai'],
];

const clip = (text, max) => {
  const s = text.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).trim()}…`;
};

export function pageTitle(d) {
  if (d.home) return HOME_TITLE;
  const short = d.title.replace(/`/g, '');
  const full = short.includes('RachnaSutra') ? short : `${short} - RachnaSutra AI`;
  return full.length <= 60 ? full : clip(short, 60);
}

export function pageDesc(d) {
  if (d.home) return HOME_DESC;
  const base = d.desc || `${d.title}. RachnaSutra AI documentation.`;
  return clip(base, 155);
}

export const cardName = (out) => `images/og/${out.replace(/\.html$/, '')}.svg`;

export function shareCard(title, desc) {
  const lines = [];
  let line = '';
  for (const word of title.split(' ')) {
    if (`${line} ${word}`.trim().length > 28) { lines.push(line.trim()); line = word; }
    else line = `${line} ${word}`;
  }
  if (line.trim()) lines.push(line.trim());
  const text = lines.slice(0, 3).map((l, i) => `<text x="72" y="${250 + i * 64}" fill="#f6efe6" font-size="52" font-family="Georgia, serif">${esc(l)}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${esc(title)}">
<rect width="1200" height="630" fill="#1c1410"/>
<rect x="0" y="0" width="16" height="630" fill="#c46a32"/>
<text x="72" y="120" fill="#f0a070" font-size="28" font-family="Segoe UI, sans-serif">RachnaSutra AI</text>
${text}
<text x="72" y="560" fill="#d9cfc3" font-size="24" font-family="Segoe UI, sans-serif">${esc(clip(desc, 70))}</text>
</svg>
`;
}

const plain = (html) => unesc(html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

export function faqPairs(html) {
  return [...html.matchAll(/<details\b[^>]*>\s*<summary>([\s\S]*?)<\/summary>[\s\S]*?<p>([\s\S]*?)<\/p>/g)].map((m) => ({
    question: plain(m[1]),
    answer: plain(m[2]),
  }));
}

export function jsonLd(d, html, url) {
  const crumbs = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
    ...(d.home ? [] : [{ '@type': 'ListItem', position: 2, name: d.group || 'Docs', item: url }, { '@type': 'ListItem', position: 3, name: d.title, item: url }]),
  ];
  const graph = [
    {
      '@type': 'SoftwareApplication',
      name: 'RachnaSutra AI',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Windows, Linux',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      license: 'https://www.apache.org/licenses/LICENSE-2.0',
      codeRepository: REPO,
      url: `${SITE}/`,
      author: { '@type': 'Person', name: 'Vatsal Shah', url: 'https://shahvatsal.com' },
    },
    { '@type': 'BreadcrumbList', itemListElement: crumbs },
  ];
  const faq = faqPairs(html);
  if (faq.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function familyLinks() {
  return FAMILY.map(([name, href]) => `<li><a href="${href}" rel="noopener">${name}</a></li>`).join('');
}
