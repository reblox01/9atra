// 9atra auth: scrypt password hashing, hashed session tokens, httpOnly cookie.
// Synthetic demo scope: users/sessions in memory (globalThis), reset on cold
// start. Production needs a database, email verification and MFA for
// coordinators. Coordinator accounts are seeded only, never self-signup:
// dispatch power must be granted, not claimed.
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

export const ROLES = ["coordinator", "donor", "public"];
export const DEMO_ACCOUNTS = [
  { name: "Nadia Benali", email: "nadia@9atra.demo", password: "demo1234", role: "coordinator", bloodType: null, area: "Casablanca" },
  { name: "Yassine El Amrani", email: "yassine@9atra.demo", password: "demo1234", role: "donor", bloodType: "O-", area: "Maârif" },
];
const SESSION_MS = 7 * 86400000;

export function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(String(password), salt, 64).toString("hex");
  return { salt, hash };
}
export function verifyPassword(password, salt, expectedHex) {
  const actual = Buffer.from(scryptSync(String(password), salt, 64).toString("hex"), "hex");
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
const tokenHash = (token) => createHash("sha256").update(token).digest("hex");

function authStore() {
  if (!globalThis.__9atraAuth) {
    const users = new Map(), sessions = new Map();
    for (const a of DEMO_ACCOUNTS) {
      const { salt, hash } = hashPassword(a.password);
      users.set(a.email, { id: "u-" + a.role, name: a.name, email: a.email, role: a.role, bloodType: a.bloodType, area: a.area, salt, hash, createdAt: Date.now(), demo: true });
    }
    globalThis.__9atraAuth = { users, sessions, seq: 100 };
  }
  return globalThis.__9atraAuth;
}
export function resetAuthForTests() { delete globalThis.__9atraAuth; return authStore(); }
const pub = (u) => u && ({ id: u.id, name: u.name, email: u.email, role: u.role, bloodType: u.bloodType, area: u.area, demo: !!u.demo });

export function signup({ name, email, password, role = "donor", bloodType = null, area = "" } = {}) {
  const s = authStore();
  name = String(name || "").trim().slice(0, 60);
  email = String(email || "").trim().toLowerCase().slice(0, 120);
  if (name.length < 2) throw new Error("Nom requis (2 caractères minimum)");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email invalide");
  if (String(password || "").length < 8) throw new Error("Mot de passe: 8 caractères minimum");
  if (!["donor", "public"].includes(role))
    throw new Error("Les comptes coordinateur sont créés par l'équipe 9atra, pas en libre inscription");
  if (role === "donor" && !["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"].includes(bloodType))
    throw new Error("Groupe sanguin requis pour un compte donneur");
  if (s.users.has(email)) throw new Error("Un compte existe déjà avec cet email, connectez-vous");
  if (s.users.size >= 500) throw new Error("Limite de démo atteinte");
  const { salt, hash } = hashPassword(password);
  const user = { id: "u" + (++s.seq), name, email, role, bloodType: role === "donor" ? bloodType : null, area: String(area || "").trim().slice(0, 40), salt, hash, createdAt: Date.now(), demo: false };
  s.users.set(email, user);
  return { user: pub(user), token: createSession(user) };
}
export function login({ email, password } = {}) {
  const s = authStore();
  const user = s.users.get(String(email || "").trim().toLowerCase());
  // Same error + same scrypt cost whether the account exists or not.
  const ok = user ? verifyPassword(password || "", user.salt, user.hash)
    : (scryptSync(String(password || ""), "0".repeat(32), 64), false);
  if (!ok) throw new Error("Email ou mot de passe incorrect");
  return { user: pub(user), token: createSession(user) };
}
function createSession(user) {
  const s = authStore();
  const token = randomBytes(32).toString("hex");
  s.sessions.set(tokenHash(token), { userEmail: user.email, expiresAt: Date.now() + SESSION_MS });
  if (s.sessions.size > 2000) s.sessions.clear();
  return token;
}
export function userForToken(token) {
  if (!token || typeof token !== "string" || token.length > 128) return null;
  const s = authStore();
  const sess = s.sessions.get(tokenHash(token));
  if (!sess || sess.expiresAt < Date.now()) { if (sess) s.sessions.delete(tokenHash(token)); return null; }
  return pub(s.users.get(sess.userEmail));
}
export function logout(token) {
  if (token) authStore().sessions.delete(tokenHash(String(token)));
}
export function sessionCookie(token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `9atra_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${secure}`;
}
export const clearedCookie = () =>
  `9atra_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
export function tokenFromRequest(req) {
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.match(/^Bearer\s+([a-f0-9]{64})$/i);
  if (bearer) return bearer[1];
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(/(?:^|;\s*)9atra_session=([a-f0-9]{64})/);
  return m ? m[1] : null;
}
export function currentUser(req) { return userForToken(tokenFromRequest(req)); }
