# Development

Reference for rebuilding and redeploying Heatshield. For what it is and how to
try it, see the [README](README.md).

## What's in the repo

```
contracts/
  shared/          Groth16-on-BN254 verifier, shared types and error codes
  vulnerable-app/  demo app, broken on purpose (no replay or recipient checks)
  secure-app/      demo app with the three fixes
circuits/
  withdraw.circom  depth-4 Merkle membership + Poseidon
engine/
  src/             the attack engine (classifies Got through / Blocked / Couldn't tell)
  run.mjs          CLI
  tests/           one test per theft
scripts/
  build-circuit.sh, make-proofs.mjs, deploy.sh, seed-demo.mjs, record-run.mjs
demo/              deployed addresses and the public proof artifacts the engine uses
web/               the website source (built to docs/ with esbuild)
.github/workflows/ the hourly record job and the verified-build workflow
```

## Rebuild or redeploy

Needs [Rust](https://rustup.rs), the `wasm32v1-none` target, and the
[Stellar CLI](https://developers.stellar.org/docs/tools/cli). Then:

```
npm run circuit     # compile the circuit and make two keys (finished, and an unfinished one)
npm run proofs      # generate the proof artifacts
npm run deploy      # deploy a demo token and both apps to testnet (needs funded keys)
npm run seed        # submit the "already went through" withdrawals
```

`npm run deploy` builds the wasms locally and deploys them with a fresh custom
demo token. The apps that are **live now** were made a different way, so they
show as a Verified Build on Stellar Lab (see below). This local route gives a
quick equivalent set, not a byte-for-byte copy of the live apps.

## The live demo apps (verified builds)

The two apps the site points at were built and signed by GitHub Actions, not on a
local machine, so Stellar Lab shows them as a Verified Build from this repository:

- `.github/workflows/verified-build.yml` (manual dispatch) builds both contracts
  with `stellar contract build --meta source_repo=github:kirahszn/heatshield`,
  optimizes them, and attests each wasm with `actions/attest-build-provenance`.
  It publishes the exact wasms as the `demo-verified-wasm` release.
- Those attested wasms were uploaded and deployed to testnet with the token set
  to **native test XLM** (not a custom token), so the honest recipient can hold
  payouts without a trustline and the existing proofs still apply unchanged. One
  honest withdrawal was then seeded on each app (the records the first attack
  replays).

To reproduce the live apps: run the workflow, download the release wasms, upload
and deploy them with native XLM as the token, then seed one withdrawal per app.
`scripts/deploy.sh` and `scripts/seed-demo.mjs` use a custom demo token, so they
do not reproduce the verified, native-XLM apps on their own.

## Build the website

```
npm run web:build   # bundles web/src into docs/ with esbuild
```

The site in `docs/` is static and self-contained. Vercel serves it with Root
Directory set to `docs`. GitHub Pages serves the same `docs/` folder as a mirror.

## The hourly record

`.github/workflows/record.yml` runs on a schedule, calls `scripts/record-run.mjs`
(which runs the engine against both demo apps and prints one JSON entry), and
appends it to the data-only `record` branch. The branch carries a `vercel.json`
that tells Vercel not to build it. The website reads `record.json` from that
branch at runtime.
