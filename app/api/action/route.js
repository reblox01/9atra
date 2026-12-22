import { store, stateView, createAppeal, verifyAppeal, rejectAppeal, sendWave, recordReply, closeAppeal, addDonor, toggleDonor, resetStore, startDemo, advanceDemo } from "../../../lib/platform.mjs";
import { dispatchPushNotifications } from "../../../lib/notifications.mjs";
import { rateLimited, readJson } from "../../../lib/guard.mjs";
import { currentUser } from "../../../lib/auth.mjs";
export const dynamic = "force-dynamic";
const HOSPITAL_CODES = new Set(["CHU-2026", "KHALIFA-2026", "CASA-SANG", "9ATRA-HOSP"]);
// Real session auth (scrypt + hashed httpOnly session cookie, lib/auth.mjs).
// Every action requires a logged-in user; creating a blood appeal requires a valid hospital code.
const RULES = {
  createAppeal: ["coordinator", "public", "donor"],
  verify: ["coordinator"], reject: ["coordinator"], wave: ["coordinator"], close: ["coordinator"],
  reply: ["coordinator", "donor"], addDonor: ["coordinator", "donor"], toggleDonor: ["coordinator", "donor"],
  reset: ["coordinator"], demoStart: ["coordinator"], demoNext: ["coordinator"],
};
const ACTORS = { coordinator: "Nadia (coord.)", donor: "Donneur", public: "Public" };
const SLOW = new Set(["createAppeal", "addDonor", "reset", "demoStart"]);
export async function POST(req) {
  const user = currentUser(req);
  const role = user?.role || "public";
  const { body, error, status } = await readJson(req);
  if (error) return Response.json({ error }, { status });
  const { action, appealId, donorId, reply, checks, reason, input } = body || {};
  if (typeof action !== "string" || !Object.hasOwn(RULES, action))
    return Response.json({ error: "Action inconnue" }, { status: 400 });
  if (!RULES[action].includes(role))
    return Response.json({ error: user ? `Rôle ${role}: action réservée au coordinateur humain.` : "Connectez-vous avec un compte coordinateur pour cette action." }, { status: 403 });
  if (rateLimited(req, SLOW.has(action) ? "slow" : "action", SLOW.has(action) ? 20 : 180))
    return Response.json({ error: "Trop de requêtes, réessayez dans une minute" }, { status: 429 });
  const s = store(); const actor = user ? `${user.name} (${role === "coordinator" ? "coord." : role})` : ACTORS[role];
  if (role === "donor" && (action === "toggleDonor" || action === "reply")) {
    const target = s.donors.find((d) => d.id === donorId);
    const ownsDonor = target && (target.name === user?.name || (user?.demo && target.bloodType === user?.bloodType));
    if (!ownsDonor) {
      return Response.json({ error: "Action non autorisée sur un autre profil donneur." }, { status: 403 });
    }
  }
  try {
    if (action === "createAppeal") {
      const code = String(input?.hospitalCode || "").trim().toUpperCase();
      if (!HOSPITAL_CODES.has(code)) {
        return Response.json({ error: "Code hôpital invalide ou manquant. Demandez le code au service hospitalier." }, { status: 422 });
      }
      createAppeal(s, { ...(input || {}), source: `${input?.source || "Demande"} · Code ${code}` }, actor);
    }
    else if (action === "verify") verifyAppeal(s, appealId, checks, actor);
    else if (action === "reject") rejectAppeal(s, appealId, reason, actor);
    else if (action === "wave") { sendWave(s, appealId, actor); dispatchPushNotifications(s); }
    else if (action === "reply") recordReply(s, appealId, donorId, reply, actor);
    else if (action === "close") closeAppeal(s, appealId, actor);
    else if (action === "addDonor") addDonor(s, input || {}, actor);
    else if (action === "toggleDonor") toggleDonor(s, donorId, actor);
    else if (action === "reset") return Response.json(stateView(resetStore()));
    else if (action === "demoStart") startDemo(s);
    else if (action === "demoNext") { advanceDemo(s, actor); dispatchPushNotifications(s); }
    return Response.json(stateView(s));
  } catch (e) { return Response.json({ error: e.message }, { status: 422 }); }
}
