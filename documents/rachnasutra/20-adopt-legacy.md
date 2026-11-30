# Adopt on a legacy codebase

A first audit of an old project can report hundreds of findings. Do not fix them all before turning the gate on. Accept today's findings, block new ones, and shrink the list over time.

## 1. Save a baseline

```bash
rachnasutra baseline .
```

This writes `.rachnasutra/baseline.json`. The file holds rule IDs, file paths, line numbers and fingerprints, with no source text. Commit it. If your `.gitignore` ignores `.rachnasutra/`, add an exception for this file.

## 2. Gate on new findings only

```bash
rachnasutra ci . --baseline
```

`--baseline` alone uses `.rachnasutra/baseline.json`. Name another file with `--baseline path/to/file.json`, or set `"baseline"` in `rachnasutra.config.json`. A missing baseline file exits 2.

A project that already has `rachnasutra.baseline.json` from version 0.6 or 0.7 keeps using it until you move it.

## 3. Ratchet down

Running `rachnasutra baseline .` again removes fixed findings and never adds new ones. `--force` rewrites the file and accepts everything found now. With a baseline, the 15 findings per rule and file limit does not apply.

A finding is matched by rule, file and line text. Renaming a file, or editing the offending line, makes it new again.

## Silence one finding

Use a comment for a finding you have reviewed and decided to keep. It needs a rule ID and a reason after `--`.

```html
<!-- rachnasutra-disable-next-line RS-A11Y-001 -- decorative swirl -->
<img src="swirl.png">
<img src="dot.png"> <!-- rachnasutra-disable-line RS-A11Y-001 until=2027-06-30 -- replaced in the redesign -->
```

```css
/* rachnasutra-disable-file RS-VIS-001 -- legal small print, approved */
```

| Part | Meaning |
|---|---|
| `next-line`, `line`, `file` | What the comment covers. The line is the one the finding reports, where the tag or declaration starts |
| Rule ID | Required. Several can be listed, separated by commas |
| `-- reason` | Required. A comment without a reason silences nothing |
| `until=YYYY-MM-DD` | Optional. After that date the finding returns |

The report warns about a comment with no reason, an expired or malformed date, and a comment that matches nothing.

Silenced findings do not fail a gate. Every report lists each one with its reason, the JSON report holds them under `suppressed`, and SARIF marks them as suppressed in source. `--no-excerpts` leaves the reasons out.
