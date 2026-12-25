import { Buffer } from "buffer";
// Convert snarkjs vk/proof JSON into the byte layout Stellar's BN254 host wants,
// and into Soroban ScVals.
import { xdr, nativeToScVal, Address } from "@stellar/stellar-sdk";

const be32 = (d) => Buffer.from(BigInt(d).toString(16).padStart(64, "0"), "hex");
// G1 = be(X)||be(Y). G2 = be(Xc1)||be(Xc0)||be(Yc1)||be(Yc0) (imaginary coord first).
export const g1Hex = (p) => Buffer.concat([be32(p[0]), be32(p[1])]).toString("hex");
export const g2Hex = (p) =>
  Buffer.concat([be32(p[0][1]), be32(p[0][0]), be32(p[1][1]), be32(p[1][0])]).toString("hex");

export const vkToBytes = (vk) => ({
  alpha: g1Hex(vk.vk_alpha_1), beta: g2Hex(vk.vk_beta_2),
  gamma: g2Hex(vk.vk_gamma_2), delta: g2Hex(vk.vk_delta_2),
  ic: vk.IC.map(g1Hex),
});
export const proofToBytes = (p) => ({ a: g1Hex(p.pi_a), b: g2Hex(p.pi_b), c: g1Hex(p.pi_c) });

const bytesVal = (h) => xdr.ScVal.scvBytes(Buffer.from(h, "hex"));
export const proofScVal = (p) =>
  xdr.ScVal.scvMap(["a", "b", "c"].map((k) =>
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(k), val: bytesVal(p[k]) })));
export const u256 = (dec) => nativeToScVal(BigInt(dec), { type: "u256" });
export const addr = (g) => new Address(g).toScVal();

// Does this verification key show the skipped-setup flaw (gamma == delta)?
export const setupUnfinished = (vk) => g2Hex(vk.vk_gamma_2) === g2Hex(vk.vk_delta_2);
