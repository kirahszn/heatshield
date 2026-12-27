# Heatshield

**We test your app before someone steals from it.**

Some apps let people take out money privately, by proving they are allowed to
without revealing their details. One small mistake lets an attacker take that money
instead. Heatshield runs three real attacks against a Stellar zero-knowledge
withdrawal app, as a read-only simulation, and shows you which ones work.

**▶ Try it in your browser (no wallet, no setup): https://tryheatshield.vercel.app**

![The Heatshield home page: a big headline reading "We test your app before someone steals from it", and a dark demo panel holding three test-XLM coins with two buttons, "Attack the broken app" and "Attack the protected app".](media/hero.png)

Pick an app and watch. Heatshield runs the same three attacks against it and fills
in a report. When an attack works, a coin moves from the app to the attacker. The
broken app ends up empty. The protected app keeps its pot. Every run is a real
Stellar testnet simulation, nothing is submitted, and the coins are test network
XLM with no real value.

**Broken app, built with the three mistakes on purpose:**

![The broken app after a run: its pot is empty, the attacker holds three coins, and the note reads "All three attacks worked. The app was emptied."](media/run-broken.png)

**Protected app, with the three fixes:**

![The protected app after a run: its pot is untouched, the attacker holds nothing, and the note reads "All three attacks were blocked. The pot is untouched."](media/run-protected.png)

## Who it is for

Developers building zero-knowledge withdrawal apps on Stellar who want a quick
check before launch, or before paying for a full audit.

## How to try it

**In your browser:** open https://tryheatshield.vercel.app and press a button.
Nothing to install.

