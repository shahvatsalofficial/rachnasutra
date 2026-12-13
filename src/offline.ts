// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Call this before any network use. When `offline` is true the caller must stop.
 * This function does not open a socket.
 */
export function assertOffline(offline: boolean): void {
  if (offline) throw new Error('RS-E-OFFLINE: network is disabled.');
}

/** Handbook shipped with the package. From `dist/offline.js` this is `../documents/rachnasutra`. */
export function docsPath(): string {
  return path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'documents', 'rachnasutra');
}
