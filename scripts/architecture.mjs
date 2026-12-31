// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Generates the architecture counts, module table and diagrams from the code.
import { readdirSync } from 'node:fs';
import { TOOLS } from '../dist/mcp.js';
import { MARKUP_EXT, RULE_CATALOG, STYLE_EXT } from '../dist/rules.js';
import { ourFormats } from '../bench/compare.mjs';
import { DOCS, at, list, read, readJson } from './lib/check.mjs';
import { Svg } from './lib/svg.mjs';

export const PAGE = `${DOCS}/03-architecture.md`;
export const HEADINGS = ['Modules', 'Data flow', 'Trust boundaries', 'Browser mode', 'MCP server', 'GitHub Action', 'Release pipeline'];
export const DIAGRAMS = ['arch-overview.svg', 'arch-trust.svg', 'arch-release.svg'];

export function facts(root) {
  const files = list('src', root).filter((f) => f.endsWith('.ts'));
  const modules = files.map((f) => ({ file: f, name: f.slice(4), lines: read(f, root).split('\n').length - 1 }));
  const skills = readdirSync(at('skills', root), { withFileTypes: true }).filter((e) => e.isDirectory()).length;
  return { modules, lines: modules.reduce((n, m) => n + m.lines, 0), rules: RULE_CATALOG.length, skills, formats: ourFormats(read('src/cli.ts', root)).length, fileTypes: MARKUP_EXT.size + STYLE_EXT.size, tools: [...TOOLS] };
}

export function counts(f) {
  return ['| Measure | Value |', '|---|---|',
    `| Rules | ${f.rules} |`, `| Modules in \`src\` | ${f.modules.length} |`, `| Lines of TypeScript | ${f.lines.toLocaleString('en-US')} |`,
    `| File types read | ${f.fileTypes} |`, `| Output formats | ${f.formats} |`, `| Agent Skills | ${f.skills} |`].join('\n');
}

export function moduleTable(f, map) {
  const rows = f.modules.map((m) => { const [g, d] = map[m.name] ?? ['Unassigned', 'missing description']; return [g, m, d]; });
  rows.sort((a, b) => a[0].localeCompare(b[0], 'en') || a[1].name.localeCompare(b[1].name, 'en'));
  return ['| Area | File | Lines | Responsibility |', '|---|---|---|---|', ...rows.map(([g, m, d]) => `| ${g} | \`${m.file}\` | ${m.lines} | ${d} |`)].join('\n');
}

export function blocks(f, map) {
  return [[PAGE, 'arch-counts', counts(f)], [PAGE, 'arch-modules', moduleTable(f, map)], [PAGE, 'arch-mcp', `Tools: ${f.tools.map((t) => `\`${t}\``).join(', ')}. Rules available to \`audit\`: ${f.rules}.`]];
}

function overview(f) {
  const s = new Svg(1040, 560, 'RachnaSutra AI architecture', `Source files flow into the CLI engine with ${f.rules} rules. Reports come out in ${f.formats} formats. Browser mode, the MCP server, the GitHub Action and ${f.skills} Agent Skills use the same engine.`);
  s.heading('RachnaSutra AI architecture', `${f.modules.length} modules, ${f.lines.toLocaleString('en-US')} lines of TypeScript, no runtime dependencies`);
  s.node(24, 110, 190, 100, { title: 'Project source', sub: [`${f.fileTypes} file types`, 'read as text'] });
  s.node(274, 90, 420, 140, { tone: 'brand', title: 'CLI engine', sub: ['fsutil walk, config and limits', `${f.rules} rules and contrast maths`, 'audit: sort, dedupe, fingerprint'] });
  s.node(754, 110, 262, 100, { tone: 'green', title: 'Reports', sub: [`${f.formats} formats`, 'JSON, Markdown, HTML, SARIF'] });
  s.arrow([[214, 160], [274, 160]]).arrow([[694, 160], [754, 160]]);
  const users = [['Browser mode', ['optional Playwright', '127.0.0.1 only'], 'blue'], ['MCP server', [`${f.tools.length} tools`, 'JSON-RPC on stdin'], 'blue'], ['GitHub Action', ['pinned release', 'SARIF output'], 'blue'], ['Agent Skills', [`${f.skills} skills`, 'installed per host'], 'amber']];
  users.forEach(([title, sub, tone], i) => {
    const x = 24 + i * 254;
    s.node(x, 330, 230, 100, { tone, title, sub });
    s.arrow([[x + 115, 330], [x + 115, 280], [484, 280], [484, 230]], { dashed: true });
  });
  s.text(24, 480, 'Solid arrows: data flow. Dashed arrows: entry points that call the same engine.', 's');
  s.text(24, 504, 'Counts are generated from the source code.', 's');
  return s;
}

