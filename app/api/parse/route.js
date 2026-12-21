import { parseAppealText, findDuplicates, store } from "../../../lib/platform.mjs";
export const dynamic = "force-dynamic";
export async function POST(req) {
  const { text } = await req.json().catch(() => ({}));
  const parsed = parseAppealText(text || "");
  const duplicates = findDuplicates(store(), { rawText: text || "", bloodType: parsed.bloodType, hospital: parsed.hospital });
  return Response.json({ ...parsed, duplicates });
}
