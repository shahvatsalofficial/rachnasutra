# Verify this package yourself

The static audit does not use the network. The commands on this page do. They check the published npm package. They do not prove the package has no bugs.

## Five checks

1. Provenance. `npm view rachnasutra@0.16.0 --json` includes `dist.attestations` when the registry has finished processing the publish. The Publish workflow on tag `v0.16.0` logged a Sigstore statement. The transparency log for that publish is `https://search.sigstore.dev/?logIndex=4381198330`.
2. Signatures. `npm audit signatures` checks the registry signature. Run it on a machine that is allowed to talk to the registry.
3. Tarball integrity. `npm view rachnasutra@0.16.0 dist.integrity` prints the registry hash. `npm pack` on a different Node version can produce a different tarball. This project does not claim a byte-identical rebuild.
4. Offline package check. After `npm install rachnasutra`, run `npx rachnasutra verify`. That command reads the installed files. It does not phone home.
5. Cosign. A cosign signature is not attached to the GitHub release. Do not treat a missing cosign bundle as a failed verify of the npm provenance statement. They are different checks.

## What is already true in CI

- GitHub Actions are pinned to a commit SHA.
- `npm ls --omit=dev` must show no runtime dependencies.
- The Publish workflow writes a CycloneDX SBOM before `npm publish`.
- OpenSSF Scorecard on 2026-12-07 was 7.1. The 8+ line was waived by the maintainer. Gold is not claimed.
- Publish does not require a second approving review. That was left off on purpose so a required review cannot block the maintainer.

This page is not a conformance claim.
