// CLI: node engine/run.mjs <broken|protected> [--json]   (simulation only)
import { runAttacks } from "./src/engine.mjs";
import { buildContext } from "./src/context.mjs";
const which = (process.argv[2]||"broken").toLowerCase();
const ctx = buildContext(which);
const results = await runAttacks(ctx);
if (process.argv.includes("--json")) console.log(JSON.stringify({ which, target: ctx.target, results }, null, 2));
else {
  console.log(`\nHeatshield — ${which==="protected"?"PROTECTED":"BROKEN"} app  (${ctx.target})`);
  console.log("Stellar testnet · simulation only · checks three attacks, does NOT certify safety\n");
  for (const r of results)
    console.log(`  [${r.verdict}]  Attack ${r.id}: ${r.name}\n     ${r.detail}\n     Fix: ${r.fix}\n`);
}
