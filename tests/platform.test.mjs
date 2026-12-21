import { test } from "node:test";
import assert from "node:assert/strict";
import { resetStore, stateView, parseAppealText, createAppeal, verifyAppeal, sendWave, recordReply, closeAppeal, rejectAppeal, addDonor } from "../lib/platform.mjs";

test("parse forwarded WhatsApp appeal with flags", () => {
  const p = parseAppealText("Urgent !! sang O- au CHU Ibn Rochd Casablanca, 2 poches aujourd'hui, partagez");
  assert.equal(p.bloodType, "O-"); assert.equal(p.unitsNeeded, 2);
  assert.match(p.hospital, /CHU Ibn Rochd/);
  assert.ok(p.flags.some((f) => /transféré/.test(f)));
});
test("no wave before human verification, full lifecycle to closure", () => {
  const s = resetStore();
  const a = createAppeal(s, { bloodType: "O-", unitsNeeded: 1, hospital: "CHU Ibn Rochd", rawText: "O- 1 poche" }, "test");
  assert.throws(() => sendWave(s, a.id, "test"), /Vérification/);
  assert.throws(() => verifyAppeal(s, a.id, { hospital: true, typeUnits: true, deadline: false }, "test"), /trois confirmations/);
  verifyAppeal(s, a.id, { hospital: true, typeUnits: true, deadline: true }, "test");
  sendWave(s, a.id, "test");
  const view = stateView(s).appeals.find((x) => x.id === a.id);
  const notified = view.ranked.filter((d) => d.state !== "waiting");
  assert.equal(notified.length, 3);
  recordReply(s, a.id, notified[0].id, "accepted", "test");
  assert.equal(a.status, "covered");
  assert.throws(() => sendWave(s, a.id, "test"));
  closeAppeal(s, a.id, "test");
  assert.equal(a.status, "closed");
  assert.ok(s.audit.length > 5);
});
test("reject stops diffusion, stats add up", () => {
  const s = resetStore();
  const before = stateView(s).stats;
  rejectAppeal(s, "a1", "périmé", "test");
  const after = stateView(s).stats;
  assert.equal(after.pendingVerification, before.pendingVerification - 1);
  assert.equal(after.byType.length, 8);
  assert.equal(after.byType.reduce((n, t) => n + t.donors, 0), after.eligibleDonors);
});
test("add donor validates blood type", () => {
  const s = resetStore();
  assert.throws(() => addDonor(s, { name: "X", bloodType: "Z+" }, "test"));
  const d = addDonor(s, { name: "Test D.", bloodType: "O-", area: "Maârif" }, "test");
  assert.equal(d.bloodType, "O-");
});
