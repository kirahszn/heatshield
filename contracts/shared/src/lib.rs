#![no_std]
//! Shared pieces for the Heatshield demo apps: the data types, the error codes,
//! and a single Groth16-on-BN254 verifier. Both the vulnerable and the secure
//! app use the *same* verifier, so the only differences between them are the
//! application-level checks each one chooses to perform.
use soroban_sdk::{
    contracterror, contracttype,
    crypto::bn254::{Bn254Fr, Bn254G1Affine, Bn254G2Affine},
    vec, BytesN, Env, Vec, U256,
};

#[contracterror]
#[derive(Clone, Copy, Debug, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// The zero-knowledge proof did not pass the pairing check.
    InvalidProof = 1,
    /// This nullifier was already used — a replay was blocked.
    AlreadySpent = 2,
    /// The recipient does not match the one committed in the proof.
    RecipientMismatch = 3,
    /// A public input was not a valid field element (>= the curve order).
    InputTooLarge = 4,
}

/// A Groth16 verification key, in the byte layout the Soroban BN254 host wants.
#[contracttype]
#[derive(Clone)]
pub struct VerificationKey {
    pub alpha: BytesN<64>,
    pub beta: BytesN<128>,
    pub gamma: BytesN<128>,
    pub delta: BytesN<128>,
    pub ic: Vec<BytesN<64>>,
}

#[contracttype]
#[derive(Clone)]
pub struct Proof {
    pub a: BytesN<64>,
    pub b: BytesN<128>,
    pub c: BytesN<64>,
}

/// The BN254 scalar field order `r`. Public inputs must be below it.
pub fn field_modulus(env: &Env) -> U256 {
    let r = soroban_sdk::bytesn!(
        env,
        0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001
    );
    U256::from_be_bytes(env, &r.into())
}

/// Returns true if every public input is a valid field element (< r).
pub fn inputs_in_field(env: &Env, inputs: &Vec<U256>) -> bool {
    let r = field_modulus(env);
    for i in inputs.iter() {
        if i >= r {
            return false;
        }
    }
    true
}

/// Standard Groth16 check:
/// e(-A, B) · e(alpha, beta) · e(vk_x, gamma) · e(C, delta) == 1,
/// with vk_x = IC[0] + Σ inputs[i] · IC[i+1].
pub fn verify(env: &Env, vk: &VerificationKey, proof: &Proof, inputs: Vec<U256>) -> bool {
    if vk.ic.len() != inputs.len() + 1 {
        return false;
    }
    let bn = env.crypto().bn254();
    let g1 = |b: &BytesN<64>| Bn254G1Affine::from_bytes(b.clone());
    let g2 = |b: &BytesN<128>| Bn254G2Affine::from_bytes(b.clone());

    let mut vk_x = g1(&vk.ic.get_unchecked(0));
    for i in 0..inputs.len() {
        let term = bn.g1_mul(
            &g1(&vk.ic.get_unchecked(i + 1)),
            &Bn254Fr::from_u256(inputs.get_unchecked(i)),
        );
        vk_x = bn.g1_add(&vk_x, &term);
    }

    bn.pairing_check(
        vec![env, -g1(&proof.a), g1(&vk.alpha), vk_x, g1(&proof.c)],
        vec![env, g2(&proof.b), g2(&vk.beta), g2(&vk.gamma), g2(&vk.delta)],
    )
}
