#!/usr/bin/env bash
# Reference build script. The demo apps that are live now are the verified builds
# (see .github/workflows/verified-build.yml) and they pay test network XLM, not the
# token this script deploys. This script is kept to show how the apps were first built.
# Deploys a demo token and both demo apps to Stellar testnet, funds the apps,
# and writes .secrets/apps.env. Needs: stellar CLI, and funded keys hs-deployer
# and hs-thief (create with: stellar keys generate <name> --network testnet --fund).
# Requires build artifacts: run scripts/build-circuit.sh and scripts/make-proofs.mjs first.
set -euo pipefail
cd "$(dirname "$0")/.."
NET="--network testnet --source hs-deployer"
D=$(stellar keys address hs-deployer); T=$(stellar keys address hs-thief)
ROOT=$(cat build/root.txt)
stellar contract build >/dev/null

echo "Deploying valueless demo token (asset DEMO)…"
TOKEN=$(stellar contract asset deploy --asset "DEMO:$D" $NET | tail -1)
# thief needs a trustline to be able to receive the demo token
stellar tx new change-trust --line "DEMO:$D" --source hs-thief --network testnet >/dev/null 2>&1 || true

cfg(){ node -e '
  import("./engine/src/encoding.mjs").then(m=>{const fs=require("fs");
    const vk=m.vkToBytes(JSON.parse(fs.readFileSync("build/"+process.argv[1]+".vk.json")));
    console.log(JSON.stringify({token:process.argv[2],amount:"1000000000",root:process.argv[3],vk}));
  })' "$1" "$TOKEN" "$ROOT"; }

VH=$(stellar contract upload --wasm target/wasm32v1-none/release/vulnerable_app.wasm $NET | tail -1)
SH=$(stellar contract upload --wasm target/wasm32v1-none/release/secure_app.wasm $NET | tail -1)
echo "Deploying broken app…";    VULN=$(stellar contract deploy --wasm-hash $VH $NET -- --config "$(cfg unfinished)" | tail -1)
echo "Deploying protected app…"; SAFE=$(stellar contract deploy --wasm-hash $SH $NET -- --config "$(cfg finished)"   | tail -1)

echo "Funding both apps with the valueless demo token…"
for A in $VULN $SAFE; do stellar contract invoke --id $TOKEN $NET -- mint --to $A --amount 100000000000 >/dev/null; done

mkdir -p .secrets
cat > .secrets/apps.env <<E2
TOKEN=$TOKEN
DEPLOYER=$D
THIEF=$T
VULN=$VULN
SAFE=$SAFE
ROOT=$ROOT
HONEST_FIELD=$(stellar contract invoke --id $SAFE $NET -- recipient_input --recipient $D 2>/dev/null | tail -1 | tr -d '"')
THIEF_FIELD=$(stellar contract invoke --id $SAFE $NET -- recipient_input --recipient $T 2>/dev/null | tail -1 | tr -d '"')
E2
echo "Wrote .secrets/apps.env"; cat .secrets/apps.env
