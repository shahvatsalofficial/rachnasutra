// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Offline check that README and the docs home link to the product page.
import { HTML, ROOT, has, main, read, readJson, rootArg } from './lib/check.mjs';
import { PRODUCT_LINK, PRODUCT_PAGE } from './product-page.mjs';

export function check(root = ROOT) {
  const errors = [];
  const readme = has('README.md', root) ? read('README.md', root) : '';
  const home = has(`${HTML}/index.html`, root) ? read(`${HTML}/index.html`, root) : '';
  const llms = has('llms.txt', root) ? read('llms.txt', root) : '';
  const pkg = has('package.json', root) ? readJson('package.json', root) : {};
  if (!readme.includes(PRODUCT_PAGE) || !readme.includes(PRODUCT_LINK)) errors.push('README.md: product page link missing');
  if (!home) errors.push('NOT_RUN: docs home is not built');
  else if (!home.includes(PRODUCT_PAGE) || !home.includes(PRODUCT_LINK)) errors.push('docs home: product page link missing');
  if (!llms.includes(PRODUCT_PAGE)) errors.push('llms.txt: product page link missing');
  if (pkg.productPage !== PRODUCT_PAGE) errors.push('package.json: productPage must match scripts/product-page.mjs');
  const footer = has(`${HTML}/00-overview.html`, root) ? read(`${HTML}/00-overview.html`, root) : '';
  if (footer && !footer.includes(PRODUCT_PAGE)) errors.push('docs footer: product page link missing');
  return errors;
}

main(import.meta.url, 'check-product-page', () => check(rootArg()));
