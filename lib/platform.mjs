// 9atra platform store. Synthetic seed data only.
// Server state lives in memory (globalThis) so API routes share it;
// it resets on cold start. No real patient or donor data, ever, in this build.
import { SYNTHETIC_DONORS, rankDonors, makeWaves } from "./engine.mjs";
import { hospitalPoint, donorPoint, haversineKm } from "./geo.mjs";

const BLOOD = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];

function seed() {
  const now = Date.now();
  return {
    seq: 100,
    donors: [
      ...SYNTHETIC_DONORS,
      { id: "d11", name: "Khadija M.", bloodType: "O-", distanceKm: 4.2, available: true, daysSinceLastDonation: 210, responseRate: 0.88, area: "Hay Mohammadi" },
      { id: "d12", name: "Reda S.", bloodType: "A-", distanceKm: 6.1, available: true, daysSinceLastDonation: 95, responseRate: 0.72, area: "Sidi Maârouf" },
      { id: "d13", name: "Imane Z.", bloodType: "B-", distanceKm: 3.8, available: true, daysSinceLastDonation: 160, responseRate: 0.91, area: "Belvédère" },
      { id: "d14", name: "Youssef A.", bloodType: "AB+", distanceKm: 2.9, available: true, daysSinceLastDonation: 75, responseRate: 0.8, area: "Gauthier" },
      { id: "d15", name: "Sara B.", bloodType: "O+", distanceKm: 5.6, available: false, daysSinceLastDonation: 300, responseRate: 0.67, area: "Aïn Sebaâ" },
      { id: "d16", name: "Hamza N.", bloodType: "O-", distanceKm: 12.4, available: true, daysSinceLastDonation: 500, responseRate: 0.58, area: "Dar Bouazza" },
    ].map((d) => ({ ...d, donations: Math.max(1, Math.round(d.daysSinceLastDonation / 90)), consent: true })),
    appeals: [
      {
        id: "a1", code: "9TR-1042", bloodType: "O-", unitsNeeded: 2, hospital: "CHU Ibn Rochd", city: "Casablanca",
        service: "Réanimation", urgency: "critique", deadlineHours: 4, source: "WhatsApp transféré",
        rawText: "Urgent svp !! On cherche du sang O- pour un patient au CHU Ibn Rochd Casablanca, il faut 2 poches aujourd'hui, partagez au maximum",
        status: "pending_verification", checks: { hospital: false, typeUnits: false, deadline: false },
        wavesSent: 0, replies: {}, createdAt: now - 18 * 60000, verifiedAt: null, closedAt: null, coordinator: null,
      },
      {
        id: "a2", code: "9TR-1041", bloodType: "A+", unitsNeeded: 3, hospital: "Hôpital Cheikh Khalifa", city: "Casablanca",
        service: "Chirurgie cardiaque", urgency: "urgent", deadlineHours: 12, source: "Service hospitalier",
        rawText: "Besoin A+ 3 unités avant demain matin, chirurgie programmée.",
        status: "mobilising", checks: { hospital: true, typeUnits: true, deadline: true },
        wavesSent: 1, replies: { d5: "accepted", d10: "no_reply", d4: "accepted" },
        createdAt: now - 3 * 3600000, verifiedAt: now - 2.7 * 3600000, closedAt: null, coordinator: "Nadia (coord.)",
      },
      {
        id: "a3", code: "9TR-1038", bloodType: "B-", unitsNeeded: 1, hospital: "Clinique Ain Borja", city: "Casablanca",
        service: "Maternité", urgency: "urgent", deadlineHours: 8, source: "Famille, appel direct",
        rawText: "B- une poche, maternité, avant ce soir.",
        status: "closed", checks: { hospital: true, typeUnits: true, deadline: true },
        wavesSent: 1, replies: { d13: "accepted" },
        createdAt: now - 26 * 3600000, verifiedAt: now - 25.8 * 3600000, closedAt: now - 25.2 * 3600000, coordinator: "Nadia (coord.)",
      },
      {
        id: "a4", code: "9TR-1035", bloodType: "O+", unitsNeeded: 2, hospital: "Hôpital Mohammed V", city: "Casablanca",
        service: "Urgences", urgency: "standard", deadlineHours: 48, source: "WhatsApp transféré",
        rawText: "ancien message recirculé, date inconnue",
        status: "rejected", checks: { hospital: true, typeUnits: false, deadline: false },
        wavesSent: 0, replies: {}, createdAt: now - 2 * 86400000, verifiedAt: null, closedAt: now - 2 * 86400000 + 1800000, coordinator: "Omar (coord.)",
        rejectReason: "Appel périmé, besoin déjà couvert la semaine précédente.",
      },
    ],
    audit: [
      { id: "e1", at: now - 2 * 86400000 + 1800000, actor: "Omar (coord.)", action: "rejected", appealCode: "9TR-1035", detail: "Appel périmé rejeté avant toute diffusion." },
      { id: "e2", at: now - 25.2 * 3600000, actor: "Nadia (coord.)", action: "closed", appealCode: "9TR-1038", detail: "1/1 unité confirmée, appel clôturé, partages arrêtés." },
      { id: "e3", at: now - 2.7 * 3600000, actor: "Nadia (coord.)", action: "verified", appealCode: "9TR-1041", detail: "Hôpital, groupe et délai confirmés. Mobilisation autorisée." },
      { id: "e4", at: now - 2.6 * 3600000, actor: "9atra", action: "wave", appealCode: "9TR-1041", detail: "Vague 1: 3 donneurs compatibles alertés." },
      { id: "e5", at: now - 18 * 60000, actor: "9atra", action: "intake", appealCode: "9TR-1042", detail: "Message WhatsApp structuré. Diffusion bloquée en attente de vérification humaine." },
    ],
  };
}

