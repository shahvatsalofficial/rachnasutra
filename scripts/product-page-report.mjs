// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report-only check that the product page answers. Never fails a pull request.
import { PRODUCT_PAGE } from './product-page.mjs';

try {
  const res = await fetch(PRODUCT_PAGE, { redirect: 'follow', headers: { 'user-agent': 'rachnasutra-product-page-report' } });
  console.log(`product-page: HTTP ${res.status} ${PRODUCT_PAGE}`);
  if (res.status < 200 || res.status >= 400) process.exitCode = 1;
} catch (err) {
  console.log(`product-page: NOT_RUN ${err.message}`);
  process.exitCode = 1;
}
