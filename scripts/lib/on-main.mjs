// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Refuses a commit that is not on main before a privileged job checks it out.
import { main } from './check.mjs';
import { onMain } from './github.mjs';

main(import.meta.url, 'on-main', () => (onMain(process.env.RELEASE_SHA) ? [] : ['commit is not on main']));