export function store() {
  if (!globalThis.__9atra) globalThis.__9atra = seed();
  return globalThis.__9atra;
}
export function resetStore() { globalThis.__9atra = seed(); return globalThis.__9atra; }

function log(s, actor, action, appeal, detail) {
  s.audit.unshift({ id: "e" + (++s.seq), at: Date.now(), actor, action, appealCode: appeal?.code || null, detail });
}

export function confirmedCount(appeal) {
  return Object.values(appeal.replies).filter((r) => r === "accepted").length;
}
export function appealView(s, appeal) {
  const ranked = rankDonors(s.donors, appeal);
  const waves = makeWaves(ranked, 3);
  const notifiedIds = waves.slice(0, appeal.wavesSent).flat().map((d) => d.id);
  const point = hospitalPoint(appeal.hospital);
  return {
    ...appeal,
    lat: point.lat, lng: point.lng,
    confirmed: confirmedCount(appeal),
    ranked: ranked.map((d, i) => ({
      ...d, ...donorPoint(d), mapDistanceKm: haversineKm(point, donorPoint(d)), wave: Math.floor(i / 3) + 1,
      state: notifiedIds.includes(d.id) ? (appeal.replies[d.id] || "notified") : "waiting",
    })),
    waveCount: waves.length,
    notified: notifiedIds.length,
  };
}
export function stateView(s) {
  const appeals = s.appeals.map((a) => appealView(s, a));
  const active = appeals.filter((a) => ["pending_verification", "mobilising", "covered"].includes(a.status));
  const closed = appeals.filter((a) => a.status === "closed");
  const eligible = s.donors.filter((d) => d.available && d.daysSinceLastDonation >= 56);
  const byType = BLOOD.map((t) => ({
    type: t,
    donors: eligible.filter((d) => d.bloodType === t).length,
    demand: active.filter((a) => a.bloodType === t).reduce((n, a) => n + Math.max(0, a.unitsNeeded - a.confirmed), 0),
  }));
  return {
    appeals, donors: s.donors.map((d) => ({ ...d, ...donorPoint(d) })), audit: s.audit,
    stats: {
      activeAppeals: active.length,
      pendingVerification: appeals.filter((a) => a.status === "pending_verification").length,
      unitsStillNeeded: active.reduce((n, a) => n + Math.max(0, a.unitsNeeded - a.confirmed), 0),
      eligibleDonors: eligible.length,
      totalDonors: s.donors.length,
      alertsSent: appeals.reduce((n, a) => n + a.notified, 0),
      closedAppeals: closed.length,
      rejectedAppeals: appeals.filter((a) => a.status === "rejected").length,
      byType,
    },
  };
}

