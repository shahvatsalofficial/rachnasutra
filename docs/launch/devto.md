# dev.to

Community rules: https://dev.to/code-of-conduct

Write useful content, disclose that you made the tool, and avoid spam.

## Title

Auditing UI and accessibility from source with RachnaSutra

## Body

I am the author of RachnaSutra, an Apache-2.0 command line tool for UI and accessibility review.

## The problem

A score does not tell you which line to change. A report should name the file, the line and the fix.

## The approach

Run a static audit. Read the HTML report. Fix the first items. Run verify against the baseline.

## Honest results

On 154 seen ACT cases the rules reach 73% precision and 73% recall. Those scores are not a conformance claim.

## Try it

Run npx rachnasutra audit fixtures/good-ui and open the report.
