#!/usr/bin/env node
import { existsSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { HOSTS, detectHosts, doctor, install, packageRoot, planInstall, uninstall } from './adapters.js';
import { BASELINE_FILE, applyBaseline, nextBaseline, readBaseline } from './baseline.js';
import { BrowserMissing, htmlToPdf, pageUrls, runBrowserAudit, runBrowserV2, saveScreenshot } from './browser.js';
import { diffPng } from './pixel-diff.js';
import { bundleEntries, debugRecord, shrinkAround, zipStore } from './bundle.js';
import { compareReports, renderCompareMarkdown } from './compare-report.js';
import { auditCache, changedPaths } from './cache.js';
import { assertOffline, docsPath } from './offline.js';
import { presetNames } from './design-quality.js';
import { PRESETS } from './presets.js';
import type { AuditConfig } from './types.js';
import { compareTokens, renderTokenCompareHtml, renderTokenCompareMarkdown } from './token-compare.js';
import { serveStdio } from './mcp.js';
import { auditUrl } from './mcp-url.js';
import { mcpError, resolveInside } from './mcp-path.js';
import { AGENT_FILES, agentBlock, upsertMarked } from './agent-rules.js';
import { diffFindings, renderWatchPage, startLocalReport, type WatchFinding } from './watch.js';
import { detectWorkspaces } from './workspaces.js';
import { migrateConfig } from './migrate.js';
import { judgeCheck, renderBenchmark, type SavedBenchmark } from './benchmark.js';
import { importConfigs, readImportDir } from './import-config.js';
import { groupFindings, parseCodeowners, renderGithubIssues, renderOwnersCsv, renderOwnersMarkdown, type OwnedFinding } from './owners.js';
import { CONFIG_FILE, SEVERITY_ORDER, UsageError, assignIds, loadConfig, readConfigJson, runAudit, toolVersion, validateConfig } from './audit.js';
import { applyFixes, planFixes, unfixedReasons } from './fix.js';
import { exists } from './fsutil.js';
import { applySetup, doctorExtras, planSetup, type Check } from './setup.js';
import { renderCheckstyle, renderCsv, renderGitlab, renderJunit, renderPrComment, renderRdjson, renderSummary } from './formats.js';
import { completionScript, SHELLS } from './completion.js';
import { errorLine } from './errors.js';
import { RULE_CATALOG } from './rules.js';
import { buildAcr, parseSignoff, renderAcrMarkdown, acrSummary } from './acr.js';
import { explainRule, renderExplain } from './explain.js';
import { buildMatrix, renderChecklistMarkdown, renderMatrixMarkdown } from './wcag.js';
import { commandHelp, suggest } from './help.js';
import { redactPaths } from './privacy.js';
import { PARTIAL_NOTICE, historyBadge, renderCompareHtml, renderFixPlanHtml, renderFixPlanMarkdown, renderHistoryHtml, renderAcrHtml, renderHistoryMarkdown, renderHistorySummary, renderHtml, renderJson, renderMarkdown, renderSarif, renderTokensHtml, renderTokensMarkdown, renderVerifyHtml, renderVerifyMarkdown, type HistoryRow } from './report.js';
import type { AuditResult, Severity } from './types.js';
import { compareToReport, verifyPackage } from './verify.js';
import { resolveScope, type ScanScope } from './scan-scope.js';

const EXIT = { ok: 0, findings: 1, usage: 2, notAvailable: 3, verifyFailed: 4, error: 5 } as const;
const NOT_AVAILABLE = ['visual', 'browser'];
const DEFAULT_REPORT_DIR = 'rachnasutra-reports';
const VALUE_FLAGS = new Set(['host', 'target', 'out', 'format', 'fail-on', 'report', 'mode', 'baseline', 'url', 'routes', 'signoff', 'budget', 'line', 'codeowners', 'compare', 'tolerance', 'mask', 'root', 'stdin-filename', 'preset']);
const BOOL_FLAGS = new Set(['allow-remote', 'json', 'no-report', 'dry-run', 'force', 'verbose', 'version', 'help', 'allow-empty', 'allow-partial', 'no-excerpts', 'redact-paths', 'suggest', 'apply', 'yes', 'quiet', 'ci', 'list', 'hide-paths', 'debug', 'pdf', 'offline', 'once', 'badge', 'staged', 'no-gitignore']);
/** Named in early plans, never built. Saying so beats "unknown". */
const PLANNED_FLAGS = new Set(['viewport', 'base-url', 'profile', 'level']);
/** Format name to renderer and file name. The order decides which one goes to standard output. */
const OUTPUT: Record<string, { file: string; render: (r: AuditResult) => string }> = {
  json: { file: 'latest.json', render: renderJson },
  md: { file: 'latest.md', render: renderMarkdown },
  sarif: { file: 'latest.sarif', render: (r) => JSON.stringify(renderSarif(r), null, 2) },
  html: { file: 'latest.html', render: renderHtml },
  junit: { file: 'latest.junit.xml', render: renderJunit },
  gitlab: { file: 'latest.gitlab.json', render: renderGitlab },
  checkstyle: { file: 'latest.checkstyle.xml', render: renderCheckstyle },
  rdjson: { file: 'latest.rdjson', render: renderRdjson },
  csv: { file: 'latest.csv', render: renderCsv },
  summary: { file: 'latest.summary.txt', render: renderSummary },
  'pr-comment': { file: 'latest.pr-comment.md', render: renderPrComment },
};
const FORMATS = Object.keys(OUTPUT);

const HELP = `RachnaSutra AI - Design Beautifully. Audit Precisely. Deliver Delight.

Usage: rachnasutra <command> [path] [options]

Deterministic commands (no AI, no network, read-only unless noted):
  init [path]                 detect project + hosts, propose a setup (--apply writes it, --ci adds a pipeline)
  doctor [path]               check Node, config, write access, installed files, capabilities
  hosts                       list host adapters and their support level
  skills list                 list bundled skills
  skills install --host <id>  install skills into a project (--target, --dry-run, --force)
  skills uninstall --host <id>  remove files RachnaSutra installed
  audit [path...]             static UI/UX audit of a folder, files, stdin, or git changes
                              (--format <list> and --out <dir> to choose; --no-report to only print a summary)
  accessibility [path]        static accessibility rules only (WCAG 2.2 AA oriented)
  design-system inspect [path]  token inventory; writes tokens.md and tokens.html to ./rachnasutra-reports
  tokens --compare <file> [path]  DTCG or Figma file vs code; no network; writes tokens-compare.md and tokens-compare.html
  workspaces [path]           list npm, pnpm, yarn and nx package roots from local files
  mcp [--root dir]            JSON-RPC on stdin. Tools: audit, explain, plan_fixes, verify, tokens, audit_url (local only unless --allow-remote).
  docs                        print the path of the bundled handbook. Does not use the network.
  watch [path]                re-audit files whose size or mtime changed. --once prints and exits. Otherwise serves the report on 127.0.0.1.
  agents [path]               print a marked block for CLAUDE.md, AGENTS.md, Copilot and Cursor. --apply writes only that block.
  presets                     list config presets: wcag22-aa, mobile-first, strict, design-quality
  cache [path]                content-hash cache under .rachnasutra/content-cache.json. Prints files, reused, and milliseconds.
  plan-fixes --report <file>  fix plan as fix-plan.md and fix-plan.html next to the JSON report
  fix [path]                  show patches for the few fixes with one safe answer (--suggest, the default)
                              --apply writes them after you confirm (--yes when there is no terminal), then re-audits
  verify                      validate the package: skills, docs, links
  verify --report <file> [path]  re-audit; writes verify.md and verify.html next to the JSON report
  export --format <name> [path] print one report format (default sarif)
  ci [path]                   audit with CI exit codes (--fail-on confirmed-critical|<severity>)
  baseline [path]             accept today's findings in .rachnasutra/baseline.json; running it again only
                              removes fixed ones (--force accepts new ones, --baseline <file> to choose)
  history [dir]               compare saved JSON reports; writes history.md, history.html, badge.json
                              and a one-page summary (--budget <n> exits 1 when high findings exceed it)
  compare <before> <after>    before/after findings; writes compare.md and compare.html (--hide-paths, --pdf)
  support-bundle [path]       local zip of version and redacted config; asks before writing; never uploads
  repro <file> --line <n>     print a short slice of one file (--apply writes it)
  owners --report <file>      group findings with CODEOWNERS; writes Markdown, CSV and a GitHub issue list
  migrate [path]              show a config diff; --apply writes the schema pointer
  import [path]               read pa11y, axe and Lighthouse JSON; --apply writes the config and a side-by-side note. Addresses are not opened. Script configs are not run.
  benchmark [corpus]          compare the planted pages with a saved axe, Lighthouse and Pa11y run. Does not open a browser.
  config validate [path]      validate ${CONFIG_FILE}
  install | uninstall         aliases of skills install | uninstall

Browser mode (real browser, exit 3 only when Playwright is not installed):
  audit --mode browser [path]   screenshot, axe-core, overflow at 320-1440px and Lighthouse, then the static audit
                                (--url <address> for a running site, --routes /,/about for several pages)
  completion <shell>            print a tab-completion script: bash, zsh, fish or powershell
  visual baseline [path]        save .rachnasutra/visual/baseline.png
  visual compare [path]         pixel diff against the baseline. Writes diff.png. --tolerance 0-255. --mask <selectors>
  browser-check [path]          tab order, 200% and 400% reflow, media emulation, target size, one crop

Options:
  --json  --no-report  --dry-run  --force  --host <id>  --target <dir>  --out <dir>  --format <list>
  --fail-on <sev|confirmed-critical>  --allow-empty  --allow-partial  --no-excerpts  --redact-paths
  --report <file>  --mode static|browser
  --suggest  --apply  --yes  --ci  --baseline [file]  --quiet  --verbose  --version  --help
  Formats: json,md,html,sarif,junit,gitlab,checkstyle,rdjson,csv,summary,pr-comment
  Values may be written as --key value or --key=value. Unknown flags are an error.

  --baseline      gate only on findings that are not in this file (config key "baseline" also works)
  --allow-empty   let a gate pass when no supported file was found
  --allow-partial let a gate pass when the scan was partial
  --no-excerpts   leave source excerpts and the absolute project path out of reports
  --redact-paths  replace file paths in reports with stable placeholders
  --quiet         print no summary (audit, accessibility, ci); reports, --json and errors still print

Output is plain text with no colour, spinner or cursor codes, so NO_COLOR and FORCE_COLOR change nothing.
Every error starts with a code, RS-E001 and so on. Causes and fixes: documents/rachnasutra/22-errors-and-exit-codes.md

Help for one command: rachnasutra <command> --help
Questions in plain words: https://shahvatsalofficial.github.io/rachnasutra/14-faq-and-glossary.html
Something not working: https://shahvatsalofficial.github.io/rachnasutra/24-troubleshooting.html

Exit codes: 0 ok | 1 findings at/above threshold | 2 usage | 3 not available | 4 verify failed
            5 error, or a gate that could not see the whole project
`;

interface Args {
  cmd?: string;
  pos: string[];
  flags: Record<string, string | boolean>;
}

function parse(argv: string[]): Args {
  const flags: Args['flags'] = {};
  const pos: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      pos.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    const key = a.slice(2, eq < 0 ? undefined : eq);
    // "--baseline" alone means the default or configured file; a separate value must be a .json path
    if (key === 'baseline' && eq < 0 && !argv[i + 1]?.endsWith('.json')) {
      flags[key] = true;
    } else if (key === 'changed') {
      if (eq >= 0) {
        const value = a.slice(eq + 1);
        if (!value || value.startsWith('-')) throw new UsageError('--changed needs a git ref, or no value.');
        flags[key] = value;
      } else {
        const next = argv[i + 1];
        if (!next || next.startsWith('--') || existsSync(next)) flags[key] = true;
        else { flags[key] = next; i++; }
      }
    } else if (VALUE_FLAGS.has(key)) {
      const value = eq < 0 ? argv[++i] : a.slice(eq + 1);
      if (!value || value.startsWith('--')) throw new UsageError(`--${key} needs a value.`);
      flags[key] = value;
    } else if (BOOL_FLAGS.has(key)) {
      if (eq >= 0) throw new UsageError(`--${key} takes no value.`);
      flags[key] = true;
    } else if (PLANNED_FLAGS.has(key)) {
      throw new UsageError(`--${key} is not implemented.`);
    } else {
      const close = suggest(key, [...VALUE_FLAGS, ...BOOL_FLAGS, 'changed']);
      throw new UsageError(`Unknown flag --${key}.${close ? ` Did you mean --${close}?` : ''} See: rachnasutra --help`);
    }
  }
  return { cmd: pos.shift(), pos, flags };
}

