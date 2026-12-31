// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const vscode = require('vscode');

const SITE = 'https://shahvatsalofficial.github.io/rachnasutra';
const MAX_CHARS = 512 * 1024;
const LANG = new Set([
  'html', 'css', 'scss', 'less', 'sass',
  'javascript', 'javascriptreact', 'typescript', 'typescriptreact',
  'vue', 'svelte', 'astro', 'mdx', 'php',
]);
const EXT = new Set([
  '.html', '.htm', '.css', '.scss', '.sass', '.styl', '.less', '.pcss', '.postcss',
  '.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.vue', '.svelte', '.astro', '.mdx', '.php',
]);

const slug = (s) => String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function engineDir() {
  const packed = path.join(__dirname, 'engine');
  if (fs.existsSync(path.join(packed, 'index.js'))) return packed;
  return path.join(__dirname, '..', '..', 'dist');
}

function load(name) {
  return import(pathToFileURL(path.join(engineDir(), name)).href);
}

function wanted(document) {
  if (!document || document.uri.scheme !== 'file') return false;
  if (LANG.has(document.languageId)) return true;
  return EXT.has(path.extname(document.fileName).toLowerCase());
}

function commentFor(document, code) {
  const id = document.languageId;
  if (id === 'css' || id === 'scss' || id === 'less' || id === 'sass') return `/* rachnasutra-disable-next-line ${code} */`;
  if (id === 'javascript' || id === 'typescript') return `// rachnasutra-disable-next-line ${code}`;
  if (id === 'javascriptreact' || id === 'typescriptreact') return `{/* rachnasutra-disable-next-line ${code} */}`;
  return `<!-- rachnasutra-disable-next-line ${code} -->`;
}

function severityOf(level) {
  if (level === 'critical' || level === 'high') return vscode.DiagnosticSeverity.Error;
  if (level === 'medium') return vscode.DiagnosticSeverity.Warning;
  return vscode.DiagnosticSeverity.Information;
}

function rangeOf(document, finding) {
  const line = Math.max(0, (finding.line ?? 1) - 1);
  const start = Math.max(0, (finding.column ?? 1) - 1);
  const endLine = Math.max(line, (finding.endLine ?? finding.line ?? 1) - 1);
  const endCol = finding.endColumn ? Math.max(0, finding.endColumn - 1) : document.lineAt(Math.min(line, document.lineCount - 1)).range.end.character;
  const last = Math.min(endLine, document.lineCount - 1);
  return new vscode.Range(Math.min(line, document.lineCount - 1), start, last, endCol);
}

function ruleHref(catalog, id) {
  const rule = catalog.find((r) => r.id === id);
  const hash = rule ? slug(`${rule.id} ${rule.title}`) : slug(id);
  return vscode.Uri.parse(`${SITE}/06-audit-rules-reference.html#${hash}`);
}

async function findingsFor(document) {
  const text = document.getText();
  if (text.length > MAX_CHARS) return [];
  const { runAudit } = await load('audit.js');
  const folder = vscode.workspace.getWorkspaceFolder(document.uri)?.uri.fsPath ?? path.dirname(document.uri.fsPath);
  const name = path.basename(document.fileName) || 'stdin.html';
  const result = await runAudit(folder, { partial: true, partialReason: 'stdin', stdin: { name, text } });
  return result.findings;
}

async function scan(document) {
  if (!wanted(document)) return [];
  const { RULE_CATALOG } = await load('rules.js');
  const findings = await findingsFor(document);
  return findings.map((finding) => {
    const diagnostic = new vscode.Diagnostic(rangeOf(document, finding), finding.title, severityOf(finding.severity));
    diagnostic.source = 'RachnaSutra';
    diagnostic.code = { value: finding.rule, target: ruleHref(RULE_CATALOG, finding.rule) };
    diagnostic.relatedInformation = undefined;
    return diagnostic;
  });
}

function activate(context) {
  const collection = vscode.languages.createDiagnosticCollection('rachnasutra');
  context.subscriptions.push(collection);
  const timers = new Map();

  const refresh = (document) => {
    if (!wanted(document)) return;
    const key = document.uri.toString();
    clearTimeout(timers.get(key));
    timers.set(key, setTimeout(() => {
      scan(document).then((diags) => collection.set(document.uri, diags)).catch(() => collection.set(document.uri, []));
    }, 200));
  };

  for (const document of vscode.workspace.textDocuments) refresh(document);
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument(refresh),
    vscode.workspace.onDidChangeTextDocument((event) => refresh(event.document)),
    vscode.window.onDidChangeActiveTextEditor((editor) => editor && refresh(editor.document)),
  );

  context.subscriptions.push(vscode.commands.registerCommand('rachnasutra.openRule', async (rule) => {
    const { RULE_CATALOG } = await load('rules.js');
    await vscode.env.openExternal(ruleHref(RULE_CATALOG, String(rule || '')));
  }));

  const selector = [...LANG].map((language) => ({ language }));
  context.subscriptions.push(vscode.languages.registerCodeActionsProvider(selector, {
    async provideCodeActions(document, _range, codeContext) {
      const actions = [];
      const { applySafeFix } = await load('fix.js');
      const findings = await findingsFor(document);
      for (const diagnostic of codeContext.diagnostics) {
        if (diagnostic.source !== 'RachnaSutra') continue;
        const code = typeof diagnostic.code === 'object' ? String(diagnostic.code.value) : String(diagnostic.code || '');
        const line = diagnostic.range.start.line + 1;
        const finding = findings.find((f) => f.rule === code && f.line === line);
        if (finding) {
          const next = applySafeFix(document.getText(), finding);
          if (next && next !== document.getText()) {
            const fix = new vscode.CodeAction(`Apply safe fix for ${code}`, vscode.CodeActionKind.QuickFix);
            fix.diagnostics = [diagnostic];
            fix.isPreferred = true;
            fix.edit = new vscode.WorkspaceEdit();
            const full = new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length));
            fix.edit.replace(document.uri, full, next);
            actions.push(fix);
          }
        }
        const comment = new vscode.CodeAction(`Insert comment for ${code}`, vscode.CodeActionKind.QuickFix);
        comment.diagnostics = [diagnostic];
        const row = document.lineAt(diagnostic.range.start.line);
        const indent = /^\s*/.exec(row.text)[0];
        comment.edit = new vscode.WorkspaceEdit();
        comment.edit.insert(document.uri, new vscode.Position(row.lineNumber, 0), `${indent}${commentFor(document, code)}\n`);
        actions.push(comment);
        const open = new vscode.CodeAction(`Open rule page for ${code}`, vscode.CodeActionKind.QuickFix);
        open.diagnostics = [diagnostic];
        open.command = { command: 'rachnasutra.openRule', title: 'Open rule page', arguments: [code] };
        actions.push(open);
      }
      return actions;
    },
  }, { providedCodeActionKinds: [vscode.CodeActionKind.QuickFix] }));
}

function deactivate() {}

module.exports = { activate, deactivate, findingsFor, scan };
