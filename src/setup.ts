/** First-run help: what `init` can add to a project, and the extra `doctor` checks. */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { CONFIG_FILE, loadConfig } from './audit.js';
import { exists } from './fsutil.js';

const SITE = 'https://shahvatsalofficial.github.io/rachnasutra';
const SCHEMA = 'https://raw.githubusercontent.com/shahvatsalofficial/rachnasutra/main/schemas/config.schema.json';
const SCRIPT = 'audit:ui';
const WORKFLOW = '.github/workflows/rachnasutra.yml';
const WORKFLOW_TEXT = `name: UI audit
on: [pull_request]
permissions:
  contents: read
jobs:
  rachnasutra:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npx --yes rachnasutra ci .
`;

// first match wins, so a framework built on another one comes before it
const FRAMEWORKS: [string, string][] = [['next', 'Next.js'], ['nuxt', 'Nuxt'], ['@sveltejs/kit', 'SvelteKit'], ['astro', 'Astro'], ['@angular/core', 'Angular'], ['svelte', 'Svelte'], ['vue', 'Vue'], ['solid-js', 'Solid'], ['react', 'React']];
const MANAGERS: [string, string, string][] = [['pnpm-lock.yaml', 'pnpm', 'pnpm add -D'], ['yarn.lock', 'yarn', 'yarn add -D'], ['bun.lock', 'bun', 'bun add -d'], ['bun.lockb', 'bun', 'bun add -d']];
const CI: [string, string][] = [['.github/workflows', 'GitHub Actions'], ['.gitlab-ci.yml', 'GitLab'], ['azure-pipelines.yml', 'Azure Pipelines'], ['Jenkinsfile', 'Jenkins'], ['bitbucket-pipelines.yml', 'Bitbucket Pipelines'], ['.circleci/config.yml', 'CircleCI']];

export interface Change { file: string; what: string; content: string; create: boolean }
export interface Setup { framework: string; manager: string; install: string; ci: string[]; changes: Change[]; notes: string[] }

/** A link inside the project must not carry a write outside it. */
async function staysInside(root: string, rel: string): Promise<boolean> {
  let at = root;
  for (const part of rel.split('/')) {
    at = path.join(at, part);
    const s = await fs.lstat(at).catch(() => null);
    if (!s) return true;
    if (s.isSymbolicLink()) return false;
  }
  return true;
}

export async function planSetup(target: string, withCi: boolean): Promise<Setup> {
  const has = (rel: string): Promise<boolean> => exists(path.join(target, rel));
  const changes: Change[] = [];
  const notes: string[] = [];

  const raw = await fs.readFile(path.join(target, 'package.json'), 'utf8').catch(() => null);
  let pkg: { scripts?: Record<string, string>; dependencies?: object; devDependencies?: object } | null = null;
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw.replace(/^\ufeff/, ''));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) pkg = parsed;
    } catch { /* reported below */ }
    if (!pkg) notes.push('package.json is not a valid JSON object, so no script was proposed.');
  }
  const deps = { ...pkg?.dependencies, ...pkg?.devDependencies };
  const framework = FRAMEWORKS.find(([name]) => Object.hasOwn(deps, name))?.[1] ?? 'none detected';
  let manager = 'npm';
  let install = 'npm install --save-dev';
  for (const [lock, name, command] of MANAGERS) {
    if (await has(lock)) {
      [manager, install] = [name, command];
      break;
    }
  }
  const ci: string[] = [];
  for (const [file, name] of CI) if (await has(file)) ci.push(name);

  if (!(await has(CONFIG_FILE))) {
    changes.push({ file: CONFIG_FILE, what: 'create the config file', create: true, content: `${JSON.stringify({ $schema: SCHEMA, failOn: 'confirmed-critical' }, null, 2)}\n` });
  }

  if (pkg && raw !== null) {
    if (pkg.scripts?.[SCRIPT]) notes.push(`package.json already has a "${SCRIPT}" script.`);
    else if (pkg.scripts !== undefined && (typeof pkg.scripts !== 'object' || Array.isArray(pkg.scripts))) notes.push('"scripts" in package.json is not an object, so no script was proposed.');
    else {
      const indent = raw.match(/\n([ \t]+)"/)?.[1] ?? 2;
      let content = JSON.stringify({ ...pkg, scripts: { ...pkg.scripts, [SCRIPT]: 'rachnasutra ci .' } }, null, indent) + (raw.endsWith('\n') ? '\n' : '');
      if (raw.includes('\r\n')) content = content.replace(/\n/g, '\r\n');
      if (raw.startsWith('\ufeff')) content = `\ufeff${content}`;
      changes.push({ file: 'package.json', what: `add the "${SCRIPT}" script (then: ${install} rachnasutra)`, create: false, content });
    }
  }

  if (withCi) {
    if (ci.length && !ci.includes('GitHub Actions')) notes.push(`For ${ci.join(', ')}, copy a recipe: ${SITE}/27-ci-recipes.html`);
    else if (await has(WORKFLOW)) notes.push(`${WORKFLOW} already exists.`);
    else changes.push({ file: WORKFLOW, what: 'create a GitHub Actions workflow', create: true, content: WORKFLOW_TEXT });
  } else notes.push('Add --ci to also propose a pipeline step.');

  const safe: Change[] = [];
  for (const c of changes) {
    if (await staysInside(target, c.file)) safe.push(c);
    else notes.push(`${c.file} goes through a symbolic link, so it will not be written.`);
  }
  return { framework, manager, install, ci, changes: safe, notes };
}

