// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { redact } from './redact.js';

export interface BundleEntry {
  name: string;
  data: Buffer;
}

export interface BundleInput {
  version: string;
  node: string;
  platform: string;
  arch: string;
  configText?: string;
}

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

/** STORE-method zip. No compression library, so the package stays free of runtime dependencies. */
export function zipStore(files: BundleEntry[]): Buffer {
  const parts: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    if (f.name.includes('..') || f.name.includes('/') || f.name.includes('\\')) throw new Error(`Refusing bundle path "${f.name}".`);
    const name = Buffer.from(f.name);
    const crc = crc32(f.data);
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(f.data.length, 18);
    local.writeUInt32LE(f.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    parts.push(local, f.data);
    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(f.data.length, 20);
    central.writeUInt32LE(f.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    name.copy(central, 46);
    centrals.push(central);
    offset += local.length + f.data.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralBuf, end]);
}

/** Version, OS, Node and a redacted config. No source code. */
export function bundleEntries(input: BundleInput): BundleEntry[] {
  const manifest = {
    tool: 'rachnasutra',
    version: input.version,
    node: input.node,
    platform: input.platform,
    arch: input.arch,
    note: 'Local support bundle. No source code. Nothing in this file was uploaded.',
  };
  const files: BundleEntry[] = [{ name: 'manifest.json', data: Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`) }];
  if (input.configText !== undefined) {
    files.push({ name: 'config.json', data: Buffer.from(redact(input.configText)) });
  }
  const list = `${files.map((f) => f.name).join('\n')}\n`;
  files.push({ name: 'file-list.txt', data: Buffer.from(list) });
  return files;
}

/** Keep a window around one line so a bug report can omit the rest of the file. */
export function shrinkAround(text: string, line: number, radius = 7): string {
  const lines = text.split(/\r?\n/);
  const at = Math.min(Math.max(1, line), Math.max(1, lines.length));
  const start = Math.max(1, at - radius);
  const end = Math.min(lines.length, at + radius);
  return lines.slice(start - 1, end).join('\n') + (lines.length ? '\n' : '');
}

export function debugRecord(lines: string[]): string {
  return lines.map((l) => redact(l)).join('\n') + '\n';
}
