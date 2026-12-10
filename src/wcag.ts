/** WCAG 2.2 success criteria at levels A and AA (4.1.1 was removed in 2.2), the matrix of what static checks cover, and mapping tags. Mapping only: nothing here is a legal or conformance claim. */
import { RULE_CATALOG } from './rules.js';

export type Level = 'A' | 'AA';
export type Coverage = 'Automated' | 'Partial' | 'Manual' | 'N/A';

export interface Criterion {
  num: string;
  name: string;
  level: Level;
}

const C = (num: string, level: Level, name: string): Criterion => ({ num, name, level });

export const WCAG_22: Criterion[] = [
  C('1.1.1', 'A', 'Non-text Content'), C('1.2.1', 'A', 'Audio-only and Video-only (Prerecorded)'), C('1.2.2', 'A', 'Captions (Prerecorded)'),
  C('1.2.3', 'A', 'Audio Description or Media Alternative (Prerecorded)'), C('1.2.4', 'AA', 'Captions (Live)'), C('1.2.5', 'AA', 'Audio Description (Prerecorded)'),
  C('1.3.1', 'A', 'Info and Relationships'), C('1.3.2', 'A', 'Meaningful Sequence'), C('1.3.3', 'A', 'Sensory Characteristics'),
  C('1.3.4', 'AA', 'Orientation'), C('1.3.5', 'AA', 'Identify Input Purpose'), C('1.4.1', 'A', 'Use of Color'), C('1.4.2', 'A', 'Audio Control'),
  C('1.4.3', 'AA', 'Contrast (Minimum)'), C('1.4.4', 'AA', 'Resize Text'), C('1.4.5', 'AA', 'Images of Text'), C('1.4.10', 'AA', 'Reflow'),
  C('1.4.11', 'AA', 'Non-text Contrast'), C('1.4.12', 'AA', 'Text Spacing'), C('1.4.13', 'AA', 'Content on Hover or Focus'),
  C('2.1.1', 'A', 'Keyboard'), C('2.1.2', 'A', 'No Keyboard Trap'), C('2.1.4', 'A', 'Character Key Shortcuts'),
  C('2.2.1', 'A', 'Timing Adjustable'), C('2.2.2', 'A', 'Pause, Stop, Hide'), C('2.3.1', 'A', 'Three Flashes or Below Threshold'),
  C('2.4.1', 'A', 'Bypass Blocks'), C('2.4.2', 'A', 'Page Titled'), C('2.4.3', 'A', 'Focus Order'), C('2.4.4', 'A', 'Link Purpose (In Context)'),
  C('2.4.5', 'AA', 'Multiple Ways'), C('2.4.6', 'AA', 'Headings and Labels'), C('2.4.7', 'AA', 'Focus Visible'), C('2.4.11', 'AA', 'Focus Not Obscured (Minimum)'),
  C('2.5.1', 'A', 'Pointer Gestures'), C('2.5.2', 'A', 'Pointer Cancellation'), C('2.5.3', 'A', 'Label in Name'), C('2.5.4', 'A', 'Motion Actuation'),
  C('2.5.7', 'AA', 'Dragging Movements'), C('2.5.8', 'AA', 'Target Size (Minimum)'),
  C('3.1.1', 'A', 'Language of Page'), C('3.1.2', 'AA', 'Language of Parts'), C('3.2.1', 'A', 'On Focus'), C('3.2.2', 'A', 'On Input'),
  C('3.2.3', 'AA', 'Consistent Navigation'), C('3.2.4', 'AA', 'Consistent Identification'), C('3.2.6', 'A', 'Consistent Help'),
  C('3.3.1', 'A', 'Error Identification'), C('3.3.2', 'A', 'Labels or Instructions'), C('3.3.3', 'AA', 'Error Suggestion'),
  C('3.3.4', 'AA', 'Error Prevention (Legal, Financial, Data)'), C('3.3.7', 'A', 'Redundant Entry'), C('3.3.8', 'AA', 'Accessible Authentication (Minimum)'),
  C('4.1.2', 'A', 'Name, Role, Value'), C('4.1.3', 'AA', 'Status Messages'),
];

