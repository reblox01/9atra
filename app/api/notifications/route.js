import { store, stateView } from "../../../lib/platform.mjs";
import { currentUser } from "../../../lib/auth.mjs";
import { readJson, rateLimited } from "../../../lib/guard.mjs";
import { donorNotifications, registerPushToken, unregisterPushToken } from "../../../lib/notifications.mjs";
import { getAiInsights, aiRewardRecommendation } from "../../../lib/ai.mjs";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const user = currentUser(req);
  if (!user) {
    return Response.json({ error: "Authentification requise" }, { status: 401 });
  }
  const s = store();
  const view = stateView(s);
  const alerts = donorNotifications(s, user);
  const matchingDonor = view.scoreboard.find((d) => d.name === user.name || (user.bloodType && d.bloodType === user.bloodType)) || null;
  const insights = await getAiInsights(s);
  const aiRecommendation = aiRewardRecommendation(insights, matchingDonor, view.rewards);
  return Response.json({
    user,
    donorProfile: matchingDonor,
    alerts,
    scoreboard: view.scoreboard.slice(0, 10),
    rewards: view.rewards,
    redemptions: (view.redemptions || []).filter((r) => !matchingDonor || r.donorId === matchingDonor.id).slice(0, 10),
    aiRecommendation,
    serverTime: Date.now(),
  });
}

export async function POST(req) {
  if (rateLimited(req, "notif", 60)) {
    return Response.json({ error: "Trop de requêtes" }, { status: 429 });
  }
  const user = currentUser(req);
  if (!user) {
    return Response.json({ error: "Authentification requise" }, { status: 401 });
  }
  const { body, error, status } = await readJson(req);
  if (error) return Response.json({ error }, { status });

  try {
    if (body.action === "unregister") {
      unregisterPushToken(user);
      return Response.json({ ok: true });
    }
    const res = registerPushToken(user, body.expoPushToken);
    return Response.json({ ok: true, ...res });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 422 });
  }
}
