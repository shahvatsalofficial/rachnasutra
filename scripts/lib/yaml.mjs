// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// A strict reader for the YAML subset used by this repository's workflows.
// Anything it does not understand throws, so a check built on it cannot pass by accident.

export class YamlError extends Error {}

function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if ((c === '"' || c === "'") && (i === 0 || /[\s:[{,-]/.test(line[i - 1]))) quote = c;
    else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).trimEnd();
  }
  return line.trimEnd();
}

function splitFlow(s, where) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let cur = '';
  for (const c of s) {
    if (quote) {
      cur += c;
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    if (c === '[' || c === '{') depth++;
    if (c === ']' || c === '}') depth--;
    if (c === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  if (quote || depth) throw new YamlError(`${where}: unbalanced flow value`);
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function scalar(raw, where) {
  const v = raw.trim();
  if (v === '' || v === '~' || v === 'null') return null;
  if (/^[&*!%@`]/.test(v)) throw new YamlError(`${where}: unsupported YAML syntax ${v[0]}`);
  if (v.startsWith('[')) {
    if (!v.endsWith(']')) throw new YamlError(`${where}: unclosed list`);
    return splitFlow(v.slice(1, -1), where).map((x) => scalar(x, where));
  }
  if (v.startsWith('{') && !v.startsWith('{{')) {
    if (!v.endsWith('}')) throw new YamlError(`${where}: unclosed map`);
    const out = {};
    for (const part of splitFlow(v.slice(1, -1), where)) {
      const m = /^([^:]+):\s*(.*)$/.exec(part);
      if (!m) throw new YamlError(`${where}: bad map entry ${part}`);
      out[String(scalar(m[1], where))] = scalar(m[2], where);
    }
    return out;
  }
  if (v.startsWith('"')) {
    if (!v.endsWith('"') || v.length < 2) throw new YamlError(`${where}: unclosed string`);
    try { return JSON.parse(v); } catch { throw new YamlError(`${where}: bad string`); }
  }
  if (v.startsWith("'")) {
    if (!v.endsWith("'") || v.length < 2) throw new YamlError(`${where}: unclosed string`);
    return v.slice(1, -1).replace(/''/g, "'");
  }
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

export function parseYaml(text, file = 'yaml') {
  const raw = text.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  const where = () => `${file}:${i + 1}`;
  const indentOf = (l) => {
    if (/^\s*\t/.test(l)) throw new YamlError(`${where()}: tab indentation`);
    return l.length - l.trimStart().length;
  };
  const skip = () => { while (i < raw.length && !stripComment(raw[i]).trim()) i++; };

  function block(parent, style) {
    const lines = [];
    let ind = null;
    while (i < raw.length) {
      const l = raw[i];
      if (!l.trim()) { lines.push(''); i++; continue; }
      const n = indentOf(l);
      if (n <= parent) break;
      ind ??= n;
      lines.push(l.slice(ind));
      i++;
    }
    while (lines.length && lines.at(-1) === '') lines.pop();
    const body = style.startsWith('>') ? lines.join(' ') : lines.join('\n');
    return style.includes('-') ? body : `${body}\n`;
  }

  function value(rest, parent) {
    if (/^[|>][-+]?$/.test(rest)) return block(parent, rest);
    if (rest !== '') return scalar(rest, where());
    skip();
    if (i >= raw.length) return null;
    const n = indentOf(raw[i]);
    if (n > parent) return node(n);
    if (n === parent && raw[i].trimStart().startsWith('- ')) return seq(n);
    return null;
  }

  function entry(obj, content, ind) {
    const m = /^("[^"]*"|'[^']*'|[^:]+?):(?:\s+(.*))?$/.exec(content);
    if (!m) throw new YamlError(`${where()}: expected key: value`);
    const key = String(scalar(m[1], where()));
    if (Object.hasOwn(obj, key)) throw new YamlError(`${where()}: duplicate key ${key}`);
    i++;
    obj[key] = value((m[2] ?? '').trim(), ind);
  }

  function map(ind, first) {
    const obj = {};
    if (first !== undefined) entry(obj, first, ind);
    for (;;) {
      skip();
      if (i >= raw.length) break;
      const n = indentOf(raw[i]);
      if (n < ind) break;
      if (n > ind) throw new YamlError(`${where()}: unexpected indentation`);
      const content = stripComment(raw[i]).trim();
      if (content.startsWith('- ')) break;
      entry(obj, content, ind);
    }
    return obj;
  }

  function seq(ind) {
    const out = [];
    for (;;) {
      skip();
      if (i >= raw.length) break;
      const n = indentOf(raw[i]);
      if (n < ind) break;
      if (n > ind) throw new YamlError(`${where()}: unexpected indentation`);
      const content = stripComment(raw[i]).trim();
      if (!content.startsWith('- ')) break;
      const rest = content.slice(2).trim();
      if (/^("[^"]*"|'[^']*'|[^:'"[{]+?):(\s|$)/.test(rest)) out.push(map(ind + 2, rest));
      else { i++; out.push(scalar(rest, where())); }
    }
    return out;
  }

  function node(ind) {
    return raw[i].trimStart().startsWith('- ') ? seq(ind) : map(ind);
  }

  skip();
  if (i >= raw.length) throw new YamlError(`${file}: empty document`);
  const doc = node(indentOf(raw[i]));
  skip();
  if (i < raw.length) throw new YamlError(`${where()}: could not read this line`);
  return doc;
}

export function triggers(doc) {
  const on = doc.on;
  if (typeof on === 'string') return [on];
  if (Array.isArray(on)) return on;
  if (on && typeof on === 'object') return Object.keys(on);
  throw new YamlError('workflow has no on: triggers');
}
