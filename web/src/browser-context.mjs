// Builds the attack context in the browser from the committed demo artifacts.
// (The CLI reads these from disk; here esbuild bundles them in.)
import addresses from "../../demo/addresses.json";

import finishedVk from "../../demo/proofs/finished.vk.json";
import unfinishedVk from "../../demo/proofs/unfinished.vk.json";

import fin_A_sor from "../../demo/proofs/fin_A.sor.json";
import fin_A_pub from "../../demo/proofs/fin_A.public.json";
import fin_B_sor from "../../demo/proofs/fin_B.sor.json";
import fin_B_pub from "../../demo/proofs/fin_B.public.json";
import unf_A_sor from "../../demo/proofs/unf_A.sor.json";
import unf_A_pub from "../../demo/proofs/unf_A.public.json";
import unf_B_sor from "../../demo/proofs/unf_B.sor.json";
import unf_B_pub from "../../demo/proofs/unf_B.public.json";
import forged_sor from "../../demo/proofs/forged.sor.json";
import forged_pub from "../../demo/proofs/forged.public.json";

export const ADDRESSES = addresses;

const isC = (s) => /^C[A-Z2-7]{55}$/.test(s);
const isG = (s) => /^G[A-Z2-7]{55}$/.test(s);

function parseJson(raw, label) {
  const t = (raw || "").trim();
  if (!t) throw new Error(`Please paste ${label}.`);
  try { return JSON.parse(t); }
  catch { throw new Error(`${label[0].toUpperCase() + label.slice(1)} is not valid JSON. Paste the whole file contents.`); }
}

// Build an attack context from a developer's own inputs (for the website's
// "attack your own contract" form). Mirrors the CLI's buildContextFromConfig,
// but takes raw strings and throws friendly messages instead of crashing.
// Everything downstream is a read-only simulation; nothing is submitted.
export function buildContextFromInputs(i) {
  const need = (v, name) => {
    const t = (v || "").trim();
    if (!t) throw new Error(`Please fill in ${name}.`);
    return t;
  };
  const app = need(i.app, "the contract address");
  if (!isC(app)) throw new Error("The contract address should start with C and be 56 characters.");
  const honest = need(i.honest, "the honest recipient address");
  if (!isG(honest)) throw new Error("The honest recipient should be a G… testnet account address.");
  const attacker = need(i.attacker, "the attacker address");
  if (!isG(attacker)) throw new Error("The attacker should be a G… testnet account address.");

  const vk = parseJson(i.vk, "the verification key");
  if (!vk.IC || !vk.vk_gamma_2 || !vk.vk_delta_2)
    throw new Error("That verification key is missing fields like IC, vk_gamma_2 and vk_delta_2. Export it with snarkjs zkey export verificationkey.");

  const proof = (sor, pub, label) => {
    const s = parseJson(sor, `${label} proof`);
    if (!s.a || !s.b || !s.c) throw new Error(`The ${label} proof should be a JSON object with a, b and c.`);
    const p = parseJson(pub, `${label} public signals`);
    if (!Array.isArray(p)) throw new Error(`The ${label} public signals should be a JSON array of decimal strings.`);
    return { sor: s, public: p };
  };
  // No forgedProof: the engine forges attack 3 from the key itself when the
  // setup is unfinished (gamma == delta).
  return {
    attacker,                       // the account that submits (read-only sim)
    target: app,
    honestRecipient: honest,
    thiefRecipient: attacker,
    vk,
    replayProof: proof(i.rpSor, i.rpPub, "replay"),
    swapProof: proof(i.spSor, i.spPub, "swap"),
    net: {},                        // testnet default
  };
}

// The demo broken app's values, so a judge with no app can fill the form.
export function exampleInputs() {
  return {
    app: addresses.brokenApp,
    honest: addresses.deployer,
    attacker: addresses.thief,
    vk: JSON.stringify(unfinishedVk, null, 2),
    rpSor: JSON.stringify(unf_A_sor, null, 2),
    rpPub: JSON.stringify(unf_A_pub),
    spSor: JSON.stringify(unf_B_sor, null, 2),
    spPub: JSON.stringify(unf_B_pub),
  };
}

export function buildContext(which) {
  const broken = which !== "protected";
  const p = broken
    ? { vk: unfinishedVk, A: { sor: unf_A_sor, public: unf_A_pub }, B: { sor: unf_B_sor, public: unf_B_pub } }
    : { vk: finishedVk, A: { sor: fin_A_sor, public: fin_A_pub }, B: { sor: fin_B_sor, public: fin_B_pub } };
  return {
    attacker: addresses.thief,
    target: broken ? addresses.brokenApp : addresses.protectedApp,
    honestRecipient: addresses.deployer,
    thiefRecipient: addresses.thief,
    vk: p.vk,
    replayProof: p.A,
    swapProof: p.B,
    forgedProof: { sor: forged_sor, public: forged_pub },
  };
}
