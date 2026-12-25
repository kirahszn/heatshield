import fs from "fs";
import path from "path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const read = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel)));
export function loadAddrs() { return read("demo/addresses.json"); }
const load = (n) => ({ sor: read(`demo/proofs/${n}.sor.json`), public: read(`demo/proofs/${n}.public.json`) });
// which: "broken" | "protected"
export function buildContext(which) {
  const A = loadAddrs();
  const broken = which !== "protected";
  const keyset = broken ? "unf" : "fin";
  return {
    attacker: A.thief, target: broken ? A.brokenApp : A.protectedApp,
    honestRecipient: A.deployer, thiefRecipient: A.thief,
    vk: read(`demo/proofs/${broken ? "unfinished" : "finished"}.vk.json`),
    replayProof: load(`${keyset}_A`), swapProof: load(`${keyset}_B`), forgedProof: load("forged"),
  };
}
