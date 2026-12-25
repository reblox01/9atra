import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const DEFAULT_URL = Platform.OS === "android" ? "http://10.0.2.2:3000" : "http://localhost:3000";
const KEY_URL = "9atra_server_url";
const KEY_TOKEN = "9atra_auth_token";

export async function getServerUrl() {
  const saved = await AsyncStorage.getItem(KEY_URL);
  return saved || DEFAULT_URL;
}

export async function setServerUrl(url) {
  const clean = String(url || "").trim().replace(/\/+$/, "");
  await AsyncStorage.setItem(KEY_URL, clean || DEFAULT_URL);
  return clean || DEFAULT_URL;
}

export async function getToken() {
  return AsyncStorage.getItem(KEY_TOKEN);
}

export async function setToken(token) {
  if (!token) await AsyncStorage.removeItem(KEY_TOKEN);
  else await AsyncStorage.setItem(KEY_TOKEN, token);
}

async function request(path, { method = "GET", body, token } = {}) {
  const base = await getServerUrl();
  const auth = token ?? (await getToken());
  const headers = { "Content-Type": "application/json", "X-Client": "mobile" };
  if (auth) headers.Authorization = `Bearer ${auth}`;

  const res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erreur serveur (${res.status})`);
  return data;
}

export const api = {
  login: (email, password) => request("/api/auth", { method: "POST", body: { action: "login", email, password } }),
  signup: (payload) => request("/api/auth", { method: "POST", body: { action: "signup", ...payload } }),
  logout: () => request("/api/auth", { method: "POST", body: { action: "logout" } }),
  getNotifications: () => request("/api/notifications"),
  registerPushToken: (expoPushToken) => request("/api/notifications", { method: "POST", body: { expoPushToken } }),
  replyToAppeal: (appealId, donorId, reply) =>
    request("/api/action", { method: "POST", body: { action: "reply", appealId, donorId, reply } }),
  toggleAvailability: (donorId) =>
    request("/api/action", { method: "POST", body: { action: "toggleDonor", donorId } }),
  redeemReward: (donorId, rewardId) =>
    request("/api/action", { method: "POST", body: { action: "redeem", donorId, rewardId } }),
};
