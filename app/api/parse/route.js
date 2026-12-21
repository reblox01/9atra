import { parseAppealText } from "../../../lib/platform.mjs";
export async function POST(req) {
  const { text } = await req.json().catch(() => ({}));
  return Response.json(parseAppealText(text || ""));
}
