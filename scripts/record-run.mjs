// Runs the three Heatshield thefts against BOTH demo apps, once, as a
// read-only Stellar testnet simulation, and prints one JSON record to stdout.
// Used by the scheduled GitHub Actions job (.github/workflows/record.yml).
// Nothing is ever submitted and no secret key is used.
import { runAttacks } from "../engine/src/engine.mjs";
import { buildContext } from "../engine/src/context.mjs";

const entry = {
  t: new Date().toISOString(),
  run: process.env.GITHUB_RUN_ID || "",
  url: process.env.RUN_URL || "",
};

try {
  for (const which of ["broken", "protected"]) {
    const results = await runAttacks(buildContext(which));
    entry[which] = results.map((r) => r.verdict); // "Got through" | "Blocked" | "Couldn't tell"
  }
} catch (e) {
  // Record the failure honestly instead of dropping the run.
  entry.error = String((e && e.message) || e).slice(0, 200);
}

process.stdout.write(JSON.stringify(entry));
