// Submits one legitimate withdrawal to each demo app, so attack 1 (resend) has
// a real "transaction that already went through" to replay. This is normal use,
// not an attack. Needs the local hs-deployer key (never committed).
import fs from "fs";
import { execSync } from "child_process";
import { server, NETWORK } from "../engine/src/stellar.mjs";
import { proofScVal, u256, addr } from "../engine/src/encoding.mjs";
import { Contract, TransactionBuilder, Keypair } from "@stellar/stellar-sdk";

const A = Object.fromEntries(fs.readFileSync(".secrets/apps.env","utf8").trim().split("\n").map(l=>l.split("=")));
const kp = Keypair.fromSecret(execSync("stellar keys secret hs-deployer").toString().trim());
const args = (n) => { const p=JSON.parse(fs.readFileSync(`build/${n}.sor.json`)), pub=JSON.parse(fs.readFileSync(`build/${n}.public.json`));
  return [proofScVal(p), u256(pub[1]), u256(pub[2]), addr(A.DEPLOYER)]; };

for (const [label, app, proof] of [["protected", A.SAFE, "fin_A"], ["broken", A.VULN, "unf_A"]]) {
  const acct = await server.getAccount(A.DEPLOYER);
  const tx = new TransactionBuilder(acct, { fee:"10000000", networkPassphrase:NETWORK })
    .addOperation(new Contract(app).call("withdraw", ...args(proof))).setTimeout(60).build();
  const prepared = await server.prepareTransaction(tx); prepared.sign(kp);
  const sent = await server.sendTransaction(prepared);
  let gr; for (let i=0;i<15;i++){ await new Promise(r=>setTimeout(r,2000)); gr=await server.getTransaction(sent.hash); if (gr.status!=="NOT_FOUND") break; }
  console.log(`${label}: seeded withdrawal -> ${gr.status}  tx=${sent.hash}`);
}
