import { signup, login, logout, currentUser, sessionCookie, clearedCookie, tokenFromRequest, DEMO_ACCOUNTS } from "../../../lib/auth.mjs";
import { rateLimited, rateLimitedKey, readJson } from "../../../lib/guard.mjs";
export const dynamic = "force-dynamic";
export async function GET(req) {
  return Response.json({ user: currentUser(req), demoAccounts: DEMO_ACCOUNTS.map(({name,email,password,role})=>({name,email,password,role})) });
}
export async function POST(req) {
  if (rateLimited(req, "auth", 30)) return Response.json({ error: "Trop de tentatives, réessayez dans une minute" }, { status: 429 });
  const { body, error, status } = await readJson(req);
  if (error) return Response.json({ error }, { status });
  const targetEmail = String(body?.email || "").trim().toLowerCase().slice(0, 120);
  if (targetEmail && rateLimitedKey(`auth-email:${targetEmail}`, 12)) {
    return Response.json({ error: "Trop de tentatives sur ce compte, réessayez dans une minute" }, { status: 429 });
  }
  try {
    if (body.action === "logout") { logout(tokenFromRequest(req)); return Response.json({ user: null }, { headers: { "Set-Cookie": clearedCookie() } }); }
    const r = body.action === "signup" ? signup(body) : body.action === "login" ? login(body) : null;
    if (!r) return Response.json({ error: "Action inconnue" }, { status: 400 });
    const payload = req.headers.get("x-client") === "mobile" ? { user: r.user, token: r.token } : { user: r.user };
    return Response.json(payload, { headers: { "Set-Cookie": sessionCookie(r.token) } });
  } catch (e) { return Response.json({ error: e.message }, { status: 422 }); }
}
