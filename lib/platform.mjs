// 9atra platform store. Synthetic seed data only.
// Server state lives in memory (globalThis) so API routes share it;
// it resets on cold start. No real patient or donor data, ever, in this build.
import { SYNTHETIC_DONORS, rankDonors, isCompatible } from "./engine.mjs";
import { hospitalPoint, donorPoint, haversineKm } from "./geo.mjs";

const BLOOD = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const ACTIVE = ["pending_verification", "mobilising", "covered"];
const HOUR = 3600000;

function seed() {
  const now = Date.now();
  const appeal = (a) => ({
    parseFlags: [], waves: [], replies: {}, verifiedAt: null, coveredAt: null,
    closedAt: null, expiredAt: null, coordinator: null, verification: null,
    duplicateOf: null, rejectReason: null,
    ...a,
    wavesSent: (a.waves || []).length,
    expiresAt: a.createdAt + a.deadlineHours * HOUR,
  });
  return {
    seq: 100,
    demo: null,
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
      appeal({
        id: "a1", code: "9TR-1042", bloodType: "O-", unitsNeeded: 2, hospital: "CHU Ibn Rochd", city: "Casablanca",
        service: "Réanimation", urgency: "critique", deadlineHours: 4, source: "WhatsApp transféré",
        rawText: "Urgent svp !! On cherche du sang O- pour un patient au CHU Ibn Rochd Casablanca, il faut 2 poches aujourd'hui, partagez au maximum",
        parseFlags: ["Message transféré, source d'origine inconnue"],
        status: "pending_verification", checks: { hospital: false, typeUnits: false, deadline: false },
        createdAt: now - 18 * 60000,
      }),
      appeal({
        id: "a2", code: "9TR-1041", bloodType: "A+", unitsNeeded: 3, hospital: "Hôpital Cheikh Khalifa", city: "Casablanca",
        service: "Chirurgie cardiaque", urgency: "urgent", deadlineHours: 12, source: "Service hospitalier",
        rawText: "Besoin A+ 3 unités avant demain matin, chirurgie programmée.",
        status: "mobilising", checks: { hospital: true, typeUnits: true, deadline: true },
        waves: [["d5", "d10", "d4"]], replies: { d5: "accepted", d10: "no_reply", d4: "arrived" },
        createdAt: now - 3 * HOUR, verifiedAt: now - 2.7 * HOUR, coordinator: "Nadia (coord.)",
        verification: { by: "Nadia (coord.)", at: now - 2.7 * HOUR, method: "Appel téléphonique au service demandeur", hospitalContact: "Service de chirurgie cardiaque joint de vive voix", checks: { hospital: true, typeUnits: true, deadline: true } },
      }),
      appeal({
        id: "a3", code: "9TR-1038", bloodType: "B-", unitsNeeded: 1, hospital: "Clinique Ain Borja", city: "Casablanca",
        service: "Maternité", urgency: "urgent", deadlineHours: 8, source: "Famille, appel direct",
        rawText: "B- une poche, maternité, avant ce soir.",
        status: "closed", checks: { hospital: true, typeUnits: true, deadline: true },
        waves: [["d13", "d3"]], replies: { d13: "donated", d3: "declined" },
        createdAt: now - 26 * HOUR, verifiedAt: now - 25.8 * HOUR, coveredAt: now - 25.4 * HOUR,
        closedAt: now - 25.2 * HOUR, coordinator: "Nadia (coord.)",
        verification: { by: "Nadia (coord.)", at: now - 25.8 * HOUR, method: "Appel téléphonique au service demandeur", hospitalContact: "Maternité jointe de vive voix", checks: { hospital: true, typeUnits: true, deadline: true } },
      }),
      appeal({
        id: "a4", code: "9TR-1035", bloodType: "O+", unitsNeeded: 2, hospital: "Hôpital Mohammed V", city: "Casablanca",
        service: "Urgences", urgency: "standard", deadlineHours: 48, source: "WhatsApp transféré",
        rawText: "ancien message recirculé, date inconnue",
        status: "rejected", checks: { hospital: true, typeUnits: false, deadline: false },
        createdAt: now - 2 * 86400000, closedAt: now - 2 * 86400000 + 1800000, coordinator: "Omar (coord.)",
        rejectReason: "Appel périmé, besoin déjà couvert la semaine précédente.",
      }),
    ],
    audit: [
      { id: "e1", at: now - 2 * 86400000 + 1800000, actor: "Omar (coord.)", action: "rejected", appealCode: "9TR-1035", detail: "Appel périmé rejeté avant toute diffusion." },
      { id: "e2", at: now - 25.2 * HOUR, actor: "Nadia (coord.)", action: "closed", appealCode: "9TR-1038", detail: "1/1 unité donnée, appel clôturé, partages arrêtés." },
      { id: "e3", at: now - 2.7 * HOUR, actor: "Nadia (coord.)", action: "verified", appealCode: "9TR-1041", detail: "Hôpital, groupe et délai confirmés. Mobilisation autorisée." },
      { id: "e4", at: now - 2.6 * HOUR, actor: "9atra", action: "wave", appealCode: "9TR-1041", detail: "Vague 1: 3 donneurs compatibles alertés pour 3 unités restantes." },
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
  s.audit.unshift({ id: "e" + (++s.seq), at: Date.now(), actor, action, appealCode: appeal?.code || null, detail: String(detail).slice(0, 400) });
  if (s.audit.length > 300) s.audit.length = 300;
}
const clean = (v, max, fallback = "") => String(v ?? fallback).trim().slice(0, max);

// Auto-expiry, enforced server-side on every read and every mutation.
// A pending or mobilising appeal past its deadline becomes expired and can
// no longer be verified, waved or answered. Covered appeals stay covered
// so arrived donors can finish; the coordinator still closes them.
export function expireAppeals(s, now = Date.now()) {
  const expired = [];
  for (const a of s.appeals) {
    if (!a.expiresAt) a.expiresAt = a.createdAt + a.deadlineHours * HOUR;
    if (["pending_verification", "mobilising"].includes(a.status) && now >= a.expiresAt) {
      a.status = "expired"; a.expiredAt = now; expired.push(a);
      log(s, "9atra", "expired", a, `Délai dépassé (${a.deadlineHours} h). Appel expiré automatiquement, aucune alerte supplémentaire, les partages doivent s'arrêter.`);
    }
  }
  return expired;
}

export function funnelCounts(appeal) {
  const alertedIds = (appeal.waves || []).flat();
  const replies = Object.values(appeal.replies || {});
  const atLeast = (...states) => replies.filter((r) => states.includes(r)).length;
  return {
    alerted: alertedIds.length,
    accepted: atLeast("accepted", "arrived", "donated"),
    arrived: atLeast("arrived", "donated"),
    donated: atLeast("donated"),
    declined: atLeast("declined"),
    noReply: atLeast("no_reply"),
    awaiting: Math.max(0, alertedIds.length - replies.length),
  };
}
export function confirmedCount(appeal) { return funnelCounts(appeal).accepted; }

// Wave size follows the remaining need and how responsive the next
// candidates historically are: need 2 at 90% response alerts 3, need 1
// at 80% alerts 2, need 3 at 60% alerts 5. Bounded 2 to 6, never a blast.
export function nextWaveSize(appeal, candidates) {
  const remaining = Math.max(0, appeal.unitsNeeded - confirmedCount(appeal));
  if (!remaining || !candidates.length) return 0;
  const sample = candidates.slice(0, 6);
  const avgResponse = sample.reduce((n, d) => n + (d.responseRate ?? 0.5), 0) / sample.length;
  const size = Math.ceil(remaining / Math.max(0.35, Math.min(0.95, avgResponse)));
  return Math.max(1, Math.min(candidates.length, Math.max(2, Math.min(6, size))));
}

function whyPicked(donor, appeal) {
  const reasons = [];
  reasons.push(donor.bloodType === appeal.bloodType
    ? `Groupe exact ${donor.bloodType}`
    : `Compatible ${donor.bloodType} pour un besoin ${appeal.bloodType}`);
  reasons.push(`${donor.area}, ${donor.distanceKm} km de l'hôpital`);
  reasons.push(`Dernier don il y a ${donor.daysSinceLastDonation} j, éligible (56 j minimum)`);
  reasons.push(`Répond à ${Math.round((donor.responseRate ?? 0.5) * 100)}% des alertes passées`);
  if (donor.bloodType === "O-" && appeal.bloodType !== "O-")
    reasons.push("O- universel, classé plus bas pour le préserver aux urgences sans alternative");
  return reasons;
}

// Why a donor is NOT alerted for this appeal. Shown next to why-picked so
// the coordinator (and jury) can audit exclusions, not just selections.
export function exclusionReasons(donor, appeal) {
  const reasons = [];
  if (!isCompatible(donor.bloodType, appeal.bloodType))
    reasons.push(`Groupe ${donor.bloodType} incompatible avec un besoin ${appeal.bloodType} (globules rouges)`);
  if (donor.consent === false) reasons.push("Consentement retiré, aucune alerte autorisée");
  if (!donor.available) reasons.push("En pause par choix du donneur, ne reçoit aucune alerte");
  if (donor.daysSinceLastDonation < 56)
    reasons.push(`Dernier don il y a ${donor.daysSinceLastDonation} j, encore ${56 - donor.daysSinceLastDonation} j avant éligibilité (56 j minimum)`);
  return reasons;
}

export function appealView(s, appeal) {
  const rankedAll = rankDonors(s.donors, appeal);
  const alertedIds = (appeal.waves || []).flat();
  const waveOf = (id) => (appeal.waves || []).findIndex((w) => w.includes(id)) + 1;
  const candidates = rankedAll.filter((d) => !alertedIds.includes(d.id));
  const size = appeal.status === "mobilising" ? nextWaveSize(appeal, candidates) : 0;
  const point = hospitalPoint(appeal.hospital);
  const funnel = funnelCounts(appeal);
  const view = {
    ...appeal,
    lat: point.lat, lng: point.lng,
    confirmed: funnel.accepted,
    remaining: Math.max(0, appeal.unitsNeeded - funnel.accepted),
    funnel,
    publicPath: `/a/${appeal.code}`,
    shareable: appeal.status === "mobilising",
    ranked: rankedAll.map((d) => ({
      ...d, ...donorPoint(d), mapDistanceKm: haversineKm(point, donorPoint(d)),
      wave: alertedIds.includes(d.id) ? waveOf(d.id) : (appeal.waves || []).length + 1,
      state: alertedIds.includes(d.id) ? (appeal.replies[d.id] || "notified") : "waiting",
      why: whyPicked(d, appeal),
    })),
    excluded: s.donors
      .filter((d) => !rankedAll.some((r) => r.id === d.id))
      .map((d) => ({ ...d, ...donorPoint(d), reasons: exclusionReasons(d, appeal) }))
      .sort((x, y) => x.reasons.length - y.reasons.length || x.distanceKm - y.distanceKm),
    waveGroups: (appeal.waves || []).map((ids, i) => ({
      n: i + 1, sent: true,
      donors: ids.map((id) => {
        const d = rankedAll.find((r) => r.id === id) || s.donors.find((r) => r.id === id);
        return { id, name: d?.name || id, bloodType: d?.bloodType || "?", area: d?.area || "", state: appeal.replies[id] || "notified" };
      }),
    })),
    wavesSent: (appeal.waves || []).length,
    waveCount: (appeal.waves || []).length + (candidates.length ? 1 : 0),
    nextWaveSize: size,
    nextWaveDonors: candidates.slice(0, size).map((d) => d.id),
    notified: funnel.alerted,
  };
  if (appeal.status === "mobilising" && size > 0) {
    view.waveGroups.push({
      n: (appeal.waves || []).length + 1, sent: false,
      donors: candidates.slice(0, size).map((d) => ({ id: d.id, name: d.name, bloodType: d.bloodType, area: d.area, state: "waiting" })),
    });
  }
  view.whatsapp = { fr: whatsappPreview(view, "fr"), darija: whatsappPreview(view, "darija") };
  return view;
}

// Status-aware WhatsApp text. Only a live mobilising appeal is shareable;
// every other status tells people to stop, which is the anti-viral point.
export function whatsappPreview(a, lang = "fr") {
  const link = `https://9atra.vercel.app/a/${a.code}`;
  const remaining = Math.max(0, a.unitsNeeded - (a.confirmed ?? confirmedCount(a)));
  if (a.status === "mobilising") {
    return lang === "darija"
      ? `Salam, appel vérifié par un coordinateur 9atra: khassna ${remaining} poche${remaining > 1 ? "s" : ""} ${a.bloodType} f ${a.hospital}, ${a.city}, avant ${a.deadlineHours}h. Ila nta ${a.bloodType} w qrib, jawb hna, ma tpartagich l koulchi. Statut en direct: ${link} (code ${a.code})`
      : `Appel vérifié par un coordinateur 9atra: ${remaining} unité${remaining > 1 ? "s" : ""} ${a.bloodType} recherchée${remaining > 1 ? "s" : ""} à ${a.hospital}, ${a.city}, sous ${a.deadlineHours} h. Si vous êtes ${a.bloodType} et proche, répondez ici, ne transférez pas à tout le monde. Statut en direct: ${link} (code ${a.code})`;
  }
  const stop = {
    pending_verification: ["Ne partagez pas encore: cet appel est en cours de vérification humaine.", "Ma tpartagich daba: had l'appel mazal kaytverifia b un coordinateur."],
    covered: ["Besoin couvert, merci. Ne partagez plus cet appel.", "Lbesoin tkammel, choukran. Ma tbqach tpartagi had l'appel."],
    closed: ["Appel clôturé, merci. Les partages s'arrêtent ici.", "L'appel tsedd, choukran. Lpartage kaywqf hna."],
    expired: ["Appel expiré, ne partagez plus ce message.", "Had l'appel salat lmodda dyalo, ma tpartagihch."],
    rejected: ["Appel non vérifié et rejeté, ne le partagez pas.", "Had l'appel ma tverifiach w trfed, ma tpartagihch."],
  }[a.status] || ["Statut à vérifier sur le lien.", "Chouf statut f lien."];
  return `${lang === "darija" ? stop[1] : stop[0]} ${a.bloodType}, ${a.hospital}, code ${a.code}: ${link}`;
}

const median = (xs) => {
  if (!xs.length) return null;
  const sorted = [...xs].sort((x, y) => x - y);
  return sorted[Math.floor(sorted.length / 2)];
};

export const REWARDS = [
  { id: "r1", title: "Bilan sanguin complet gratuit", titleAr: "تحليل دم شامل مجاني", cost: 100, partner: "Laboratoire partenaire Casablanca", badge: "Santé" },
  { id: "r2", title: "Bon transport gratuit (50 DH)", titleAr: "قسيمة تنقل مجانية (50 درهم)", cost: 150, partner: "Trajet vers le centre de don", badge: "Transport" },
  { id: "r3", title: "Consultation médicale gratuite", titleAr: "استشارة طبية مجانية", cost: 250, partner: "Clinique partenaire", badge: "Médecin" },
  { id: "r4", title: "Scanner médical gratuit", titleAr: "فحص سكانير مجاني", cost: 400, partner: "Centre de radiologie partenaire", badge: "Scanner" },
  { id: "r5", title: "Check-up cardiaque complet", titleAr: "فحص قلب شامل مجاني", cost: 600, partner: "Pôle cardiologie · Statut Donneur Or", badge: "Premium" },
];

function donorPoints(s, d) {
  const earned = (d.donations || 0) * 100 + Math.round((d.responseRate ?? 0.5) * 40);
  const spent = (s.redemptions || []).filter((r) => r.donorId === d.id).reduce((n, r) => n + r.cost, 0);
  return { earnedPoints: earned, spentPoints: spent, availablePoints: Math.max(0, earned - spent) };
}

export function stateView(s) {
  expireAppeals(s);
  const appeals = s.appeals.map((a) => appealView(s, a));
  const active = appeals.filter((a) => ACTIVE.includes(a.status));
  const eligible = s.donors.filter((d) => d.available && d.consent !== false && d.daysSinceLastDonation >= 56);
  const scoreboard = s.donors
    .map((d) => ({ ...d, ...donorPoint(d), ...donorPoints(s, d) }))
    .sort((a, b) => b.earnedPoints - a.earnedPoints || b.donations - a.donations);
  const byType = BLOOD.map((t) => ({
    type: t,
    donors: eligible.filter((d) => d.bloodType === t).length,
    demand: active.filter((a) => a.bloodType === t).reduce((n, a) => n + a.remaining, 0),
  }));
  const funnel = appeals.reduce((acc, a) => {
    for (const k of Object.keys(acc)) acc[k] += a.funnel[k];
    return acc;
  }, { alerted: 0, accepted: 0, arrived: 0, donated: 0, declined: 0, noReply: 0, awaiting: 0 });
  const decided = appeals.filter((a) => a.verifiedAt || ["rejected", "expired"].includes(a.status));
  const finished = appeals.filter((a) => ["closed", "covered"].includes(a.status));
  return {
    appeals, donors: s.donors.map((d) => ({ ...d, ...donorPoint(d), ...donorPoints(s, d) })), audit: s.audit,
    scoreboard, rewards: REWARDS, redemptions: s.redemptions || [],
    synthetic: true,
    demo: s.demo ? { ...s.demo, steps: DEMO_STEPS } : null,
    stats: {
      activeAppeals: active.length,
      pendingVerification: appeals.filter((a) => a.status === "pending_verification").length,
      unitsStillNeeded: active.reduce((n, a) => n + a.remaining, 0),
      eligibleDonors: eligible.length,
      totalDonors: s.donors.length,
      alertsSent: funnel.alerted,
      closedAppeals: appeals.filter((a) => a.status === "closed").length,
      rejectedAppeals: appeals.filter((a) => a.status === "rejected").length,
      expiredAppeals: appeals.filter((a) => a.status === "expired").length,
      duplicatesFlagged: appeals.filter((a) => a.duplicateOf).length,
      byType, funnel,
      metrics: {
        responseRate: funnel.alerted ? Math.round(((funnel.alerted - funnel.awaiting) / funnel.alerted) * 100) : null,
        acceptanceRate: funnel.alerted ? Math.round((funnel.accepted / funnel.alerted) * 100) : null,
        donationRate: funnel.accepted ? Math.round((funnel.donated / funnel.accepted) * 100) : null,
        verificationRate: decided.length ? Math.round((appeals.filter((a) => a.verifiedAt).length / decided.length) * 100) : null,
        medianVerifyMinutes: median(appeals.filter((a) => a.verifiedAt).map((a) => Math.round((a.verifiedAt - a.createdAt) / 60000))),
        medianCoverMinutes: median(appeals.filter((a) => a.coveredAt && a.verifiedAt).map((a) => Math.round((a.coveredAt - a.verifiedAt) / 60000))),
        alertsPerFinished: finished.length ? Math.round((finished.reduce((n, a) => n + a.funnel.alerted, 0) / finished.length) * 10) / 10 : null,
        unitsDonated: funnel.donated,
      },
    },
  };
}

// Parse a forwarded WhatsApp appeal into structured fields + risk flags.
export function parseAppealText(text) {
  const t = String(text || "").slice(0, 2000);
  const typeMatch = t.toUpperCase().match(/\b(AB|A|B|O)\s*([+-]|NEG(?:ATIF)?|POS(?:ITIF)?)(?![A-Z0-9])/);
  const sign = typeMatch ? (typeMatch[2].startsWith("NEG") || typeMatch[2] === "-" ? "-" : "+") : null;
  const wordUnits = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };
  const unitsMatch = t.match(/(\d+)\s*(poches?|unités?|unites?|sacs?)/i)
    || t.toLowerCase().match(/\b(un|une|deux|trois|quatre|cinq)\s+(poches?|unités?|unites?|sacs?)\b/);
  const hospitalMatch = t.match(/(CHU\s+[\wÀ-ÿ' -]+|Hôpital\s+[\wÀ-ÿ' -]+|Clinique\s+[\wÀ-ÿ' -]+)/i);
  const flags = [];
  if (!typeMatch) flags.push("Groupe sanguin introuvable");
  if (!unitsMatch) flags.push("Nombre d'unités introuvable");
  if (!hospitalMatch) flags.push("Hôpital non identifié");
  if (/partagez|transfér|forward/i.test(t)) flags.push("Message transféré, source d'origine inconnue");
  if (!/(aujourd|demain|avant|sous|h\b|heure)/i.test(t)) flags.push("Aucun délai mentionné, risque d'appel périmé");
  return {
    bloodType: typeMatch ? typeMatch[1] + sign : null,
    unitsNeeded: unitsMatch ? Math.min(10, wordUnits[unitsMatch[1].toLowerCase()] || parseInt(unitsMatch[1], 10)) : null,
    hospital: hospitalMatch ? hospitalMatch[1].trim().replace(/\s+(Casablanca|aujourd|demain|partagez|avant|sous).*$/i, "").slice(0, 80) : null,
    flags,
  };
}

const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const tokens = (t) => new Set(norm(t).split(" ").filter((w) => w.length > 2));

// Duplicate detection: same blood type and hospital on an active appeal,
// or a near-identical forwarded text. Flagged, never auto-diffused.
export function findDuplicates(s, input, excludeId = null) {
  expireAppeals(s);
  const parsed = parseAppealText(input.rawText || "");
  const bloodType = input.bloodType || parsed.bloodType;
  const hospital = norm(input.hospital || parsed.hospital);
  const rawTokens = tokens(input.rawText);
  return s.appeals
    .filter((a) => a.id !== excludeId && ACTIVE.includes(a.status))
    .map((a) => {
      const reasons = [];
      if (bloodType && a.bloodType === bloodType && hospital && (norm(a.hospital) === hospital || norm(a.hospital).includes(hospital) || hospital.includes(norm(a.hospital))))
        reasons.push(`Même groupe ${a.bloodType} et même hôpital que ${a.code}`);
      if (rawTokens.size > 4) {
        const other = tokens(a.rawText);
        const shared = [...rawTokens].filter((w) => other.has(w)).length;
        if (shared / Math.max(rawTokens.size, other.size) > 0.55) reasons.push(`Texte quasi identique à ${a.code}`);
      }
      return reasons.length ? { id: a.id, code: a.code, status: a.status, hospital: a.hospital, bloodType: a.bloodType, reasons } : null;
    })
    .filter(Boolean);
}

export function createAppeal(s, input, actor) {
  expireAppeals(s);
  if (s.appeals.length >= 60) throw new Error("Limite de démo atteinte: réinitialisez les données synthétiques");
  input = input && typeof input === "object" ? input : {};
  const parsed = parseAppealText(input.rawText || "");
  const bloodType = BLOOD.includes(input.bloodType) ? input.bloodType : parsed.bloodType;
  if (!bloodType) throw new Error("Groupe sanguin requis");
  if (!input.hospital && !parsed.hospital) throw new Error("Hôpital requis");
  const duplicates = findDuplicates(s, { ...input, bloodType });
  const now = Date.now();
  const deadlineHours = Math.max(1, Math.min(168, Number(input.deadlineHours) || 12));
  const appeal = {
    id: "a" + (++s.seq), code: "9TR-" + (1042 + (s.seq - 100)),
    bloodType, unitsNeeded: Math.max(1, Math.min(10, Number(input.unitsNeeded) || parsed.unitsNeeded || 1)),
    hospital: clean(input.hospital || parsed.hospital, 80), city: clean(input.city, 40, "Casablanca") || "Casablanca",
    service: clean(input.service, 60, "Non précisé") || "Non précisé", urgency: ["critique", "urgent", "standard"].includes(input.urgency) ? input.urgency : "urgent",
    deadlineHours, expiresAt: now + deadlineHours * HOUR,
    source: clean(input.source, 40, "Saisie coordinateur") || "Saisie coordinateur", rawText: String(input.rawText || "").slice(0, 600),
    parseFlags: [...parsed.flags, ...duplicates.map((d) => `Doublon possible de ${d.code}: ${d.reasons.join(", ")}. Vérifier avant toute diffusion.`)],
    duplicateOf: duplicates[0]?.code || null,
    status: "pending_verification", checks: { hospital: false, typeUnits: false, deadline: false },
    waves: [], wavesSent: 0, replies: {}, createdAt: now, verifiedAt: null, coveredAt: null,
    closedAt: null, expiredAt: null, coordinator: null, verification: null, rejectReason: null,
  };
  s.appeals.unshift(appeal);
  log(s, actor, "intake", appeal, duplicates.length
    ? `Appel ${appeal.bloodType} structuré, doublon possible de ${duplicates[0].code} signalé. Diffusion bloquée.`
    : `Appel ${appeal.bloodType} structuré (${appeal.source}). Diffusion bloquée en attente de vérification.`);
  return appeal;
}

function find(s, id) {
  const a = s.appeals.find((x) => x.id === id);
  if (!a) throw new Error("Appel introuvable");
  return a;
}
export function verifyAppeal(s, id, checks, actor) {
  expireAppeals(s);
  const a = find(s, id);
  if (a.status === "expired") throw new Error("Appel expiré: le délai est dépassé, vérification et diffusion bloquées par le serveur");
  if (a.status !== "pending_verification") throw new Error("Cet appel n'est plus en attente de vérification");
  a.checks = { hospital: checks?.hospital === true, typeUnits: checks?.typeUnits === true, deadline: checks?.deadline === true };
  if (!a.checks.hospital || !a.checks.typeUnits || !a.checks.deadline)
    throw new Error("Les trois confirmations humaines sont obligatoires avant toute alerte");
  a.status = "mobilising"; a.verifiedAt = Date.now(); a.coordinator = actor;
  a.verification = {
    by: actor, at: a.verifiedAt, method: "Appel téléphonique au service demandeur",
    hospitalContact: `${a.service}, ${a.hospital}, joint de vive voix`,
    checks: { ...a.checks },
  };
  log(s, actor, "verified", a, `Vérifié par ${actor} par appel au service: hôpital, groupe/unités et délai confirmés. Mobilisation autorisée.`);
  return a;
}
export function rejectAppeal(s, id, reason, actor) {
  expireAppeals(s);
  const a = find(s, id);
  if (!["pending_verification", "mobilising"].includes(a.status)) throw new Error("Appel déjà terminé");
  a.status = "rejected"; a.closedAt = Date.now(); a.rejectReason = String(reason || "Non vérifiable").slice(0, 200); a.coordinator = actor;
  log(s, actor, "rejected", a, `Rejeté: ${a.rejectReason} Aucune alerte supplémentaire.`);
  return a;
}
export function sendWave(s, id, actor) {
  expireAppeals(s);
  const a = find(s, id);
  if (a.status === "expired") throw new Error("Appel expiré: aucune vague ne peut partir après le délai");
  if (a.status !== "mobilising") throw new Error("Vérification humaine requise avant toute vague");
  const view = appealView(s, a);
  if (!view.nextWaveSize) throw new Error("Tous les donneurs compatibles éligibles ont été alertés");
  const waveDonors = view.ranked.filter((d) => view.nextWaveDonors.includes(d.id));
  a.waves.push(view.nextWaveDonors);
  a.wavesSent = a.waves.length;
  const avg = Math.round((waveDonors.reduce((n, d) => n + (d.responseRate ?? 0.5), 0) / waveDonors.length) * 100);
  log(s, actor, "wave", a, `Vague ${a.wavesSent}: ${waveDonors.length} donneurs alertés (${waveDonors.map((d) => d.name).join(", ")}), taille calculée pour ${view.remaining} unité(s) restante(s) à ${avg}% de réponse historique.`);
  return a;
}

const TRANSITIONS = {
  notified: ["accepted", "declined", "no_reply"],
  no_reply: ["accepted", "declined"],
  accepted: ["arrived", "declined"],
  arrived: ["donated"],
  declined: [], donated: [],
};
export function recordReply(s, id, donorId, reply, actor) {
  expireAppeals(s);
  const a = find(s, id);
  if (a.status === "expired") throw new Error("Appel expiré: réponses bloquées, les partages doivent s'arrêter");
  if (!["mobilising", "covered"].includes(a.status)) throw new Error("Réponses bloquées: cet appel n'est plus en mobilisation");
  if (!["accepted", "arrived", "donated", "declined", "no_reply"].includes(reply)) throw new Error("Réponse invalide");
  const alerted = (a.waves || []).flat().includes(donorId);
  const base = s.donors.find((d) => d.id === donorId);
  if (!alerted || !base) throw new Error("Ce donneur n'a pas été alerté pour cet appel");
  const donor = { ...base, state: a.replies[donorId] || "notified" };
  if (!TRANSITIONS[donor.state]?.includes(reply))
    throw new Error(`Transition impossible: ${donor.state} vers ${reply}`);
  a.replies[donorId] = reply;
  if (reply === "donated") base.donations = (base.donations || 0) + 1;
  const label = { accepted: "confirme, unité sécurisée", arrived: "est arrivé au centre", donated: "a donné, poche collectée", declined: "indisponible", no_reply: "sans réponse" }[reply];
  const f = funnelCounts(a);
  log(s, actor, "reply", a, `${donor.name} (${donor.bloodType}, ${donor.area}) ${label}. Alertés ${f.alerted}, confirmés ${f.accepted}, arrivés ${f.arrived}, donnés ${f.donated}.`);
  if (confirmedCount(a) >= a.unitsNeeded && a.status === "mobilising") {
    a.status = "covered"; a.coveredAt = Date.now();
    log(s, "9atra", "covered", a, "Besoin couvert. En attente de clôture par le coordinateur, aucune nouvelle vague.");
  } else if (confirmedCount(a) < a.unitsNeeded && a.status === "covered") {
    a.status = "mobilising"; a.coveredAt = null;
    log(s, "9atra", "reopened", a, "Une confirmation est tombée: besoin de nouveau ouvert, mobilisation reprise, clôture bloquée.");
  }
  return a;
}
export function closeAppeal(s, id, actor) {
  expireAppeals(s);
  const a = find(s, id);
  if (a.status !== "covered" || confirmedCount(a) < a.unitsNeeded) throw new Error("Clôture possible seulement quand le besoin est couvert");
  a.status = "closed"; a.closedAt = Date.now();
  const f = funnelCounts(a);
  log(s, actor, "closed", a, `${f.donated}/${a.unitsNeeded} unités données, ${f.alerted} donneurs alertés au total. Appel clôturé, les partages s'arrêtent ici.`);
  return a;
}
export function addDonor(s, input, actor) {
  input = input && typeof input === "object" ? input : {};
  if (s.donors.length >= 120) throw new Error("Limite de démo atteinte: réinitialisez les données synthétiques");
  if (typeof input.name !== "string" || !input.name.trim()) throw new Error("Nom requis");
  if (!BLOOD.includes(input.bloodType)) throw new Error("Groupe sanguin invalide");
  const donor = {
    id: "d" + (++s.seq), name: input.name.trim().slice(0, 40), bloodType: input.bloodType,
    area: clean(input.area, 40, "Casablanca") || "Casablanca", distanceKm: Math.max(0.5, Math.min(60, Number(input.distanceKm) || 5)),
    available: input.available !== false, daysSinceLastDonation: Math.min(3650, Math.max(0, Number.isFinite(Number(input.daysSinceLastDonation)) && input.daysSinceLastDonation !== "" ? Number(input.daysSinceLastDonation) : 120)),
    responseRate: 0.75, donations: 0, consent: true,
  };
  s.donors.unshift(donor);
  log(s, actor, "donor", null, `Donneur ${donor.name} (${donor.bloodType}, ${donor.area}) inscrit au registre, consentement enregistré.`);
  return donor;
}
export function redeemReward(s, donorId, rewardId, actor) {
  const donor = s.donors.find((d) => d.id === donorId);
  if (!donor) throw new Error("Donneur introuvable");
  const reward = REWARDS.find((r) => r.id === rewardId);
  if (!reward) throw new Error("Récompense introuvable");
  const pts = donorPoints(s, donor);
  if (pts.availablePoints < reward.cost) {
    throw new Error(`Points insuffisants (${pts.availablePoints}/${reward.cost} pts)`);
  }
  s.redemptions ||= [];
  const voucher = {
    id: "rwd-" + (++s.seq),
    code: `9TR-RWD-${1000 + s.seq}`,
    donorId: donor.id,
    donorName: donor.name,
    bloodType: donor.bloodType,
    rewardId: reward.id,
    rewardTitle: reward.title,
    cost: reward.cost,
    at: Date.now(),
  };
  s.redemptions.unshift(voucher);
  if (s.redemptions.length > 100) s.redemptions.length = 100;
  log(s, actor, "reward", null, `${donor.name} a échangé ${reward.cost} pts contre « ${reward.title} » (bon ${voucher.code}).`);
  return voucher;
}
export function toggleDonor(s, id, actor) {
  const d = s.donors.find((x) => x.id === id);
  if (!d) throw new Error("Donneur introuvable");
  d.available = !d.available;
  log(s, actor, "donor", null, `${d.name} ${d.available ? "de nouveau disponible" : "mis en pause, ne recevra aucune alerte"}.`);
  return d;
}

// Deterministic seeded demo scenario for the FORWARD pitch. Lancer démo
// resets to the exact same seed every time, then each Étape suivante click
// applies one scripted, reproducible beat on appeal 9TR-1042 (O-, 2 units,
// CHU Ibn Rochd): verify, wave 1, mixed replies, wave 2, covered, donated,
// closed. Same donors, same order, same outcome on every run.
export const DEMO_STEPS = [
  { fr: "Appel WhatsApp reçu, structuré, diffusion bloquée", ar: "توصلنا بنداء واتساب، تْنظّم، والانتشار محبوس" },
  { fr: "La coordinatrice appelle le CHU et vérifie", ar: "المنسقة كتعيط للمستشفى وكتتحقق" },
  { fr: "Vague 1: 3 donneurs O- proches alertés, pas 240", ar: "الموجة 1: تنبيه 3 متبرعين O- قراب، ماشي 240" },
  { fr: "Réponses: 1 confirme, 1 indisponible, 1 sans réponse", ar: "الردود: 1 أكد، 1 غير متاح، 1 بلا رد" },
  { fr: "Vague 2 dimensionnée à l'unité restante", ar: "الموجة 2 على قد الوحدة اللي بقات" },
  { fr: "Deuxième confirmation, besoin couvert", ar: "تأكيد ثاني، الحاجة تسدّات" },
  { fr: "Arrivées et dons enregistrés au centre", ar: "الوصول والتبرع تسجلو فالمركز" },
  { fr: "Appel clôturé, les partages s'arrêtent", ar: "تسد النداء، والمشاركة كتوقف هنا" },
];

export function startDemo(s) {
  const fresh = seed();
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, fresh);
  s.demo = { active: true, step: 0, total: DEMO_STEPS.length - 1, appealId: "a1", completed: false };
  log(s, "9atra", "demo", s.appeals.find((a) => a.id === "a1"), "Démo lancée: scénario déterministe réinitialisé, appel 9TR-1042 en attente de vérification humaine.");
  return s;
}

export function advanceDemo(s, actor = "Nadia (coord.)") {
  if (!s.demo?.active) startDemo(s);
  if (s.demo.completed) return s;
  const current = s.appeals.find((a) => a.id === s.demo.appealId);
  const expected = ["pending_verification", "mobilising", "mobilising", "mobilising", "mobilising", "covered", "covered"][s.demo.step];
  if (!current || current.status !== expected) { startDemo(s); return s; }
  const a = find(s, s.demo.appealId);
  const next = s.demo.step + 1;
  if (next === 1) verifyAppeal(s, a.id, { hospital: true, typeUnits: true, deadline: true }, actor);
  else if (next === 2) sendWave(s, a.id, actor);
  else if (next === 3) {
    const [d1, d2, d3] = a.waves[0];
    recordReply(s, a.id, d1, "accepted", actor);
    recordReply(s, a.id, d2, "declined", actor);
    recordReply(s, a.id, d3, "no_reply", actor);
  } else if (next === 4) sendWave(s, a.id, actor);
  else if (next === 5) recordReply(s, a.id, a.waves[1][0], "accepted", actor);
  else if (next === 6) {
    const accepted = Object.entries(a.replies).filter(([, r]) => r === "accepted").map(([id]) => id);
    for (const id of accepted) { recordReply(s, a.id, id, "arrived", actor); recordReply(s, a.id, id, "donated", actor); }
  } else if (next === 7) closeAppeal(s, a.id, actor);
  s.demo.step = next;
  s.demo.completed = next >= DEMO_STEPS.length - 1;
  return s;
}
