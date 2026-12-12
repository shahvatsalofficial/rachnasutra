// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

export function toolVersion(): string;
export function audit(root: string, opts?: { categories?: string[] }): Promise<{ findings: unknown[]; schemaVersion: string }>;
export function runAudit(root: string, opts?: { categories?: string[] }): Promise<{ findings: unknown[]; schemaVersion: string }>;
export function planFixes(root: string): Promise<{ audit: { findings: unknown[] }; patches: unknown[] }>;
export function verify(reportPath: string, root: string): Promise<{ errors: string[] }>;
export function loadConfig(root: string): Promise<unknown>;
export function validateConfig(value: unknown): string[];
