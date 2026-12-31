// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Pack the VS Code extension and the built engine into a .vsix. No network.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT, at, main, readJson } from './lib/check.mjs';

export const VSIX_BUDGET = 2_000_000;
export const VSIX_NAME = 'rachnasutra-vscode.vsix';

function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

/** STORE zip. Nested paths are allowed, unlike the support-bundle helper. */
export function zipStore(files) {
  const parts = [];
  const centrals = [];
  let offset = 0;
  for (const f of files) {
    if (f.name.includes('..') || f.name.startsWith('/') || f.name.includes('\\')) throw new Error(`Refusing vsix path "${f.name}".`);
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
  const dir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}

function walk(dir, prefix) {
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const rel = `${prefix}/${ent.name}`.replace(/\\/g, '/');
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(abs, rel));
    else out.push({ name: rel, data: readFileSync(abs) });
  }
  return out;
}

export function vsixFiles(root = ROOT) {
  const ext = readJson('editors/vscode/package.json', root);
  const pkg = readJson('package.json', root);
  if (ext.version !== pkg.version) throw new Error(`extension version ${ext.version} differs from package ${pkg.version}`);
  const manifest = `<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="${ext.name}" Version="${ext.version}" Publisher="${ext.publisher}" />
    <DisplayName>${ext.displayName}</DisplayName>
    <Description xml:space="preserve">${ext.description}</Description>
    <Tags>linter,accessibility</Tags>
    <Categories>Linters</Categories>
    <GalleryFlags>Public</GalleryFlags>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="${ext.engines.vscode}" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionDependencies" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionPack" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.LocalizedLanguages" Value="" />
    </Properties>
    <License>extension/LICENSE</License>
  </Metadata>
  <Installation>
    <InstallationTarget Id="Microsoft.VisualStudio.Code" />
  </Installation>
  <Dependencies />
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE" Addressable="true" />
  </Assets>
</PackageManifest>
`;
  const types = `<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension=".json" ContentType="application/json" />
  <Default Extension=".js" ContentType="application/javascript" />
  <Default Extension=".vsixmanifest" ContentType="text/xml" />
  <Default Extension=".md" ContentType="text/markdown" />
  <Default Extension=".txt" ContentType="text/plain" />
</Types>
`;
  const files = [
    { name: 'extension.vsixmanifest', data: Buffer.from(manifest) },
    { name: '[Content_Types].xml', data: Buffer.from(types) },
    { name: 'extension/package.json', data: readFileSync(at('editors/vscode/package.json', root)) },
    { name: 'extension/extension.js', data: readFileSync(at('editors/vscode/extension.js', root)) },
    { name: 'extension/README.md', data: readFileSync(at('editors/vscode/README.md', root)) },
    { name: 'extension/LICENSE', data: readFileSync(at('LICENSE', root)) },
    ...walk(at('dist', root), 'extension/engine'),
  ];
  return files;
}

export function packVsix(root = ROOT, out = at(VSIX_NAME, root)) {
  const buf = zipStore(vsixFiles(root));
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, buf);
  return { path: out, bytes: buf.length };
}

main(import.meta.url, 'pack-vscode', () => {
  const packed = packVsix();
  console.log(`${packed.path} ${packed.bytes} bytes`);
  return packed.bytes > VSIX_BUDGET ? [`vsix is ${packed.bytes} bytes, budget ${VSIX_BUDGET}`] : [];
});
