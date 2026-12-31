/** Per-command help and flag spelling suggestions. */
const FLAG_HELP: Record<string, string> = {
  json: '--json                 print JSON to the terminal',
  'no-report': '--no-report            print a summary only, write no report files',
  out: '--out <dir>            folder for report files (md, html and json unless --format says otherwise)',
  format: '--format <list>        json,md,html,sarif,junit,gitlab,checkstyle,rdjson,csv,summary,pr-comment; several need --out',
  'fail-on': '--fail-on <level>      confirmed-critical|critical|high|medium|low|info',
  baseline: '--baseline [file]      count only new findings (default file .rachnasutra/baseline.json)',
  'allow-empty': '--allow-empty          let a gate pass when no supported file was found',
  'allow-partial': '--allow-partial        let a gate pass when the scan stopped at a limit or a file was unreadable',
  'no-excerpts': '--no-excerpts          leave source excerpts and the absolute project path out of reports',
  'redact-paths': '--redact-paths         replace file paths in reports with stable placeholders',
  mode: '--mode <mode>          static (default) or browser',
  url: '--url <address>        browser mode: test a running site (http or https)',
  routes: '--routes <list>        browser mode: comma-separated paths on the same site',
  'dry-run': '--dry-run              show what would be written, write nothing',
  force: '--force                overwrite conflicts (install) or accept new findings (baseline)',
  host: '--host <id>            claude, cursor, codex, copilot or gemini',
  target: '--target <dir>         project to install into',
  report: '--report <file>        a saved JSON report',
  verbose: '--verbose              add a stack trace to errors',
  suggest: '--suggest              print the patches as a unified diff and write nothing (default)',
  apply: '--apply                write the proposed changes after confirmation',
  yes: '--yes                  confirm --apply without a prompt',
  ci: '--ci                   also propose a GitHub Actions workflow',
  list: '--list                 explain: print every rule id and title',
  signoff: '--signoff <file>       acr: JSON of human decisions, keyed by criterion',
  quiet: '--quiet                print no summary; reports, --json and errors still print',
  badge: '--badge                add the plain-text line Checked with RachnaSutra. Off by default. No network.',
  budget: '--budget <n>           history: exit 1 when high or critical findings exceed n',
  line: '--line <n>             repro: the line to keep, with a few lines around it',
  codeowners: '--codeowners <file>    owners: a CODEOWNERS file (default CODEOWNERS, then .github/CODEOWNERS)',
  'hide-paths': '--hide-paths           compare: replace file paths with file-1, file-2, ...',
  debug: '--debug                support-bundle: also write a redacted rachnasutra-debug.log',
  pdf: '--pdf                   compare: also write compare.pdf (needs Playwright)',
  compare: '--compare <file>       tokens: a DTCG or Figma Variables JSON file',
  tolerance: '--tolerance <0-255>    visual compare: channel delta that still counts as the same pixel',
  mask: '--mask <selectors>     visual: comma-separated CSS selectors painted flat before the screenshot',
  offline: '--offline              reject browser mode and --url. Static audit does not open a socket.',
  once: '--once                 watch: print changed files and exit. Do not keep a server open.',
  root: '--root <dir>           mcp: workspace root. Tool paths must stay inside this folder.',
  'stdin-filename': '--stdin-filename <name>  audit the file read from stdin, using this name for the report',
  changed: '--changed [base]       audit files changed since base (default HEAD). Local git only.',
  staged: '--staged               audit files staged in the git index. Local git only.',
  'no-gitignore': '--no-gitignore         scan files that .gitignore would skip. The old default skip list still applies.',
  preset: '--preset <name>        turn on a config preset. design-quality adds the opt-in design rules.',
};

const AUDIT_FLAGS = ['json', 'no-report', 'out', 'format', 'fail-on', 'baseline', 'allow-empty', 'allow-partial', 'no-excerpts', 'redact-paths', 'quiet', 'badge', 'stdin-filename', 'changed', 'staged', 'no-gitignore', 'preset'];

