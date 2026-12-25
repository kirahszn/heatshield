import { runAttacks, VERDICT } from "../../engine/src/engine.mjs";
import { setupUnfinished } from "../../engine/src/encoding.mjs";
import { buildContext, ADDRESSES } from "./browser-context.mjs";
import flawedSampleVk from "../../demo/proofs/unfinished.vk.json";

const $ = (s) => document.querySelector(s);
const EXPLORER = ADDRESSES.explorer; // …/contract/
const TX_EXPLORER = EXPLORER.replace("/contract/", "/tx/");

// --- inject the logo mark into every slot
const logoSvg = $("#logo").content.firstElementChild;
document.querySelectorAll(".logo-slot").forEach((slot) => slot.appendChild(logoSvg.cloneNode(true)));

const VCLASS = {
  [VERDICT.GOT_THROUGH]: "got-through",
  [VERDICT.BLOCKED]: "blocked",
  [VERDICT.COULDNT_TELL]: "couldnt-tell",
};
const short = (id) => `${id.slice(0, 6)}…${id.slice(-4)}`;
const cLink = (id) => `<a href="${EXPLORER}${id}" target="_blank" rel="noopener">${short(id)}</a>`;
const txLink = (h) => `<a href="${TX_EXPLORER}${h}" target="_blank" rel="noopener">${h.slice(0, 10)}…</a>`;

// per-attack on-chain reference shown on the card
function chainRef(which, id) {
  if (id === 1) {
    const h = which === "protected" ? ADDRESSES.seedTx.protected : ADDRESSES.seedTx.broken;
    return `<div class="chain">Replaying this real withdrawal: ${txLink(h)}</div>`;
  }
  return "";
}

function pendingCard(id, name) {
  return `
    <div class="card pending" id="card-${id}">
      <div class="card-top">
        <span class="idx">ATTACK 0${id}</span>
        <span class="cname">${name}</span>
        <span class="badge">waiting…</span>
      </div>
    </div>`;
}
function runningCard(id) {
  const el = $(`#card-${id}`);
  if (!el) return;
  el.classList.remove("pending");
  el.querySelector(".badge").innerHTML = `<span class="spinner"></span>`;
}
function fillCard(which, r) {
  const el = $(`#card-${r.id}`);
  if (!el) return;
  el.className = `card ${VCLASS[r.verdict]}`;
  el.innerHTML = `
    <div class="card-top">
      <span class="idx">ATTACK 0${r.id}</span>
      <span class="cname">${r.name}</span>
      <span class="badge">${r.verdict}</span>
    </div>
    <div class="card-body">
      <div class="why">${r.detail}</div>
      ${chainRef(which, r.id)}
      <div class="fix"><b>Fix:</b> ${r.fix}</div>
    </div>`;
}

const NAMES = { 1: "Use the same proof twice", 2: "Swap the receiver's address", 3: "Fake proof against unfinished setup" };

async function run(which) {
  const target = which === "protected" ? ADDRESSES.protectedApp : ADDRESSES.brokenApp;
  document.querySelectorAll(".target-btn").forEach((b) => (b.disabled = true));
  $("#run-status").innerHTML = `Attacking the <b>${which === "protected" ? "protected" : "broken"}</b> app &middot; ${cLink(target)} &middot; simulating on Stellar testnet…`;
  $("#steps").innerHTML = [1, 2, 3].map((id) => pendingCard(id, NAMES[id])).join("");
  try {
    await runAttacks(buildContext(which), {
      onStart: (id) => runningCard(id),
      onResult: (r) => fillCard(which, r),
    });
    $("#run-status").innerHTML = `Done &middot; ${which === "protected" ? "protected" : "broken"} app &middot; ${cLink(target)}`;
  } catch (e) {
    $("#run-status").innerHTML = `Couldn't reach Stellar testnet: ${e.message}. Please try again.`;
  } finally {
    document.querySelectorAll(".target-btn").forEach((b) => (b.disabled = false));
  }
}

$("#attack-broken").addEventListener("click", () => run("broken"));
$("#attack-protected").addEventListener("click", () => run("protected"));

// --- on-chain proof list
$("#chain-list").innerHTML = [
  ["Broken app", ADDRESSES.brokenApp, EXPLORER],
  ["Protected app", ADDRESSES.protectedApp, EXPLORER],
  ["Demo token (no value)", ADDRESSES.token, EXPLORER],
  ["Withdrawal replayed on the broken app", ADDRESSES.seedTx.broken, TX_EXPLORER],
  ["Withdrawal replayed on the protected app", ADDRESSES.seedTx.protected, TX_EXPLORER],
].map(([k, id, base]) => `
  <div class="chain-row">
    <span class="k">${k}</span>
    <code>${id}</code>
    <a class="go" href="${base}${id}" target="_blank" rel="noopener">Open on stellar.expert →</a>
  </div>`).join("");

// --- verification-key checker (generic, client-side)
function checkVk(raw) {
  let vk;
  try { vk = JSON.parse(raw); }
  catch { return { ok: false, title: "That isn't valid JSON", body: "Paste the full contents of your verification_key.json file." }; }
  const notes = [];
  const proto = (vk.protocol || "").toLowerCase();
  if (proto && proto !== "groth16")
    return { ok: false, title: `This looks like a ${vk.protocol} key`, body: "Heatshield checks Groth16 keys. The FoomCash mistake is specific to Groth16." };
  if (!vk.vk_gamma_2 || !vk.vk_delta_2 || !vk.IC)
    return { ok: false, title: "This doesn't look like a Groth16 verification key", body: "Expected fields like vk_gamma_2, vk_delta_2 and IC. Export it with: snarkjs zkey export verificationkey." };

  let flawed = false;
  try { flawed = setupUnfinished(vk); } catch { /* malformed points */ }
  if (flawed) {
    return {
      ok: false, danger: true,
      title: "Danger — the trusted setup looks unfinished",
      body: "gamma and delta are identical in this key. That's the FoomCash mistake: proofs can be forged with no real witness. Finish the Groth16 phase-2 contribution (snarkjs zkey contribute) so the two differ, then redeploy with the new key.",
    };
  }
  notes.push("gamma and delta differ — the key is not vulnerable to the FoomCash forgery.");
  if (vk.curve) notes.push(`Curve: ${vk.curve}.`);
  if (Array.isArray(vk.IC)) notes.push(`Public inputs (from IC): ${vk.IC.length - 1}.`);
  return {
    ok: true,
    title: "No sign of the FoomCash mistake",
    body: notes.join(" ") + " This checks attack 3 only — it is not a full audit, and Heatshield never certifies that an app is safe.",
  };
}
function renderVk(res) {
  const box = $("#vk-result");
  const cls = res.danger ? "got-through" : res.ok ? "blocked" : "couldnt-tell";
  box.className = "card " + cls + " show";
  box.innerHTML = `
    <div class="card-top"><span class="cname">${res.title}</span></div>
    <div class="card-body"><div class="why">${res.body}</div></div>`;
}
$("#vk-check").addEventListener("click", () => renderVk(checkVk($("#vk-input").value)));
$("#vk-sample").addEventListener("click", () => {
  $("#vk-input").value = JSON.stringify(flawedSampleVk, null, 1);
  renderVk(checkVk($("#vk-input").value));
});
