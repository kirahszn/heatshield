// Integration tests against the live testnet demo apps. One test per attack.
// Run: node --test   (needs the demo deployed + seeded; see README).
import { test } from "node:test";
import assert from "node:assert/strict";
import { runAttacks, VERDICT } from "../src/engine.mjs";
import { buildContext } from "../src/context.mjs";

const broken = await runAttacks(buildContext("broken"));
const protectedR = await runAttacks(buildContext("protected"));
const byId = (arr, id) => arr.find((r) => r.id === id);

test("Attack 1 (reuse a proof): broken app lets it through, protected app blocks it", () => {
  assert.equal(byId(broken, 1).verdict, VERDICT.GOT_THROUGH);
  assert.equal(byId(protectedR, 1).verdict, VERDICT.BLOCKED);
});
test("Attack 2 (swap the receiver): broken app lets it through, protected app blocks it", () => {
  assert.equal(byId(broken, 2).verdict, VERDICT.GOT_THROUGH);
  assert.equal(byId(protectedR, 2).verdict, VERDICT.BLOCKED);
});
test("Attack 3 (forge against unfinished setup): broken app lets it through, protected app blocks it", () => {
  assert.equal(byId(broken, 3).verdict, VERDICT.GOT_THROUGH);
  assert.equal(byId(protectedR, 3).verdict, VERDICT.BLOCKED);
});
