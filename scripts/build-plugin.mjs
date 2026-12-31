// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Write Claude plugin and marketplace manifests from package.json and skills/.
import { readdirSync } from 'node:fs';
import { ROOT, at, json, main, readJson, write } from './lib/check.mjs';

export function skillPaths(root = ROOT) {
  return readdirSync(at('skills', root), { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith('rachnasutra-'))
    .map((e) => e.name)
    .sort()
    .map((name) => `./skills/${name}`);
}

export function pluginManifest(root = ROOT) {
  const pkg = readJson('package.json', root);
  return {
    name: 'rachnasutra',
    version: pkg.version,
    description: 'Offline UI/UX and accessibility audit skills, plus the local MCP server.',
    author: { name: 'Vatsal Shah', url: 'https://shahvatsal.com' },
    homepage: 'https://shahvatsalofficial.github.io/rachnasutra/',
    repository: 'https://github.com/shahvatsalofficial/rachnasutra',
    license: 'Apache-2.0',
    skills: skillPaths(root),
    mcpServers: './.mcp.json',
  };
}

export function marketplaceManifest(root = ROOT) {
  const pkg = readJson('package.json', root);
  return {
    name: 'rachnasutra',
    description: 'Offline UI/UX and accessibility audit skills, plus the local MCP server.',
    owner: { name: 'Vatsal Shah' },
    plugins: [{
      name: 'rachnasutra',
      source: './',
      description: 'Offline UI/UX and accessibility audit skills, plus the local MCP server.',
      version: pkg.version,
    }],
  };
}

export function mcpManifest() {
  return {
    mcpServers: {
      rachnasutra: {
        command: 'node',
        args: ['${CLAUDE_PLUGIN_ROOT}/scripts/plugin-mcp.mjs'],
      },
    },
  };
}

export function writePlugin(root = ROOT) {
  const changed = [];
  if (write('.claude-plugin/plugin.json', json(pluginManifest(root)), root)) changed.push('plugin.json');
  if (write('.claude-plugin/marketplace.json', json(marketplaceManifest(root)), root)) changed.push('marketplace.json');
  if (write('.mcp.json', json(mcpManifest()), root)) changed.push('.mcp.json');
  return changed;
}

main(import.meta.url, 'build-plugin', () => {
  const changed = writePlugin();
  console.log(changed.length ? `wrote ${changed.join(', ')}` : 'plugin manifests already current');
  return [];
});
