// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Shared helpers for the repository checks. No dependencies.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
export const REPO = 'https://github.com/shahvatsalofficial/rachnasutra';
export const SITE = 'https://shahvatsalofficial.github.io/rachnasutra';
export const DOCS = 'documents/rachnasutra';
export const HTML = 'documents/rachnasutra/html';

export const at = (rel, root = ROOT) => path.join(root, ...rel.split('/'));
export const read = (rel, root = ROOT) => readFileSync(at(rel, root), 'utf8').replace(/\r\n/g, '\n');
export const readJson = (rel, root = ROOT) => JSON.parse(read(rel, root));
export const has = (rel, root = ROOT) => existsSync(at(rel, root));
export const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

export function write(rel, text, root = ROOT) {
  const file = at(rel, root);
  mkdirSync(path.dirname(file), { recursive: true });
  let before = null;
  try { before = readFileSync(file, 'utf8'); } catch { /* new file */ }
  if (before === text) return false;
  writeFileSync(file, text);
  return true;
}

export function list(rel, root = ROOT) {
  const dir = at(rel, root);
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(`${rel}/${e.name}`, root) : [`${rel}/${e.name}`])).sort();
}

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const unesc = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&middot;/g, '·').replace(/&amp;/g, '&');
export const words = (s) => String(s).trim().split(/\s+/).filter(Boolean);

/** Replace the text between `<!-- gen:NAME -->` and `<!-- /gen:NAME -->`. */
export function fill(text, name, body) {
  const a = `<!-- gen:${name} -->`;
  const b = `<!-- /gen:${name} -->`;
  const i = text.indexOf(a);
  const j = text.indexOf(b);
  if (i < 0 || j < i) throw new Error(`missing markers for ${name}`);
  return `${text.slice(0, i + a.length)}\n${body.trim()}\n${text.slice(j)}`;
}

export function block(text, name) {
  const a = `<!-- gen:${name} -->`;
  const i = text.indexOf(a);
  const j = text.indexOf(`<!-- /gen:${name} -->`);
  return i < 0 || j < i ? null : text.slice(i + a.length, j).trim();
}

/** The body of a Markdown section with this exact heading. */
export function section(md, heading) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const i = lines.findIndex((l) => /^#{2,4} /.test(l) && l.replace(/^#+ /, '').trim() === heading);
  if (i < 0) return null;
  const level = lines[i].match(/^#+/)[0].length;
  let j = i + 1;
  let fence = false;
  for (; j < lines.length; j++) {
    if (lines[j].startsWith('```')) fence = !fence;
    const m = !fence && /^(#+) /.exec(lines[j]);
    if (m && m[1].length <= level) break;
  }
  return lines.slice(i + 1, j).join('\n');
}

/** Errors when a heading is missing from README and from a docs page, or lacks a required word. */
export function docsSection(heading, page, needles, root = ROOT) {
  const errors = [];
  for (const file of ['README.md', `${DOCS}/${page}`]) {
    const body = section(read(file, root), heading);
    if (body === null) {
      errors.push(`${file}: missing heading "${heading}"`);
      continue;
    }
    for (const n of needles) if (!body.includes(n)) errors.push(`${file}: "${heading}" does not name ${n}`);
  }
  const html = `${HTML}/${page.replace(/\.md$/, '.html')}`;
  if (!has(html, root)) errors.push(`${html}: missing`);
  else if (!unesc(read(html, root)).includes(`>${heading}<`)) errors.push(`${html}: heading "${heading}" is not built`);
  return errors;
}

export function npm(args, opts = {}) {
  const cli = process.env.npm_execpath && /npm-cli\.js$/.test(process.env.npm_execpath)
    ? process.env.npm_execpath
    : [path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'), path.join(path.dirname(process.execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')].find(existsSync);
  if (!cli) throw new Error('npm-cli.js not found next to node');
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
}

/** The first entry of `npm pack --json`, which is a list or a map depending on npm. */
export function packed(stdout) {
  const data = JSON.parse(stdout);
  return Array.isArray(data) ? data[0] : Object.values(data)[0];
}

export const node = (args, opts = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, cwd: ROOT, ...opts });

export function gh(args, opts = {}) {
  const out = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (out.status !== 0) throw new Error(`gh ${args.slice(0, 2).join(' ')} failed: ${(out.stderr || out.error?.message || '').trim().slice(0, 300)}`);
  return out.stdout;
}

export function flag(name, argv = process.argv.slice(2)) {
  const i = argv.indexOf(name);
  if (i < 0) return undefined;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
}

/** Run a check when the module is the entry point. Exit 0 clean, exit 1 on any error. */
export function main(url, name, fn) {
  if (!process.argv[1] || pathToFileURL(path.resolve(process.argv[1])).href !== url) return;
  Promise.resolve()
    .then(() => fn(process.argv.slice(2)))
    .then((errors = []) => {
      for (const e of errors) console.error(`${name}: ${e}`);
      if (errors.length) process.exitCode = 1;
      else console.log(`${name}: ok`);
    })
    .catch((err) => {
      console.error(`${name}: NOT_RUN ${err.message}`);
      process.exitCode = 1;
    });
}

export const rootArg = () => {
  const r = flag('--root');
  return typeof r === 'string' ? path.resolve(r) : ROOT;
};
