#![no_std]
//! DEMO APP — HARDENED. The same withdrawal app, with the three fixes in place.
//! Meant to be deployed with a correctly-finished verification key.
use heatshield_shared::{inputs_in_field, verify, Error, Proof, VerificationKey};
use soroban_sdk::{
    contract, contractimpl, contracttype, token, xdr::ToXdr, Address, BytesN, Env, U256,
};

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
    Spent(U256),
}

#[contract]
pub struct SecureApp;

#[contractimpl]
impl SecureApp {
    pub fn __constructor(env: Env, config: Config) {
        env.storage().instance().set(&Key::Config, &config);
    }

    pub fn config(env: Env) -> Config {
        env.storage().instance().get(&Key::Config).unwrap()
    }

    /// The field element a proof must commit to in order to pay `recipient`.
    pub fn recipient_input(env: Env, recipient: Address) -> U256 {
        let mut hash = env.crypto().sha256(&recipient.to_xdr(&env)).to_array();
        hash[0] = 0; // clear the top byte so the value is always < field order
        U256::from_be_bytes(&env, &BytesN::from_array(&env, &hash).into())
    }

    pub fn is_spent(env: Env, nullifier_hash: U256) -> bool {
        env.storage().persistent().has(&Key::Spent(nullifier_hash))
    }

    pub fn withdraw(
        env: Env,
        proof: Proof,
        nullifier_hash: U256,
        recipient_input: U256,
        recipient: Address,
    ) -> Result<(), Error> {
        let c = Self::config(env.clone());

        // Fix for malleable inputs: both public inputs must be real field elements.
        let inputs = soroban_sdk::vec![&env, c.root.clone(), nullifier_hash.clone(), recipient_input.clone()];
        if !inputs_in_field(&env, &inputs) {
            return Err(Error::InputTooLarge);
        }

        // Fix 2: the recipient is bound to the proof.
        if recipient_input != Self::recipient_input(env.clone(), recipient.clone()) {
            return Err(Error::RecipientMismatch);
        }

        // Fix 1: a nullifier can only ever be spent once.
        let spent = Key::Spent(nullifier_hash);
        if env.storage().persistent().has(&spent) {
            return Err(Error::AlreadySpent);
        }

        if !verify(&env, &c.vk, &proof, inputs) {
            return Err(Error::InvalidProof);
        }

        env.storage().persistent().set(&spent, &true);
        token::Client::new(&env, &c.token).transfer(
            &env.current_contract_address(),
            &recipient,
            &c.amount,
        );
        Ok(())
    }
}
