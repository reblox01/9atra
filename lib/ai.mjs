import { spawn } from "node:child_process";
import path from "node:path";
import { stateView } from "./platform.mjs";

const CACHE_TTL_MS = 60_000;
const BLOOD_TYPES = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const BASE_DEMAND = {
  "O+": 11.0, "O-": 3.5, "A+": 9.5, "A-": 2.8,
  "B+": 3.8, "B-": 1.2, "AB+": 1.5, "AB-": 0.8,
};

function aiCache() {
  if (!globalThis.__9atraAiCache) {
    globalThis.__9atraAiCache = { key: "", data: null, at: 0 };
  }
  return globalThis.__9atraAiCache;
}

function runPythonInfer(payload) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(process.cwd(), "ai models", "infer.py");
    const proc = spawn("python", [scriptPath], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error("AI inference timeout"));
    }, 15_000);

    proc.stdout.on("data", (chunk) => { out += chunk.toString(); });
    proc.stderr.on("data", (chunk) => { err += chunk.toString(); });
    proc.on("error", (e) => { clearTimeout(timer); reject(e); });
    proc.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(err || `infer.py exited ${code}`));
      try {
        resolve(JSON.parse(out));
      } catch (e) {
        reject(e);
      }
    });

    proc.stdin.write(JSON.stringify(payload));
    proc.stdin.end();
  });
}

function computeJsFallback(eligibleCounts, activeDemand, donors) {
  const now = new Date();
  const forecasts = BLOOD_TYPES.map((bt) => {
    const base = (BASE_DEMAND[bt] || 3.0) + (activeDemand[bt] || 0) * 0.6;
    const daily = [];
    for (let offset = 1; offset <= 7; offset++) {
      const dt = new Date(now.getTime() + offset * 86400000);
      const dow = dt.getDay();
      const weekendBoost = dow === 0 || dow === 6 ? 1.12 : 1.0;
      const units = Math.round(base * weekendBoost * 10) / 10;
      daily.push({ date: dt.toISOString().slice(0, 10), units });
    }
    const tomorrowUnits = daily[0].units;
    const weekUnits = Math.round(daily.reduce((sum, d) => sum + d.units, 0) * 10) / 10;
    const avail = eligibleCounts[bt] || 0;
    const risk = tomorrowUnits > Math.max(2.0, avail * 0.9)
      ? "critique"
      : tomorrowUnits > Math.max(1.5, avail * 0.6) ? "élevé" : "normal";
    return { bloodType: bt, tomorrowUnits, weekUnits, eligibleDonors: avail, risk, daily };
  });

  const scores = {};
  for (const d of donors) {
    const distFactor = Math.max(0, 1 - Math.min(d.distanceKm || 4, 20) / 25);
    const recencyFactor = Math.min(1, (d.daysSinceLastDonation || 90) / 180);
    const histFactor = Math.min(1, (d.donations || 1) / 6);
    const prob = 0.25 + 0.35 * distFactor + 0.2 * recencyFactor + 0.15 * histFactor;
    scores[d.id] = Math.round(Math.min(0.96, Math.max(0.15, prob)) * 1000) / 10;
  }

  return {
    forecastModel: "Estimation statistique (mode JS)",
    matcherModel: "Scoring propension (mode JS)",
    generatedAt: Date.now(),
    forecasts,
    scores,
  };
}

export async function getAiInsights(store) {
  const view = stateView(store);
  const eligibleCounts = {};
  const activeDemand = {};
  for (const row of view.stats.byType) {
    eligibleCounts[row.type] = row.donors;
    activeDemand[row.type] = row.demand;
  }

  const cacheKey = JSON.stringify({
    eligibleCounts,
    activeDemand,
    donors: store.donors.length,
  });

  const cache = aiCache();
  if (cache.data && cache.key === cacheKey && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.data;
  }

  const payload = {
    mode: "all",
    eligibleCounts,
    activeDemand,
    donors: store.donors.map((d) => ({
      id: d.id,
      bloodType: d.bloodType,
      distanceKm: d.distanceKm,
      donations: d.donations ?? 1,
      daysSinceLastDonation: d.daysSinceLastDonation,
      daysSinceLastAlert: 30,
    })),
  };

  try {
    const res = await runPythonInfer(payload);
    cache.key = cacheKey;
    cache.data = res;
    cache.at = Date.now();
    return res;
  } catch {
    const fallback = computeJsFallback(eligibleCounts, activeDemand, payload.donors);
    cache.key = cacheKey;
    cache.data = fallback;
    cache.at = Date.now();
    return fallback;
  }
}

export function aiRewardRecommendation(insights, donor, rewards = []) {
  if (!donor || !rewards.length) return null;
  const forecast = (insights?.forecasts || []).find((f) => f.bloodType === donor.bloodType);
  const bonusMultiplier = forecast?.risk === "critique" ? 1.5 : forecast?.risk === "élevé" ? 1.25 : 1.0;
  const bonusLabel = bonusMultiplier > 1
    ? `⚡ Bonus IA x${bonusMultiplier} (${donor.bloodType} en risque ${forecast.risk})`
    : null;

  const avail = donor.availablePoints ?? 0;
  const affordable = rewards.filter((r) => avail >= r.cost);
  let picked = null;
  let reason = "";
  let reasonAr = "";

  if ((donor.distanceKm ?? 0) >= 4 && affordable.some((r) => r.id === "r2")) {
    picked = affordable.find((r) => r.id === "r2");
    reason = `Vous êtes à ${donor.distanceKm} km : ce bon couvre votre trajet vers le centre.`;
    reasonAr = `أنت على بعد ${donor.distanceKm} كم: هذه القسيمة تغطي تنقلك للمركز.`;
  } else if (affordable.length > 0) {
    picked = affordable[affordable.length - 1];
    reason = `Meilleur avantage santé débloqué avec vos ${avail} points.`;
    reasonAr = `أفضل امتياز صحي متاح بنقاطك الحالية (${avail} نقطة).`;
  } else {
    picked = rewards[0];
    const missing = Math.max(0, picked.cost - avail);
    reason = `Plus que ${missing} pts pour débloquer « ${picked.title} ».`;
    reasonAr = `تبقّى لك ${missing} نقطة لفتح « ${picked.titleAr} ».`;
  }

  return {
    bonusMultiplier,
    bonusLabel,
    recommendedRewardId: picked.id,
    recommendedTitle: picked.title,
    recommendedTitleAr: picked.titleAr,
    reason,
    reasonAr,
  };
}
