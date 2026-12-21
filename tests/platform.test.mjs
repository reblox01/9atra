import { test } from "node:test";
import assert from "node:assert/strict";
import { resetStore, stateView, parseAppealText, createAppeal, verifyAppeal, sendWave, recordReply, closeAppeal, rejectAppeal, addDonor, expireAppeals, findDuplicates, funnelCounts, nextWaveSize, whatsappPreview } from "../lib/platform.mjs";

const CHECKS = { hospital: true, typeUnits: true, deadline: true };

test("parse forwarded WhatsApp appeal with flags", () => {
  const p = parseAppealText("Urgent !! sang O- au CHU Ibn Rochd Casablanca, 2 poches aujourd'hui, partagez");
  assert.equal(p.bloodType, "O-"); assert.equal(p.unitsNeeded, 2);
  assert.match(p.hospital, /CHU Ibn Rochd/);
  assert.ok(p.flags.some((f) => /transféré/.test(f)));
});

test("no wave before human verification, dynamic wave, funnel to donated, closure", () => {
  const s = resetStore();
  const a = createAppeal(s, { bloodType: "O-", unitsNeeded: 1, hospital: "Hôpital Test Unique", rawText: "O- 1 poche" }, "test");
  assert.throws(() => sendWave(s, a.id, "test"), /Vérification/);
  assert.throws(() => verifyAppeal(s, a.id, { hospital: true, typeUnits: true, deadline: false }, "test"), /trois confirmations/);
  verifyAppeal(s, a.id, CHECKS, "Nadia (coord.)");
  assert.equal(a.verification.by, "Nadia (coord.)");
  assert.ok(a.verification.at >= a.createdAt);
  assert.match(a.verification.method, /téléphonique/);
  sendWave(s, a.id, "test");
  const view = stateView(s).appeals.find((x) => x.id === a.id);
  const notified = view.ranked.filter((d) => d.state !== "waiting");
  assert.equal(notified.length, 2, "1 unit at high response rate alerts 2, not a fixed 3");
  assert.ok(notified[0].why.length >= 4, "why donor picked is explained");
  assert.throws(() => recordReply(s, a.id, notified[0].id, "donated", "test"), /Transition impossible/);
  recordReply(s, a.id, notified[0].id, "accepted", "test");
  assert.equal(a.status, "covered");
  assert.throws(() => sendWave(s, a.id, "test"));
  recordReply(s, a.id, notified[0].id, "arrived", "test");
  recordReply(s, a.id, notified[0].id, "donated", "test");
  assert.deepEqual(funnelCounts(a), { alerted: 2, accepted: 1, arrived: 1, donated: 1, declined: 0, noReply: 0, awaiting: 1 });
  closeAppeal(s, a.id, "test");
  assert.equal(a.status, "closed");
  assert.ok(s.audit.length > 5);
});

test("wave size scales with remaining units and response rate", () => {
  const mk = (unitsNeeded, rate) => nextWaveSize(
    { unitsNeeded, replies: {}, waves: [] },
    Array.from({ length: 10 }, () => ({ responseRate: rate })));
  assert.equal(mk(1, 0.9), 2);
  assert.equal(mk(2, 0.9), 3);
  assert.equal(mk(3, 0.6), 5);
  assert.equal(mk(6, 0.4), 6, "capped, never a blast");
});

test("auto expiry blocks verify, wave and reply server-side", () => {
  const s = resetStore();
  const a = createAppeal(s, { bloodType: "B+", unitsNeeded: 1, hospital: "Clinique Expiry", deadlineHours: 1, rawText: "B+ 1 poche" }, "test");
  a.expiresAt = Date.now() - 1000;
  assert.equal(expireAppeals(s).length, 1);
  assert.equal(a.status, "expired");
  assert.throws(() => verifyAppeal(s, a.id, CHECKS, "test"), /expiré/);
  assert.throws(() => sendWave(s, a.id, "test"), /expiré/);
  const b = createAppeal(s, { bloodType: "B+", unitsNeeded: 1, hospital: "Clinique Expiry Deux", deadlineHours: 1, rawText: "B+ 1 poche" }, "test");
  verifyAppeal(s, b.id, CHECKS, "test");
  sendWave(s, b.id, "test");
  const donorId = b.waves[0][0];
  b.expiresAt = Date.now() - 1000;
  assert.throws(() => recordReply(s, b.id, donorId, "accepted", "test"), /expiré/);
  assert.equal(stateView(s).stats.expiredAppeals, 2);
});

test("duplicate detection flags same type and hospital and identical text", () => {
  const s = resetStore();
  const dups = findDuplicates(s, { bloodType: "O-", hospital: "CHU Ibn Rochd", rawText: "autre texte" });
  assert.equal(dups[0].code, "9TR-1042");
  const a = createAppeal(s, { bloodType: "O-", unitsNeeded: 2, hospital: "CHU Ibn Rochd", rawText: "Urgent svp !! On cherche du sang O- pour un patient au CHU Ibn Rochd Casablanca, il faut 2 poches aujourd'hui, partagez au maximum" }, "test");
  assert.equal(a.duplicateOf, "9TR-1042");
  assert.ok(a.parseFlags.some((f) => /Doublon possible/.test(f)));
  assert.equal(a.status, "pending_verification", "duplicate is blocked, never diffused");
});

test("WhatsApp preview FR and Darija is status-aware", () => {
  const s = resetStore();
  const views = stateView(s).appeals;
  const live = views.find((a) => a.status === "mobilising");
  assert.match(live.whatsapp.fr, /Appel vérifié/);
  assert.match(live.whatsapp.fr, /\/a\/9TR-1041/);
  assert.match(live.whatsapp.darija, /khassna/);
  const pending = views.find((a) => a.status === "pending_verification");
  assert.match(pending.whatsapp.fr, /Ne partagez pas encore/);
  assert.match(pending.whatsapp.darija, /Ma tpartagich daba/);
  const closed = views.find((a) => a.status === "closed");
  assert.match(closed.whatsapp.fr, /clôturé/);
  assert.match(whatsappPreview({ ...live, status: "expired" }, "fr"), /expiré/);
});

test("metrics and funnel totals add up, synthetic labelled", () => {
  const s = resetStore();
  const v = stateView(s);
  assert.equal(v.synthetic, true);
  assert.equal(v.stats.funnel.alerted, v.stats.alertsSent);
  assert.ok(v.stats.funnel.accepted >= v.stats.funnel.arrived);
  assert.ok(v.stats.funnel.arrived >= v.stats.funnel.donated);
  assert.ok(v.stats.metrics.responseRate >= 0 && v.stats.metrics.responseRate <= 100);
  assert.ok(v.stats.metrics.medianVerifyMinutes > 0);
  assert.equal(v.appeals[0].publicPath, "/a/9TR-1042");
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
