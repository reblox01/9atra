import { test } from "node:test";
import assert from "node:assert/strict";
import { isCompatible, isEligible, rankDonors, makeWaves, appealStatus, SYNTHETIC_DONORS } from "../lib/engine.mjs";

test("O- recipient only accepts O- donors", () => {
  assert.equal(isCompatible("O-", "O-"), true);
  assert.equal(isCompatible("O+", "O-"), false);
  assert.equal(isCompatible("A-", "O-"), false);
});
test("AB+ recipient accepts all types", () => {
  for (const t of ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]) assert.equal(isCompatible(t, "AB+"), true);
});
test("recent donor is not eligible", () => {
  assert.equal(isEligible({ available: true, daysSinceLastDonation: 20 }), false);
  assert.equal(isEligible({ available: true, daysSinceLastDonation: 56 }), true);
  assert.equal(isEligible({ available: false, daysSinceLastDonation: 400 }), false);
});
test("ranking for O- appeal: only eligible O-, nearest first", () => {
  const ranked = rankDonors(SYNTHETIC_DONORS, { bloodType: "O-" });
  assert.ok(ranked.every((d) => d.bloodType === "O-"));
  assert.equal(ranked[0].id, "d1");
  assert.ok(!ranked.some((d) => d.id === "d6")); // donated 20 days ago
  assert.ok(!ranked.some((d) => d.id === "d7")); // unavailable
});
test("waves never blast everyone at once", () => {
  const waves = makeWaves(rankDonors(SYNTHETIC_DONORS, { bloodType: "AB+" }), 3);
  assert.ok(waves.length > 1);
  assert.equal(waves[0].length, 3);
});
test("appeal lifecycle statuses", () => {
  assert.equal(appealStatus({ verified: false, confirmedUnits: 0, unitsNeeded: 2 }), "pending_verification");
  assert.equal(appealStatus({ verified: true, confirmedUnits: 1, unitsNeeded: 2 }), "mobilising");
  assert.equal(appealStatus({ verified: true, confirmedUnits: 2, unitsNeeded: 2 }), "covered");
  assert.equal(appealStatus({ verified: true, confirmedUnits: 2, unitsNeeded: 2, closed: true }), "closed");
});
