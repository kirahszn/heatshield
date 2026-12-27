import { runAttacks, VERDICT } from "../../engine/src/engine.mjs";
import { setupUnfinished } from "../../engine/src/encoding.mjs";
import { buildContext, buildContextFromInputs, exampleInputs, ADDRESSES } from "./browser-context.mjs";
import finishedVk from "../../demo/proofs/finished.vk.json";
import unfinishedVk from "../../demo/proofs/unfinished.vk.json";

const $ = (s) => document.querySelector(s);
const EXPLORER = ADDRESSES.explorer;            // Stellar Lab …/contract/
const TX_EXPLORER = ADDRESSES.txExplorer;       // Horizon …/transactions/ (raw JSON)
const short = (id) => `${id.slice(0, 6)}…${id.slice(-4)}`;

// Plain-language version of each theft, shown in the report.
const THEFT = {
  1: { title: "Use a proof twice",       line: "Take a withdrawal that already paid out and send it again." },
  2: { title: "Send the money elsewhere", line: "Take a valid withdrawal and point the payout at the attacker." },
  3: { title: "Forge a proof from nothing", line: "Invent a proof with no real secret and try to withdraw with it." },
};
const ORDINAL = { 1: "First attack", 2: "Second attack", 3: "Third attack" };

const STAMP = {
  [VERDICT.GOT_THROUGH]: { cls: "paid",    text: "Paid out" },
  [VERDICT.BLOCKED]:     { cls: "refused", text: "Refused" },
  [VERDICT.COULDNT_TELL]:{ cls: "unclear", text: "No clear result" },
};
// Plain, jargon-free result sentence per theft and verdict. The technical
// detail and fix live behind a "for developers" toggle.
const PLAIN = {
  1: {
    [VERDICT.GOT_THROUGH]: "The app paid out a withdrawal it had already paid once.",
    [VERDICT.BLOCKED]:     "The app saw the repeat and refused.",
    [VERDICT.COULDNT_TELL]:"The repeat did not give a clear answer.",
  },
  2: {
    [VERDICT.GOT_THROUGH]: "The app let an attacker collect someone else's withdrawal.",
    [VERDICT.BLOCKED]:     "The app checked who the money was for and refused.",
    [VERDICT.COULDNT_TELL]:"The redirect did not give a clear answer.",
  },
  3: {
    [VERDICT.GOT_THROUGH]: "The app accepted a made-up proof, because it had skipped a setup step.",
    [VERDICT.BLOCKED]:     "The app had finished its setup, so the made-up proof was rejected.",
    [VERDICT.COULDNT_TELL]:"The made-up proof did not give a clear answer.",
  },
};

// --- the pot of demo tokens
const coins = [...document.querySelectorAll("#pot .coin")];
const bag = $("#bag");
let taken = 0;

function resetScene() {
  taken = 0;
  bag.innerHTML = "";
  coins.forEach((c) => c.classList.remove("gone"));
  $("#pot-count").textContent = "3 demo payouts";
  $("#bag-count").textContent = "nothing yet";
}
function steal(slot) {
  const c = coins[slot];
  if (!c || c.classList.contains("gone")) return;
  c.classList.add("gone");
  const moved = document.createElement("span");
  moved.className = "coin";
  bag.appendChild(moved);
  taken += 1;
  const left = 3 - taken;
  $("#pot-count").textContent = left === 0 ? "empty" : `${left} demo payout${left === 1 ? "" : "s"} left`;
  $("#bag-count").textContent = `${taken} payout${taken === 1 ? "" : "s"}`;
}

// --- the report (ledger)
function pendingRow(id) {
  const t = THEFT[id];
  return `<li class="pending" id="row-${id}">
    <div class="row-title"><span class="n">${ORDINAL[id]}</span>${t.title}</div>
    <span class="stamp unclear">not run yet</span>
    <div class="row-plain">${t.line}</div>
  </li>`;
}
function renderPending() {
  $("#ledger").innerHTML = [1, 2, 3].map(pendingRow).join("");
}
function fillRow(r) {
  const li = $(`#row-${r.id}`);
  if (!li) return;
  const s = STAMP[r.verdict];
  li.classList.remove("pending");
  const dev = `
    <details class="dev">
      <summary>For developers</summary>
      <p>${r.detail}</p>
      ${r.verdict === VERDICT.GOT_THROUGH ? `<p><b>Fix.</b> ${r.fix}</p>` : ""}
    </details>`;
  li.innerHTML = `
    <div class="row-title"><span class="n">${ORDINAL[r.id]}</span>${THEFT[r.id].title}</div>
    <span class="stamp ${s.cls}">${s.text}</span>
    <div class="row-plain">${PLAIN[r.id][r.verdict]}</div>
    ${dev}`;
}

function summarise(results) {
  const paid = results.filter((r) => r.verdict === VERDICT.GOT_THROUGH).length;
  const blocked = results.filter((r) => r.verdict === VERDICT.BLOCKED).length;
  const unclear = 3 - paid - blocked;
  if (paid === 3) return "All three attacks worked. The app was emptied.";
  if (blocked === 3) return "All three attacks were blocked. The pot is untouched.";
  const parts = [];
  parts.push(`${paid} of 3 attacks worked`);
  if (blocked) parts.push(`${blocked} blocked`);
  if (unclear) parts.push(`${unclear} with no clear result`);
  return parts.join(", ") + ".";
}

