// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline SEO checks over the built docs site. No network.
import { statSync } from 'node:fs';
import { pages, weight } from './check-site.mjs';
import { HTML, ROOT, SITE, at, has, main, read, rootArg, unesc } from './lib/check.mjs';
import { cardName, faqPairs } from './seo.mjs';

export const TITLE_MAX = 60;
export const DESC_MAX = 155;
const VERIFY = ['google-site-verification', 'BingSiteAuth.xml'];

const meta = (html, name) => unesc(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1] ?? '');
const tag = (html, re) => unesc(re.exec(html)?.[1] ?? '');

export function checkPage(name, html, seen) {
  const errors = [];
  const title = tag(html, /<title>([^<]*)<\/title>/);
  const desc = meta(html, 'description');
  if (!title) errors.push(`${name}: missing title`);
  else if (title.length > TITLE_MAX) errors.push(`${name}: title is ${title.length} characters`);
  else if (seen.titles.has(title)) errors.push(`${name}: duplicate title`);
  else seen.titles.add(title);
  if (!desc) errors.push(`${name}: missing description`);
  else if (desc.length > DESC_MAX) errors.push(`${name}: description is ${desc.length} characters`);
  else if (seen.descs.has(desc)) errors.push(`${name}: duplicate description`);
  else seen.descs.add(desc);
  const canonical = tag(html, /<link rel="canonical" href="([^"]+)"/);
  const want = name === 'index.html' ? `${SITE}/` : `${SITE}/${name}`;
  if (canonical !== want) errors.push(`${name}: canonical is ${canonical || 'missing'}`);
  if (!canonical.startsWith(`${SITE}/`) && canonical !== `${SITE}/`) errors.push(`${name}: canonical host`);
  const h1 = [...html.matchAll(/<h1\b/g)].length;
  if (h1 !== 1) errors.push(`${name}: ${h1} h1 elements`);
  for (const [, alt] of html.matchAll(/<img\b([^>]*)>/g)) if (!/\salt="/.test(alt)) errors.push(`${name}: image without alt`);
  if (/noindex/i.test(html)) errors.push(`${name}: noindex`);
  if (/[?&]/.test(canonical)) errors.push(`${name}: canonical is not a clean URL`);
  for (const key of ['og:title', 'og:description', 'og:image', 'og:url']) if (!meta(html, key)) errors.push(`${name}: missing ${key}`);
  if (!/<meta name="twitter:card"/.test(html)) errors.push(`${name}: missing twitter card`);
  const image = meta(html, 'og:image');
  const wantImage = name === 'index.html' ? `${SITE}/images/social-preview.png` : `${SITE}/${cardName(name)}`;
  if (image && image !== wantImage) errors.push(`${name}: share image is not the page card`);
  let data;
  try { data = JSON.parse(tag(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/)); } catch { errors.push(`${name}: JSON-LD is not JSON`); }
  const graph = data?.['@graph'] ?? [];
  const app = graph.find((n) => n['@type'] === 'SoftwareApplication');
  if (!app) errors.push(`${name}: no SoftwareApplication`);
  else {
    for (const key of ['name', 'applicationCategory', 'operatingSystem', 'license', 'codeRepository']) if (!app[key]) errors.push(`${name}: SoftwareApplication missing ${key}`);
    if (app.offers?.price !== '0') errors.push(`${name}: offer is not free`);
  }
  if (!graph.some((n) => n['@type'] === 'BreadcrumbList')) errors.push(`${name}: no BreadcrumbList`);
  const faq = faqPairs(html);
  const node = graph.find((n) => n['@type'] === 'FAQPage');
  if (faq.length && !node) errors.push(`${name}: FAQ is visible but FAQPage is missing`);
  if (node) {
    const got = (node.mainEntity ?? []).map((q) => `${q.name}\n${q.acceptedAnswer?.text}`);
    const wantFaq = faq.map((f) => `${f.question}\n${f.answer}`);
    if (got.join('\n') !== wantFaq.join('\n')) errors.push(`${name}: FAQPage text differs from the visible FAQ`);
  }
  return errors;
}

