/** `rachnasutra explain <rule>`: read the bundled rule docs and help, offline. */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { packageRoot } from './adapters.js';
import { RULE_HELP, type RuleHelp } from './rule-help.js';
import { RULE_CATALOG, type RuleDoc } from './rules.js';
import { criteriaOf, mapCriterion, MAPPING_NOTE } from './wcag.js';

export interface RuleExplanation {
  id: string;
  title: string;
  category: string;
  severity: string;
  criterion?: string;
  trigger?: string;
  why?: string;
  fix?: string;
  cannotSee?: string;
  help: RuleHelp;
  mapping: Array<{ criterion: string; en301549: string; section508: string }>;
  before: string[];
  after: string[];
}

const doc = (name: string): string => {
  const file = path.join(packageRoot(), 'documents', 'rachnasutra', name);
  return existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
};

/** The text of one `### ID title` section of the rules reference. */
function ruleSection(id: string): string {
  const start = new RegExp(`^### ${id} .*$`, 'm').exec(doc('06-audit-rules-reference.md') || '');
  if (!start) return '';
  const rest = (doc('06-audit-rules-reference.md')).slice(start.index + start[0].length);
  const end = rest.search(/^#{2,3} /m);
  return end === -1 ? rest : rest.slice(0, end);
}

const field = (section: string, label: string): string | undefined => {
  const m = new RegExp(`\\*\\*${label}:\\*\\*\\s*([\\s\\S]*?)(?=\\s*(?:\\*\\*[A-Za-z ]+:\\*\\*|\\n- |\\n\\n|$))`).exec(section);
  return m?.[1].trim().replace(/\s+/g, ' ');
};

/** Lines that differ between the failing and the passing example, so the reader sees only the fix. */
function examples(id: string): { before: string[]; after: string[] } {
  const text = doc('15-rule-examples.md');
  const start = text.indexOf(`## ${id}: `);
  if (start === -1) return { before: [], after: [] };
  const rest = text.slice(start + 1);
  const next = rest.search(/^## /m);
  const section = next === -1 ? rest : rest.slice(0, next);
  const block = (label: string): string[] => {
    const m = new RegExp(`\\*\\*${label} input\\*\\*\\s*\`\`\`[a-z]*\\n([\\s\\S]*?)\`\`\``).exec(section);
    return m ? m[1].split('\n').filter((l) => l.trim() && !l.startsWith('/*')) : [];
  };
  const fail = block('Failing');
  const pass = block('Passing');
  return { before: fail.filter((l) => !pass.includes(l)), after: pass.filter((l) => !fail.includes(l)) };
}

export const findRule = (id: string): RuleDoc | undefined => RULE_CATALOG.find((r) => r.id === id.toUpperCase());

export function explainRule(id: string): RuleExplanation | undefined {
  const rule = findRule(id);
  if (!rule) return undefined;
  const sec = ruleSection(rule.id);
  const { before, after } = examples(rule.id);
  return {
    id: rule.id, title: rule.title, category: rule.category, severity: rule.severity, criterion: rule.criterion,
    trigger: field(sec, 'Trigger'), why: field(sec, 'Why'), fix: field(sec, 'Fix'), cannotSee: field(sec, 'Cannot see'),
    help: RULE_HELP[rule.id],
    mapping: criteriaOf(rule.criterion).map((c) => ({ criterion: c, ...mapCriterion(c) })),
    before, after,
  };
}

export function renderExplain(e: RuleExplanation): string {
  const list = (label: string, v?: string): string[] => (v ? ['', `${label}: ${v}`] : []);
  return [
    `${e.id}  ${e.title}`,
    `Category ${e.category}. Default severity ${e.severity}.${e.criterion ? ` ${e.criterion}.` : ''}`,
    ...list('Why it matters', e.why), ...list('What triggers it', e.trigger),
    '', `Who is affected: ${e.help.affected.join('; ')}`,
    ...list('How to fix', e.fix), `Typical fix time: ${e.help.effort}`,
    '', `Test by hand: ${e.help.test}`,
    ...(e.before.length ? ['', 'Before:', ...e.before.map((l) => `  ${l}`), 'After:', ...e.after.map((l) => `  ${l}`)] : []),
    ...list('What the rule cannot see', e.cannotSee),
    ...(e.mapping.length ? ['', 'Standards mapping:', ...e.mapping.map((m) => `  WCAG ${m.criterion}: EN 301 549 ${m.en301549}; Section 508 ${m.section508}`), `  ${MAPPING_NOTE}`] : []),
    '', `Page: https://shahvatsalofficial.github.io/rachnasutra/06-audit-rules-reference.html`, '',
  ].join('\n');
}