async function run(which) {
  const broken = which !== "protected";
  resetScene();
  document.querySelectorAll(".btn[id^=run-]").forEach((b) => (b.disabled = true));
  $("#run-state").textContent = `Running three attacks on the ${broken ? "broken" : "protected"} app, simulated on Stellar testnet…`;
  renderPending();
  try {
    const results = await runAttacks(buildContext(which), {
      onStart: () => {},
      onResult: (r) => {
        fillRow(r);
        if (r.verdict === VERDICT.GOT_THROUGH) steal(r.id - 1);
      },
    });
    $("#run-state").textContent = summarise(results);
  } catch (e) {
    $("#run-state").textContent = `Couldn't reach Stellar testnet: ${e.message}. Please try again.`;
  } finally {
    document.querySelectorAll(".btn[id^=run-]").forEach((b) => (b.disabled = false));
  }
}

$("#run-broken").addEventListener("click", () => run("broken"));
$("#run-protected").addEventListener("click", () => run("protected"));
renderPending();   // show the three thefts before any run

// --- on-chain list
$("#chain-list").innerHTML = [
  ["Broken app", ADDRESSES.brokenApp, EXPLORER],
  ["Protected app", ADDRESSES.protectedApp, EXPLORER],
  ["Test XLM (native asset)", ADDRESSES.token, EXPLORER],
  ["A real withdrawal the broken app replayed (raw record)", ADDRESSES.seedTx.broken, TX_EXPLORER],
  ["A real withdrawal the protected app replayed (raw record)", ADDRESSES.seedTx.protected, TX_EXPLORER],
].map(([k, id, base]) => `<li>
    <span class="lbl">${k}</span>
    <a href="${base}${id}" target="_blank" rel="noopener">${short(id)}</a>
  </li>`).join("");

// --- verification-key checker (client-side, covers the third theft)
function checkVk(raw) {
  let vk;
  try { vk = JSON.parse(raw); }
  catch { return { ok: false, title: "That isn't valid JSON", body: "Paste the full contents of your verification_key.json file." }; }
  const proto = (vk.protocol || "").toLowerCase();
  if (proto && proto !== "groth16")
    return { ok: false, title: `This looks like a ${vk.protocol} key`, body: "Heatshield checks Groth16 keys. The FoomCash mistake is specific to Groth16." };
  if (!vk.vk_gamma_2 || !vk.vk_delta_2 || !vk.IC)
    return { ok: false, title: "This doesn't look like a Groth16 verification key", body: "Expected fields like vk_gamma_2, vk_delta_2 and IC. Export it with snarkjs zkey export verificationkey." };
  let flawed = false;
  try { flawed = setupUnfinished(vk); } catch { /* malformed points */ }
  if (flawed)
    return { ok: false, danger: true, title: "Danger: the setup looks unfinished",
      body: "gamma and delta are identical in this key. That is the FoomCash mistake, so proofs can be forged with no real witness. Finish the Groth16 phase 2 contribution so the two differ, then redeploy with the new key." };
  const notes = ["gamma and delta differ, so the key is not open to the FoomCash forgery."];
  if (vk.curve) notes.push(`Curve: ${vk.curve}.`);
  if (Array.isArray(vk.IC)) notes.push(`Public inputs: ${vk.IC.length - 1}.`);
  return { ok: true, title: "No sign of the FoomCash mistake", body: notes.join(" ") + " This checks the third attack only." };
}
function renderVk(res) {
  const box = $("#vk-result");
  box.className = "vk-result " + (res.danger ? "bad" : res.ok ? "good" : "bad");
  box.innerHTML = `<div class="v-title">${res.title}</div><p>${res.body}</p>`;
}
$("#vk-check").addEventListener("click", () => renderVk(checkVk($("#vk-input").value)));

// Example keys so anyone can try the check without a key of their own.
function loadExample(vk) {
  $("#vk-input").value = JSON.stringify(vk, null, 2);
  renderVk(checkVk($("#vk-input").value));
}
$("#vk-eg-good").addEventListener("click", () => loadExample(finishedVk));
$("#vk-eg-bad").addEventListener("click", () => loadExample(unfinishedVk));

