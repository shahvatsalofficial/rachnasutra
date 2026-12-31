// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Report-only check of the GitHub Marketplace listing. Never fails a pull request.
const url = 'https://github.com/marketplace/actions/rachnasutra';
try {
  const res = await fetch(url, { headers: { 'user-agent': 'rachnasutra-marketplace' }, redirect: 'follow' });
  if (res.status === 404) {
    console.log('marketplace: NOT_RUN listing is not live');
    process.exitCode = 1;
  } else if (!res.ok) {
    console.log(`marketplace: NOT_RUN HTTP ${res.status}`);
    process.exitCode = 1;
  } else {
    const text = await res.text();
    if (!/RachnaSutra/i.test(text)) {
      console.log('marketplace: DRIFT listing page does not name RachnaSutra');
      process.exitCode = 1;
    } else console.log(`marketplace: live ${url}`);
  }
} catch (err) {
  console.log(`marketplace: NOT_RUN ${err.message}`);
  process.exitCode = 1;
}
