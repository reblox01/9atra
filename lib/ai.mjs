import { spawn } from "node:child_process";
import path from "node:path";
import { stateView } from "./platform.mjs";

const CACHE_TTL_MS = 60_000;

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
  } catch (e) {
    return {
      forecastModel: "XGBRegressor (fallback)",
      matcherModel: "CalibratedClassifierCV (fallback)",
      generatedAt: Date.now(),
      error: e.message,
      forecasts: [],
      scores: {},
    };
  }
}