/** --url and --routes for browser mode. */
function browserOptions(flags: Args['flags']): { url?: string; routes?: string[]; mask?: string[] } {
  const url = flags.url ? String(flags.url) : undefined;
  const routes = flags.routes ? String(flags.routes).split(',').map((r) => r.trim()).filter(Boolean) : undefined;
  const mask = flags.mask ? String(flags.mask).split(',').map((r) => r.trim()).filter(Boolean) : undefined;
  if (url || routes) {
    try {
      pageUrls(url ?? 'http://127.0.0.1/', routes);
    } catch (e) {
      throw new UsageError((e as Error).message);
    }
  }
  return { url, routes, mask };
}

/** Reject bad option values before any work is done. */
function checkValues(flags: Args['flags']): void {
  const th = flags['fail-on'] as string | undefined;
  if (th && th !== 'confirmed-critical' && !SEVERITY_ORDER.includes(th as Severity)) {
    throw new UsageError(`--fail-on must be confirmed-critical|${SEVERITY_ORDER.join('|')}, not "${th}".`);
  }
  const bad = formatList(flags).filter((f) => !FORMATS.includes(f));
  if (bad.length) throw new UsageError(`Unknown format "${bad[0]}". Use ${FORMATS.join(',')}.`);
  if (formatList(flags).length > 1 && !flags.out) throw new UsageError('Several formats need --out <dir>.');
  if (flags.mode && flags.mode !== 'static' && flags.mode !== 'browser') throw new UsageError(`--mode must be static or browser, not "${String(flags.mode)}".`);
}

const formatList = (flags: Args['flags']): string[] => String(flags.format ?? '').split(',').map((s) => s.trim()).filter(Boolean);

async function requireDir(dir: string): Promise<void> {
  const stat = await fs.stat(dir).catch(() => null);
  if (!stat?.isDirectory()) throw new UsageError(stat ? `Not a directory: ${dir}` : `No such directory: ${dir}`);
}

async function confirm(question: string): Promise<boolean> {
  if (!process.stdin.isTTY) throw new UsageError('--apply needs confirmation. Run it in a terminal, or pass --yes.');
  const ask = createInterface({ input: process.stdin, output: process.stderr });
  const answer = await ask.question(question);
  ask.close();
  return answer.trim().toLowerCase() === 'yes';
}

const write = (s: string): void => void process.stdout.write(s.endsWith('\n') ? s : `${s}\n`);

async function configWithPreset(root: string, flags: Record<string, string | boolean>): Promise<AuditConfig> {
  const config = await loadConfig(root);
  const preset = flags.preset;
  if (preset === undefined) return config;
  if (typeof preset !== 'string' || !Object.hasOwn(PRESETS, preset)) throw new UsageError(`--preset must be one of ${Object.keys(PRESETS).join(', ')}.`);
  const names = presetNames(config.extends);
  if (!names.includes(preset)) names.push(preset);
  return { ...config, extends: names };
}

function failCode(res: AuditResult, th: string | undefined): number {
  if (!th) return EXIT.ok;
  const counted = res.findings.filter((f) => f.baselineState !== 'unchanged');
  if (th === 'confirmed-critical') return counted.some((f) => f.status === 'confirmed' && (f.severity === 'critical' || f.severity === 'high')) ? EXIT.findings : EXIT.ok;
  const i = SEVERITY_ORDER.indexOf(th as Severity);
  if (i < 0) return EXIT.usage;
  return counted.some((f) => SEVERITY_ORDER.indexOf(f.severity) <= i) ? EXIT.findings : EXIT.ok;
}

/** The flag, then the config key, then the default. 0.6 and 0.7 wrote the file at the project root. */
async function baselineFile(root: string, configured: string | undefined, flag: string | boolean | undefined): Promise<string> {
  if (typeof flag === 'string') return path.resolve(flag);
  if (configured) return path.resolve(root, configured);
  const current = path.join(root, BASELINE_FILE);
  const old = path.join(root, 'rachnasutra.baseline.json');
  return !(await exists(current)) && (await exists(old)) ? old : current;
}

/** Why a clean result cannot be trusted as a pass, if it cannot. */
function gateGap(r: AuditResult, flags: Args['flags']): string | undefined {
  if (!flags['allow-partial']) {
    if (r.truncated) return 'The scan was partial or stopped at a file, size or time limit. Scan the whole folder, raise maxFiles, maxTotalBytes, timeBudgetMs or fileTimeLimitMs, add exclude entries, or pass --allow-partial.';
    if (r.skipped.unreadable) return `${r.skipped.unreadable} file(s) or folder(s) could not be read. Pass --allow-partial to accept this.`;
  }
  if (!r.filesScanned && !flags['allow-empty']) return 'No supported file was scanned. Check the path, or pass --allow-empty.';
  return undefined;
}

