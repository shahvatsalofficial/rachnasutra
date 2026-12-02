/**
 * Every error the CLI prints starts with one of these codes.
 * Cause and fix for each: documents/rachnasutra/22-errors-and-exit-codes.md. A test keeps the two in step.
 */
export const ERROR_CODES = {
  'RS-E001': 'A command, flag, value or path was not valid.',
  'RS-E002': 'rachnasutra.config.json is missing, unreadable or invalid.',
  'RS-E003': 'A baseline file was asked for and does not exist.',
  'RS-E010': 'An unexpected error. Run again with --verbose and report it.',
  'RS-E020': 'A gate could not see the whole project, so a clean result is not a pass.',
  'RS-E021': 'The baseline was not written because the scan was not complete.',
  'RS-E022': 'A browser check did not run.',
  'RS-E030': 'No supported file was scanned.',
  'RS-E040': 'A saved report is not valid, or the project got worse than the report.',
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

/** The line printed on standard error. */
export const errorLine = (code: ErrorCode, message: string): string => `rachnasutra: ${code} ${message}\n`;
