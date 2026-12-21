import { store, stateView, createAppeal, verifyAppeal, rejectAppeal, sendWave, recordReply, closeAppeal, addDonor, toggleDonor, resetStore, startDemo, advanceDemo } from "../../../lib/platform.mjs";
import { rateLimited, readJson } from "../../../lib/guard.mjs";
export const dynamic = "force-dynamic";
// Mock role auth for the synthetic FORWARD demo: x-9atra-role header,
// enforced server-side. This is role simulation, NOT authentication:
// anyone can pick a role in the demo UI. Production needs real accounts.
const RULES = {
  createAppeal: ["coordinator", "public", "donor"],
  verify: ["coordinator"], reject: ["coordinator"], wave: ["coordinator"], close: ["coordinator"],
  reply: ["coordinator", "donor"], addDonor: ["coordinator", "donor"], toggleDonor: ["coordinator", "donor"],
  reset: ["coordinator"], demoStart: ["coordinator"], demoNext: ["coordinator"],
};
const ACTORS = { coordinator: "Nadia (coord.)", donor: "Donneur (démo)", public: "Public (démo)" };
const SLOW = new Set(["createAppeal", "addDonor", "reset", "demoStart"]);
export async function POST(req) {
  const role = req.headers.get("x-9atra-role") || "public";
  if (!Object.hasOwn(ACTORS, role))
    return Response.json({ error: "Rôle inconnu" }, { status: 403 });
  const { body, error, status } = await readJson(req);
  if (error) return Response.json({ error }, { status });
  const { action, appealId, donorId, reply, checks, reason, input } = body || {};
  if (typeof action !== "string" || !Object.hasOwn(RULES, action))
    return Response.json({ error: "Action inconnue" }, { status: 400 });
  if (!RULES[action].includes(role))
    return Response.json({ error: `Rôle ${role}: action réservée au coordinateur humain.` }, { status: 403 });
  if (rateLimited(req, SLOW.has(action) ? "slow" : "action", SLOW.has(action) ? 20 : 180))
    return Response.json({ error: "Trop de requêtes, réessayez dans une minute" }, { status: 429 });
  const s = store(); const actor = ACTORS[role];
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