// Parse a forwarded WhatsApp appeal into structured fields + risk flags.
export function parseAppealText(text) {
  const t = String(text || "");
  const typeMatch = t.toUpperCase().match(/\b(AB|A|B|O)\s*([+-])/);
  const unitsMatch = t.match(/(\d+)\s*(poches?|unités?|unites?|sacs?)/i);
  const hospitalMatch = t.match(/(CHU\s+[\wÀ-ÿ' -]+|Hôpital\s+[\wÀ-ÿ' -]+|Clinique\s+[\wÀ-ÿ' -]+)/i);
  const flags = [];
  if (!typeMatch) flags.push("Groupe sanguin introuvable");
  if (!unitsMatch) flags.push("Nombre d'unités introuvable");
  if (!hospitalMatch) flags.push("Hôpital non identifié");
  if (/partagez|transfér|forward/i.test(t)) flags.push("Message transféré, source d'origine inconnue");
  if (!/(aujourd|demain|avant|sous|h\b|heure)/i.test(t)) flags.push("Aucun délai mentionné, risque d'appel périmé");
  return {
    bloodType: typeMatch ? typeMatch[1] + typeMatch[2] : null,
    unitsNeeded: unitsMatch ? Math.min(10, parseInt(unitsMatch[1], 10)) : null,
    hospital: hospitalMatch ? hospitalMatch[1].trim().replace(/\s+(Casablanca|aujourd|demain|partagez|avant|sous).*$/i, "") : null,
    flags,
  };
}

export function createAppeal(s, input, actor) {
  const parsed = parseAppealText(input.rawText || "");
  const bloodType = BLOOD.includes(input.bloodType) ? input.bloodType : parsed.bloodType;
  if (!bloodType) throw new Error("Groupe sanguin requis");
  if (!input.hospital && !parsed.hospital) throw new Error("Hôpital requis");
  const appeal = {
    id: "a" + (++s.seq), code: "9TR-" + (1042 + (s.seq - 100)),
    bloodType, unitsNeeded: Math.max(1, Math.min(10, Number(input.unitsNeeded) || parsed.unitsNeeded || 1)),
    hospital: input.hospital || parsed.hospital, city: input.city || "Casablanca",
    service: input.service || "Non précisé", urgency: ["critique", "urgent", "standard"].includes(input.urgency) ? input.urgency : "urgent",
    deadlineHours: Math.max(1, Math.min(168, Number(input.deadlineHours) || 12)),
    source: input.source || "Saisie coordinateur", rawText: String(input.rawText || "").slice(0, 600),
    parseFlags: parsed.flags,
    status: "pending_verification", checks: { hospital: false, typeUnits: false, deadline: false },
    wavesSent: 0, replies: {}, createdAt: Date.now(), verifiedAt: null, closedAt: null, coordinator: null,
  };
  s.appeals.unshift(appeal);
  log(s, actor, "intake", appeal, `Appel ${appeal.bloodType} structuré (${appeal.source}). Diffusion bloquée en attente de vérification.`);
  return appeal;
}

function find(s, id) {
  const a = s.appeals.find((x) => x.id === id);
  if (!a) throw new Error("Appel introuvable");
  return a;
}
export function verifyAppeal(s, id, checks, actor) {
  const a = find(s, id);
  if (a.status !== "pending_verification") throw new Error("Cet appel n'est plus en attente de vérification");
  a.checks = { hospital: !!checks?.hospital, typeUnits: !!checks?.typeUnits, deadline: !!checks?.deadline };
  if (!a.checks.hospital || !a.checks.typeUnits || !a.checks.deadline)
    throw new Error("Les trois confirmations humaines sont obligatoires avant toute alerte");
  a.status = "mobilising"; a.verifiedAt = Date.now(); a.coordinator = actor;
  log(s, actor, "verified", a, "Hôpital, groupe/unités et délai confirmés par un humain. Mobilisation autorisée.");
  return a;
}
export function rejectAppeal(s, id, reason, actor) {
  const a = find(s, id);
  if (!["pending_verification", "mobilising"].includes(a.status)) throw new Error("Appel déjà terminé");
  a.status = "rejected"; a.closedAt = Date.now(); a.rejectReason = String(reason || "Non vérifiable").slice(0, 200); a.coordinator = actor;
  log(s, actor, "rejected", a, `Rejeté: ${a.rejectReason} Aucune alerte supplémentaire.`);
  return a;
}
export function sendWave(s, id, actor) {
  const a = find(s, id);
  if (a.status !== "mobilising") throw new Error("Vérification humaine requise avant toute vague");
  const view = appealView(s, a);
  if (a.wavesSent >= view.waveCount) throw new Error("Tous les donneurs compatibles éligibles ont été alertés");
  a.wavesSent += 1;
  const waveDonors = view.ranked.filter((d) => d.wave === a.wavesSent);
  log(s, actor, "wave", a, `Vague ${a.wavesSent}: ${waveDonors.length} donneurs alertés (${waveDonors.map((d) => d.name).join(", ")}).`);
  return a;
}
export function recordReply(s, id, donorId, reply, actor) {
  const a = find(s, id);
  if (!["accepted", "declined", "no_reply"].includes(reply)) throw new Error("Réponse invalide");
  const view = appealView(s, a);
  const donor = view.ranked.find((d) => d.id === donorId);
  if (!donor || donor.state === "waiting") throw new Error("Ce donneur n'a pas été alerté pour cet appel");
  a.replies[donorId] = reply;
  const label = { accepted: "confirme, unité sécurisée", declined: "indisponible", no_reply: "sans réponse" }[reply];
  log(s, actor, "reply", a, `${donor.name} (${donor.bloodType}, ${donor.area}) ${label}. ${confirmedCount(a)}/${a.unitsNeeded} unités.`);
  if (confirmedCount(a) >= a.unitsNeeded && a.status === "mobilising") {
    a.status = "covered";
    log(s, "9atra", "covered", a, "Besoin couvert. En attente de clôture par le coordinateur, aucune nouvelle vague.");
  }
  return a;
}
export function closeAppeal(s, id, actor) {
  const a = find(s, id);
  if (a.status !== "covered") throw new Error("Clôture possible seulement quand le besoin est couvert");
  a.status = "closed"; a.closedAt = Date.now();
  log(s, actor, "closed", a, `${confirmedCount(a)}/${a.unitsNeeded} unités confirmées. Appel clôturé, les partages s'arrêtent ici.`);
  return a;
}
export function addDonor(s, input, actor) {
  if (!input.name?.trim()) throw new Error("Nom requis");
  if (!BLOOD.includes(input.bloodType)) throw new Error("Groupe sanguin invalide");
  const donor = {
    id: "d" + (++s.seq), name: input.name.trim().slice(0, 40), bloodType: input.bloodType,
    area: (input.area || "Casablanca").slice(0, 40), distanceKm: Math.max(0.5, Math.min(60, Number(input.distanceKm) || 5)),
    available: input.available !== false, daysSinceLastDonation: Math.max(0, Number(input.daysSinceLastDonation) || 120),
    responseRate: 0.75, donations: 0, consent: true,
  };
  s.donors.unshift(donor);
  log(s, actor, "donor", null, `Donneur ${donor.name} (${donor.bloodType}, ${donor.area}) inscrit au registre, consentement enregistré.`);
  return donor;
}
export function toggleDonor(s, id, actor) {
  const d = s.donors.find((x) => x.id === id);
  if (!d) throw new Error("Donneur introuvable");
  d.available = !d.available;
  log(s, actor, "donor", null, `${d.name} ${d.available ? "de nouveau disponible" : "mis en pause, ne recevra aucune alerte"}.`);
  return d;
}
