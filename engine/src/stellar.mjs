import { rpc, TransactionBuilder, Networks, Contract } from "@stellar/stellar-sdk";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK = Networks.TESTNET;
export const server = new rpc.Server(RPC_URL);

// Build + simulate a contract call. Never submits. Returns a normalised result:
//   { ok, retval?, errorCode?, errorRaw? }
export async function simulate(sourceG, contractId, func, scvalArgs) {
  const acct = await server.getAccount(sourceG);
  const tx = new TransactionBuilder(acct, { fee: "10000000", networkPassphrase: NETWORK })
    .addOperation(new Contract(contractId).call(func, ...scvalArgs))
    .setTimeout(60).build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    const m = sim.error.match(/Error\(Contract, #(\d+)\)/);
    return { ok: false, errorCode: m ? Number(m[1]) : null, errorRaw: sim.error.split("\n")[0] };
  }
  const { scValToNative } = await import("@stellar/stellar-sdk");
  let retval = null;
  try { retval = sim.result?.retval ? scValToNative(sim.result.retval) : null; } catch {}
  return { ok: true, retval };
}
