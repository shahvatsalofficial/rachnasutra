// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

const load = () => import('../dist/index.js');
const call = (name) => (...args) => load().then((mod) => mod[name](...args));

module.exports = {
  audit: call('audit'),
  planFixes: call('planFixes'),
  verify: call('verify'),
  toolVersion: call('toolVersion'),
};
