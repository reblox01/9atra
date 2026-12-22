// Demo abuse guard: per-IP sliding window + body cap. In-memory, synthetic
// demo scope. Production needs real auth and a shared rate limiter.
const buckets = () => (globalThis.__9atraRate ||= new Map());

export function rateLimited(req, key, limit, windowMs = 60000) {
  const realIp = req.headers.get("x-real-ip");
  const fwd = req.headers.get("x-forwarded-for");
  const ip = (realIp || (fwd ? fwd.split(",").pop() : "local") || "local").trim().slice(0, 64);
  const id = `${key}:${ip}`;
  const now = Date.now();
  const hits = (buckets().get(id) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  buckets().set(id, hits);
  if (buckets().size > 5000) buckets().clear();
  return hits.length > limit;
}

export function rateLimitedKey(key, limit, windowMs = 60000) {
  const now = Date.now();
  const hits = (buckets().get(key) || []).filter((t) => now - t < windowMs);
  hits.push(now);
  buckets().set(key, hits);
  if (buckets().size > 5000) buckets().clear();
  return hits.length > limit;
}

export async function readJson(req, maxBytes = 16384) {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) return { error: "Requête trop grande", status: 413 };
  const text = await req.text().catch(() => "");
  if (text.length > maxBytes) return { error: "Requête trop grande", status: 413 };
  try { return { body: text ? JSON.parse(text) : {} }; }
  catch { return { error: "JSON invalide", status: 400 }; }
}
