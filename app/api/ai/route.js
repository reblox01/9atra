import { store } from "../../../lib/platform.mjs";
import { getAiInsights } from "../../../lib/ai.mjs";
import { rateLimited } from "../../../lib/guard.mjs";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (rateLimited(req, "ai", 30)) {
    return Response.json({ error: "Trop de requêtes" }, { status: 429 });
  }
  const s = store();
  const insights = await getAiInsights(s);
  return Response.json(insights);
}
