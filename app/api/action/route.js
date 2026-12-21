import { store, stateView, createAppeal, verifyAppeal, rejectAppeal, sendWave, recordReply, closeAppeal, addDonor, toggleDonor, resetStore, startDemo, advanceDemo } from "../../../lib/platform.mjs";
import { rateLimited, readJson } from "../../../lib/guard.mjs";
import { currentUser } from "../../../lib/auth.mjs";
export const dynamic = "force-dynamic";
// Real session auth (scrypt + hashed httpOnly session cookie, lib/auth.mjs).
// No session = public visitor. Role comes from the account, never a header.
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
  try {
    if (action === "createAppeal") createAppeal(s, input || {}, actor);
    else if (action === "verify") verifyAppeal(s, appealId, checks, actor);
    else if (action === "reject") rejectAppeal(s, appealId, reason, actor);
    else if (action === "wave") sendWave(s, appealId, actor);
    else if (action === "reply") recordReply(s, appealId, donorId, reply, actor);
    else if (action === "close") closeAppeal(s, appealId, actor);
    else if (action === "addDonor") addDonor(s, input || {}, actor);
    else if (action === "toggleDonor") toggleDonor(s, donorId, actor);
    else if (action === "reset") return Response.json(stateView(resetStore()));
    else if (action === "demoStart") startDemo(s);
    else if (action === "demoNext") advanceDemo(s, actor);
    return Response.json(stateView(s));
  } catch (e) { return Response.json({ error: e.message }, { status: 422 }); }
}