// --- run all three attacks on the developer's own contract (read-only sim)
const ownInputs = () => ({
  app: $("#own-app").value, honest: $("#own-honest").value, attacker: $("#own-attacker").value,
  vk: $("#own-vk").value,
  rpSor: $("#own-rp-sor").value, rpPub: $("#own-rp-pub").value,
  spSor: $("#own-sp-sor").value, spPub: $("#own-sp-pub").value,
});
function ownState(msg, err) {
  const s = $("#own-state");
  s.className = "own-state" + (err ? " own-err" : "");
  s.textContent = msg;
}
$("#own-eg").addEventListener("click", () => {
  const e = exampleInputs();
  $("#own-app").value = e.app; $("#own-honest").value = e.honest; $("#own-attacker").value = e.attacker;
  $("#own-vk").value = e.vk;
  $("#own-rp-sor").value = e.rpSor; $("#own-rp-pub").value = e.rpPub;
  $("#own-sp-sor").value = e.spSor; $("#own-sp-pub").value = e.spPub;
  $("#own-ledger").innerHTML = "";
  ownState("Filled in with our broken demo app. Press Run the three attacks.");
});
function ownPending() {
  $("#own-ledger").innerHTML = [1, 2, 3].map((id) => `<li class="pending" id="own-row-${id}">
    <div class="row-title"><span class="n">${ORDINAL[id]}</span>${THEFT[id].title}</div>
    <span class="stamp unclear">not run yet</span>
    <div class="row-plain">${THEFT[id].line}</div>
  </li>`).join("");
}
function ownFill(r) {
  const li = $(`#own-row-${r.id}`);
  if (!li) return;
  const s = STAMP[r.verdict];
  li.classList.remove("pending");
  const dev = `
    <details class="dev">
      <summary>For developers</summary>
      <p>${r.detail}</p>
      ${r.verdict === VERDICT.GOT_THROUGH ? `<p><b>Fix.</b> ${r.fix}</p>` : ""}
    </details>`;
  li.innerHTML = `
    <div class="row-title"><span class="n">${ORDINAL[r.id]}</span>${THEFT[r.id].title}</div>
    <span class="stamp ${s.cls}">${s.text}</span>
    <div class="row-plain">${PLAIN[r.id][r.verdict]}</div>${dev}`;
}
function ownSummarise(results) {
  const paid = results.filter((r) => r.verdict === VERDICT.GOT_THROUGH).length;
  const blocked = results.filter((r) => r.verdict === VERDICT.BLOCKED).length;
  if (paid === 3) return "All three attacks got through in the simulation.";
  if (blocked === 3) return "All three attacks were blocked in the simulation.";
  const parts = [`${paid} of 3 attacks got through`];
  if (blocked) parts.push(`${blocked} blocked`);
  const unclear = 3 - paid - blocked;
  if (unclear) parts.push(`${unclear} with no clear result`);
  return parts.join(", ") + ".";
}
$("#own-run").addEventListener("click", async () => {
  let ctx;
  try { ctx = buildContextFromInputs(ownInputs()); }
  catch (e) {
    const fold = $("#own-enter"); if (fold) fold.open = true;  // show the fields they need to fill
    ownState(e.message, true);
    return;
  }
  $("#own-run").disabled = true;
  ownState("Running the three attacks on your contract, simulated on Stellar testnet…");
  ownPending();
  try {
    const results = await runAttacks(ctx, { onResult: ownFill });
    ownState(ownSummarise(results));
  } catch (e) {
    ownState(`Couldn't run against that contract: ${e.message}. Check the address and that the account exists on testnet.`, true);
  } finally {
    $("#own-run").disabled = false;
  }
});

// --- the automatic record (reads the real data from the "record" branch)
const RECORD_URL = "https://raw.githubusercontent.com/kirahszn/heatshield/record/record.json";
const paidOf = (arr) => (Array.isArray(arr) ? arr.filter((v) => v === VERDICT.GOT_THROUGH).length : null);
const fmtTime = (iso) => {
  const d = new Date(iso);
  if (isNaN(d)) return iso || "";
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" }) + " UTC";
};
function recRow(e) {
  const when = `<span class="rec-time">${fmtTime(e.t)}</span>`;
  const link = e.url ? `<a href="${e.url}" target="_blank" rel="noopener">job log</a>` : "";
  if (e.error) return `<li>${when}<span class="rec-out rec-fail">Run failed</span>${link}</li>`;
  const bp = paidOf(e.broken), pp = paidOf(e.protected);
  const out = `broken app paid out ${bp ?? "?"}/3 &middot; protected app paid out ${pp ?? "?"}/3`;
  return `<li>${when}<span class="rec-out">${out}</span>${link}</li>`;
}
async function loadRecord() {
  const list = $("#record-list");
  if (!list) return;
  try {
    const res = await fetch(RECORD_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const arr = await res.json();
    if (!Array.isArray(arr) || arr.length === 0) {
      list.innerHTML = `<li class="record-note">First run pending. The next scheduled run will appear here.</li>`;
      return;
    }
    list.innerHTML = arr.slice().reverse().map(recRow).join("");
  } catch {
    list.innerHTML = `<li class="record-note">Could not load the record right now. <a href="https://github.com/kirahszn/heatshield/actions" target="_blank" rel="noopener">See the runs on GitHub</a>.</li>`;
  }
}
loadRecord();

// Nav links (and the "See both apps on Stellar" link under the demo buttons):
// if a link points at a collapsed fold, open it before the jump lands.
document.querySelectorAll('.nav-link[href^="#"], .chain-link[href^="#"]').forEach((a) => {
  a.addEventListener("click", () => {
    const el = document.querySelector(a.getAttribute("href"));
    if (el && el.tagName === "DETAILS") el.open = true;
  });
});