const COMMANDS: Record<string, { usage: string; summary: string; flags: string[] }> = {
  init: { usage: 'init [path]', summary: 'Detect the project and AI hosts and propose a setup. Writes only with --apply.', flags: ['apply', 'yes', 'ci', 'dry-run'] },
  doctor: { usage: 'doctor [path]', summary: 'Check Node, config, write access, installed files and capabilities.', flags: ['json'] },
  hosts: { usage: 'hosts', summary: 'List host adapters and their support level.', flags: ['json'] },
  skills: { usage: 'skills list|install|uninstall', summary: 'List, install or remove the bundled skills.', flags: ['host', 'target', 'dry-run', 'force', 'json'] },
  install: { usage: 'install', summary: 'Alias of skills install.', flags: ['host', 'target', 'dry-run', 'force'] },
  uninstall: { usage: 'uninstall', summary: 'Alias of skills uninstall.', flags: ['host', 'target', 'dry-run'] },
  audit: { usage: 'audit [path...]', summary: 'Static UI/UX audit of a folder, one or more files, stdin, or git changes. Writes reports to ./rachnasutra-reports by default.', flags: [...AUDIT_FLAGS, 'mode', 'url', 'routes', 'dry-run', 'offline'] },
  accessibility: { usage: 'accessibility [path...]', summary: 'Audit limited to the accessibility rules.', flags: [...AUDIT_FLAGS, 'dry-run'] },
  ci: { usage: 'ci [path...]', summary: 'Audit with CI exit codes. Default gate: confirmed-critical.', flags: AUDIT_FLAGS },
  baseline: { usage: 'baseline [path]', summary: 'Accept current findings. A second run only removes fixed ones.', flags: ['baseline', 'force', 'dry-run', 'allow-empty', 'allow-partial'] },
  export: { usage: 'export --format <name> [path...]', summary: 'Print one report format (default sarif).', flags: ['format', 'no-excerpts', 'redact-paths', 'stdin-filename', 'changed', 'staged', 'no-gitignore', 'preset'] },
  'design-system': { usage: 'design-system inspect [path]', summary: 'Design token inventory.', flags: ['json', 'no-report', 'out', 'dry-run'] },
  tokens: { usage: 'tokens --compare <file> [path]', summary: 'Compare a DTCG or Figma token file with colours, spacing and type in code. No network.', flags: ['compare', 'json', 'no-report', 'out', 'dry-run'] },
  workspaces: { usage: 'workspaces [path]', summary: 'List npm, pnpm, yarn and nx package roots from local files.', flags: ['json'] },
  mcp: { usage: 'mcp [--root dir] [--allow-remote]', summary: 'JSON-RPC tools on stdin: audit, explain, plan_fixes, verify, tokens, audit_url. Paths stay inside --root or the start folder. No socket. Live host smoke is not done.', flags: ['root'] },
  docs: { usage: 'docs', summary: 'Print the bundled handbook path. No network.', flags: [] },
  watch: { usage: 'watch [path]', summary: 'Re-audit files whose size or mtime changed. --once exits. Otherwise the report is on 127.0.0.1. macOS is not in CI.', flags: ['once', 'json'] },
  agents: { usage: 'agents [path]', summary: 'Print a marked block for CLAUDE.md, AGENTS.md, Copilot and Cursor. --apply writes only that block. A live agent session is not run.', flags: ['apply', 'dry-run'] },
  presets: { usage: 'presets', summary: 'List wcag22-aa, mobile-first, strict, and design-quality.', flags: ['json'] },
  cache: { usage: 'cache [path]', summary: 'Write a content-hash cache and print how many files were reused.', flags: ['json'] },
  fix: { usage: 'fix [path] [--suggest|--apply]', summary: 'Patch the findings that have one safe fix: zoom blocking, positive tabindex, email and tel autocomplete, empty lang, missing viewport meta.', flags: ['suggest', 'apply', 'yes', 'dry-run', 'json'] },
  'plan-fixes': { usage: 'plan-fixes --report <file>', summary: 'Ordered fix proposal. Changes no source.', flags: ['report', 'out', 'json', 'no-report', 'dry-run'] },
  verify: { usage: 'verify [--report <file> [path]]', summary: 'Check the package, or compare the project with a saved report.', flags: ['report', 'out', 'json', 'no-report', 'dry-run'] },
  history: { usage: 'history [dir]', summary: 'Compare saved JSON reports. Writes history.md, history.html, badge.json and history-summary.md.', flags: ['out', 'dry-run', 'budget'] },
  compare: { usage: 'compare <before.json> <after.json>', summary: 'Before and after findings. Writes compare.md and compare.html. --pdf needs Playwright.', flags: ['out', 'dry-run', 'hide-paths', 'pdf'] },
  'support-bundle': { usage: 'support-bundle [path]', summary: 'Write a local zip with the version and a redacted config. Asks first. Never uploads.', flags: ['out', 'dry-run', 'yes', 'debug'] },
  repro: { usage: 'repro <file> --line <n>', summary: 'Print a short slice of one file. --apply writes it after confirmation.', flags: ['line', 'apply', 'yes', 'out', 'dry-run'] },
  owners: { usage: 'owners --report <file> [path]', summary: 'Group findings by CODEOWNERS. Writes owners.md, owners.csv and owners-github.md. Nothing is uploaded.', flags: ['report', 'codeowners', 'out', 'dry-run'] },
  migrate: { usage: 'migrate [path]', summary: 'Show a config diff that adds the schema pointer. --apply writes it.', flags: ['apply', 'yes', 'dry-run'] },
  import: { usage: 'import [path]', summary: 'Read pa11y, axe and Lighthouse JSON. --apply writes rachnasutra.config.json and rachnasutra-import.md. Addresses are not opened. Script configs are not run.', flags: ['apply', 'yes', 'dry-run', 'json'] },
  benchmark: { usage: 'benchmark [corpus]', summary: 'Compare planted pages with the saved axe, Lighthouse and Pa11y run. Does not open a browser.', flags: ['json'] },
  config: { usage: 'config validate [path]', summary: 'Validate rachnasutra.config.json.', flags: [] },
  explain: { usage: 'explain <rule-id>', summary: 'Explain one rule: who is affected, how to test by hand, how to fix.', flags: ['json', 'list'] },
  acr: { usage: 'acr [path] [--signoff <file>]', summary: 'Draft accessibility conformance report (ACR, VPAT-style) in Markdown and HTML. Needs human review.', flags: ['signoff', 'out', 'dry-run'] },
  coverage: { usage: 'coverage [--out <dir>]', summary: 'WCAG 2.2 A and AA coverage matrix with EN 301 549 and Section 508 mapping, and a manual test checklist.', flags: ['json', 'out', 'dry-run'] },
  completion: { usage: 'completion bash|zsh|fish|powershell', summary: 'Print a tab-completion script for a shell.', flags: [] },
  visual: { usage: 'visual baseline|compare [path]', summary: 'Screenshot baseline and pixel diff with a tolerance. Writes diff.png. Needs Playwright. Not a byte compare.', flags: ['url', 'routes', 'json', 'tolerance', 'mask'] },
  'browser-check': { usage: 'browser-check [path]', summary: 'Tab order, 200% and 400% reflow, reduced motion, forced colors, dark, target size, and one crop. Needs Playwright.', flags: ['json'] },
};

/** Flags of every command, for shell completion. */
export const commandFlags = (): Record<string, string[]> => Object.fromEntries(Object.entries(COMMANDS).map(([name, c]) => [name, [...c.flags, 'verbose']]));

export function commandHelp(cmd: string): string | undefined {
  const c = Object.hasOwn(COMMANDS, cmd) ? COMMANDS[cmd] : undefined;
  if (!c) return undefined;
  return [`Usage: rachnasutra ${c.usage}`, '', c.summary, '', 'Options:', ...[...c.flags, 'verbose'].map((f) => `  ${FLAG_HELP[f]}`), ''].join('\n');
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** The known name closest to a typo, if it is close enough to be useful. */
export function suggest(word: string, known: Iterable<string>): string | undefined {
  const [best] = [...known].map((k) => [k, distance(word, k)] as const).sort((x, y) => x[1] - y[1]);
  return best && best[1] <= Math.max(1, Math.floor(word.length / 3)) ? best[0] : undefined;
}
