// In-memory Expo Push Token registry + alert feed builder for the React Native donor app.
import { appealView } from "./platform.mjs";

function pushStore() {
  if (!globalThis.__9atraPush) {
    globalThis.__9atraPush = {
      tokens: new Map(), // key: userEmail -> { token, userId, bloodType, name, updatedAt }
      sentAlerts: new Set(), // key: `${appealId}:${donorId}:${state}`
    };
  }
  return globalThis.__9atraPush;
}

export function registerPushToken(user, expoPushToken) {
  if (!user?.email) throw new Error("Authentification requise");
  const t = String(expoPushToken || "").trim();
  if (!t || (!t.startsWith("ExponentPushToken[") && !t.startsWith("ExpoPushToken["))) {
    throw new Error("Token Expo Push invalide");
  }
  const ps = pushStore();
  ps.tokens.set(user.email, {
    token: t,
    userId: user.id,
    name: user.name,
    bloodType: user.bloodType,
    updatedAt: Date.now(),
  });
  return { registered: true, count: ps.tokens.size };
}

export function unregisterPushToken(user) {
  if (!user?.email) return;
  pushStore().tokens.delete(user.email);
}

/**
 * Returns active alerts relevant to the logged-in donor (or matching their blood type / notified wave).
 */
export function donorNotifications(s, user) {
  const appeals = s.appeals
    .filter((a) => ["mobilising", "covered"].includes(a.status))
    .map((a) => appealView(s, a));

  const alerts = [];
  for (const a of appeals) {
    const matched = a.ranked.filter((d) => {
      if (!["notified", "no_reply", "accepted", "arrived"].includes(d.state)) return false;
      if (!user?.bloodType) return true;
      // Match by blood type or name if demo donor
      return d.bloodType === user.bloodType || d.name === user.name;
    });

    for (const d of matched) {
      alerts.push({
        id: `${a.id}:${d.id}`,
        appealId: a.id,
        code: a.code,
        bloodType: a.bloodType,
        hospital: a.hospital,
        service: a.service,
        city: a.city,
        urgency: a.urgency,
        remaining: a.remaining,
        unitsNeeded: a.unitsNeeded,
        confirmed: a.confirmed,
        expiresAt: a.expiresAt,
        publicPath: a.publicPath,
        status: a.status,
        donorId: d.id,
        donorName: d.name,
        donorState: d.state,
        distanceKm: d.distanceKm,
        why: d.why,
        updatedAt: a.verifiedAt || a.createdAt,
      });
    }
  }
  return alerts;
}

/**
 * Sends Expo Push Notifications to registered donor devices when new alerts appear.
 */
export async function dispatchPushNotifications(s) {
  const ps = pushStore();
  if (ps.tokens.size === 0) return { sent: 0 };

  const messages = [];
  for (const a of s.appeals.filter((x) => x.status === "mobilising")) {
    const view = appealView(s, a);
    for (const d of view.ranked) {
      if (d.state !== "notified") continue;
      for (const reg of ps.tokens.values()) {
        if (reg.bloodType && reg.bloodType !== d.bloodType && reg.name !== d.name) continue;
        const key = `${a.id}:${d.id}:${reg.token}`;
        if (ps.sentAlerts.has(key)) continue;
        ps.sentAlerts.add(key);
        messages.push({
          to: reg.token,
          sound: "default",
          priority: "high",
          title: `9atra · Besoin urgent ${view.bloodType}`,
          body: `${view.hospital} (${view.city}) — ${view.remaining} unité${view.remaining > 1 ? "s" : ""} recherchée${view.remaining > 1 ? "s" : ""}.`,
          data: { appealId: a.id, donorId: d.id, code: view.code },
        });
      }
    }
  }

  if (messages.length === 0) return { sent: 0 };
  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(messages),
    });
  } catch {
    // Non-fatal in offline/local environments; polling still delivers alerts
  }
  return { sent: messages.length };
}
