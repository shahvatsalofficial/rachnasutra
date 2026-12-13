// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

export interface WatchFinding {
  fingerprint: string;
  rule: string;
  file: string;
  line?: number;
  title: string;
}

export function diffFindings(before: WatchFinding[], after: WatchFinding[]): { resolved: WatchFinding[]; added: WatchFinding[] } {
  const beforeIds = new Set(before.map((f) => f.fingerprint));
  const afterIds = new Set(after.map((f) => f.fingerprint));
  return {
    resolved: before.filter((f) => !afterIds.has(f.fingerprint)),
    added: after.filter((f) => !beforeIds.has(f.fingerprint)),
  };
}

/** Local report page. No remote URL. Filter and scroll live in the page, so a new finding list does not reload the document. */
export function renderWatchPage(findings: WatchFinding[]): string {
  const rows = findings.map((f) => `<li>${escapeHtml(f.rule)} ${escapeHtml(f.file)}:${f.line ?? 0} ${escapeHtml(f.title)}</li>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RachnaSutra watch</title>
</head>
<body>
<p>Local report. This page does not load anything from another server.</p>
<label>Filter <input id="filter" type="search"></label>
<ul id="list">${rows}</ul>
<script>
const input = document.getElementById('filter');
input.value = sessionStorage.getItem('rs-watch-filter') || '';
input.addEventListener('input', () => {
  sessionStorage.setItem('rs-watch-filter', input.value);
  const q = input.value.toLowerCase();
  for (const li of document.querySelectorAll('#list li')) li.hidden = q.length > 0 && !li.textContent.toLowerCase().includes(q);
});
input.dispatchEvent(new Event('input'));
</script>
</body>
</html>
`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export { startLocalReport } from './browser.js';
