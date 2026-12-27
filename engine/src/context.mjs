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

const PASSPHRASE = {
  testnet: "Test SDF Network ; September 2015",
  public: "Public Global Stellar Network ; September 2015",
  mainnet: "Public Global Stellar Network ; September 2015",
};

// Build a context from a user config file, so you can run the three attacks
// against your OWN deployed contract — as long as it is shaped like the demos:
// a `withdraw(proof, nullifier_hash, recipient_input, recipient)` entry point with a Groth16
// proof on BN254. Simulation only, nothing is ever submitted. File paths in the
// config are resolved relative to the config file. See demo/custom-example.json.
export function buildContextFromConfig(configPath) {
  const cfgFull = path.resolve(process.cwd(), configPath);
  if (!fs.existsSync(cfgFull))
    throw new Error(`Heatshield: config file not found: ${cfgFull}`);
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(cfgFull, "utf8")); }
  catch (e) { throw new Error(`Heatshield: ${configPath} is not valid JSON (${e.message}).`); }

  const base = path.dirname(cfgFull);
  const need = (k) => {
    const v = cfg[k];
    if (v === undefined || v === null || v === "")
      throw new Error(`Heatshield: config is missing "${k}". See demo/custom-example.json for the full shape.`);
    return v;
  };
  const file = (rel, label) => {
    const full = path.isAbsolute(rel) ? rel : path.join(base, rel);
    if (!fs.existsSync(full))
      throw new Error(`Heatshield: ${label} file not found: ${full} (from config value "${rel}").`);
    try { return JSON.parse(fs.readFileSync(full, "utf8")); }
    catch (e) { throw new Error(`Heatshield: ${label} file ${full} is not valid JSON (${e.message}).`); }
  };
  const proof = (k) => {
    const spec = need(k);
    if (typeof spec !== "object" || !spec.sor || !spec.public)
      throw new Error(`Heatshield: config "${k}" needs both a "sor" and a "public" file path.`);
    return { sor: file(spec.sor, `${k}.sor`), public: file(spec.public, `${k}.public`) };
  };

  const net = {};
  if (cfg.rpc) net.rpcUrl = cfg.rpc;
  if (cfg.network) {
    const n = String(cfg.network).toLowerCase();
    net.networkPassphrase = PASSPHRASE[n] || cfg.network; // else treat as a literal passphrase
  }

  const ctx = {
    target: need("app"),
    attacker: need("source"),
    honestRecipient: need("recipientHonest"),
    thiefRecipient: need("recipientAttacker"),
    vk: file(need("vk"), "vk"),
    replayProof: proof("replayProof"),
    swapProof: proof("swapProof"),
    net,
  };
  if (cfg.forgedProof) ctx.forgedProof = proof("forgedProof");
  return ctx;
}
