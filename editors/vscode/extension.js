// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

const vscode = require('vscode');

const RULES = ['RS-A11Y-001', 'RS-A11Y-003', 'RS-A11Y-004', 'RS-A11Y-006', 'RS-A11Y-010'];
const LANGUAGES = ['html', 'css', 'scss', 'javascript', 'javascriptreact', 'typescript', 'typescriptreact'];
const MAX_CHARS = 1_000_000;

function commentFor(languageId, code) {
  if (languageId === 'css' || languageId === 'scss') return `/* rachnasutra-disable-next-line ${code} */`;
  if (languageId === 'javascript' || languageId === 'typescript') return `// rachnasutra-disable-next-line ${code}`;
  if (languageId === 'javascriptreact' || languageId === 'typescriptreact') return `{/* rachnasutra-disable-next-line ${code} */}`;
  return `<!-- rachnasutra-disable-next-line ${code} -->`;
}

function lineHits(lines) {
  const hits = [];
  const add = (line, code, message, severity) => hits.push({ line, code, message, severity });
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/<img\b/i.test(line) && !/\balt\s*=/i.test(line) && !/\baria-hidden\b/i.test(line)) {
      add(i, 'RS-A11Y-001', 'Image has no alt attribute', vscode.DiagnosticSeverity.Error);
    }
    if (/viewport/i.test(line)) {
      const locked = /user-scalable\s*=\s*["']?no/i.test(line);
      const max = line.match(/maximum-scale\s*=\s*["']?([0-9.]+)/i);
      if (locked || (max && Number(max[1]) < 2)) {
        add(i, 'RS-A11Y-003', 'Viewport meta disables or limits zoom', vscode.DiagnosticSeverity.Error);
      }
    }
    const named = /\baria-label\s*=|\baria-labelledby\s*=|\btitle\s*=/i.test(line);
    if (!named && (/<button\b[^>]*>\s*<\/button>/i.test(line) || /<a\b[^>]*\bhref\s*=[^>]*>\s*<\/a>/i.test(line))) {
      add(i, 'RS-A11Y-004', 'Button or link has no accessible name', vscode.DiagnosticSeverity.Error);
    }
    const tab = line.match(/\btabindex\s*=\s*["'{]?(\d+)/i);
    if (tab && Number(tab[1]) >= 1) {
      add(i, 'RS-A11Y-006', 'Positive tabindex overrides natural focus order', vscode.DiagnosticSeverity.Warning);
    }
  }
  for (let i = 0; i < lines.length; i++) {
    if (!/:focus/.test(lines[i])) continue;
    const end = Math.min(lines.length, i + 12);
    for (let j = i; j < end; j++) {
      if (j > i && lines[j].includes('}')) break;
      const block = lines.slice(i, j + 1).join('\n');
      if (/outline\s*:\s*(none|0)\b/.test(lines[j]) && !/box-shadow\s*:/.test(block)) {
        add(j, 'RS-A11Y-010', 'Focus indicator removed', vscode.DiagnosticSeverity.Error);
        break;
      }
    }
  }
  return hits;
}

function scan(document) {
  if (!LANGUAGES.includes(document.languageId)) return [];
  const text = document.getText();
  if (text.length > MAX_CHARS) return [];
  return lineHits(text.split(/\r?\n/)).map((hit) => {
    const diagnostic = new vscode.Diagnostic(document.lineAt(hit.line).range, hit.message, hit.severity);
    diagnostic.source = 'RachnaSutra';
    diagnostic.code = hit.code;
    return diagnostic;
  });
}

function activate(context) {
  const collection = vscode.languages.createDiagnosticCollection('rachnasutra');
  context.subscriptions.push(collection);

  const refresh = (document) => {
    if (!document || document.uri.scheme !== 'file') return;
    collection.set(document.uri, scan(document));
  };

  for (const document of vscode.workspace.textDocuments) refresh(document);
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(refresh),
    vscode.workspace.onDidChangeTextDocument((event) => refresh(event.document)),
    vscode.window.onDidChangeActiveTextEditor((editor) => editor && refresh(editor.document)),
  );

  context.subscriptions.push(vscode.languages.registerCodeActionsProvider(LANGUAGES.map((language) => ({ language })), {
    provideCodeActions(document, _range, codeContext) {
      const actions = [];
      for (const diagnostic of codeContext.diagnostics) {
        const code = String(diagnostic.code || '');
        if (!RULES.includes(code)) continue;
        const action = new vscode.CodeAction(`Insert comment for ${code}`, vscode.CodeActionKind.QuickFix);
        action.diagnostics = [diagnostic];
        action.isPreferred = true;
        const line = document.lineAt(diagnostic.range.start.line);
        const indent = /^\s*/.exec(line.text)[0];
        action.edit = new vscode.WorkspaceEdit();
        action.edit.insert(document.uri, new vscode.Position(line.lineNumber, 0), `${indent}${commentFor(document.languageId, code)}\n`);
        actions.push(action);
      }
      return actions;
    },
  }, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }));
}

function deactivate() {}

module.exports = { activate, deactivate };
