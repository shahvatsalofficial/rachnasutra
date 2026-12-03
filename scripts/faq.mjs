// One FAQ source (documents/rachnasutra/14-faq-and-glossary.md) for the README, the docs site and faq.json.

export const README_START = '<!-- faq:start (generated from documents/rachnasutra/14-faq-and-glossary.md by npm run docs) -->';
export const README_END = '<!-- faq:end -->';

/** `### Question` followed by its answer, taken from the "Frequently asked questions" section. */
export function parseFaq(md) {
  const section = md.replace(/\r\n/g, '\n').split(/^## Frequently asked questions$/m)[1]?.split(/^## /m)[0] ?? '';
  return section.split(/^### /m).slice(1).map((block) => {
    const [question, ...rest] = block.split('\n');
    return { question: question.trim(), answer: rest.join(' ').trim() };
  });
}

/** Links in the source are relative to documents/rachnasutra/; map them with `to(href)`. */
export const mapLinks = (text, to) => text.replace(/\]\(([^)\s]+)\)/g, (_, href) => `](${/^(https?:|#)/.test(href) ? href : to(href)})`);

const fromRoot = (href) => (href.startsWith('../../') ? href.slice(6) : `documents/rachnasutra/${href}`);

export const readmeBlock = (faq) => [
  README_START,
  '',
  ...faq.flatMap((f) => ['<details>', `<summary>${f.question}</summary>`, '', mapLinks(f.answer, fromRoot), '', '</details>', '']),
  README_END,
].join('\n');

export function withFaq(readme, faq) {
  const a = readme.indexOf(README_START);
  const b = readme.indexOf(README_END);
  if (a < 0 || b < a) throw new Error('README.md has no FAQ markers');
  return readme.slice(0, a) + readmeBlock(faq) + readme.slice(b + README_END.length);
}

/** For other sites: plain data with absolute links. */
export const faqJson = (faq, site, repo) => faq.map((f) => ({
  question: f.question,
  answer: mapLinks(f.answer, (h) => (h.startsWith('../../') ? `${repo}/blob/main/${h.slice(6)}` : `${site}/${h.replace(/\.md(?=#|$)/, '.html')}`)),
}));
