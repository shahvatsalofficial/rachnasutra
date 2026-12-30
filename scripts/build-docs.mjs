// Builds the HTML documentation site from the Markdown sources. No dependencies.
// Usage: node scripts/build-docs.mjs
import { mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { parseFaq, withFaq, faqJson } from './faq.mjs';
import { generate } from './gen-docs.mjs';
import { esc, renderPage, stripMarkers } from './lib/markdown.mjs';
import { MENU as TOPNAV, THEMES } from './site.mjs';
import { check as checkSite } from './check-site.mjs';
import { check as checkSeo } from './check-seo.mjs';
import { cardName, familyLinks, jsonLd, pageDesc, pageTitle, shareCard } from './seo.mjs';
import { questions } from './aeo.mjs';
import { check as checkAeo } from './check-aeo.mjs';
import { check as checkProduct } from './check-product-page.mjs';
import { PRODUCT_LINK, PRODUCT_PAGE } from './product-page.mjs';
import { renderRobots, writeMirrors } from './aieo.mjs';
import { check as checkAieo } from './check-aieo.mjs';
import { check as checkLaunch } from './check-launch.mjs';
import { readJson } from './lib/check.mjs';

await generate();

const root = path.resolve(import.meta.dirname, '..');
const srcDir = path.join(root, 'documents', 'rachnasutra');
const outDir = path.join(srcDir, 'html');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const REPO = 'https://github.com/shahvatsalofficial/rachnasutra';
const SITE = 'https://shahvatsalofficial.github.io/rachnasutra';

const CSS = readFileSync(path.join(import.meta.dirname, 'docs-style.css'), 'utf8');
const JS = readFileSync(path.join(import.meta.dirname, 'docs-script.js'), 'utf8');

// Sidebar groups and reading order. Files are matched by their number prefix.
const GROUPS = [
  ['Start here', ['00', '18', '23', '19', '05', '20', '24']],
  ['Understand', ['01', '02', '03', '07', '21']],
  ['Reference', ['04', '06', '15', '22', '14', '25']],
  ['Trust and evidence', ['08', '09', '10', '16', '30', '31', '32', '33', '17']],
  ['Operate and contribute', ['11', '27', '26', '28', '29', '34', '35', '12', '13']],
];
const files = readdirSync(srcDir).filter((f) => /^\d\d-.*\.md$/.test(f)).sort();
const loaded = files.map((f) => {
  const md = stripMarkers(readFileSync(path.join(srcDir, f), 'utf8'));
  const title = /^#\s+(.*)$/m.exec(md)?.[1].replace(/`/g, '') ?? f;
  const desc = (md.split('\n').find((l) => l.trim() && !l.startsWith('#') && !l.startsWith('>') && !l.startsWith('|') && !l.startsWith('-') && !l.startsWith('!')) ?? '').replace(/[*`[\]]/g, '').replace(/\(([^)]+)\)/g, '').slice(0, 200);
  const { html, toc } = renderPage(f, md);
  return { num: f.slice(0, 2), file: f, out: f.replace(/\.md$/, '.html'), title, desc, html, toc, text: md.replace(/\]\([^)]*\)/g, ' ').replace(/[#*`|>\-[\]]/g, ' ').replace(/\s+/g, ' ') };
});
const listed = new Set(GROUPS.flatMap(([, n]) => n));
const groups = GROUPS.map(([name, nums]) => ({ name, items: nums.map((n) => loaded.find((d) => d.num === n)).filter(Boolean) }));
const extra = loaded.filter((d) => !listed.has(d.num));
if (extra.length) groups.push({ name: 'More', items: extra });
const docs = groups.flatMap((g) => g.items);
docs.forEach((d) => { d.group = groups.find((g) => g.items.includes(d)).name; });