/** Criteria that first appeared in WCAG 2.2. EN 301 549 v3.2.1 and the revised Section 508 do not list them. */
const NEW_IN_22 = new Set(['2.4.11', '2.5.7', '2.5.8', '3.2.6', '3.3.7', '3.3.8']);
/** Criteria that first appeared in WCAG 2.1. Section 508 names WCAG 2.0 only. */
const NEW_IN_21 = new Set(['1.3.4', '1.3.5', '1.4.10', '1.4.11', '1.4.12', '1.4.13', '2.1.4', '2.5.1', '2.5.2', '2.5.3', '2.5.4', '4.1.3']);

export interface Mapping {
  en301549: string;
  section508: string;
  eaa: string;
}

/** Wording is "mapping only": a standard clause that carries the same requirement, or none. */
export function mapCriterion(num: string): Mapping {
  const en = NEW_IN_22.has(num) ? 'Not in EN 301 549 v3.2.1 (WCAG 2.2 only)' : `Clause 9.${num}`;
  const s508 = NEW_IN_22.has(num) || NEW_IN_21.has(num) ? 'Not in revised Section 508 (WCAG 2.0 only)' : `E205.4 (WCAG 2.0 ${num})`;
  return { en301549: en, section508: s508, eaa: NEW_IN_22.has(num) ? 'Not in the harmonised standard' : 'Through EN 301 549' };
}

export const MAPPING_NOTE = 'Mapping only. It shows which clause carries the same requirement. It is not legal advice and not a claim of conformance. Have the wording reviewed before you rely on it.';

export const criteriaOf = (criterion?: string): string[] => [...new Set((criterion ?? '').match(/\b\d\.\d\.\d{1,2}\b/g) ?? [])];

export interface MatrixRow extends Criterion {
  state: Coverage;
  rules: string[];
  findings: number;
}

/** Which rules exist per criterion and what an audit found. A criterion with a rule is Partial: static checks cannot prove a whole criterion. */
export function buildMatrix(opts: { disabled?: string[]; notApplicable?: string[]; findings?: Array<{ rule: string }> } = {}): MatrixRow[] {
  const off = new Set(opts.disabled ?? []);
  const na = new Set(opts.notApplicable ?? []);
  const byCriterion = new Map<string, string[]>();
  for (const r of RULE_CATALOG) {
    if (off.has(r.id)) continue;
    for (const n of criteriaOf(r.criterion)) byCriterion.set(n, [...(byCriterion.get(n) ?? []), r.id]);
  }
  const counts = new Map<string, number>();
  for (const f of opts.findings ?? []) counts.set(f.rule, (counts.get(f.rule) ?? 0) + 1);
  return WCAG_22.map((c) => {
    const rules = byCriterion.get(c.num) ?? [];
    return { ...c, state: na.has(c.num) ? 'N/A' : rules.length ? 'Partial' : 'Manual', rules, findings: rules.reduce((n, id) => n + (counts.get(id) ?? 0), 0) };
  });
}

export function renderMatrixMarkdown(rows: MatrixRow[], withMapping = false): string {
  const head = withMapping ? '| Criterion | Level | State | Rules that ran | Findings | EN 301 549 | Section 508 | EAA |\n|---|---|---|---|---|---|---|---|' : '| Criterion | Level | State | Rules that ran | Findings |\n|---|---|---|---|---|';
  const body = rows.map((r) => {
    const base = `| ${r.num} ${r.name} | ${r.level} | ${r.state} | ${r.rules.join(', ') || '-'} | ${r.findings} |`;
    if (!withMapping) return base;
    const m = mapCriterion(r.num);
    return `${base} ${m.en301549} | ${m.section508} | ${m.eaa} |`;
  });
  const n = (s: Coverage): number => rows.filter((r) => r.state === s).length;
  return [
    '# WCAG 2.2 coverage matrix', '',
    `Levels A and AA, ${rows.length} criteria. Partial ${n('Partial')}, Manual ${n('Manual')}, Automated ${n('Automated')}, N/A ${n('N/A')}.`,
    'Partial means some static rules look at the criterion. They cannot prove it. Manual means no rule looks at it. Nothing here says a page conforms.', '',
    head, ...body, '', ...(withMapping ? [MAPPING_NOTE, ''] : []),
  ].join('\n');
}

