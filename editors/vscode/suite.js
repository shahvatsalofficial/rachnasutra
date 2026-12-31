// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function diagnosticsFor(file) {
  const uri = vscode.Uri.file(file);
  const doc = await vscode.workspace.openTextDocument(uri);
  await vscode.window.showTextDocument(doc, { preview: false });
  const ext = vscode.extensions.getExtension('shahvatsalofficial.rachnasutra-vscode');
  if (!ext) throw new Error('extension shahvatsalofficial.rachnasutra-vscode is not loaded');
  await ext.activate();
  const start = Date.now();
  let last = [];
  while (Date.now() - start < 15000) {
    last = vscode.languages.getDiagnostics(uri).filter((d) => d.source === 'RachnaSutra');
    if (last.length || Date.now() - start > 2500) {
      await wait(400);
      const again = vscode.languages.getDiagnostics(uri).filter((d) => d.source === 'RachnaSutra');
      if (again.length === last.length) {
        return again.map((d) => ({
          rule: typeof d.code === 'object' ? String(d.code.value) : String(d.code || ''),
          line: d.range.start.line + 1,
        }));
      }
      last = again;
    }
    await wait(200);
  }
  return last.map((d) => ({
    rule: typeof d.code === 'object' ? String(d.code.value) : String(d.code || ''),
    line: d.range.start.line + 1,
  }));
}

async function run() {
  const repo = process.env.RS_REPO;
  const out = process.env.RS_RESULT;
  if (!repo || !out) throw new Error('RS_REPO and RS_RESULT are required');
  const files = [
    path.join(repo, 'fixtures', 'intentionally-broken-ui', 'index.html'),
    path.join(repo, 'fixtures', 'good-ui', 'index.html'),
    path.join(repo, 'fixtures', 'rule-corpus', 'RS-A11Y-001', 'must-find--vue-template-img', 'Card.vue'),
    path.join(repo, 'fixtures', 'rule-corpus', 'RS-A11Y-007', 'must-find--vue-click', 'Card.vue'),
  ];
  const report = {};
  for (const file of files) report[file] = await diagnosticsFor(file);
  fs.writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
}

module.exports = { run };
