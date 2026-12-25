#!/usr/bin/env bash
# Compiles the circuit and makes two verification keys:
#   unfinished: phase 2 skipped (delta is left equal to gamma, the FoomCash mistake)
#   finished:   phase 2 contribution made, as snarkjs instructs
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build && cd build
SNARKJS=../node_modules/.bin/snarkjs
circom ../circuits/withdraw.circom --r1cs --wasm -l ../node_modules -o .
$SNARKJS powersoftau new bn128 12 pot0.ptau
$SNARKJS powersoftau contribute pot0.ptau pot1.ptau --name=demo -e="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
$SNARKJS powersoftau prepare phase2 pot1.ptau pot.ptau
$SNARKJS groth16 setup withdraw.r1cs pot.ptau unfinished.zkey
$SNARKJS zkey contribute unfinished.zkey finished.zkey --name=demo -e="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
for k in unfinished finished; do $SNARKJS zkey export verificationkey $k.zkey $k.vk.json; done
$SNARKJS zkey verify withdraw.r1cs pot.ptau finished.zkey