// Optional hand-written landing page: documents/rachnasutra/home.html (an HTML fragment).
// Facts the home page quotes are read from the repository so they cannot go stale.
async function facts() {
  let rules = '?';
  try { rules = String((await import('../dist/rules.js')).RULE_CATALOG.length); } catch { /* dist not built */ }
  const tests = /^ℹ tests (\d+)/m.exec(existsSync(path.join(srcDir, 'evidence', 'test-results.txt')) ? readFileSync(path.join(srcDir, 'evidence', 'test-results.txt'), 'utf8') : '')?.[1] ?? '?';
  const skills = existsSync(path.join(root, 'skills')) ? String(readdirSync(path.join(root, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory()).length) : '13';
  return { version: pkg.version, rules, tests, skills };
}
const F = await facts();
const fill = (h) => h.replace(/\{\{(version|rules|tests|skills)\}\}/g, (_, k) => F[k]);
const homePath = path.join(srcDir, 'home.html');
const home = existsSync(homePath)
  ? { file: 'home.html', out: 'index.html', home: true, group: '', title: 'RachnaSutra AI: UI/UX audit and accessibility agent skills for Claude Code, Cursor, Codex, Copilot and Gemini CLI', desc: 'Open-source UI/UX and accessibility auditor. One command writes Markdown, HTML and JSON reports with file and line evidence, a fix-and-verify loop, a CI gate, and 13 agent skills. No API key, no telemetry.', html: fill(readFileSync(homePath, 'utf8')), toc: [], text: fill(readFileSync(homePath, 'utf8')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }
  : null;

const searchIndex = [...(home ? [home] : []), ...docs].map((d) => ({ t: d.title.length > 80 ? 'RachnaSutra AI home' : d.title, u: d.out, x: d.text.slice(0, d.file?.startsWith('14-') ? 8000 : 2500) }));

const THEME_INIT = "(function(){var r=document.documentElement,t=null;try{t=localStorage.getItem('rs-theme')}catch(e){}var c=(t==='light'||t==='dark'||t==='mix')?t:'auto';r.setAttribute('data-theme-choice',c);r.setAttribute('data-theme',c==='auto'?(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):c)})()";
const GH_ICON = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>';
const MENU = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';

function page(d, idx) {
  const prev = d.home ? null : docs[idx - 1];
  const next = d.home ? docs[0] : docs[idx + 1];
  const navItem = (x) => `<li><a href="${x.out}"${x === d ? ' aria-current="page"' : ''}>${esc(x.title)}</a></li>`;
  const nav = `<li><a href="index.html"${d.home ? ' aria-current="page"' : ''}>Home</a></li>${groups.map((g) => `<li class="grp"><span>${esc(g.name)}</span><ol>${g.items.map(navItem).join('')}</ol></li>`).join('')}`;
  const toc = d.toc.length ? `<nav class="toc" aria-label="On this page"><h2>On this page</h2><ul>${d.toc.map((t) => `<li class="l${t.level}"><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ul></nav>` : '';
  const title = pageTitle(d);
  const desc = pageDesc(d);
  const url = d.home ? `${SITE}/` : `${SITE}/${d.out}`;
  const card = cardName(d.out);
  const topnav = TOPNAV.map(([l, h]) => `<a href="${h}"${h === d.out ? ' aria-current="page"' : ''}>${l}</a>`).join('');
  const pager = d.home ? '' : `<nav class="pager" aria-label="Previous and next">
${prev ? `<a class="prev" href="${prev.out}"><span>Previous</span>${esc(prev.title)}</a>` : '<span></span>'}
${next ? `<a class="next" href="${next.out}"><span>Next</span>${esc(next.title)}</a>` : '<span></span>'}
</nav>`;
  const body = d.home
    ? `<main id="content" class="home-main" tabindex="-1"><article>\n${d.html}\n</article></main>`
    : `<div class="layout">
<aside id="sidebar" class="sidebar"><nav aria-label="Documentation"><ol>${nav}</ol></nav></aside>
<main id="content" class="content" tabindex="-1">
<article>
${d.html}
</article>
${pager}
</main>
${toc}
</div>`;
  const ld = { '@context': 'https://schema.org', '@type': d.home ? 'SoftwareApplication' : 'TechArticle', ...(d.home ? { name: 'RachnaSutra AI', applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows, Linux', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } } : { headline: d.title }), description: d.desc, author: { '@type': 'Person', name: 'Vatsal Shah', url: 'https://shahvatsal.com' }, inLanguage: 'en', license: 'https://www.apache.org/licenses/LICENSE-2.0' };
  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>${THEME_INIT}</script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="Vatsal Shah">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="${d.home ? 'website' : 'article'}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${d.home ? `${SITE}/images/social-preview.png` : `${SITE}/${card}`}">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:image" content="${SITE}/${card}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${url}">
<link rel="alternate" type="text/markdown" href="${d.out.replace(/\.html$/, '.md')}">
<link rel="icon" href="images/favicon.svg" type="image/svg+xml">
<link rel="icon" href="images/favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="images/apple-touch-icon.png">
<link rel="manifest" href="site.webmanifest">
<meta name="color-scheme" content="light dark">
<script type="application/ld+json">${JSON.stringify(jsonLd(d, d.html, url))}</script>
<link rel="stylesheet" href="docs.css">
</head>
<body class="${d.home ? 'is-home' : ''}">
<a class="skip" href="#content">Skip to content</a>
<header class="topbar">
<div class="topbar-in">
${d.home ? '' : `<button class="menu-btn" aria-controls="sidebar" aria-expanded="false" aria-label="Open navigation">${MENU}</button>`}
<a class="brand" href="index.html" aria-label="RachnaSutra AI"><img class="logo logo-light" src="images/logo.svg" alt="" width="32" height="32"><img class="logo logo-dark" src="images/logo-mark-on-dark.svg" alt="" width="32" height="32"><span>RachnaSutra <b>AI</b></span></a>
<div class="search"><label class="sr" for="q">Search documentation</label><input id="q" type="search" placeholder="Search docs" autocomplete="off" aria-controls="results"><ul id="results" role="listbox" hidden></ul></div>
<a class="gh" href="${REPO}" rel="noopener" aria-label="RachnaSutra on GitHub">${GH_ICON}<span>GitHub</span></a>
</div>
<div class="navrow"><button type="button" class="nav-btn" aria-controls="topnav" aria-expanded="false">Site menu</button><nav id="topnav" class="topnav" aria-label="Main">${topnav}</nav><label class="sr" for="theme">Theme</label><select id="theme" class="theme-btn">${THEMES.map((x) => `<option value="${x}">${x[0].toUpperCase()}${x.slice(1)}</option>`).join('')}</select></div>
</header>
${body}
<footer class="site-foot">
<div class="foot-in">
<div class="foot-brand"><a class="brand" href="index.html" aria-label="RachnaSutra AI"><img class="logo logo-light" src="images/logo.svg" alt="" width="32" height="32"><img class="logo logo-dark" src="images/logo-mark-on-dark.svg" alt="" width="32" height="32"><span>RachnaSutra <b>AI</b></span></a><p>Find, fix and prove UI and accessibility problems. Open source, offline, no API key.</p></div>
<div><h2>Learn</h2><ul><li><a href="18-quick-tour.html">First 15 minutes</a></li><li><a href="19-real-world-scenarios.html">Scenarios</a></li><li><a href="05-user-guide.html">User guide</a></li><li><a href="14-faq-and-glossary.html">FAQ</a></li></ul></div>
<div><h2>Reference</h2><ul><li><a href="06-audit-rules-reference.html">Audit rules</a></li><li><a href="07-skills-and-agents.html">Agent skills</a></li><li><a href="16-validation-and-benchmarks.html">Validation</a></li><li><a href="09-legal-and-compliance.html">Legal</a></li></ul></div>
<div><h2>Project</h2><ul><li><a href="${REPO}" rel="noopener">GitHub</a></li><li><a href="${REPO}/releases" rel="noopener">Releases</a></li><li><a href="https://www.npmjs.com/package/rachnasutra" rel="noopener">npm</a></li><li><a href="${PRODUCT_PAGE}" rel="noopener">${PRODUCT_LINK}</a></li></ul></div>
<div><h2>Sutra family</h2><ul>${familyLinks()}</ul></div>
</div>
<div class="foot-base">RachnaSutra AI ${esc(pkg.version)} &middot; Created by <a href="https://shahvatsal.com" rel="noopener">Vatsal Shah</a> &middot; Apache-2.0 &middot; <a href="${REPO}/blob/main/${d.file === '34-changelog.md' ? 'CHANGELOG.md' : `documents/rachnasutra/${d.file}`}" rel="noopener">Edit this page on GitHub</a></div>
</footer>
<dialog id="lightbox" aria-label="Enlarged image"><button class="lb-close" aria-label="Close enlarged image">&times;</button><div class="lb-body"></div></dialog>
<script src="search-index.js" defer></script>
<script src="docs.js" defer></script>
</body>
</html>
`;
}

mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, 'docs.css'), CSS);
writeFileSync(path.join(outDir, 'docs.js'), JS);
writeFileSync(path.join(outDir, 'search-index.js'), `window.__DOCS_INDEX__=${JSON.stringify(searchIndex)};\n`);
mkdirSync(path.join(outDir, 'images', 'og'), { recursive: true });
const built = [...docs, ...(home ? [home] : [])];
for (const d of built) {
  const html = page(d, d.home ? -1 : docs.indexOf(d));
  writeFileSync(path.join(outDir, d.out), html);
  writeFileSync(path.join(outDir, cardName(d.out)), shareCard(pageTitle(d), pageDesc(d)));
}
for (const dir of ['diagrams', 'images']) {
  const src = path.join(srcDir, dir);
  if (!existsSync(src)) continue;
  mkdirSync(path.join(outDir, dir), { recursive: true });
  for (const f of readdirSync(src)) copyFileSync(path.join(src, f), path.join(outDir, dir, f));
}
mkdirSync(path.join(outDir, 'images'), { recursive: true });
const brandImages = ['logo.svg', 'logo-mark-on-dark.svg', 'favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512-maskable.png', 'social-preview.png', 'social-card.png'];
for (const name of brandImages) copyFileSync(path.join(root, 'assets', name), path.join(outDir, 'images', name));
writeFileSync(path.join(outDir, 'site.webmanifest'), `${JSON.stringify({
  name: 'RachnaSutra AI',
  icons: [
    { src: 'images/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'images/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2)}\n`);
