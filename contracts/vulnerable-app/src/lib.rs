#![no_std]
//! DEMO APP — BROKEN ON PURPOSE. Do not put real value in this contract.
//!
//! A minimal "shielded withdrawal" app with three realistic mistakes:
//!   1. It never records spent nullifiers, so one proof can be used again.
//!   2. It never binds the recipient, so anyone can redirect a valid proof.
//!   3. It is meant to be deployed with a verification key whose trusted setup
//!      was left unfinished (gamma == delta), so proofs can be forged.
//! Heatshield attacks exactly these three mistakes.
use heatshield_shared::{verify, Error, Proof, VerificationKey};
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env, U256};

#[contracttype]
pub struct Config {
    pub token: Address,
    pub amount: i128,
    pub root: U256,
    pub vk: VerificationKey,
}

#[contracttype]
pub enum Key {
    Config,
}

#[contract]
pub struct VulnerableApp;

#[contractimpl]
impl VulnerableApp {
    pub fn __constructor(env: Env, config: Config) {
        env.storage().instance().set(&Key::Config, &config);
    }

    pub fn config(env: Env) -> Config {
        env.storage().instance().get(&Key::Config).unwrap()
    }

    /// Pays `recipient` if the proof verifies. That is the ONLY check.
    pub fn withdraw(
        env: Env,
        proof: Proof,
        nullifier_hash: U256,
        recipient_input: U256,
        recipient: Address,
    ) -> Result<(), Error> {
        let c = Self::config(env.clone());
        let inputs = soroban_sdk::vec![&env, c.root, nullifier_hash, recipient_input];
        if !verify(&env, &c.vk, &proof, inputs) {
            return Err(Error::InvalidProof);
        }
        token::Client::new(&env, &c.token).transfer(
            &env.current_contract_address(),
            &recipient,
            &c.amount,
        );
        Ok(())
    }
}
