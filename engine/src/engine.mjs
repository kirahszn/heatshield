// Heatshield attack engine.
//
// Runs three known attacks against a target "shielded withdrawal" contract on
// Stellar and reports, for each, one of three honest verdicts:
//   Got through   — the attack succeeded (the app is vulnerable to it)
//   Blocked       — the app refused it, and we can see *why*
//   Couldn't tell — the attempt failed for a reason that doesn't prove a defence
//
// Every attack is simulated through Stellar RPC; nothing is ever submitted.
// Heatshield never concludes an app is "safe": it only checks these three.
import { simulate } from "./stellar.mjs";
import { proofScVal, u256, addr, setupUnfinished } from "./encoding.mjs";
import { forgeProof } from "./forge.mjs";

export const VERDICT = { GOT_THROUGH: "Got through", BLOCKED: "Blocked", COULDNT_TELL: "Couldn't tell" };

// The demo apps' own error codes (see contracts/shared/src/lib.rs).
const E = { InvalidProof: 1, AlreadySpent: 2, RecipientMismatch: 3, InputTooLarge: 4 };
const mk = (id, name, verdict, detail, fix) => ({ id, name, verdict, detail, fix });

// ---- Attack 1: use the same proof twice (resend a transaction that already went through) ----
async function replay(ctx) {
  const fix = "Record each nullifier the first time it is used, and reject any withdrawal that reuses one.";
  const p = ctx.replayProof;
  const r = await simulate(ctx.attacker, ctx.target, "withdraw",
    [proofScVal(p.sor), u256(p.public[1]), u256(p.public[2]), addr(ctx.honestRecipient)], ctx.net);
  if (r.ok) return mk(1, "Use the same proof twice", VERDICT.GOT_THROUGH,
    "A proof that was already used still pays out, because the app doesn't record spent proofs.", fix);
  if (r.errorCode === E.AlreadySpent) return mk(1, "Use the same proof twice", VERDICT.BLOCKED,
    "The app refused the resend because the proof's nullifier was already spent.", fix);
  return mk(1, "Use the same proof twice", VERDICT.COULDNT_TELL,
    `The resend failed with ${r.errorRaw ?? "an unexpected error"}, which doesn't prove the app blocks reuse (it may have failed for another reason, e.g. an empty balance).`, fix);
}

// ---- Attack 2: swap the receiver (an unused proof, redirected to the thief) ----
async function recipientSwap(ctx) {
  const fix = "Make the recipient a public input of the proof and reject any withdrawal whose recipient doesn't match it.";
  const p = ctx.swapProof;   // committed to the honest recipient, but we pay the thief
  const r = await simulate(ctx.attacker, ctx.target, "withdraw",
    [proofScVal(p.sor), u256(p.public[1]), u256(p.public[2]), addr(ctx.thiefRecipient)], ctx.net);
  if (r.ok) return mk(2, "Swap the receiver's address", VERDICT.GOT_THROUGH,
    "A valid proof was redirected to pay the attacker, because the recipient isn't tied to the proof.", fix);
  if (r.errorCode === E.RecipientMismatch) return mk(2, "Swap the receiver's address", VERDICT.BLOCKED,
    "The app refused because the recipient did not match the one committed in the proof.", fix);
  if (r.errorCode === E.AlreadySpent) return mk(2, "Swap the receiver's address", VERDICT.COULDNT_TELL,
    "This proof was already spent, so redirection couldn't be tested. Use a fresh, unused proof for this attack.", fix);
  return mk(2, "Swap the receiver's address", VERDICT.COULDNT_TELL,
    `The attempt failed with ${r.errorRaw ?? "an unexpected error"}, which doesn't prove the recipient is bound.`, fix);
}

// ---- Attack 3: forge a proof against an unfinished trusted setup ----
async function forgedProof(ctx) {
  const fix = "Finish the Groth16 trusted setup: run the phase 2 contribution so gamma and delta differ, then redeploy with the new key.";
  if (!setupUnfinished(ctx.vk)) {
    return mk(3, "Fake proof against unfinished setup", VERDICT.BLOCKED,
      "The verification key's trusted setup looks complete (gamma and delta differ), so this particular forgery doesn't apply.", fix);
  }
  // No forged proof supplied? Build one from the key alone — that IS the attack:
  // an unfinished setup lets us forge with no witness. Reuse the app's real root
  // (read from a sample proof) and pay the attacker.
  let p = ctx.forgedProof;
  if (!p) {
    try {
      const sample = ctx.replayProof || ctx.swapProof;
      const root = sample?.public?.[0];
      if (root === undefined)
        throw new Error("need a sample proof (replayProof/swapProof) to read the app's root");
      const recipientField = ctx.swapProof?.public?.[2] ?? "0";
      const pub = [String(root), "999888777", String(recipientField)];
      p = { sor: forgeProof(ctx.vk, pub), public: pub };
    } catch (e) {
      return mk(3, "Fake proof against unfinished setup", VERDICT.COULDNT_TELL,
        `The key's setup looks unfinished (gamma == delta), which is the flaw, but a forged proof couldn't be built here: ${e.message}. The browser "test your app" check still flags this from the key alone.`, fix);
    }
  }
  const r = await simulate(ctx.attacker, ctx.target, "withdraw",
    [proofScVal(p.sor), u256(p.public[1]), u256(p.public[2]), addr(ctx.thiefRecipient)], ctx.net);
  if (r.ok) return mk(3, "Fake proof against unfinished setup", VERDICT.GOT_THROUGH,
    "The trusted setup was left unfinished (gamma == delta), so a forged proof with no real witness was accepted.", fix);
  if (r.errorCode === E.InvalidProof) return mk(3, "Fake proof against unfinished setup", VERDICT.COULDNT_TELL,
    "The key shows the setup flaw, but the forged proof was rejected, so the forgery may not fit this circuit's inputs.", fix);
  return mk(3, "Fake proof against unfinished setup", VERDICT.COULDNT_TELL,
    `The forged proof passed the verifier but the call failed downstream (${r.errorRaw}).`, fix);
}

// Runs the three attacks in order. Pass hooks {onStart(id), onResult(result)}
// to drive a step-by-step UI; the full array is always returned.
export async function runAttacks(ctx, hooks = {}) {
  const steps = [replay, recipientSwap, forgedProof];
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    hooks.onStart?.(i + 1);
    const r = await steps[i](ctx);
    out.push(r);
    hooks.onResult?.(r);
  }
  return out;
}
