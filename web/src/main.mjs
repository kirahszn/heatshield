import { runAttacks, VERDICT } from "../../engine/src/engine.mjs";
import { buildContext, ADDRESSES } from "./browser-context.mjs";

const $ = (sel) => document.querySelector(sel);
const EXPLORER = ADDRESSES.explorer;

const VERDICT_CLASS = {
  [VERDICT.GOT_THROUGH]: "got-through",
  [VERDICT.BLOCKED]: "blocked",
  [VERDICT.COULDNT_TELL]: "couldnt-tell",
};

function contractLink(id) {
  return `<a href="${EXPLORER}${id}" target="_blank" rel="noopener">${id.slice(0, 6)}…${id.slice(-4)}</a>`;
}

function skeletonCards() {
  return [1, 2, 3].map((id) => `
    <div class="card running" id="card-${id}">
      <div class="card-head"><span class="badge">running…</span><span class="num">Attack ${id}</span></div>
      <div class="card-name">simulating on Stellar testnet…</div>
    </div>`).join("");
}

function renderCard(r) {
  const cls = VERDICT_CLASS[r.verdict] || "couldnt-tell";
  return `
    <div class="card ${cls}">
      <div class="card-head">
        <span class="badge">${r.verdict}</span>
        <span class="num">Attack ${r.id}</span>
      </div>
      <div class="card-name">${r.name}</div>
      <div class="card-detail">${r.detail}</div>
      <div class="card-fix"><strong>Fix:</strong> ${r.fix}</div>
    </div>`;
}

async function run(which, btn) {
  const target = which === "protected" ? ADDRESSES.protectedApp : ADDRESSES.brokenApp;
  document.querySelectorAll(".run-btn").forEach((b) => (b.disabled = true));
  $("#results-title").innerHTML =
    `${which === "protected" ? "Protected" : "Broken"} app &middot; ${contractLink(target)}`;
  $("#results").innerHTML = skeletonCards();
  try {
    const results = await runAttacks(buildContext(which));
    $("#results").innerHTML = results.map(renderCard).join("");
  } catch (e) {
    $("#results").innerHTML =
      `<div class="card couldnt-tell"><div class="card-detail">Something went wrong talking to Stellar testnet: ${e.message}. Please try again.</div></div>`;
  } finally {
    document.querySelectorAll(".run-btn").forEach((b) => (b.disabled = false));
  }
}

$("#attack-broken").addEventListener("click", (e) => run("broken", e.target));
$("#attack-protected").addEventListener("click", (e) => run("protected", e.target));

// fill in the footer links
$("#link-broken").href = EXPLORER + ADDRESSES.brokenApp;
$("#link-protected").href = EXPLORER + ADDRESSES.protectedApp;
$("#link-token").href = EXPLORER + ADDRESSES.token;