export function check(root = ROOT) {
  if (!has(HTML, root)) return ['NOT_RUN: docs site is not built'];
  const errors = [];
  const seen = { titles: new Set(), descs: new Set() };
  const names = pages(root).filter((n) => n !== '404.html');
  const size = (f) => (has(`${HTML}/${f}`, root) ? statSync(at(`${HTML}/${f}`, root)).size : 0);
  for (const name of names) {
    const html = read(`${HTML}/${name}`, root);
    errors.push(...checkPage(name, html, seen));
    if (!has(`${HTML}/${cardName(name)}`, root)) errors.push(`${name}: share card missing`);
    const w = weight(name, html, size);
    if (w >= 300 * 1024) errors.push(`${name}: ${w} bytes`);
  }
  if (!has(`${HTML}/404.html`, root)) errors.push('404.html: missing');
  else if (!/noindex/.test(read(`${HTML}/404.html`, root))) errors.push('404.html: missing noindex');
  const sitemap = has(`${HTML}/sitemap.xml`, root) ? read(`${HTML}/sitemap.xml`, root) : '';
  if (!sitemap) errors.push('sitemap.xml: missing');
  for (const name of names) {
    const loc = name === 'index.html' ? `${SITE}/` : `${SITE}/${name}`;
    if (!sitemap.includes(`<loc>${loc}</loc>`)) errors.push(`sitemap.xml: missing ${name}`);
  }
  const robots = has(`${HTML}/robots.txt`, root) ? read(`${HTML}/robots.txt`, root) : '';
  if (!robots.includes(`Sitemap: ${SITE}/sitemap.xml`)) errors.push('robots.txt: missing sitemap');
  if (/Disallow:\s*\/\s*$/m.test(robots)) errors.push('robots.txt: blocks the site');
  const home = has(`${HTML}/index.html`, root) ? read(`${HTML}/index.html`, root) : '';
  for (const href of ['16-validation-and-benchmarks.html', '30-comparison.html', '03-architecture.html', '14-faq-and-glossary.html']) {
    if (!home.includes(`href="${href}"`)) errors.push(`index.html: no link to ${href}`);
  }
  for (const name of ['16-validation-and-benchmarks.html', '30-comparison.html', '03-architecture.html', '14-faq-and-glossary.html']) {
    if (has(`${HTML}/${name}`, root) && !read(`${HTML}/${name}`, root).includes('href="index.html"')) errors.push(`${name}: no link back home`);
  }
  if (!home.includes('Sutra family')) errors.push('index.html: no Sutra family links');
  const keywords = has('docs/seo/keywords.md', root) ? read('docs/seo/keywords.md', root) : '';
  if (!keywords) errors.push('docs/seo/keywords.md: missing');
  const about = `${has('README.md', root) ? read('README.md', root) : ''}\n${home}\n${keywords}`;
  for (const phrase of ['UI/UX audit', 'accessibility audit', 'WCAG']) {
    if (!keywords.includes(phrase)) errors.push(`docs/seo/keywords.md: missing ${phrase}`);
    if (!about.toLowerCase().includes(phrase.toLowerCase())) errors.push(`phrase missing from README or home: ${phrase}`);
  }
  if (!has('docs/seo/manual-settings.md', root)) errors.push('docs/seo/manual-settings.md: missing');
  const present = VERIFY.filter((f) => has(`docs/seo/${f}`, root) || has(f, root));
  if (!present.length) console.log('check-seo: NOT_RUN search verification files are not in the repo');
  for (const f of present) {
    const copied = f === 'google-site-verification'
      ? pages(root).some((n) => n.startsWith('google') && n.endsWith('.html')) || has(`${HTML}/google-site-verification.html`, root)
      : has(`${HTML}/${f}`, root);
    if (!copied) errors.push(`${f}: not copied to the site`);
  }
  return errors;
}

main(import.meta.url, 'check-seo', () => check(rootArg()));
