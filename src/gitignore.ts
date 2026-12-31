// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
/** Read .gitignore files and match paths. Does not call git. */

import { promises as fs } from 'node:fs';
import path from 'node:path';

export interface IgnoreRule {
  base: string;
  negate: boolean;
  dirOnly: boolean;
  re: RegExp;
}

const toPosix = (p: string): string => p.split(path.sep).join('/');

function globToRe(glob: string): RegExp {
  let out = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      out += '.*';
      i++;
      if (glob[i + 1] === '/') i++;
    } else if (c === '*') out += '[^/]*';
    else if (c === '?') out += '[^/]';
    else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${out}$`);
}

/** Parse one ignore file. `base` is the folder that holds the file, relative to the scan root. */
export function parseIgnore(text: string, base: string): IgnoreRule[] {
  const rules: IgnoreRule[] = [];
  for (const raw of text.split(/\r\n|\r|\n/)) {
    let line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const negate = line.startsWith('!');
    if (negate) line = line.slice(1);
    line = toPosix(line).replace(/^\.\//, '');
    const dirOnly = line.endsWith('/');
    if (dirOnly) line = line.slice(0, -1);
    const anchored = line.startsWith('/');
    if (anchored) line = line.slice(1);
    if (!line) continue;
    const body = globToRe(line);
    const prefix = base ? `${base.replace(/[.+^${}()|[\]\\]/g, '\\$&')}/` : '';
    const re = anchored || line.includes('/')
      ? new RegExp(`^${prefix}${body.source.slice(1, -1)}(?:/.*)?$`)
      : new RegExp(`^${prefix}(?:.*/)?${body.source.slice(1, -1)}(?:/.*)?$`);
    rules.push({ base, negate, dirOnly, re });
  }
  return rules;
}

export async function readIgnoreFile(absDir: string, base: string): Promise<IgnoreRule[]> {
  const text = await fs.readFile(path.join(absDir, '.gitignore'), 'utf8').catch(() => '');
  return text ? parseIgnore(text, base) : [];
}

/** Last matching rule wins. A parent directory match ignores children unless a later negation matches. */
export function ignoredBy(rel: string, isDir: boolean, rules: IgnoreRule[]): boolean {
  const posix = toPosix(rel);
  let ignored = false;
  for (const rule of rules) {
    if (rule.dirOnly && !isDir && !posix.includes('/')) {
      if (!rule.re.test(posix)) continue;
    }
    if (!rule.re.test(posix) && !(rule.dirOnly && rule.re.test(`${posix}/`))) continue;
    if (rule.dirOnly && !isDir) {
      const parts = posix.split('/');
      let hit = false;
      for (let i = 1; i < parts.length; i++) {
        if (rule.re.test(parts.slice(0, i).join('/'))) { hit = true; break; }
      }
      if (!hit && !rule.re.test(posix)) continue;
    }
    ignored = !rule.negate;
  }
  return ignored;
}
