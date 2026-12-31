export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type Confidence = 'high' | 'medium' | 'low';
/** confirmed = deterministic pattern or measurement; review-required = heuristic, needs human/runtime check. */
export type FindingStatus = 'confirmed' | 'review-required';
export type Category =
  | 'accessibility'
  | 'responsive'
  | 'visual'
  | 'performance'
  | 'design-system'
  | 'content'
  | 'motion'
  | 'usability'
  | 'trust';

export interface Evidence {
  path: string;
  line?: number;
  /** 1-based start column. */
  column?: number;
  endLine?: number;
  /** 1-based exclusive end column, as SARIF defines it. */
  endColumn?: number;
  /** Redacted excerpt; never contains secret values. */
  excerpt?: string;
  /** Redacted source lines around `line`, shown in the HTML report. */
  context?: { start: number; lines: string[] };
}

export interface Finding {
  id: string;
  rule: string;
  category: Category;
  title: string;
  severity: Severity;
  confidence: Confidence;
  status: FindingStatus;
  platform: 'web';
  file: string;
  line?: number;
  column?: number;
  endLine?: number;
  endColumn?: number;
  evidence: Evidence[];
  criterion?: string;
  user_impact: string;
  recommended_fix: string;
  verification: string;
  limitations: string;
  /** Hash of rule, file and evidence text; survives line-number shifts. Used by `verify --report`. */
  fingerprint: string;
  /** Set when the run was compared to a baseline file. */
  baselineState?: 'new' | 'unchanged';
  /** The reason given in the comment that silenced this finding. */
  suppressedReason?: string;
}

export interface SourceFile {
  rel: string;
  abs: string;
  size: number;
  ext: string;
}

export interface Asset {
  rel: string;
  size: number;
}

export interface Corpus {
  root: string;
  files: SourceFile[];
  assets: Asset[];
  skipped: { ignoredDirs: number; tooLarge: number; binary: number; symlinks: number; overBudget: number; excluded: number; unreadable: number; gitignore: number };
  /** Relative paths of the folders that were not entered. */
  skippedDirs: string[];
  truncated: boolean;
}

export type CoverageState = 'evaluated' | 'partial' | 'not-run' | 'not-applicable';

export interface CoverageEntry {
  category: string;
  state: CoverageState;
  detail: string;
  checks: number;
}

export interface TokenInventory {
  cssVariables: number;
  colors: { value: string; count: number }[];
  fontSizes: { value: string; count: number }[];
  spacing: { value: string; count: number }[];
  radii: { value: string; count: number }[];
  hardcodedColorRatio: number;
}

export interface AuditConfig {
  exclude: string[];
  disableRules: string[];
  /** Baseline file, relative to the scan root. */
  baseline?: string;
  /** `confirmed-critical` fails on confirmed high and confirmed critical. The name is historical. */
  failOn?: Severity | 'confirmed-critical';
  maxFiles?: number;
  maxFileBytes?: number;
  maxTotalBytes?: number;
  fileTimeLimitMs?: number;
  /** Wall-clock limit for walking the project. */
  timeBudgetMs?: number;
  imageBudgetKb?: number;
  /** Config preset names. `design-quality` turns on the opt-in design rules. */
  extends?: string | string[];
}

export interface AuditResult {
  /** 1.1.0 derives finding ids from fingerprints. */
  schemaVersion: '1.1.0';
  tool: { name: 'rachnasutra'; version: string };
  generatedAt: string;
  root: string;
  mode: 'static';
  /** Findings over the per-rule, per-file limit: counted, not listed. */
  capped?: { rule: string; file: string; more: number }[];
  /** Disable comments that silence nothing: no reason, expired, or unused. */
  suppressionWarnings?: { file: string; line: number; message: string }[];
  /** Folders the scan did not enter. */
  skippedFolders?: string[];
  /** Findings silenced by a rachnasutra-disable comment. */
  suppressed?: Finding[];
  /** Present when the run was limited to some rule categories. */
  categories?: string[];
  filesScanned: number;
  fileTypes: Record<string, number>;
  skipped: Corpus['skipped'];
  truncated: boolean;
  findings: Finding[];
  coverage: CoverageEntry[];
  tokens: TokenInventory;
  limitations: string[];
}
