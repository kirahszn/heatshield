import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Resolve the package root from this file's location, cross-platform.
// NOTE: use fileURLToPath, NOT `new URL(import.meta.url).pathname`. On Windows
// the latter yields a leading-slash path like /C:/… that then gets joined onto
// the drive letter, producing a broken "C:\C:\…\addresses.json".
const HERE = path.dirname(fileURLToPath(import.meta.url));   // …/engine/src
const ROOT = path.resolve(HERE, "..", "..");                 // package root

function read(rel) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    throw new Error(
      `Heatshield: could not find ${rel} at ${full}.\n` +
      `Run the commands from the project folder (the one containing package.json), ` +
      `e.g. "cd heatshield" then "npm run attack:broken".`
    );
  }
  return JSON.parse(fs.readFileSync(full, "utf8"));
}

export function loadAddrs() { return read(path.join("demo", "addresses.json")); }

const load = (n) => ({
  sor: read(path.join("demo", "proofs", `${n}.sor.json`)),
  public: read(path.join("demo", "proofs", `${n}.public.json`)),
});

// which: "broken" | "protected"
export function buildContext(which) {
  const A = loadAddrs();
  const broken = which !== "protected";
  const keyset = broken ? "unf" : "fin";
  return {
    attacker: A.thief, target: broken ? A.brokenApp : A.protectedApp,
    honestRecipient: A.deployer, thiefRecipient: A.thief,
    vk: read(path.join("demo", "proofs", `${broken ? "unfinished" : "finished"}.vk.json`)),
    replayProof: load(`${keyset}_A`), swapProof: load(`${keyset}_B`), forgedProof: load("forged"),
  };
}