**On your machine** (needs [Node.js 18+](https://nodejs.org)):

```
git clone https://github.com/kirahszn/heatshield
cd heatshield
npm install
npm run attack:broken       # all three attacks get through
npm run attack:protected    # all three are blocked
npm test                    # one automated test per attack, against the live testnet apps
```

There are no secrets or environment variables to set. The attacks are read-only
simulations against the already-deployed testnet contracts in `demo/addresses.json`.

## The three attacks

1. **Use a proof twice.** Resend a withdrawal that already paid out. A protected
   app records what it has paid and refuses.
2. **Send the money elsewhere.** Take a valid, unused withdrawal and point the
   payout at an attacker. A protected app ties the receiver into the proof.
3. **Forge a proof from nothing.** Make a proof with no real secret. This only
   works when the app skipped a setup step, the FoomCash mistake (`gamma == delta`).
   A protected app finished that step.

For each attack Heatshield reports **Got through** (with how to fix it), **Blocked**
(and why), or **Couldn't tell** (the attempt failed for another reason, which does
not prove a defence). It never calls an app "safe". All proofs are Groth16 on the
BN254 curve, verified on-chain with Stellar's built-in `bn254` host functions
(Protocol 25/26+).

## This is not hypothetical

In February 2026 a withdrawal app called FoomCash lost about $2.26M, and about
$1.84M was later returned. It happened on Ethereum and Base, not Stellar, when
one trusted setup step was skipped. The third attack checks for that exact mistake.
[Read what happened](https://alpha.rekt.news/the-unfinished-proof).

## On chain (Stellar testnet)

Two demo apps are live. One was built with the three mistakes on purpose, one has
the fixes. Each pays out test network XLM (no real value) when given a valid proof.

| | Contract ID | Explorer |
|---|---|---|
| **Broken app** | `CA76GSTP54FAF44P4BXUZ2O6ILJA5FGU5PRM46UU2BIWQ2XZ5TJFFVX2` | [view on Stellar Lab](https://lab.stellar.org/r/testnet/contract/CA76GSTP54FAF44P4BXUZ2O6ILJA5FGU5PRM46UU2BIWQ2XZ5TJFFVX2) |
| **Protected app** | `CAAVYWZ75Y46ZDDDGXPKCC27ESP7AF4TB2QTNRT3WJX4L7JOXR43CNJC` | [view on Stellar Lab](https://lab.stellar.org/r/testnet/contract/CAAVYWZ75Y46ZDDDGXPKCC27ESP7AF4TB2QTNRT3WJX4L7JOXR43CNJC) |
| Test XLM (native asset) | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | [view on Stellar Lab](https://lab.stellar.org/r/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |

Both apps show as a **Verified Build** on Stellar Lab: the deployed code was built
from this repository by GitHub Actions and signed, so anyone can confirm the
on-chain app matches this source. This checks where the code came from, not that
the code is correct or safe.

The real withdrawals that the first attack replays (raw records on the Horizon testnet API):
- Protected: [`0a92fa1b…`](https://horizon-testnet.stellar.org/transactions/0a92fa1b140a285d2a3ea31e73c1df659bd7d192711d0382ab8a26b75a07bfa9)
- Broken: [`7c322aa3…`](https://horizon-testnet.stellar.org/transactions/7c322aa337bd6da9c4316d1c4e69cb882f28f7d43635d56ec5eec8e02960cd19)

## Automatic record

A self-running GitHub Actions job ([`.github/workflows/record.yml`](.github/workflows/record.yml))
runs the three attacks against both demo apps **about every hour** and appends the
real outcome, with its time and a link to the job log, to the data-only
[`record` branch](https://github.com/kirahszn/heatshield/tree/record) (`record.json`).
Each run waits about an hour and then starts the next one itself, so the chain
keeps going with no schedule and no attention. It is a read-only simulation:
nothing is submitted and no secret key is used. The website shows that log,
starting from zero. You can see the runs on the
[Actions tab](https://github.com/kirahszn/heatshield/actions).

## Test your own app

**In the browser.** The website has a "test your own app" box. Paste your Groth16
verification key (the public `verification_key.json` from snarkjs) and it is
checked in your browser, with nothing uploaded. This check covers the third
attack, the FoomCash mistake, and works for any Groth16/BN254 key. The same
section can also run all three attacks on a testnet contract you point it at,
right in the browser, with a "use our example app" button so you can try it on
our demo in one click. It stays a read-only simulation, with no secret key.

**All three attacks, against your own contract.** Point the command-line tool at
a contract you have deployed:

```
node engine/run.mjs custom your-config.json
```

Copy [`demo/custom-example.json`](demo/custom-example.json) and fill in your
contract address, a funded source account, the recipients, your verification key
and two real proofs (file paths are relative to the config file). The example is
ready to run as it is, since it points at the broken demo app, so

```
node engine/run.mjs custom demo/custom-example.json
```

reproduces the broken result. Add `--json` for machine-readable output. This
runs the real attacks as a read-only Stellar simulation (nothing is submitted),
for an app shaped like the demos: a `withdraw(proof, nullifier_hash, recipient_input, recipient)`
entry point using a Groth16 proof on BN254 (the Merkle root is baked into the
app's config, not passed in). Bad or missing input gives a clear
message, not a crash.

For the third attack, Heatshield **forges the proof itself** from your
verification key when the setup is unfinished (gamma == delta): with no witness,
reusing the app's real Merkle root. You do not supply one. (If you want to use
your own forged proof instead, add a `forgedProof` entry to the config.)

## Safety

- Heatshield tests only our own demo apps, or apps whose owner agrees.
- It never asks for a secret key and never sends an attack to the network. Every
  attack is a read-only Stellar simulation.
- The demo apps hold only test network XLM (no real value). The broken app can be drained
  by anyone, so never put anything of value in it.

## Honest limits

- Heatshield checks exactly these three attacks. It is not an audit and does not
  certify safety.
- The browser key check works for any Groth16/BN254 key. The `custom` command
  runs all three attacks against any contract address you point it at, but it
  expects an app shaped like these demos (a `withdraw` taking a proof, a
  nullifier hash, a recipient input and a recipient). It does not auto-detect
  other shapes.
- Telling "Blocked" from "Couldn't tell" relies on the app returning the same
  numbered errors as the demos (already-spent, wrong recipient, invalid proof).
  An app that uses different error codes, or fails opaquely, reads as
  "Couldn't tell".

## Demo video

A short walkthrough (2 minutes): https://youtu.be/ZjCyr2m1ybc

## Build it yourself

Rebuilding the circuit and contracts, redeploying, and the repository layout are
in [DEVELOPMENT.md](DEVELOPMENT.md).