/** Privacy mode: keep file and line, drop source text and the absolute path. */
function stripSource(r: AuditResult): void {
  // browser mode also writes screenshot paths into limitations and coverage details
  const local = (s: string): string => s.replaceAll(r.root + path.sep, '').replaceAll(process.cwd() + path.sep, '');
  r.limitations = r.limitations.map(local);
  for (const c of r.coverage) c.detail = local(c.detail);
  r.root = path.basename(r.root);
  // a reason is text from the source file
  r.limitations = r.limitations.map((l) => (l.startsWith('Silenced: ') ? l.replace(/ \(reason: .*\)$/, '') : l));
  for (const f of r.suppressed ?? []) delete f.suppressedReason;
  for (const f of [...r.findings, ...(r.suppressed ?? [])]) for (const e of f.evidence) {
    e.excerpt = '[omitted]';
    delete e.context;
  }
}

function textSummary(r: AuditResult): string {
  const by = SEVERITY_ORDER.map((s) => `${r.findings.filter((f) => f.severity === s).length} ${s}`).join(', ');
  const lines = [
    `RachnaSutra static audit of ${r.root}`,
    `Scanned ${r.filesScanned} file(s). ${r.findings.length} finding(s): ${by}.`,
    ...(r.findings.some((f) => f.baselineState) ? [r.limitations.find((l) => l.startsWith('Baseline:')) ?? ''] : []),
    ...r.limitations.filter((l) => l.startsWith('Partial scan:') || l.startsWith('Not listed:') || l.startsWith('Suppression:')),
    ...(r.filesScanned ? [] : ['Warning: no supported file was scanned.']),
    ...r.findings.filter((f) => f.baselineState !== 'unchanged').slice(0, 40).map((f) => `  ${f.id} [${f.severity}/${f.status}] ${f.rule} ${f.file}${f.line ? `:${f.line}` : ''} - ${f.title}`),
  ];
  const shown = r.findings.filter((f) => f.baselineState !== 'unchanged').length;
  if (shown > 40) lines.push(`  ... ${shown - 40} more (use --format or --json)`);
  const notRun = r.coverage.filter((c) => c.state === 'not-run').map((c) => c.category);
  lines.push(notRun.length ? `Not evaluated: ${notRun.join(', ')}.` : 'Every listed coverage category ran.', `This is not a WCAG conformance statement. ${PARTIAL_NOTICE}`);
  return lines.join('\n');
}

const BADGE = 'Checked with RachnaSutra';

function withBadge(text: string, format: string, args: Args): string {
  if (!args.flags.badge) return text;
  if (format === 'html') return text.replace('</body>', `<p>${BADGE}</p>\n</body>`);
  if (format === 'md') return `${text.trimEnd()}\n\n${BADGE}\n`;
  return text;
}

async function emitAudit(res: AuditResult, args: Args): Promise<void> {
  let formats = formatList(args.flags);
  const outDir = args.flags.out ? path.resolve(String(args.flags.out)) : undefined;
  if (outDir && !formats.length) formats = args.flags.json ? ['json'] : ['md', 'html', 'json'];
  if (!outDir) {
    const one = args.flags.json ? 'json' : FORMATS.find((f) => formats.includes(f));
    if (one) write(OUTPUT[one].render(res));
    else if (!args.flags.quiet) write(`${textSummary(res)}${args.flags.badge ? '\nChecked with RachnaSutra' : ''}`);
    return;
  }
  const written: string[] = [];
  if (!args.flags['dry-run']) await fs.mkdir(outDir, { recursive: true });
  for (const f of formats) {
    const file = path.join(outDir, OUTPUT[f].file);
    if (!args.flags['dry-run']) await fs.writeFile(file, withBadge(OUTPUT[f].render(res), f, args), 'utf8');
    written.push(file);
  }
  const html = written.find((w) => w.endsWith('.html'));
  const hint = html && !args.flags['dry-run'] ? `\n\nOpen the report in your browser: ${html}` : '';
  if (!args.flags.quiet) write(`${args.flags['dry-run'] ? 'Would write' : 'Wrote'}:\n${written.map((w) => `  ${w}`).join('\n')}\n${textSummary(res)}${hint}${args.flags.badge ? '\nChecked with RachnaSutra' : ''}`);
}

async function writeReadable(dir: string, base: string, md: string, html: string, dry: boolean): Promise<void> {
  const mdPath = path.join(dir, `${base}.md`);
  const htmlPath = path.join(dir, `${base}.html`);
  if (!dry) {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(mdPath, md, 'utf8');
    await fs.writeFile(htmlPath, html, 'utf8');
  }
  write(`${dry ? 'Would write' : 'Wrote'}:\n  ${mdPath}\n  ${htmlPath}\n\nOpen the report in your browser: ${htmlPath}`);
}

