# Heatshield

**Heatshield attacks your zero-knowledge app before a thief does.**

Zero-knowledge apps let people prove something — "I'm allowed to withdraw" — without
revealing their details. If the developer makes one mistake, a thief can cheat the proof
and take money. In February 2026, FoomCash (on Ethereum and Base, not Stellar) lost about
$2.26M because one trusted setup step was skipped; about $1.84M was later returned
([write-up](https://alpha.rekt.news/the-unfinished-proof)).

Heatshield runs three known attacks against a Stellar zero-knowledge withdrawal app **in
simulation** — nothing is ever stolen or sent to the network — and tells you, for each one:

- **Got through** — the attack worked. It shows why it matters and how to fix it.
- **Blocked** — the app refused the attack, and Heatshield can see *why*.
- **Couldn't tell** — the attempt failed for another reason (e.g. an empty balance), which
  doesn't prove a defence.

> Heatshield **never** says an app is "safe". It only reports on these three attacks.

**▶ Try it in your browser (no wallet, no setup): https://tryheatshield.vercel.app**
> (Backup mirror: https://kirahszn.github.io/heatshield/)

## Who it's for

Developers building zero-knowledge apps on Stellar who want a quick check before launch or
before paying for a full audit.

## The three attacks

1. **Use the same proof twice** — resend a withdrawal that already went through.
2. **Swap the receiver** — take a valid, unused proof and redirect the payout to a thief.
3. **Fake proof against unfinished setup** — check the app's verification key for the
   FoomCash mistake (`gamma == delta`) and, if it's there, build a proof with no real
   witness and try it.

All proofs are **Groth16 on the BN254 curve**, verified on-chain with Stellar's built-in
`bn254` host functions (Protocol 25/26+).

## Live demo (Stellar testnet)

Two demo apps are deployed. Each pays out a **valueless demo token** when given a valid
proof. One is broken on purpose; one has the three fixes.

| | Contract ID | Explorer |
|---|---|---|
| **Broken app** | `CCLM56QQXXOXOD4MIMSGHUVMTMOCBYJXIMONBAH4VTETYY7TLLKEDO2A` | [view](https://stellar.expert/explorer/testnet/contract/CCLM56QQXXOXOD4MIMSGHUVMTMOCBYJXIMONBAH4VTETYY7TLLKEDO2A) |
| **Protected app** | `CDOAAN36NO6L2H7WVQYN5KH7B2GZO3OH5MWDREHEOWGSMMK5536EVDAH` | [view](https://stellar.expert/explorer/testnet/contract/CDOAAN36NO6L2H7WVQYN5KH7B2GZO3OH5MWDREHEOWGSMMK5536EVDAH) |
| Demo token (DEMO, no value) | `CCMIBHRFJKFRPMUPHGP3LWDMWBTCAEZ4ZQXODE2YOWC2UXG4MZVFZBBD` | [view](https://stellar.expert/explorer/testnet/contract/CCMIBHRFJKFRPMUPHGP3LWDMWBTCAEZ4ZQXODE2YOWC2UXG4MZVFZBBD) |

The "already went through" transactions that attack 1 replays (real, verifiable):
- Protected: [`b78e8f1e…`](https://stellar.expert/explorer/testnet/tx/b78e8f1e7460a990001de9dc67b89402d31643b5d584cc0713e718694d8b67f0)
- Broken: [`9e8e6ef2…`](https://stellar.expert/explorer/testnet/tx/9e8e6ef2ec80186ea87b37d3a0688be12127dd0c56e90561eb348b4dc5a20ffd)

## Automatic record

A scheduled GitHub Actions job ([`.github/workflows/record.yml`](.github/workflows/record.yml))
runs the three thefts against both demo apps **about every hour** and appends the
real outcome, with its time and a link to the job log, to the data-only
[`record` branch](https://github.com/kirahszn/heatshield/tree/record)
(`record.json`). It is a read-only simulation: nothing is submitted and no secret
key is used. The website reads that file and shows the log, starting from zero
(scheduled runs on GitHub often run late, so gaps show as gaps). The runs are
visible on the [Actions tab](https://github.com/kirahszn/heatshield/actions).

## How to run

**Quick start** (macOS, Linux or Windows; needs **[Node.js 18+](https://nodejs.org)**):

```
git clone https://github.com/kirahszn/heatshield
cd heatshield
npm install
npm run attack:broken       # all three attacks: Got through
npm run attack:protected    # all three attacks: Blocked
```

There are **no secrets or environment variables to set** — the attacks run read-only
simulations against the already-deployed testnet contracts in `demo/addresses.json`.
(Rust and the Stellar CLI are only needed to rebuild or redeploy — see below.) You can also
just open the [live website](https://tryheatshield.vercel.app) — nothing to install.

### Step by step (Windows + VS Code)

1. Install Node.js 18 or newer. In VS Code: **Terminal → New Terminal**.
2. Clone and enter the project:
   ```
   git clone https://github.com/kirahszn/heatshield
   cd heatshield
   ```
3. Install dependencies:
   ```
   npm install
   ```
4. Run the attacks:
   ```
   npm run attack:broken       # all three Got through
   npm run attack:protected    # all three Blocked
   ```
5. Run the tests (one per attack, against the live testnet apps):
   ```
   npm test
   ```

### One-click website (no wallet, no setup)

Watch both apps get attacked live in your browser — press a button and see each attack run
against the real testnet contracts:

**https://tryheatshield.vercel.app**  (backup mirror: https://kirahszn.github.io/heatshield/)

## What's in the repo

```
contracts/
  shared/          Groth16-on-BN254 verifier, shared types + error codes
  vulnerable-app/  demo app, broken on purpose (no replay/recipient checks)
  secure-app/      demo app with the three fixes
circuits/
  withdraw.circom  depth-4 Merkle membership + Poseidon
engine/
  src/             the attack engine (classifies Got through / Blocked / Couldn't tell)
  run.mjs          CLI
  tests/           one test per attack
scripts/
  build-circuit.sh, make-proofs.mjs, deploy.sh, seed-demo.mjs
demo/              deployed addresses + the public proof artifacts the engine uses
```

## Rebuild / redeploy (optional)

Needs [Rust](https://rustup.rs), the `wasm32v1-none` target, and the
[Stellar CLI](https://developers.stellar.org/docs/tools/cli). Then:

```
npm run circuit     # compile the circuit + make two keys (finished, and an unfinished one)
npm run proofs      # generate the proof artifacts
npm run deploy      # deploy token + both apps to testnet (needs funded hs-deployer/hs-thief keys)
npm run seed        # submit the "already went through" withdrawals
```

## Safety

- Heatshield tests only our own demo apps, or apps whose owner agrees.
- It **never** asks for a secret key and **never** sends an attack to the network — every
  attack is a read-only Stellar simulation.
- The demo apps hold only a valueless demo token. The broken app can be drained by anyone;
  never put anything of value in it.

## What makes Heatshield distinct

1. **It attacks a contract already deployed on Stellar**, over RPC simulation against the
   live network — you point it at a contract address, not a local test harness.
2. **For the unfinished-setup flaw, it doesn't just detect the condition — it builds a
   forged proof with no real witness and shows the app accepting it.**
3. **A website lets anyone watch the attacks run with no wallet and no setup.**

## Honest limits (still unproven)

- The browser "test your own app" check reads your Groth16 verification key and works for
  **any** Groth16/BN254 key: it checks attack 3 only (the unfinished-setup `gamma == delta`
  flaw). Running attacks 1 and 2 against your own contract (the command-line tool) expects
  an app shaped like these demos (a withdrawal function taking a proof, a nullifier and a
  recipient), and may not fit apps shaped differently.
- Telling "Blocked" from "Couldn't tell" relies on the app returning a clear error; an app
  that fails opaquely will read as "Couldn't tell".
- Heatshield checks exactly these three attacks. It is not an audit and does not certify
  safety.
