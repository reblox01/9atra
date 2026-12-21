import { parseAppealText, findDuplicates, store } from "../../../lib/platform.mjs";
import { rateLimited, readJson } from "../../../lib/guard.mjs";
export const dynamic = "force-dynamic";
export async function POST(req) {
  if (rateLimited(req, "parse", 30))
    return Response.json({ error: "Trop de requêtes, réessayez dans une minute" }, { status: 429 });
  const { body, error, status } = await readJson(req, 8192);
  if (error) return Response.json({ error }, { status });
  const text = typeof body?.text === "string" ? body.text.slice(0, 2000) : "";
  const parsed = parseAppealText(text);
  const duplicates = findDuplicates(store(), { rawText: text, bloodType: parsed.bloodType, hospital: parsed.hospital });
  return Response.json({ ...parsed, duplicates });
}
