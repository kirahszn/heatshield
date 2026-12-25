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