for (const f of ['test-results.txt', 'cli-transcripts.txt']) {
  const src = path.join(srcDir, 'evidence', f);
  if (existsSync(src)) {
    mkdirSync(path.join(outDir, 'evidence'), { recursive: true });
    copyFileSync(src, path.join(outDir, 'evidence', f));
  }
}
const samplesSrc = path.join(root, 'samples');
if (existsSync(samplesSrc)) {
  for (const d of ['broken-ui', 'good-ui']) {
    mkdirSync(path.join(outDir, 'samples', d), { recursive: true });
    for (const f of readdirSync(path.join(samplesSrc, d))) copyFileSync(path.join(samplesSrc, d, f), path.join(outDir, 'samples', d, f));
  }
}
const faq = questions().map((q) => ({ question: q.question, answer: `${q.answer} ${q.detail} More: [${q.source}](${q.source.replace('.html', '.md')}).` }));
writeFileSync(path.join(outDir, 'faq.json'), `${JSON.stringify(faqJson(faq, SITE, REPO), null, 2)}\n`);
const compare = JSON.parse(readFileSync(path.join(root, 'bench', 'comparison.json'), 'utf8'));
for (const q of questions()) {
  const rows = q.compare ? compare.tools.filter((tool) => tool.metrics?.precision?.measured).map((tool) => `<tr><th scope="row">${tool.name}</th><td>${Math.round(tool.metrics.precision.value * 1000) / 10}%</td><td>${Math.round(tool.metrics.recall.value * 1000) / 10}%</td></tr>`).join('') : '';
  const table = rows ? `<div class="table-wrap" tabindex="0" role="region" aria-label="Measured scores"><table><thead><tr><th scope="col">Tool</th><th scope="col">Precision</th><th scope="col">Recall</th></tr></thead><tbody>${rows}</tbody></table></div>` : '';
  const html = `<h1 id="${q.id}">${q.question}</h1>\n<p>${q.answer}</p>\n<p>${q.detail}</p>\n${table}\n<p><a href="${q.source}">Source page</a></p>\n<details id="answer" class="faq-item"><summary>${q.question}</summary><div class="faq-a"><div><p>${q.answer}</p></div></div></details>`;
  const doc = { file: `q-${q.id}.md`, out: `q-${q.id}.html`, home: false, group: 'Questions', title: q.question, desc: q.answer.slice(0, 150), html, toc: [], text: q.answer };
  writeFileSync(path.join(outDir, doc.out), page(doc, 0));
  writeFileSync(path.join(outDir, cardName(doc.out)), shareCard(pageTitle(doc), pageDesc(doc)));
}
writeFileSync(path.join(outDir, 'llms.txt'), readFileSync(path.join(root, 'llms.txt'), 'utf8'));
writeFileSync(path.join(outDir, 'llms-full.txt'), readFileSync(path.join(root, 'llms-full.txt'), 'utf8'));
const readmePath = path.join(root, 'README.md');
const readme = readFileSync(readmePath, 'utf8');
const nextReadme = withFaq(readme.replace(/\r\n/g, '\n'), faq);
if (nextReadme !== readme.replace(/\r\n/g, '\n')) writeFileSync(readmePath, nextReadme);
writeFileSync(path.join(outDir, '.nojekyll'), '');
writeFileSync(path.join(outDir, 'robots.txt'), renderRobots(readJson('data/ai-bots.json')));
const missing = { file: '404.md', out: '404.html', home: false, group: 'Docs', title: 'Page not found', desc: 'This docs address does not exist. Use the menu to open Home, Benchmarks, Compare, Architecture, FAQ, Trust and security, Changelog or Roadmap.', html: '<h1 id="page-not-found">Page not found</h1>\n<p>This address is not a docs page. Open <a href="index.html">Home</a> or use the menu.</p>', toc: [], text: 'Page not found' };
writeFileSync(path.join(outDir, '404.html'), page(missing, 0).replace('<meta name="color-scheme"', '<meta name="robots" content="noindex">\n<meta name="color-scheme"'));
writeMirrors([
  ...(home ? [{ ...home, md: `# ${home.title}\n\n${home.desc}\n` }] : []),
  ...docs.map((d) => ({ ...d, md: stripMarkers(readFileSync(path.join(srcDir, d.file), 'utf8')) })),
  ...questions().map((q) => ({ out: `q-${q.id}.html`, title: q.question, desc: q.answer, md: `# ${q.question}\n\n${q.answer}\n\n${q.detail}\n` })),
  { out: '404.html', title: 'Page not found', desc: 'This docs address does not exist.', md: '# Page not found\n\nThis address is not a docs page.\n' },
]);
for (const name of ['google-site-verification.html', 'BingSiteAuth.xml', 'indexnow-key.txt']) {
  const src = path.join(root, 'docs', 'seo', name);
  if (existsSync(src)) copyFileSync(src, path.join(outDir, name));
}
const urls = [`${SITE}/`, ...docs.map((d) => `${SITE}/${d.out}`), ...questions().map((q) => `${SITE}/q-${q.id}.html`)];
writeFileSync(path.join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
const problems = [...checkSite(), ...checkSeo(), ...checkAeo(), ...checkProduct(), ...checkAieo(), ...checkLaunch()];
if (problems.length) {
  for (const p of problems) console.error(`docs: ${p}`);
  process.exit(1);
}
console.log(`built ${docs.length} pages into ${path.relative(root, outDir)}`);