async function main(): Promise<number> {
  const args = parse(process.argv.slice(2));
  const json = Boolean(args.flags.json);
  const dry = Boolean(args.flags['dry-run']);

  if (args.flags.version || args.cmd === 'version') {
    write(json ? JSON.stringify({ version: toolVersion() }) : `RachnaSutra AI ${toolVersion()}`);
    return EXIT.ok;
  }
  if (!args.cmd || args.flags.help || args.cmd === 'help') {
    const topic = args.cmd === 'help' ? args.pos[0] : args.cmd;
    const own = topic ? commandHelp(topic) : undefined;
    if (topic && !own) throw new UsageError(`Unknown command "${topic}". See: rachnasutra --help`);
    process.stdout.write(own ?? HELP);
    return args.cmd || args.flags.help ? EXIT.ok : EXIT.usage;
  }

  checkValues(args.flags);
  const cmd = args.cmd;
  if ((args.flags.url || args.flags.routes) && cmd !== 'visual' && !(cmd === 'audit' && args.flags.mode === 'browser')) {
    throw new UsageError('--url and --routes need audit --mode browser, or visual.');
  }
  const sub = ['skills', 'design-system', 'config', 'visual'].includes(cmd) ? args.pos.shift() : undefined;
  let target = path.resolve(args.pos[0] ?? '.');
  if (args.flags.baseline && !['audit', 'accessibility', 'ci', 'baseline'].includes(cmd)) throw new UsageError(`--baseline does not apply to ${cmd}.`);
  for (const flag of ['no-excerpts', 'redact-paths']) {
    if (args.flags[flag] && !['audit', 'accessibility', 'ci', 'export'].includes(cmd)) throw new UsageError(`--${flag} does not apply to ${cmd}.`);
  }
  if (args.flags.quiet && !['audit', 'accessibility', 'ci'].includes(cmd)) throw new UsageError(`--quiet does not apply to ${cmd}.`);
  if (args.flags.ci && cmd !== 'init') throw new UsageError('--ci applies to init only.');
  if (args.flags.suggest && cmd !== 'fix') throw new UsageError('--suggest applies to fix only.');
  if (args.flags.apply && !['fix', 'init', 'migrate', 'import', 'repro', 'agents'].includes(cmd)) throw new UsageError('--apply applies to fix, init, migrate, import, repro and agents only.');
  if (args.flags.yes && !['fix', 'init', 'support-bundle', 'migrate', 'import', 'repro'].includes(cmd)) throw new UsageError('--yes applies to fix, init, support-bundle, migrate, import and repro only.');
  if (args.flags['hide-paths'] && cmd !== 'compare') throw new UsageError('--hide-paths applies to compare only.');
  if (args.flags.pdf && cmd !== 'compare') throw new UsageError('--pdf applies to compare only.');
  if (args.flags.debug && cmd !== 'support-bundle') throw new UsageError('--debug applies to support-bundle only.');
  if (args.flags.budget !== undefined && cmd !== 'history') throw new UsageError('--budget applies to history only.');
  if (args.flags.line !== undefined && cmd !== 'repro') throw new UsageError('--line applies to repro only.');
  if (args.flags.codeowners && cmd !== 'owners') throw new UsageError('--codeowners applies to owners only.');
  if (args.flags.compare !== undefined && cmd !== 'tokens') throw new UsageError('--compare applies to tokens only.');
  if (args.flags.offline && (args.flags.url || args.flags.routes || args.flags.mode === 'browser' || cmd === 'visual')) {
    try {
      assertOffline(true);
    } catch (e) {
      throw new UsageError((e as Error).message);
    }
  }
  if (args.flags.apply && args.flags.suggest) throw new UsageError('Use --suggest or --apply, not both.');
  if (args.flags.once && cmd !== 'watch') throw new UsageError('--once applies to watch only.');
  for (const flag of ['changed', 'staged', 'stdin-filename', 'no-gitignore']) {
    if (args.flags[flag] && !['audit', 'accessibility', 'ci', 'export'].includes(cmd)) throw new UsageError(`--${flag} does not apply to ${cmd}.`);
  }
  const readsProject = ['audit', 'accessibility', 'ci', 'export', 'design-system', 'init', 'config', 'visual', 'baseline', 'fix', 'acr', 'support-bundle', 'migrate', 'import', 'tokens', 'workspaces', 'cache', 'watch', 'agents', 'browser-check'].includes(cmd) || (cmd === 'verify' && args.flags.report);
  let scope: ScanScope | undefined;
  if (['audit', 'accessibility', 'ci', 'export'].includes(cmd)) {
    scope = await resolveScope({
      cwd: process.cwd(),
      paths: args.pos,
      ...(args.flags.changed !== undefined ? { changed: args.flags.changed } : {}),
      staged: Boolean(args.flags.staged),
      ...(typeof args.flags['stdin-filename'] === 'string' ? { stdinName: args.flags['stdin-filename'] } : {}),
    });
    target = scope.root;
    if (!scope.partial) await requireDir(target);
  } else if (readsProject) await requireDir(target);

  if (cmd === 'visual' || (cmd === 'audit' && args.flags.mode === 'browser')) {
    try {
      if (cmd === 'visual') {
        const destDir = path.join(target, '.rachnasutra', 'visual');
        const dest = path.join(destDir, sub === 'compare' ? 'current.png' : 'baseline.png');
        const shot = await saveScreenshot(target, dest, browserOptions(args.flags));
        if (sub === 'compare') {
          const baseline = path.join(destDir, 'baseline.png');
          const [a, b] = await Promise.all([fs.readFile(baseline).catch(() => null), fs.readFile(dest)]);
          if (!a) {
            process.stderr.write('No baseline. Run: rachnasutra visual baseline\n');
            return EXIT.usage;
          }
          const tolerance = Number(args.flags.tolerance ?? 0);
          if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 255) throw new UsageError('--tolerance must be from 0 to 255.');
          let diff;
          try {
            diff = diffPng(a, b, tolerance);
          } catch (err) {
            write(`Pixel diff failed: ${(err as Error).message}`);
            return EXIT.error;
          }
          const diffFile = path.join(destDir, 'diff.png');
          await fs.writeFile(diffFile, diff.diffPng);
          const same = diff.different === 0;
          write(`${shot.channel} screenshot ${dest}\n${same ? `Pixels match within tolerance ${tolerance}.` : `${diff.different} of ${diff.total} pixels differ (tolerance ${tolerance}). Diff image: ${diffFile}`}`);
          return same ? EXIT.ok : EXIT.findings;
        }
        write(`${shot.channel} screenshot written: ${shot.file}`);
        return EXIT.ok;
      }
    } catch (e) {
      if (e instanceof BrowserMissing) {
        write(json ? JSON.stringify({ available: false, message: e.message }) : e.message);
        return EXIT.notAvailable;
      }
      throw e;
    }
  }

  switch (cmd) {
    case 'hosts':
      write(json ? JSON.stringify(HOSTS, null, 2) : HOSTS.map((h) => `${h.id.padEnd(8)} ${h.support.padEnd(13)} ${h.label} - ${h.notes}`).join('\n'));
      return EXIT.ok;

    case 'init': {
      const detected = await detectHosts(target);
      const plans = [];
      for (const d of detected) plans.push(await planInstall(d.id, target));
      write([
        `Project: ${target}`,
        `Hosts detected: ${detected.map((d) => `${d.id} (${d.evidence})`).join(', ') || 'none'}`,
        ...plans.map((p) => `Plan for ${p.host}: ${p.files.filter((f) => f.action === 'create').length} create, ${p.files.filter((f) => f.action === 'update').length} update, ${p.files.filter((f) => f.action === 'conflict').length} conflict`),
        detected.length ? 'Apply with: rachnasutra skills install --host <id> --target .' : 'No host detected. Choose one: rachnasutra skills install --host claude --target .',
      ].join('\n'));
      const setup = await planSetup(target, Boolean(args.flags.ci));
      write([
        `Framework: ${setup.framework}. Package manager: ${setup.manager}. CI: ${setup.ci.join(', ') || 'none detected'}.`,
        ...(setup.changes.length ? ['Project setup:', ...setup.changes.map((c) => `  ${c.file}: ${c.what}`)] : ['Project setup: nothing to add.']),
        ...setup.notes,
      ].join('\n'));
      if (!args.flags.apply || dry || !setup.changes.length) {
        write(setup.changes.length && !args.flags.apply ? 'Nothing was written. Add --apply to write the project setup.' : 'Nothing was written.');
        return EXIT.ok;
      }
      if (!args.flags.yes && !(await confirm(`Write ${setup.changes.length} file(s)? Type yes: `))) {
        write('Nothing was written.');
        return EXIT.ok;
      }
      await applySetup(target, setup.changes);
      write(`Wrote: ${setup.changes.map((c) => c.file).join(', ')}.`);
      return EXIT.ok;
    }

    case 'doctor': {
      const res = await doctor(target);
      const rows: Check[] = [
        ...res.map((r) => ({ ...r, level: 'check' as const })),
        ...(await doctorExtras(path.resolve(target))),
        { id: 'capability:static-audit', ok: true, level: 'check', message: 'available' },
        { id: 'capability:browser-audit', ok: true, level: 'note', message: 'runs when Playwright is installed (`audit --mode browser`). Otherwise no browser is launched. Not a pass by itself.' },
        { id: 'capability:visual-review', ok: true, level: 'note', message: 'screenshot baseline and compare run when Playwright is installed. Otherwise no screenshot is taken. Not a pass by itself.' },
        { id: 'model-requirement', ok: true, level: 'note', message: 'none for the CLI. Skills use the IDE model. No host has been smoke-tested.' },
      ];
      write(json ? JSON.stringify(rows, null, 2) : rows.map((r) => `${r.level === 'note' ? 'NOTE' : r.ok ? 'OK  ' : 'FAIL'} ${r.id}: ${r.message}${r.fix ? `\n     fix: ${r.fix}` : ''}`).join('\n'));
      return rows.every((r) => r.ok) ? EXIT.ok : EXIT.findings;
    }

    case 'skills':
    case 'install':
    case 'uninstall': {
      const action = cmd === 'skills' ? sub : cmd;
      if (action === 'list') {
        const dirs = (await fs.readdir(path.join(packageRoot(), 'skills'), { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort();
        write(json ? JSON.stringify(dirs) : dirs.join('\n'));
        return EXIT.ok;
      }
      if (action !== 'install' && action !== 'uninstall') {
        process.stderr.write('Usage: rachnasutra skills <list|install|uninstall> --host <id>\n');
        return EXIT.usage;
      }
      const host = String(args.flags.host ?? '');
      if (!host) {
        process.stderr.write(`${action} requires --host <id>. See: rachnasutra hosts\n`);
        return EXIT.usage;
      }
      const tgt = path.resolve(String(args.flags.target ?? args.pos[0] ?? '.'));
      if (action === 'uninstall') {
        const res = await uninstall(host, tgt, dry);
        write(`${dry ? 'DRY RUN\n' : ''}removed: ${res.removed.length}\n${res.removed.map((r) => `  - ${r}`).join('\n')}${res.kept.length ? `\nkept (modified by you):\n${res.kept.map((r) => `  - ${r}`).join('\n')}` : ''}`);
        return EXIT.ok;
      }
      const plan = await planInstall(host, tgt);
      const res = await install(plan, { dryRun: dry, force: Boolean(args.flags.force) });
      const lines = plan.files.map((f) => `${f.action.padEnd(9)} ${f.rel}${f.reason ? ` (${f.reason})` : ''}`);
      if (plan.agentsMd) lines.push(`${plan.agentsMd.action.padEnd(9)} AGENTS.md (managed block)`);
      if (res.blocked.length) {
        process.stderr.write(`${lines.join('\n')}\nBlocked: ${res.blocked.length} conflicting file(s). Re-run with --force (originals are backed up) or --dry-run to inspect.\n`);
        return EXIT.findings;
      }
      write(`${dry ? 'DRY RUN - nothing written\n' : ''}${lines.join('\n')}`);
      return EXIT.ok;
    }

    case 'audit':
    case 'accessibility':
    case 'ci': {
      const config = await configWithPreset(target, args.flags);
      const baselinePath = args.flags.baseline || config.baseline ? await baselineFile(target, config.baseline, args.flags.baseline) : undefined;
      const accepted = baselinePath ? await readBaseline(baselinePath) : null;
      if (baselinePath && !accepted) throw new UsageError(`No baseline at ${baselinePath}. Create it with: rachnasutra baseline`, 'RS-E003');
      const res = await runAudit(target, { config, uncapped: Boolean(accepted), gitignore: !args.flags['no-gitignore'], ...(cmd === 'accessibility' ? { categories: ['accessibility'] } : {}), ...(scope?.partial ? { partial: true, partialReason: scope.reason, only: scope.only, stdin: scope.stdin } : {}) });
      const browserErrors: string[] = [];
      if (cmd === 'audit' && args.flags.mode === 'browser') {
        try {
          const out = path.resolve(String(args.flags.out ?? DEFAULT_REPORT_DIR));
          const browser = await runBrowserAudit(target, out, browserOptions(args.flags));
          res.findings.push(...browser.findings);
          assignIds([...res.findings, ...(res.suppressed ?? [])]);
          for (const error of browser.errors) {
            browserErrors.push(error);
            res.limitations.push(`Browser tool error: ${error}`);
            process.stderr.write(errorLine('RS-E022', `Browser tool error: ${error}`));
          }
          res.limitations.push(`Browser ${browser.channel}. Screenshot: ${browser.screenshot}. ${browser.lighthouse}`);
          const runtime = res.coverage.find((c) => c.category === 'browser runtime');
          if (runtime) {
            runtime.state = 'partial';
            runtime.checks = browser.findings.length;
            runtime.detail = `${browser.pages} page(s) rendered in ${browser.channel} at five widths. ${browser.errors.length ? 'Some checks did not run; see Limitations.' : 'axe-core ran.'} This is not a full manual test.`;
          }
          const visual = res.coverage.find((c) => c.category === 'visual review');
          if (visual) {
            visual.state = 'partial';
            visual.checks = 1;
            visual.detail = `Screenshot saved at ${browser.screenshot}. Compare is a pixel diff with a tolerance, and it writes diff.png. It is not a byte compare.`;
          }
          const cwv = res.coverage.find((c) => c.category === 'Core Web Vitals (lab and field)');
          if (cwv && browser.lighthouse.startsWith('Lighthouse')) {
            cwv.state = 'partial';
            cwv.checks = 1;
            cwv.detail = `${browser.lighthouse} Field data was not collected.`;
          }
          write(`Browser ${browser.channel}. Screenshot: ${browser.screenshot}\n${browser.lighthouse}`);
        } catch (e) {
          if (e instanceof BrowserMissing) {
            write(json ? JSON.stringify({ available: false, message: e.message }) : e.message);
            return EXIT.notAvailable;
          }
          throw e;
        }
      }
      if (accepted) applyBaseline(res, accepted);
      if (args.flags['no-excerpts']) stripSource(res);
      if (args.flags['redact-paths']) redactPaths(res);
      if (!res.filesScanned) process.stderr.write(errorLine('RS-E030', 'Warning: no supported file was scanned.'));
      if (cmd === 'ci') {
        if (!args.flags.format && !args.flags.out) args.flags.json = true;
      } else if (!args.flags.json && !args.flags.format && !args.flags.out && !args.flags['no-report']) {
        // default: easy-to-read Markdown + HTML (+ JSON) report files next to where the command is run
        args.flags.format = 'md,html,json';
        args.flags.out = DEFAULT_REPORT_DIR;
      }
      await emitAudit(res, args);
      const threshold = (args.flags['fail-on'] as string | undefined) ?? config.failOn ?? (cmd === 'ci' ? 'confirmed-critical' : undefined);
      const code = failCode(res, threshold);
      if (code !== EXIT.ok || !threshold) return code;
      const gap = browserErrors.length ? `A browser check did not run: ${browserErrors[0]}` : gateGap(res, args.flags);
      if (!gap) return EXIT.ok;
      process.stderr.write(errorLine('RS-E020', `Gate not passed. ${gap}`));
      return EXIT.error;
    }

    case 'baseline': {
      const config = await loadConfig(target);
      const file = await baselineFile(target, config.baseline, args.flags.baseline);
      const previous = args.flags.force ? null : await readBaseline(file);
      const res = await runAudit(target, { config, uncapped: true });
      const gap = gateGap(res, args.flags);
      if (gap) {
        process.stderr.write(errorLine('RS-E021', `Baseline not written. ${gap}`));
        return EXIT.error;
      }
      const next = nextBaseline(res, previous);
      if (!dry) {
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
      }
      const added = res.findings.length - next.entries.length;
      write([
        `${dry ? 'Would write' : 'Wrote'} ${file}: ${next.entries.length} accepted finding(s).`,
        ...(previous ? [`Removed ${previous.entries.length - next.entries.length} fixed. ${added} new finding(s) were not added${added ? '; fix them, or use --force to accept them' : ''}.`] : []),
      ].join('\n'));
      return EXIT.ok;
    }

    case 'export': {
      const config = await configWithPreset(target, args.flags);
      const res = await runAudit(target, { config, gitignore: !args.flags['no-gitignore'], ...(scope?.partial ? { partial: true, partialReason: scope.reason, only: scope.only, stdin: scope.stdin } : {}) });
      if (args.flags['no-excerpts']) stripSource(res);
      if (args.flags['redact-paths']) redactPaths(res);
      const format = String(args.flags.format ?? 'sarif');
      if (!FORMATS.includes(format)) {
        process.stderr.write(`export supports one --format of ${FORMATS.join(',')}\n`);
        return EXIT.usage;
      }
      write(OUTPUT[format].render(res));
      return EXIT.ok;
    }

    case 'tokens': {
      const file = String(args.flags.compare ?? '');
      if (!file) throw new UsageError('tokens needs --compare <tokens.json>.');
      const tokenText = await fs.readFile(path.resolve(file), 'utf8');
      let report;
      try {
        report = await compareTokens(target, tokenText);
      } catch (e) {
        throw new UsageError(e instanceof SyntaxError ? 'Token file is not JSON.' : (e as Error).message);
      }
      if (!json && !args.flags['no-report']) {
        const dir = path.resolve(String(args.flags.out ?? DEFAULT_REPORT_DIR));
        await writeReadable(dir, 'tokens-compare', renderTokenCompareMarkdown(report), renderTokenCompareHtml(report), dry);
      }
      write(json ? JSON.stringify(report, null, 2) : [
        `In code, not in tokens: ${report.missingFromTokens.length}`,
        `Tokens not used: ${report.unusedTokens.length}`,
        `Near misses: ${report.nearMisses.length}`,
        `Contrast pairs: ${report.pairs.length}`,
        report.note,
      ].join('\n'));
      return EXIT.ok;
    }

    case 'design-system': {
      if (sub !== 'inspect') {
        process.stderr.write('Usage: rachnasutra design-system inspect [path]\n');
        return EXIT.usage;
      }
      const res = await runAudit(target);
      const t = res.tokens;
      if (!json && !args.flags['no-report']) {
        const dir = path.resolve(String(args.flags.out ?? DEFAULT_REPORT_DIR));
        await writeReadable(dir, 'tokens', renderTokensMarkdown(t), renderTokensHtml(t), dry);
      }
      write(json ? JSON.stringify(t, null, 2) : [
        `CSS custom properties: ${t.cssVariables}`,
        `Literal colour share (literal vs var()): ${Math.round(t.hardcodedColorRatio * 100)}%`,
        `Top colours: ${t.colors.map((c) => `${c.value}x${c.count}`).join(', ') || 'none'}`,
        `Font sizes: ${t.fontSizes.map((c) => `${c.value}x${c.count}`).join(', ') || 'none'}`,
        `Spacing: ${t.spacing.map((c) => `${c.value}x${c.count}`).join(', ') || 'none'}`,
        `Radii: ${t.radii.map((c) => `${c.value}x${c.count}`).join(', ') || 'none'}`,
      ].join('\n'));
      return EXIT.ok;
    }

    case 'plan-fixes': {
      const rp = String(args.flags.report ?? '');
      if (!rp) {
        process.stderr.write('plan-fixes requires --report <file>\n');
        return EXIT.usage;
      }
      const reportPath = path.resolve(rp);
      const rep = JSON.parse(await fs.readFile(reportPath, 'utf8')) as AuditResult;
      const effort = (sev: string): string => (sev === 'low' || sev === 'info' ? 'S' : 'S-M');
      const order = [...rep.findings].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
      if (!args.flags['no-report'] && !json) {
        const dir = args.flags.out ? path.resolve(String(args.flags.out)) : path.dirname(reportPath);
        await writeReadable(dir, 'fix-plan', renderFixPlanMarkdown(rep.findings), renderFixPlanHtml(rep.findings), dry);
      }
      write(['# Fix plan (proposal only; no source files were changed)', '', 'Order: severity. Apply only after approval, then run `rachnasutra verify --report <file>`. Full plan: fix-plan.md and fix-plan.html.', '',
        ...order.map((f, i) => `${i + 1}. [${f.severity}] ${f.id} ${f.file}${f.line ? `:${f.line}` : ''} - ${f.recommended_fix} (effort ${effort(f.severity)}, ${f.status})`),
        '', 'Effort labels are rough assumptions: S = under an hour, M = a few hours per component.'].join('\n'));
      return EXIT.ok;
    }

    case 'fix': {
      const { audit, patches } = await planFixes(target);
      const count = patches.reduce((n, p) => n + p.findings.length, 0);
      const rest = audit.findings.length - count;
      const reasons = unfixedReasons(audit, patches).map((r) => `\n  ${r}`).join('');
      if (!args.flags.apply || dry) {
        if (json) write(JSON.stringify(patches.map((p) => ({ file: p.file, findings: p.findings.map((f) => f.id), diff: p.diff })), null, 2));
        else {
          // the diff alone goes to standard output, so it can be saved and applied by another tool
          if (patches.length) process.stdout.write(patches.map((p) => p.diff).join(''));
          process.stderr.write(`${count} finding(s) in ${patches.length} file(s) have a patch. ${rest} need a person. Nothing was written.${reasons}\n`);
        }
        return EXIT.ok;
      }
      if (!patches.length) {
        write(`No finding has a patch. ${rest} need a person. Nothing was written.${reasons}`);
        return EXIT.ok;
      }
      if (!args.flags.yes) {
        if (process.stdin.isTTY) process.stderr.write(patches.map((p) => p.diff).join(''));
        if (!(await confirm(`Apply these changes to ${patches.length} file(s)? Type yes: `))) {
          write('Nothing was written.');
          return EXIT.ok;
        }
      }
      const done = await applyFixes(target, audit, patches);
      write([
        `Changed ${patches.length - done.skipped.length} file(s).`,
        ...done.skipped.map((f) => `  skipped ${f}: it changed after the patch was made`),
        `Re-audit: ${done.resolved.length} resolved, ${done.introduced.length} introduced.`,
        ...done.introduced.map((f) => `  introduced ${f.rule} ${f.file}${f.line ? `:${f.line}` : ''} - ${f.title}`),
        'Review the diff in version control. Manual checks are still needed.',
      ].join('\n'));
      return done.introduced.length || done.skipped.length ? EXIT.verifyFailed : EXIT.ok;
    }

    case 'verify': {
      if (args.flags.report) {
        const { errors, comparison } = await compareToReport(path.resolve(String(args.flags.report)), target);
        if (errors.length || !comparison) {
          process.stderr.write(`rachnasutra: RS-E040 Report invalid:\n${errors.map((e) => `  - ${e}`).join('\n')}\n`);
          return EXIT.verifyFailed;
        }
        const c = comparison;
        if (!json && !args.flags['no-report']) {
          const reportPath = path.resolve(String(args.flags.report));
          const dir = args.flags.out ? path.resolve(String(args.flags.out)) : path.dirname(reportPath);
          await writeReadable(dir, 'verify', renderVerifyMarkdown(c), renderVerifyHtml(c), dry);
        }
        write(json ? JSON.stringify(c, null, 2) : [
          `Baseline ${c.baselineTotal} -> current ${c.currentTotal}`,
          `Resolved: ${c.resolved.length}  Remaining: ${c.remaining.length}  Introduced: ${c.introduced.length}`,
          ...c.resolved.map((f) => `  resolved   ${f.rule} ${f.file}${f.line ? `:${f.line}` : ''}`),
          ...c.introduced.map((f) => `  introduced ${f.rule} ${f.file}${f.line ? `:${f.line}` : ''} - ${f.title}`),
          ...(c.notRechecked ? [`Not re-checked: ${c.notRechecked} browser finding(s). Run audit --mode browser again.`] : []),
          'Static re-check only; manual accessibility and visual verification are still needed.',
        ].join('\n'));
        return c.introduced.length ? EXIT.verifyFailed : EXIT.ok;
      }
      const checks = await verifyPackage();
      write(json ? JSON.stringify(checks, null, 2) : checks.map((c) => `${c.ok ? 'PASS' : 'FAIL'} ${c.id}: ${c.message}`).join('\n'));
      return checks.every((c) => c.ok) ? EXIT.ok : EXIT.verifyFailed;
    }

    case 'history': {
      const dir = target;
      let names: string[] = [];
      try {
        names = (await fs.readdir(dir)).filter((n) => n.endsWith('.json')).sort();
      } catch {
        process.stderr.write(`No directory ${dir}\n`);
        return EXIT.usage;
      }
      const rows: HistoryRow[] = [];
      for (const name of names) {
        try {
          const data = JSON.parse(await fs.readFile(path.join(dir, name), 'utf8')) as { generatedAt?: string; findings?: { severity?: string; rule?: string }[] };
          if (!Array.isArray(data.findings)) continue;
          const byRule = new Map<string, number>();
          for (const f of data.findings) if (f.rule) byRule.set(f.rule, (byRule.get(f.rule) ?? 0) + 1);
          rows.push({
            file: name,
            generatedAt: data.generatedAt ?? '',
            total: data.findings.length,
            high: data.findings.filter((f) => f.severity === 'high' || f.severity === 'critical').length,
            byRule: [...byRule].map(([rule, count]) => ({ rule, count })).sort((a, b) => a.rule.localeCompare(b.rule)),
          });
        } catch {
          // skip JSON that is not an audit report
        }
      }
      rows.sort((a, b) => a.generatedAt.localeCompare(b.generatedAt) || a.file.localeCompare(b.file));
      if (!rows.length) {
        process.stderr.write(`No audit JSON in ${dir}\n`);
        return EXIT.usage;
      }
      if (args.flags.budget !== undefined) {
        const n = Number(args.flags.budget);
        if (!Number.isInteger(n) || n < 0) throw new UsageError('--budget must be a whole number from 0 up.');
      }
      const out = args.flags.out ? path.resolve(String(args.flags.out)) : dir;
      await writeReadable(out, 'history', renderHistoryMarkdown(rows), renderHistoryHtml(rows), dry);
      if (!dry) {
        await fs.writeFile(path.join(out, 'badge.json'), `${JSON.stringify(historyBadge(rows), null, 2)}\n`, 'utf8');
        await fs.writeFile(path.join(out, 'history-summary.md'), renderHistorySummary(rows), 'utf8');
      }
      write(`${dry ? 'Would write' : 'Wrote'}:\n  ${path.join(out, 'badge.json')}\n  ${path.join(out, 'history-summary.md')}`);
      if (args.flags.budget !== undefined && rows[rows.length - 1].high > Number(args.flags.budget)) return EXIT.findings;
      return EXIT.ok;
    }

    case 'compare': {
      const beforeFile = args.pos[0];
      const afterFile = args.pos[1];
      if (!beforeFile || !afterFile) throw new UsageError('compare needs two JSON reports: rachnasutra compare before.json after.json');
      const readReport = async (file: string): Promise<{ generatedAt?: string; findings?: { fingerprint?: string; id?: string; rule?: string; severity?: string; file?: string; line?: number; title?: string }[] }> => {
        try {
          return JSON.parse(await fs.readFile(path.resolve(file), 'utf8')) as { findings?: [] };
        } catch (e) {
          throw new UsageError(`Cannot read ${file}: ${(e as Error).message}`);
        }
      };
      const before = await readReport(beforeFile);
      const after = await readReport(afterFile);
      if (!Array.isArray(before.findings) || !Array.isArray(after.findings)) throw new UsageError('Each report needs a findings array.');
      const { items, hash } = compareReports(before, after, Boolean(args.flags['hide-paths']));
      const md = renderCompareMarkdown(path.basename(beforeFile), path.basename(afterFile), items, hash);
      const html = renderCompareHtml(path.basename(beforeFile), path.basename(afterFile), items, hash);
      const dir = path.resolve(args.flags.out ? String(args.flags.out) : path.dirname(path.resolve(afterFile)));
      await writeReadable(dir, 'compare', md, html, dry);
      if (args.flags.pdf) {
        if (dry) write(`Would write ${path.join(dir, 'compare.pdf')}`);
        else {
          try {
            await htmlToPdf(html, path.join(dir, 'compare.pdf'));
            write(`Wrote ${path.join(dir, 'compare.pdf')}`);
          } catch (e) {
            if (e instanceof BrowserMissing) {
              write(e.message);
              return EXIT.notAvailable;
            }
            throw e;
          }
        }
      }
      return EXIT.ok;
    }

    case 'support-bundle': {
      const configPath = path.join(target, CONFIG_FILE);
      const configText = (await exists(configPath)) ? await fs.readFile(configPath, 'utf8') : undefined;
      const entries = bundleEntries({ version: toolVersion(), node: process.version, platform: process.platform, arch: process.arch, configText });
      write(entries.map((entry) => entry.name).join('\n'));
      if (dry) return EXIT.ok;
      if (!args.flags.yes && !(await confirm('Write the support bundle here? Type yes. Nothing is uploaded.\n'))) return EXIT.usage;
      const dest = path.resolve(args.flags.out ? String(args.flags.out) : path.join(target, 'rachnasutra-support.zip'));
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, zipStore(entries));
      if (args.flags.debug) {
        const logPath = path.join(path.dirname(dest), 'rachnasutra-debug.log');
        await fs.writeFile(logPath, debugRecord([`version ${toolVersion()}`, `node ${process.version}`, `platform ${process.platform}`, configText ?? 'no config']), 'utf8');
        write(`Debug log: ${logPath}`);
      }
      write(`Wrote ${dest}`);
      return EXIT.ok;
    }

    case 'repro': {
      const file = args.pos[0];
      if (!file) throw new UsageError('repro needs a file and --line <n>.');
      const line = Number(args.flags.line);
      if (!Number.isInteger(line) || line < 1) throw new UsageError('--line must be a line number from 1 up.');
      let text: string;
      try {
        text = await fs.readFile(path.resolve(file), 'utf8');
      } catch (e) {
        throw new UsageError(`Cannot read ${file}: ${(e as Error).message}`);
      }
      const slice = shrinkAround(text, line);
      if (!args.flags.apply || dry) {
        write(slice);
        return EXIT.ok;
      }
      if (!args.flags.yes && !(await confirm('Write the short repro file? Type yes.\n'))) return EXIT.usage;
      const dest = path.resolve(args.flags.out ? String(args.flags.out) : `${path.resolve(file)}.repro.txt`);
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.writeFile(dest, slice, 'utf8');
      write(`Wrote ${dest}`);
      return EXIT.ok;
    }

    case 'owners': {
      if (!args.flags.report) throw new UsageError('owners needs --report <file>.');
      let raw: { findings?: OwnedFinding[] };
      try {
        raw = JSON.parse(await fs.readFile(path.resolve(String(args.flags.report)), 'utf8')) as { findings?: OwnedFinding[] };
      } catch (e) {
        throw new UsageError(`Cannot read the report: ${(e as Error).message}`);
      }
      if (!Array.isArray(raw.findings)) throw new UsageError('The report has no findings array.');
      const explicit = args.flags.codeowners ? path.resolve(String(args.flags.codeowners)) : '';
      const candidates = explicit ? [explicit] : [path.join(target, 'CODEOWNERS'), path.join(target, '.github', 'CODEOWNERS')];
      let rules: ReturnType<typeof parseCodeowners> = [];
      for (const candidate of candidates) {
        if (await exists(candidate)) {
          rules = parseCodeowners(await fs.readFile(candidate, 'utf8'));
          break;
        }
      }
      const rows = groupFindings(raw.findings.map((f) => ({ owner: '', rule: String(f.rule ?? ''), severity: String(f.severity ?? ''), file: String(f.file ?? ''), line: f.line, title: String(f.title ?? '') })), rules);
      const dir = path.resolve(args.flags.out ? String(args.flags.out) : path.dirname(path.resolve(String(args.flags.report))));
      if (!dry) {
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path.join(dir, 'owners.md'), renderOwnersMarkdown(rows), 'utf8');
        await fs.writeFile(path.join(dir, 'owners.csv'), renderOwnersCsv(rows), 'utf8');
        await fs.writeFile(path.join(dir, 'owners-github.md'), renderGithubIssues(rows), 'utf8');
      }
      write(`${dry ? 'Would write' : 'Wrote'} owners.md, owners.csv and owners-github.md in ${dir}`);
      return EXIT.ok;
    }

    case 'benchmark': {
      const dir = args.pos[0] ? path.resolve(String(args.pos[0])) : path.join(packageRoot(), 'fixtures', 'benchmark-corpus');
      const manifestPath = path.join(dir, 'corpus.json');
      if (!(await exists(manifestPath))) throw new UsageError(`No corpus.json in ${dir}.`);
      const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')) as { pages: { file: string; checks: { id: string; ours: string; axe: string; lighthouse: string; pa11y: string }[] }[] };
      const savedPath = path.join(packageRoot(), 'benchmarks', 'results', 'corpus.json');
      let saved: SavedBenchmark | null = null;
      if (await exists(savedPath)) saved = JSON.parse(await fs.readFile(savedPath, 'utf8')) as SavedBenchmark;
      const audit = await runAudit(dir);
      const oursByFile = new Map<string, string[]>();
      for (const finding of audit.findings) {
        const rel = finding.file.split('\\').join('/');
        const list = oursByFile.get(rel) ?? [];
        list.push(finding.rule);
        oursByFile.set(rel, list);
      }
      const savedPage = (file: string) => saved?.pages?.find((page) => page.file === file);
      const pages = manifest.pages.map((page) => {
        const prior = savedPage(page.file);
        return {
          file: page.file,
          checks: page.checks.map((check) => judgeCheck(check, oursByFile.get(page.file) ?? [], prior?.axeIds ?? null, prior?.lighthouseIds ?? null, prior?.pa11yCodes ?? null)),
        };
      });
      const idle = { ran: false, error: 'No saved live run. node benchmarks/corpus-compare.mjs --live --write' };
      const tools = {
        ours: { ran: true, version: audit.tool.version },
        axe: saved?.tools?.axe ?? idle,
        lighthouse: saved?.tools?.lighthouse ?? idle,
        pa11y: saved?.tools?.pa11y ?? idle,
      };
      const markdown = renderBenchmark({ generatedAt: new Date().toISOString(), pages, tools });
      write(json ? JSON.stringify({ generatedAt: saved?.generatedAt ?? null, pages, tools }, null, 2) : markdown);
      return EXIT.ok;
    }

    case 'import': {
      let sources: Awaited<ReturnType<typeof readImportDir>>;
      try {
        sources = await readImportDir(target);
      } catch (e) {
        throw new UsageError((e as Error).message);
      }
      let plan: ReturnType<typeof importConfigs>;
      try {
        plan = importConfigs(sources);
      } catch (e) {
        throw new UsageError((e as Error).message);
      }
      const errs = validateConfig(plan.config);
      if (errs.length) throw new UsageError(errs.join('\n'));
      if (json) write(JSON.stringify({ level: plan.level, standards: plan.standards, disableRules: plan.config.disableRules ?? [], urls: plan.urls, unmapped: plan.unmapped, scriptsSkipped: plan.scriptsSkipped, config: plan.config }, null, 2));
      else write(plan.report);
      if (!args.flags.apply || dry) {
        if (!json) write('Nothing was written. Add --apply to write rachnasutra.config.json and rachnasutra-import.md.');
        return EXIT.ok;
      }
      if (!args.flags.yes && !(await confirm('Write the imported config? Type yes.\n'))) return EXIT.usage;
      await fs.writeFile(path.join(target, CONFIG_FILE), plan.configText, 'utf8');
      await fs.writeFile(path.join(target, 'rachnasutra-import.md'), plan.report, 'utf8');
      write(`Wrote ${path.join(target, CONFIG_FILE)} and ${path.join(target, 'rachnasutra-import.md')}`);
      return EXIT.ok;
    }

    case 'migrate': {
      const p = path.join(target, CONFIG_FILE);
      if (!(await exists(p))) throw new UsageError(`No ${CONFIG_FILE} in ${target}.`);
      let plan: ReturnType<typeof migrateConfig>;
      try {
        plan = migrateConfig(await fs.readFile(p, 'utf8'));
      } catch (e) {
        throw new UsageError((e as Error).message);
      }
      if (!plan.changed) {
        write('Config already has a schema pointer.');
        return EXIT.ok;
      }
      write(plan.diff);
      if (!args.flags.apply || dry) return EXIT.ok;
      if (!args.flags.yes && !(await confirm('Write the updated config? Type yes.\n'))) return EXIT.usage;
      const errs = validateConfig(JSON.parse(plan.next));
      if (errs.length) throw new UsageError(errs.join('\n'));
      await fs.writeFile(p, plan.next, 'utf8');
      write(`Wrote ${p}`);
      return EXIT.ok;
    }

    case 'config': {
      if (sub !== 'validate') {
        process.stderr.write('Usage: rachnasutra config validate [path]\n');
        return EXIT.usage;
      }
      const p = path.join(target, CONFIG_FILE);
      if (!(await exists(p))) {
        write(`No ${CONFIG_FILE} in ${target}; defaults apply.`);
        return EXIT.ok;
      }
      let errs: string[];
      try {
        errs = validateConfig(await readConfigJson(p));
      } catch (e) {
        errs = [(e as Error).message];
      }
      write(errs.length ? `INVALID ${p}\n${errs.map((e) => `  - ${e}`).join('\n')}` : `OK ${p}`);
      return errs.length ? EXIT.usage : EXIT.ok;
    }

    case 'completion': {
      const script = completionScript(args.pos[0] ?? '');
      if (!script) throw new UsageError(`completion needs a shell: ${SHELLS.join(', ')}.`);
      process.stdout.write(script);
      return EXIT.ok;
    }

    case 'docs': {
      const handbook = docsPath();
      write(`Bundled docs (no network): ${handbook}`);
      return EXIT.ok;
    }

    case 'watch': {
      const changed = await changedPaths(target);
      const toFinding = (f: { fingerprint: string; rule: string; file?: string; line?: number; title: string }): WatchFinding => ({
        fingerprint: f.fingerprint, rule: f.rule, file: f.file ?? '', line: f.line, title: f.title,
      });
      let findings: WatchFinding[] = [];
      if (changed.length > 0) {
        const res = await runAudit(target, { only: new Set(changed) });
        findings = res.findings.map(toFinding);
      }
      await auditCache(target);
      const diff = diffFindings([], findings);
      const summary = `changed ${changed.length}\nadded ${diff.added.length}\nresolved ${diff.resolved.length}`;
      if (args.flags.once) {
        write(json ? JSON.stringify({ changed, added: diff.added, resolved: diff.resolved }, null, 2) : summary);
        return EXIT.ok;
      }
    const page = { html: renderWatchPage(findings) };
    const server = await startLocalReport(page);
    write(`${summary}\nlocal report http://127.0.0.1:${server.port}/\nPress Ctrl+C to stop. No file outside this machine is contacted.`);
    let stop = false;
    const stopServer = (): void => { stop = true; };
    process.once('SIGINT', stopServer);
    process.once('SIGTERM', stopServer);
    let previous = findings;
    while (!stop) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      if (stop) break;
      const again = await changedPaths(target);
      if (again.length === 0) continue;
      const res = await runAudit(target, { only: new Set(again) });
      const next = res.findings.map(toFinding);
      previous = next;
      page.html = renderWatchPage(previous);
      await auditCache(target);
    }
    await server.close();
    return EXIT.ok;
    }

    case 'agents': {
      const block = agentBlock();
      if (!args.flags.apply || dry) {
        write(dry || !args.flags.apply ? `Would update the marked block in:\n${AGENT_FILES.map((f) => `  ${f}`).join('\n')}\n\n${block}` : block);
        return EXIT.ok;
      }
      for (const rel of AGENT_FILES) {
        const abs = path.join(target, rel);
        const current = await fs.readFile(abs, 'utf8').catch(() => '');
        await fs.mkdir(path.dirname(abs), { recursive: true });
        await fs.writeFile(abs, upsertMarked(current, block), 'utf8');
      }
      write(`Updated the marked block in:\n${AGENT_FILES.map((f) => `  ${f}`).join('\n')}`);
      return EXIT.ok;
    }

    case 'presets': {
      const lines = Object.entries(PRESETS).map(([name, preset]) => `${name}  failOn=${preset.failOn}  rules=${preset.rules.join(',')}`);
      write(json ? JSON.stringify(PRESETS, null, 2) : lines.join('\n'));
      return EXIT.ok;
    }

    case 'cache': {
      const result = await auditCache(target);
      write(json ? JSON.stringify(result, null, 2) : `files ${result.files}\nhashed ${result.hashed}\nreused ${result.reused}\nms ${result.ms}`);
      return EXIT.ok;
    }

    case 'workspaces': {
      const found = await detectWorkspaces(target);
      write(json ? JSON.stringify(found, null, 2) : [`manager: ${found.manager}`, ...found.packages.map((p) => `${p.name}  ${p.root}`)].join('\n'));
      return EXIT.ok;
    }

    case 'mcp': {
      if (process.stdin.isTTY) throw new UsageError('mcp reads JSON-RPC on stdin. It does not open a socket.');
      const workspace = path.resolve(String(args.flags.root ?? '.'));
      const arg = (argsIn: unknown, key: string, fallback = ''): string => (typeof argsIn === 'object' && argsIn && key in argsIn ? String((argsIn as Record<string, unknown>)[key]) : fallback);
      const deps = {
        audit: async (toolArgs: unknown) => {
          try {
            const folder = await resolveInside(workspace, arg(toolArgs, 'path', '.'));
            const res = await runAudit(folder);
            if (!res.filesScanned) return { isError: true, error: 'no files were scanned', filesScanned: 0, findings: [] };
            return res;
          } catch (err) { return mcpError(err); }
        },
        explain: (toolArgs: unknown) => explainRule(arg(toolArgs, 'id')) ?? { error: 'unknown rule' },
        planFixes: async (toolArgs: unknown) => {
          try {
            const reportPath = await resolveInside(workspace, arg(toolArgs, 'report'));
            const rep = JSON.parse(await fs.readFile(reportPath, 'utf8')) as AuditResult;
            const effort = (sev: string): string => (sev === 'low' || sev === 'info' ? 'S' : 'S-M');
            const order = [...rep.findings].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
            return { items: order.map((f, i) => ({ n: i + 1, severity: f.severity, id: f.id, file: f.file, line: f.line, recommended_fix: f.recommended_fix, effort: effort(f.severity), status: f.status })) };
          } catch (err) { return mcpError(err); }
        },
        verify: () => verifyPackage(),
        auditUrl: (toolArgs: unknown) => auditUrl(arg(toolArgs, 'url'), { allowRemote: args.flags['allow-remote'] === true }),
        tokens: async (toolArgs: unknown) => {
          try {
            const folder = await resolveInside(workspace, arg(toolArgs, 'path', '.'));
            const file = await resolveInside(workspace, arg(toolArgs, 'compare'));
            return await compareTokens(folder, await fs.readFile(file, 'utf8'));
          } catch (err) { return mcpError(err); }
        },
      };
      await serveStdio(deps);
      return EXIT.ok;
    }

    case 'explain': {
      const id = args.pos[0];
      if (!id && args.flags.list) {
        write(RULE_CATALOG.map((r) => `${r.id}  ${r.title}`).join('\n'));
        return EXIT.ok;
      }
      if (!id) throw new UsageError('explain needs a rule id, for example: rachnasutra explain RS-A11Y-001');
      const e = explainRule(id);
      if (!e) throw new UsageError(`Unknown rule "${id}". List: rachnasutra explain --list`);
      write(json ? JSON.stringify(e, null, 2) : renderExplain(e));
      return EXIT.ok;
    }

    case 'acr': {
      let signoff = new Map<string, ReturnType<typeof parseSignoff> extends Map<string, infer S> ? S : never>();
      if (args.flags.signoff) {
        try {
          signoff = parseSignoff(await fs.readFile(path.resolve(String(args.flags.signoff)), 'utf8'));
        } catch (e) {
          throw new UsageError((e as Error).message);
        }
      }
      const config = await loadConfig(target);
      const res = await runAudit(target, { config });
      const rows = buildAcr(res, signoff, config.disableRules);
      const dir = path.resolve(args.flags.out ? String(args.flags.out) : DEFAULT_REPORT_DIR);
      await writeReadable(dir, 'acr', renderAcrMarkdown(rows, res), renderAcrHtml(rows, res), dry);
      write(`DRAFT, needs human review. ${acrSummary(rows)}.`);
      return EXIT.ok;
    }

    case 'coverage': {
      const rows = buildMatrix();
      write(json ? JSON.stringify(rows, null, 2) : renderMatrixMarkdown(rows, true));
      if (args.flags.out) {
        const dir = path.resolve(String(args.flags.out));
        if (!dry) {
          await fs.mkdir(dir, { recursive: true });
          await fs.writeFile(path.join(dir, 'wcag-coverage.md'), renderMatrixMarkdown(rows, true), 'utf8');
          await fs.writeFile(path.join(dir, 'wcag-manual-checklist.md'), renderChecklistMarkdown(), 'utf8');
        }
      }
      return EXIT.ok;
    }

    default:
      if (cmd === 'browser-check') {
        try {
          const result = await runBrowserV2(target, path.join(target, '.rachnasutra', 'browser-v2'));
          const problems = result.trap || result.reflow.some((r) => r.overflow) || result.smallTargets.length > 0;
          write(json ? JSON.stringify(result, null, 2) : [
            `${result.channel}: ${result.focus.length} focus stop(s). ${result.trap ? 'Keyboard trap: Tab stayed on one element.' : 'No repeated Tab stall.'}`,
            ...result.reflow.map((r) => `${r.label} reflow at ${r.width}px: ${r.overflow ? 'page overflows' : 'fits'}`),
            `Media emulation: reduced motion ${result.media.reducedMotion}, forced colors ${result.media.forcedColors}, dark ${result.media.dark}.`,
            `Targets under 24px: ${result.smallTargets.length}. Crop: ${result.crop ?? 'none'}.`,
          ].join('\n'));
          return problems ? EXIT.findings : EXIT.ok;
        } catch (e) {
          if (e instanceof BrowserMissing) {
            write(e.message);
            return EXIT.notAvailable;
          }
          throw e;
        }
      }
      if (NOT_AVAILABLE.includes(cmd)) return EXIT.notAvailable;
      const known = [...HELP.matchAll(/^  ([a-z][a-z-]*)( \S.*?)?(?:  |$)/gm)];
      const close = suggest(cmd, known.map((m) => m[1]));
      const usage = known.find((m) => m[1] === close);
      process.stderr.write(usage
        ? `Unknown command "${cmd}". Did you mean "${close}"?\nUsage: rachnasutra ${close}${(usage[2] ?? '').trimEnd()}\nSee: rachnasutra --help\n`
        : `Unknown command "${cmd}".\n${HELP}`);
      return EXIT.usage;
  }
}

main().then(
  (code) => process.exit(code),
  (e: Error) => {
    process.stderr.write(errorLine(e instanceof UsageError ? e.code : 'RS-E010', e.message));
    if (process.argv.includes('--verbose')) process.stderr.write(`${e.stack}\n`);
    process.exit(e instanceof UsageError ? EXIT.usage : EXIT.error);
  },
);
