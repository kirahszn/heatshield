#!/usr/bin/env bash
# Deploys the demo token + both demo apps to Stellar MAINNET (pubnet).
# STAGED — run only after the project wallet (.secrets/mainnet.env) is funded with XLM.
#
# Needs: stellar CLI, and .secrets/mainnet.env holding
#   MAINNET_DEPLOYER_SECRET / MAINNET_DEPLOYER_PUBLIC (funded, ~5 XLM)
#   MAINNET_THIEF_SECRET    / MAINNET_THIEF_PUBLIC
# Requires build artifacts (already in repo): target/wasm32v1-none/release/*.wasm,
#   build/finished.vk.json, build/unfinished.vk.json, build/root.txt
#
# Mainnet has no friendbot: the thief account is created + funded from the deployer.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; . .secrets/mainnet.env; set +a

# pass network via env vars (the passphrase has spaces and a ';', which break as flags)
RPC="https://mainnet.sorobanrpc.com"
export STELLAR_RPC_URL="$RPC"
export STELLAR_NETWORK_PASSPHRASE="Public Global Stellar Network ; September 2015"
NET=""

# the CLI accepts a raw secret key as --source (no keystore import / no prompt)
SRC="--source $MAINNET_DEPLOYER_SECRET"
TSRC="--source $MAINNET_THIEF_SECRET"
D="$MAINNET_DEPLOYER_PUBLIC"; T="$MAINNET_THIEF_PUBLIC"
ROOT=$(cat build/root.txt)

echo "Creating + funding the thief account (1.6 XLM)…"
stellar tx new create-account --destination "$T" --starting-balance 16000000 $NET $SRC \
  || echo "  (thief account may already exist — continuing)"

echo "Deploying valueless demo token (asset DEMO)…"
TOKEN=$(stellar contract asset deploy --asset "DEMO:$D" $NET $SRC | tail -1)
echo "  token=$TOKEN"
echo "Thief trustline to DEMO…"
stellar tx new change-trust --line "DEMO:$D" $NET $TSRC >/dev/null 2>&1 || true

cfg(){ node -e '
  import("./engine/src/encoding.mjs").then(m=>{const fs=require("fs");
    const vk=m.vkToBytes(JSON.parse(fs.readFileSync("build/"+process.argv[1]+".vk.json")));
    console.log(JSON.stringify({token:process.argv[2],amount:"1000000000",root:process.argv[3],vk}));
  })' "$1" "$TOKEN" "$ROOT"; }

VH=$(stellar contract upload --wasm target/wasm32v1-none/release/vulnerable_app.wasm $NET $SRC | tail -1)
SH=$(stellar contract upload --wasm target/wasm32v1-none/release/secure_app.wasm    $NET $SRC | tail -1)
echo "Deploying broken app…";    VULN=$(stellar contract deploy --wasm-hash $VH $NET $SRC -- --config "$(cfg unfinished)" | tail -1)
echo "Deploying protected app…"; SAFE=$(stellar contract deploy --wasm-hash $SH $NET $SRC -- --config "$(cfg finished)"   | tail -1)

echo "Funding both apps with the valueless demo token…"
for A in $VULN $SAFE; do stellar contract invoke --id "$TOKEN" $NET $SRC -- mint --to "$A" --amount 100000000000 >/dev/null; done

mkdir -p .secrets
cat > .secrets/apps-mainnet.env <<E2
NETWORK=public
RPC=$RPC
TOKEN=$TOKEN
DEPLOYER=$D
THIEF=$T
VULN=$VULN
SAFE=$SAFE
ROOT=$ROOT
HONEST_FIELD=$(stellar contract invoke --id $SAFE $NET $SRC -- recipient_input --recipient $D 2>/dev/null | tail -1 | tr -d '"')
THIEF_FIELD=$(stellar contract invoke --id $SAFE $NET $SRC -- recipient_input --recipient $T 2>/dev/null | tail -1 | tr -d '"')
E2
echo "Wrote .secrets/apps-mainnet.env"; cat .secrets/apps-mainnet.env
