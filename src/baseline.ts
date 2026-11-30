import { promises as fs } from 'node:fs';
import { UsageError, toolVersion } from './audit.js';
import type { AuditResult } from './types.js';
import { matchByFingerprint } from './verify.js';

export const BASELINE_FILE = '.rachnasutra/baseline.json';

export interface BaselineEntry {
  rule: string;
  category: string;
  file: string;
  line?: number;
  fingerprint: string;
}

export interface Baseline {
  baselineVersion: 1;
  tool: string;
  entries: BaselineEntry[];
}

/** Read a baseline. Returns null when the file does not exist. */
export async function readBaseline(file: string): Promise<Baseline | null> {
  let text: string;
  try {
    text = await fs.readFile(file, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new UsageError(`Cannot read baseline ${file}: ${(e as Error).message}`);
  }
  let data: Partial<Baseline> | undefined;
  try {
    data = JSON.parse(text) as Partial<Baseline>;
  } catch {
    data = undefined;
  }
  const ok = data?.baselineVersion === 1 && Array.isArray(data.entries) &&
    data.entries.every((e) => typeof e?.fingerprint === 'string' && typeof e.rule === 'string');
  if (!ok) throw new UsageError(`Not a RachnaSutra baseline: ${file}`);
  return data as Baseline;
}

/**
 * Entries for the current findings. With a previous baseline this is a ratchet: only findings that
 * were already accepted stay, so the file can shrink but never absorb a new problem.
 */
export function nextBaseline(res: AuditResult, previous: Baseline | null): Baseline {
  const kept = previous ? matchByFingerprint(res.findings, previous.entries).matched : res.findings;
  return {
    baselineVersion: 1,
    tool: `rachnasutra ${toolVersion()}`,
    entries: kept
      .map(({ rule, category, file, line, fingerprint }) => ({ rule, category, file, line, fingerprint }))
      .sort((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule) || (a.line ?? 0) - (b.line ?? 0)),
  };
}

/** Mark each finding as accepted or new. Returns how many accepted entries no longer occur. */
export function applyBaseline(res: AuditResult, baseline: Baseline): { unchanged: number; added: number; fixed: number } {
  const entries = baseline.entries.filter((e) => !res.categories || res.categories.includes(e.category));
  const known = new Set(matchByFingerprint(res.findings, entries).matched);
  for (const f of res.findings) f.baselineState = known.has(f) ? 'unchanged' : 'new';
  const counts = { unchanged: known.size, added: res.findings.length - known.size, fixed: entries.length - known.size };
  res.limitations.push(`Baseline: ${counts.added} new finding(s), ${counts.unchanged} already accepted, ${counts.fixed} no longer present. Gates count new findings only.`);
  return counts;
}
