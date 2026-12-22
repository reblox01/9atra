import { store, stateView } from "../../../lib/platform.mjs";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json(stateView(store()));
}
