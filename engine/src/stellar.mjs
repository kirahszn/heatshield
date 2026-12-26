import { rpc, TransactionBuilder, Networks, Contract, scValToNative } from "@stellar/stellar-sdk";
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK = Networks.TESTNET;
export const server = new rpc.Server(RPC_URL);

// Cache one server per RPC URL so a custom run can target a different endpoint.
const servers = new Map([[RPC_URL, server]]);
const serverFor = (url) => {
  if (!url || url === RPC_URL) return server;
  if (!servers.has(url)) servers.set(url, new rpc.Server(url));
  return servers.get(url);
};

// Build + simulate a contract call. Never submits. Returns a normalised result:
//   { ok, retval?, errorCode?, errorRaw? }
// `net` is optional: { rpcUrl, networkPassphrase }. It defaults to testnet, so
// the built-in demos are unaffected; a "custom" run passes its own network.
export async function simulate(sourceG, contractId, func, scvalArgs, net = {}) {
  const srv = serverFor(net.rpcUrl);
  const passphrase = net.networkPassphrase || NETWORK;
  const acct = await srv.getAccount(sourceG);
  const tx = new TransactionBuilder(acct, { fee: "10000000", networkPassphrase: passphrase })
    .addOperation(new Contract(contractId).call(func, ...scvalArgs))
    .setTimeout(60).build();
  const sim = await srv.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim)) {
    const m = sim.error.match(/Error\(Contract, #(\d+)\)/);
    return { ok: false, errorCode: m ? Number(m[1]) : null, errorRaw: sim.error.split("\n")[0] };
  }
  let retval = null;
  try { retval = sim.result?.retval ? scValToNative(sim.result.retval) : null; } catch {}
  return { ok: true, retval };
}