const STEPS: Array<{ group: string; step: string; sc: string[] }> = [
  { group: 'Keyboard', step: 'Reach every control with Tab and Shift+Tab. Nothing is skipped.', sc: ['2.1.1'] },
  { group: 'Keyboard', step: 'Leave every widget with the keyboard. No keyboard trap.', sc: ['2.1.2'] },
  { group: 'Keyboard', step: 'Focus order follows the reading order.', sc: ['2.4.3'] },
  { group: 'Keyboard', step: 'You can always see where the focus is, and a sticky header never hides it.', sc: ['2.4.7', '2.4.11'] },
  { group: 'Keyboard', step: 'Hover and focus content (menus, tips) can be dismissed and stays while you point at it.', sc: ['1.4.13'] },
  { group: 'Screen reader', step: 'Images, icons and controls have useful names. Decorative images are skipped.', sc: ['1.1.1', '4.1.2'] },
  { group: 'Screen reader', step: 'Headings, landmarks and lists give the page a usable outline.', sc: ['1.3.1', '2.4.6'] },
  { group: 'Screen reader', step: 'Form fields are announced with their label, and errors are read out.', sc: ['3.3.1', '3.3.2', '4.1.3'] },
  { group: 'Screen reader', step: 'Link text makes sense out of context.', sc: ['2.4.4'] },
  { group: 'Zoom and reflow', step: 'At 200 percent text size nothing is lost or overlaps.', sc: ['1.4.4'] },
  { group: 'Zoom and reflow', step: 'At 320 CSS pixels wide (400 percent zoom) there is no sideways scrolling, except for data tables and maps.', sc: ['1.4.10'] },
  { group: 'Zoom and reflow', step: 'Text spacing can be raised without losing content.', sc: ['1.4.12'] },
  { group: 'Zoom and reflow', step: 'Small controls are at least 24 by 24 CSS pixels or have space around them.', sc: ['2.5.8'] },
  { group: 'Motion and time', step: 'Moving, blinking or scrolling content can be paused, and nothing flashes more than three times a second.', sc: ['2.2.2', '2.3.1'] },
  { group: 'Motion and time', step: 'Time limits can be turned off or extended.', sc: ['2.2.1'] },
  { group: 'Motion and time', step: 'Turn on reduce motion in the system settings. Large movement stops.', sc: ['2.3.3'] },
  { group: 'Pointer and touch', step: 'Anything done by dragging or a gesture has a single-tap alternative.', sc: ['2.5.1', '2.5.7'] },
  { group: 'Pointer and touch', step: 'An accidental press can be cancelled before it fires.', sc: ['2.5.2'] },
  { group: 'Media', step: 'Video has captions, and audio-only content has a transcript.', sc: ['1.2.1', '1.2.2', '1.2.4'] },
  { group: 'Media', step: 'Video has audio description or a text alternative.', sc: ['1.2.3', '1.2.5'] },
  { group: 'Sign-in and help', step: 'Sign-in does not need a cognitive test, or offers paste and a password manager.', sc: ['3.3.8'] },
  { group: 'Sign-in and help', step: 'Help is in the same place on every page, and earlier answers are not asked again.', sc: ['3.2.6', '3.3.7'] },
];

/** A manual test pack with sign-off fields, written next to the report. */
export function renderChecklistMarkdown(): string {
  const groups = [...new Set(STEPS.map((s) => s.group))];
  return [
    '# WCAG 2.2 manual test pack', '',
    'Automated checks cover only a part of WCAG. Run these steps by hand and sign each one.', '',
    'Tester: ______________  Date: ______________  Page or flow: ______________', '',
    ...groups.flatMap((g) => [`## ${g}`, '', ...STEPS.filter((s) => s.group === g).map((s) => `- [ ] ${s.step} (WCAG ${s.sc.join(', ')})  Result: Pass / Fail / N/A  Notes: ____________`), '']),
    'Sign-off: ______________  Date: ______________', '',
  ].join('\n');
}
