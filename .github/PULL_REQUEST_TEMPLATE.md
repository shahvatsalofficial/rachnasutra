## What changed

## How it was verified
- [ ] `npm test`
- [ ] `npm run verify`
- [ ] New audit rule has a true-positive and a false-positive test
- [ ] No real or realistic secrets committed
- [ ] Compatibility matrix and docs/status.md updated if support changed

## Docs
Tick, or say why it does not apply.
- [ ] README
- [ ] Docs site pages (`npm run docs`)
- [ ] FAQ
- [ ] CHANGELOG and llms.txt

## Delivery rules
- [ ] No macOS runners in CI.
- [ ] CODEOWNERS lists @vatsalshah-ai.
- [ ] The main ruleset asks for 0 approvals and no code owner review.
- [ ] No pull request job waits for a manual approval.
- [ ] No blocking Lighthouse, live-URL or online vulnerability check on pull requests.
- [ ] Every job has timeout-minutes of 10 or less.
