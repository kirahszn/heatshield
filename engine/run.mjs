// CLI (simulation only — nothing is ever submitted):
//   node engine/run.mjs broken|protected [--json]   run against a bundled demo
//   node engine/run.mjs custom <config.json> [--json] run against your own contract
//
// "custom" runs the three attacks against a contract you point it at, for an app
// shaped like the demos (a withdraw(proof, nullifier, root, recipient) entry
// point, Groth16 on BN254). See demo/custom-example.json for the config shape.
import { runAttacks } from "./src/engine.mjs";
import { buildContext, buildContextFromConfig } from "./src/context.mjs";

const mode = (process.argv[2] || "broken").toLowerCase();
const json = process.argv.includes("--json");

function fail(msg, code = 1) { console.error(msg); process.exit(code); }

let ctx, heading, network;
if (mode === "custom") {
  const configPath = process.argv[3];
  if (!configPath || configPath.startsWith("--"))
    fail('Usage: node engine/run.mjs custom <config.json>\n' +
         'Runs the three attacks against your own contract. See demo/custom-example.json.', 2);
  try { ctx = buildContextFromConfig(configPath); }
  catch (e) { fail(e.message); }
  heading = `custom contract  (${ctx.target})`;
  network = ctx.net?.networkPassphrase ? "your configured network" : "Stellar testnet";
} else if (mode === "broken" || mode === "protected") {
  ctx = buildContext(mode);
  heading = `${mode === "protected" ? "PROTECTED" : "BROKEN"} app  (${ctx.target})`;
  network = "Stellar testnet";
} else {
  fail(`Heatshield: unknown target "${mode}".\n` +
       'Use one of: broken | protected | custom <config.json>', 2);
}

let results;
try { results = await runAttacks(ctx); }
catch (e) { fail(`Heatshield: the run could not complete — ${e.message}`); }

if (json) {
  console.log(JSON.stringify({ mode, target: ctx.target, results }, null, 2));
} else {
  console.log(`\nHeatshield — ${heading}`);
  console.log(`${network} · simulation only · checks three attacks, does NOT certify safety\n`);
  for (const r of results) {
    // Only an attack that got through needs a fix; a blocked app already did it.
    const fix = r.verdict === "Got through" ? `\n     Fix: ${r.fix}` : "";
    console.log(`  [${r.verdict}]  Attack ${r.id}: ${r.name}\n     ${r.detail}${fix}\n`);
  }
}
