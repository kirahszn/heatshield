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
.github/workflows/ the hourly record job
```

## Rebuild or redeploy

Needs [Rust](https://rustup.rs), the `wasm32v1-none` target, and the
[Stellar CLI](https://developers.stellar.org/docs/tools/cli). Then:

```
npm run circuit     # compile the circuit and make two keys (finished, and an unfinished one)
npm run proofs      # generate the proof artifacts
npm run deploy      # deploy the token and both apps to testnet (needs funded keys)
npm run seed        # submit the "already went through" withdrawals
```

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