function trust() {
  const s = new Svg(1040, 420, 'Trust boundaries', 'Untrusted project files enter the CLI as data. Reports are escaped before viewers see them. Browser mode stays on 127.0.0.1. The release pipeline is separate and gated.');
  s.heading('Trust boundaries', 'Each dashed line is a boundary with a control');
  const cols = [['Project files', ['text and names', 'never executed'], 'red'], ['CLI', ['bounded reads', 'contained writes'], 'brand'], ['Reports', ['secrets masked', 'HTML escaped'], 'green'], ['People and CI', ['review findings', 'gate on exit code'], 'plain']];
  cols.forEach(([title, sub, tone], i) => {
    const x = 24 + i * 260;
    s.node(x, 110, 200, 100, { tone, title, sub });
    if (i < 3) {
      s.add(`<line x1="${x + 230}" y1="90" x2="${x + 230}" y2="230" stroke="var(--red)" stroke-width="2" stroke-dasharray="6 5"/>`);
      s.arrow([[x + 200, 160], [x + 260, 160]]);
    }
  });
  s.node(24, 270, 480, 100, { tone: 'blue', title: 'Browser mode', sub: ['opt-in, serves files on 127.0.0.1', 'Playwright is not a runtime dependency'] });
  s.node(536, 270, 480, 100, { tone: 'amber', title: 'Release', sub: ['only from main after ci-gate', 'npm trusted publishing'] });
  return s;
}

function release() {
  const s = new Svg(1040, 300, 'Release pipeline', 'A pull request passes ci-gate, merges to main, passes ci-gate again, and is published to npm and the docs site.');
  s.heading('Release pipeline', 'Nothing is published or deployed unless ci-gate passed for that commit');
  const steps = [['Pull request', 'ci-gate'], ['main', 'ci-gate again'], ['Release check', 'version, changelog'], ['npm publish', 'trusted publishing'], ['Docs site', 'GitHub Pages']];
  steps.forEach(([title, sub], i) => {
    const x = 24 + i * 204;
    s.node(x, 110, 176, 100, { tone: i === 3 ? 'green' : 'brand', title, sub: [sub] });
    if (i < steps.length - 1) s.arrow([[x + 176, 160], [x + 204, 160]]);
  });
  return s;
}

export function diagrams(f) {
  const all = { 'arch-overview.svg': overview(f), 'arch-trust.svg': trust(), 'arch-release.svg': release() };
  return Object.assign({}, ...Object.entries(all).map(([n, s]) => Object.fromEntries(Object.entries(s.files(n)).map(([k, v]) => [`${DOCS}/diagrams/${k}`, v]))));
}

export const moduleMap = (root) => readJson('data/architecture.json', root);

// Other docs that quote the rule count are kept in step with the catalogue.
export const COUNT_FILES = ['README.md', 'docs/status.md', `${DOCS}/10-testing-and-evidence.md`, `${DOCS}/12-roadmap-and-status.md`, `${DOCS}/14-faq-and-glossary.md`];
export const syncCount = (text, n) => text.replace(/(Static audit CLI, |for all |each of the |It has |\| implemented \| )\d+ rules\b/g, `$1${n} rules`);
