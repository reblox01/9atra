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

test("deterministic demo scenario: same waves, replies, closure every run", async () => {
  const { startDemo, advanceDemo, DEMO_STEPS } = await import("../lib/platform.mjs");
  const run = () => {
    const s = resetStore(); startDemo(s);
    const beats = [];
    for (let i = 0; i < DEMO_STEPS.length - 1; i++) {
      advanceDemo(s);
      const a = s.appeals.find((x) => x.id === "a1");
      beats.push({ step: s.demo.step, status: a.status, waves: a.waves.map((w) => [...w]), replies: { ...a.replies } });
    }
    return { beats, completed: s.demo.completed, funnel: funnelCounts(s.appeals[0]) };
  };
  const first = run(), second = run();
  assert.deepEqual(first, second, "two demo runs are identical");
  assert.equal(first.completed, true);
  assert.equal(first.beats.at(-1).status, "closed");
  assert.deepEqual(first.beats[1].waves, [["d1", "d11", "d2"]], "wave 1 is the 3 closest eligible O-");
  assert.deepEqual(first.beats[3].waves[1], ["d3", "d9"], "wave 2 sized to the 1 remaining unit");
  assert.deepEqual(first.funnel, { alerted: 5, accepted: 2, arrived: 2, donated: 2, declined: 1, noReply: 1, awaiting: 1 });
  const s = resetStore(); startDemo(s);
  assert.equal(stateView(s).demo.step, 0);
  assert.equal(stateView(s).demo.steps.length, DEMO_STEPS.length);
});

test("exclusions explain every non-alerted donor, wave groups preview next", async () => {
  const { exclusionReasons } = await import("../lib/platform.mjs");
  const s = resetStore();
  const v = stateView(s);
  const pending = v.appeals.find((a) => a.id === "a1");
  assert.equal(pending.ranked.length + pending.excluded.length, s.donors.length, "every donor is picked or excluded with a reason");
  assert.ok(pending.excluded.every((d) => d.reasons.length >= 1));
  const recent = pending.excluded.find((d) => d.id === "d6");
  assert.match(recent.reasons.join(" "), /encore 36 j/);
  const paused = pending.excluded.find((d) => d.id === "d7");
  assert.match(paused.reasons.join(" "), /En pause/);
  const incompatible = pending.excluded.find((d) => d.id === "d4");
  assert.match(incompatible.reasons.join(" "), /incompatible/);
  assert.deepEqual(exclusionReasons({ bloodType: "O-", available: true, daysSinceLastDonation: 120, consent: true }, { bloodType: "O-" }), []);
  const live = v.appeals.find((a) => a.status === "mobilising");
  assert.equal(live.waveGroups[0].sent, true);
  assert.equal(live.waveGroups.at(-1).sent, false, "next wave previewed, not sent");
  assert.equal(live.waveGroups.at(-1).donors.length, live.nextWaveSize);
});

test("force test: covered decline reopens, terminal replies blocked, consent excluded", async () => {
  const P = await import("../lib/platform.mjs");
  const s = P.resetStore();
  const checks = { hospital: true, typeUnits: true, deadline: true };
  assert.throws(() => P.verifyAppeal(s, "a1", { hospital: "false", typeUnits: "false", deadline: "false" }, "N"), /obligatoires/);
  P.verifyAppeal(s, "a1", checks, "N"); P.sendWave(s, "a1", "N");
  const w = s.appeals[0].waves[0];
  P.recordReply(s, "a1", w[0], "accepted", "N");
  P.recordReply(s, "a1", w[1], "accepted", "N");
  assert.equal(s.appeals[0].status, "covered");
  P.recordReply(s, "a1", w[0], "declined", "N");
  assert.equal(s.appeals[0].status, "mobilising", "decline after covered reopens the need");
  assert.throws(() => P.closeAppeal(s, "a1", "N"), /couvert/);
  P.rejectAppeal(s, "a2", "test", "N");
  assert.throws(() => P.recordReply(s, "a2", "d5", "arrived", "N"), /plus en mobilisation/);
  const s2 = P.resetStore(); s2.donors[0].consent = false;
  const v = P.appealView(s2, s2.appeals[0]);
  assert.ok(!v.ranked.some((d) => d.id === "d1"), "consent withdrawn is never ranked");
  assert.ok(v.excluded.some((d) => d.id === "d1"));
});

test("force test: spam caps, field caps, parse variants, demo recovery", async () => {
  const P = await import("../lib/platform.mjs");
  const s = P.resetStore();
  for (let i = 0; i < 56; i++) P.createAppeal(s, { bloodType: "O-", hospital: "H" + i, service: "S".repeat(500) }, "pub");
  assert.equal(s.appeals.length, 60);
  assert.ok(s.appeals[0].service.length <= 60);
  assert.throws(() => P.createAppeal(s, { bloodType: "O-", hospital: "HX" }, "pub"), /Limite/);
  assert.equal(P.parseAppealText("besoin O neg deux poches CHU Ibn Rochd").bloodType, "O-");
  assert.equal(P.parseAppealText("besoin O neg deux poches CHU Ibn Rochd").unitsNeeded, 2);
  assert.equal(P.parseAppealText("A positif 3 unités hôpital Mohammed V").bloodType, "A+");
  assert.ok(P.parseAppealText("O- 2 poches CHU " + "a ".repeat(2000)).hospital.length <= 80);
  const s3 = P.resetStore(); P.startDemo(s3); P.rejectAppeal(s3, "a1", "jury", "N");
  P.advanceDemo(s3);
  assert.equal(s3.appeals[0].status, "pending_verification", "demo recovers after manual interference");
  assert.equal(s3.demo.step, 0);
});