export async function applySetup(target: string, changes: Change[]): Promise<void> {
  for (const c of changes) {
    const abs = path.join(target, c.file);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    // 'wx' refuses to replace a file that appeared after the plan was made
    await fs.writeFile(abs, c.content, { encoding: 'utf8', flag: c.create ? 'wx' : 'w' });
  }
}

export interface Check { id: string; ok: boolean; level: 'check' | 'note'; message: string; fix?: string }

export async function doctorExtras(target: string): Promise<Check[]> {
  const help = `${SITE}/24-troubleshooting.html`;
  const out: Check[] = [];
  const dir = (await fs.stat(target).catch(() => null))?.isDirectory();
  if (dir) {
    try {
      await fs.rmdir(await fs.mkdtemp(path.join(target, '.rachnasutra-probe-')));
      out.push({ id: 'writable', ok: true, level: 'check', message: 'reports can be written here' });
    } catch (e) {
      out.push({ id: 'writable', ok: false, level: 'check', message: `cannot write here (${(e as NodeJS.ErrnoException).code})`, fix: `Fix the folder permission, or pass --out <dir>. More: ${help}` });
    }
    try {
      await loadConfig(target);
      out.push({ id: 'config', ok: true, level: 'check', message: (await exists(path.join(target, CONFIG_FILE))) ? 'valid' : 'no config file, defaults are used (rachnasutra init can add one)' });
    } catch (e) {
      out.push({ id: 'config', ok: false, level: 'check', message: (e as Error).message, fix: `Run: rachnasutra config validate. More: ${help}` });
    }
  }
  let browser = 'Playwright is not installed. Only browser mode needs it: npm install --save-dev playwright @axe-core/playwright lighthouse && npx playwright install chromium';
  try {
    const name = 'playwright';
    const pw = await import(name) as { chromium: { executablePath: () => string } };
    browser = (await exists(pw.chromium.executablePath()))
      ? 'Playwright and its Chromium are installed. No browser was launched.'
      : 'Playwright is installed, its Chromium is not. Microsoft Edge is used if present, else run: npx playwright install chromium';
  } catch { /* not installed */ }
  out.push({ id: 'browser', ok: true, level: 'note', message: browser });
  out.push({ id: 'network', ok: true, level: 'note', message: 'static commands make no network call and send no telemetry. Browser mode with --url loads that address.' });
  return out;
}
