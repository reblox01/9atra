import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { api, getServerUrl, getToken, setServerUrl, setToken } from "./src/api";
import { notifyLocally, registerForPushNotificationsAsync } from "./src/notifications";

// Fibonacci spacing & 9atra tokens
const F = { s5: 5, s8: 8, s13: 13, s21: 21, s34: 34, s55: 55 };
const C = {
  frame: "#f3f0ea",
  sheet: "#ffffff",
  panel: "#faf8f5",
  ink: "#1c1410",
  muted: "#57493e",
  line: "#e5ded4",
  red: "#b3122e",
  redDeep: "#7d0c20",
  redPale: "#f9e3e7",
  green: "#17663a",
  greenPale: "#e2f0e6",
  amber: "#8a5a00",
  amberPale: "#f6ead2",
};

const T = {
  fr: {
    title: "9atra Donneur",
    subtitle: "Alertes ciblées · Casablanca",
    demoBtn: "Connexion rapide : Yassine (O-)",
    email: "Email",
    password: "Mot de passe",
    login: "Se connecter",
    serverUrl: "URL du serveur 9atra",
    saveUrl: "Enregistrer",
    available: "Disponible pour donner",
    paused: "En pause (aucune alerte)",
    noAlertsTitle: "Aucune alerte pour le moment",
    noAlertsBody: "Vous recevrez une notification dès qu'un appel vérifié a besoin de votre groupe sanguin près de chez vous.",
    canGive: "Je peux donner",
    notThisTime: "Pas cette fois",
    arrived: "Je suis arrivé au centre",
    confirmedMsg: "Merci, votre venue est confirmée. Le centre vous attend.",
    arrivedMsg: "Arrivée enregistrée. Merci pour votre don.",
    logout: "Déconnexion",
    whyPicked: "Pourquoi vous :",
    tabAlerts: "Alertes",
    tabRewards: "Récompenses",
    boardTitle: "Classement des donneurs",
    rewardsTitle: "Avantages gratuits",
    redeem: "Échanger",
    notEnough: "Pas assez",
    vouchersTitle: "Mes bons obtenus",
  },
  ar: {
    title: "قطرة · المتبرع",
    subtitle: "تنبيهات موجهة · الدار البيضاء",
    demoBtn: "دخول سريع: ياسين (O-)",
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    login: "تسجيل الدخول",
    serverUrl: "رابط خادم قطرة",
    saveUrl: "حفظ",
    available: "متاح للتبرع",
    paused: "في استراحة (لا تنبيهات)",
    noAlertsTitle: "لا تنبيهات حاليا",
    noAlertsBody: "غادي يوصلك إشعار ملي يكون نداء مؤكد محتاج لفصيلتك قريب منك.",
    canGive: "يمكنني التبرع",
    notThisTime: "ليس هذه المرة",
    arrived: "وصلت للمركز",
    confirmedMsg: "شكرا، تأكد الحضور ديالك. المركز كيتسناك.",
    arrivedMsg: "تم تسجيل الوصول. شكرا على تبرعك.",
    logout: "خروج",
    whyPicked: "علاش نتا:",
    tabAlerts: "التنبيهات",
    tabRewards: "المكافآت",
    boardTitle: "ترتيب المتبرعين",
    rewardsTitle: "امتيازات مجانية",
    redeem: "استبدال",
    notEnough: "غير كاف",
    vouchersTitle: "قسائمي",
  },
};

function remainingText(expiresAt) {
  const mins = Math.max(0, Math.round((expiresAt - Date.now()) / 60000));
  if (mins <= 0) return "Délai dépassé";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h >= 1 ? `Reste ${h}h ${String(m).padStart(2, "0")}` : `Reste ${m} min`;
}

export default function App() {
  const [lang, setLang] = useState("fr");
  const t = T[lang];
  const isRtl = lang === "ar";

  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [donorProfile, setDonorProfile] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [scoreboard, setScoreboard] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [aiRec, setAiRec] = useState(null);
  const [tab, setTab] = useState("alerts");
  const [serverInput, setServerInput] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [pushStatus, setPushStatus] = useState("");

  const seenAlerts = useRef(new Set());

  const syncAlerts = useCallback(async (notifyNew = true) => {
    try {
      const res = await api.getNotifications();
      setUser(res.user);
      setDonorProfile(res.donorProfile);
      setAlerts(res.alerts || []);
      setScoreboard(res.scoreboard || []);
      setRewards(res.rewards || []);
      setRedemptions(res.redemptions || []);
      setAiRec(res.aiRecommendation || null);
      setError("");

      for (const a of res.alerts || []) {
        if (a.donorState === "notified" && !seenAlerts.current.has(a.id)) {
          seenAlerts.current.add(a.id);
          if (notifyNew) notifyLocally(a);
        }
      }
    } catch (e) {
      if (String(e.message).includes("401") || String(e.message).includes("Authentification")) {
        await setToken(null);
        setUser(null);
      } else {
        setError(e.message);
      }
    }
  }, []);

  const setupPush = useCallback(async () => {
    const pushToken = await registerForPushNotificationsAsync();
    if (pushToken) {
      try {
        await api.registerPushToken(pushToken);
        setPushStatus("Push actif");
      } catch {
        setPushStatus("Polling actif");
      }
    } else {
      setPushStatus("Notifications locales actives");
    }
  }, []);

  useEffect(() => {
    (async () => {
      const url = await getServerUrl();
      setServerInput(url);
      const tok = await getToken();
      if (tok) {
        await syncAlerts(false);
        await setupPush();
      }
      setBooting(false);
    })();
  }, [syncAlerts, setupPush]);

  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => syncAlerts(true), 8000);
    return () => clearInterval(timer);
  }, [user, syncAlerts]);

  const handleLogin = async (eMail, pass) => {
    setBusy(true);
    setError("");
    try {
      await setServerUrl(serverInput);
      const res = await api.login(eMail, pass);
      await setToken(res.token);
      setUser(res.user);
      await syncAlerts(false);
      await setupPush();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await api.logout();
    } catch {}
    await setToken(null);
    setUser(null);
    setAlerts([]);
    seenAlerts.current.clear();
    setBusy(false);
  };

  const handleReply = async (appealId, donorId, reply) => {
    setBusy(true);
    setError("");
    try {
      await api.replyToAppeal(appealId, donorId, reply);
      await syncAlerts(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async () => {
    if (!donorProfile) return;
    setBusy(true);
    try {
      await api.toggleAvailability(donorProfile.id);
      await syncAlerts(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRedeem = async (rewardId) => {
    if (!donorProfile) return;
    setBusy(true);
    setError("");
    try {
      await api.redeemReward(donorProfile.id, rewardId);
      await syncAlerts(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (booting) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.center}>
          <ActivityIndicator size="large" color={C.red} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.safe, isRtl && { direction: "rtl" }]}>
        <StatusBar style="dark" />
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>{t.title}</Text>
            <Text style={styles.brandSub}>{t.subtitle}</Text>
          </View>
          <View style={styles.langRow}>
            <TouchableOpacity
              style={[styles.langBtn, lang === "fr" && styles.langBtnOn]}
              onPress={() => setLang("fr")}
            >
              <Text style={[styles.langTxt, lang === "fr" && styles.langTxtOn]}>FR</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langBtn, lang === "ar" && styles.langBtnOn]}
              onPress={() => setLang("ar")}
            >
              <Text style={[styles.langTxt, lang === "ar" && styles.langTxtOn]}>العربية</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            user ? (
              <RefreshControl
                refreshing={refreshing}
                tintColor={C.red}
                onRefresh={async () => {
                  setRefreshing(true);
                  await syncAlerts(false);
                  setRefreshing(false);
                }}
              />
            ) : undefined
          }
        >
          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorTxt}>{error}</Text>
            </View>
          )}

          {!user ? (
            <View style={styles.card}>
              <Text style={styles.h2}>{t.login}</Text>
              <TouchableOpacity
                style={styles.btnRed}
                disabled={busy}
                onPress={() => handleLogin("yassine@9atra.demo", "demo1234")}
              >
                <Text style={styles.btnRedTxt}>{t.demoBtn}</Text>
              </TouchableOpacity>

              <View style={styles.divider} />

              <Text style={styles.label}>{t.email}</Text>
              <TextInput
                style={styles.input}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                placeholder="yassine@9atra.demo"
              />

              <Text style={styles.label}>{t.password}</Text>
              <TextInput
                style={styles.input}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
              />

              <TouchableOpacity
                style={styles.btnDark}
                disabled={busy || !email || !password}
                onPress={() => handleLogin(email, password)}
              >
                <Text style={styles.btnDarkTxt}>{busy ? "..." : t.login}</Text>
              </TouchableOpacity>

              <View style={styles.divider} />

              <Text style={styles.label}>{t.serverUrl}</Text>
              <TextInput
                style={styles.input}
                autoCapitalize="none"
                value={serverInput}
                onChangeText={setServerInput}
                placeholder="http://192.168.1.10:3000"
              />
              <Text style={styles.hint}>
                Android Emulator: 10.0.2.2:3000 · Téléphone réel: IP locale du PC (ex. 192.168.x.x:3000)
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.profileCard}>
                <View style={styles.profileTop}>
                  <View style={styles.bloodBadge}>
                    <Text style={styles.bloodBadgeTxt}>{user.bloodType || "O-"}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.profileName}>{user.name}</Text>
                    <Text style={styles.profileMeta}>
                      {user.area || "Casablanca"} · {pushStatus || "Connecté"}
                    </Text>
                    {donorProfile && (
                      <Text style={styles.ptsMeta}>
                        🏆 {donorProfile.availablePoints ?? 0} pts dispo ({donorProfile.donations ?? 0} dons)
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                    <Text style={styles.logoutTxt}>{t.logout}</Text>
                  </TouchableOpacity>
                </View>

                {donorProfile && (
                  <View style={styles.availRow}>
                    <Text style={styles.availTxt}>
                      {donorProfile.available ? t.available : t.paused}
                    </Text>
                    <Switch
                      value={!!donorProfile.available}
                      onValueChange={handleToggle}
                      trackColor={{ false: C.line, true: C.redPale }}
                      thumbColor={donorProfile.available ? C.red : C.muted}
                    />
                  </View>
                )}
              </View>

              <View style={styles.tabRow}>
                <TouchableOpacity
                  style={[styles.tabBtn, tab === "alerts" && styles.tabBtnOn]}
                  onPress={() => setTab("alerts")}
                >
                  <Text style={[styles.tabTxt, tab === "alerts" && styles.tabTxtOn]}>
                    🔔 {t.tabAlerts} ({alerts.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.tabBtn, tab === "rewards" && styles.tabBtnOn]}
                  onPress={() => setTab("rewards")}
                >
                  <Text style={[styles.tabTxt, tab === "rewards" && styles.tabTxtOn]}>
                    🏆 {t.tabRewards}
                  </Text>
                </TouchableOpacity>
              </View>

              {tab === "rewards" ? (
                <>
                  {aiRec && (
                    <View style={styles.aiCard}>
                      <Text style={styles.aiTitle}>
                        ⭐ {lang === "ar" ? aiRec.recommendedTitleAr : aiRec.recommendedTitle}
                      </Text>
                      <Text style={styles.aiBody}>
                        {aiRec.bonusLabel ? `${aiRec.bonusLabel}\n` : ""}
                        {lang === "ar" ? aiRec.reasonAr : aiRec.reason}
                      </Text>
                    </View>
                  )}
                  <View style={styles.card}>
                    <Text style={styles.h2}>{t.rewardsTitle}</Text>
                    {rewards.map((r) => {
                      const canAfford = (donorProfile?.availablePoints ?? 0) >= r.cost;
                      const isPick = aiRec?.recommendedRewardId === r.id;
                      return (
                        <View key={r.id} style={styles.rewardRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.rewardTitle}>
                              {isPick ? "⭐ " : ""}{lang === "ar" ? r.titleAr : r.title}
                            </Text>
                            <Text style={styles.rewardMeta}>{r.partner} · {r.cost} pts</Text>
                          </View>
                          <TouchableOpacity
                            style={[styles.redeemBtn, !canAfford && styles.redeemBtnOff]}
                            disabled={busy || !canAfford}
                            onPress={() => handleRedeem(r.id)}
                          >
                            <Text style={[styles.redeemTxt, !canAfford && styles.redeemTxtOff]}>
                              {canAfford ? t.redeem : t.notEnough}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>

                  {redemptions.length > 0 && (
                    <View style={styles.card}>
                      <Text style={styles.h2}>{t.vouchersTitle}</Text>
                      {redemptions.map((v) => (
                        <View key={v.id} style={styles.boardRow}>
                          <Text style={styles.rewardTitle}>{v.rewardTitle}</Text>
                          <Text style={styles.codeTxt}>{v.code}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  <View style={styles.card}>
                    <Text style={styles.h2}>{t.boardTitle}</Text>
                    {scoreboard.map((d, idx) => (
                      <View key={d.id} style={styles.boardRow}>
                        <Text style={styles.boardRank}>
                          {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}
                        </Text>
                        <Text style={styles.boardName}>{d.name} ({d.bloodType})</Text>
                        <Text style={styles.boardPts}>{d.earnedPoints} pts</Text>
                      </View>
                    ))}
                  </View>
                </>
              ) : alerts.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>{t.noAlertsTitle}</Text>
                  <Text style={styles.emptyBody}>{t.noAlertsBody}</Text>
                </View>
              ) : (
                alerts.map((a) => (
                  <View key={a.id} style={styles.alertCard}>
                    <View style={styles.alertHead}>
                      <View style={styles.typePill}>
                        <Text style={styles.typePillTxt}>{a.bloodType}</Text>
                      </View>
                      <Text style={styles.codeTxt}>{a.code}</Text>
                      <Text style={styles.timeTxt}>{remainingText(a.expiresAt)}</Text>
                    </View>

                    <Text style={styles.hospTxt}>{a.hospital}</Text>
                    <Text style={styles.svcTxt}>
                      {a.service}, {a.city} · {a.remaining} unité{a.remaining > 1 ? "s" : ""} cherchée
                      {a.remaining > 1 ? "s" : ""}
                    </Text>

                    {a.why?.length > 0 && (
                      <View style={styles.whyBox}>
                        <Text style={styles.whyHead}>{t.whyPicked}</Text>
                        {a.why.slice(0, 3).map((w) => (
                          <Text key={w} style={styles.whyItem}>• {w}</Text>
                        ))}
                      </View>
                    )}

                    {a.donorState === "accepted" ? (
                      <>
                        <View style={styles.okBox}>
                          <Text style={styles.okTxt}>✓ {t.confirmedMsg}</Text>
                        </View>
                        <TouchableOpacity
                          style={styles.btnDark}
                          disabled={busy}
                          onPress={() => handleReply(a.appealId, a.donorId, "arrived")}
                        >
                          <Text style={styles.btnDarkTxt}>{t.arrived}</Text>
                        </TouchableOpacity>
                      </>
                    ) : a.donorState === "arrived" ? (
                      <View style={styles.okBox}>
                        <Text style={styles.okTxt}>✓ {t.arrivedMsg}</Text>
                      </View>
                    ) : (
                      <View style={styles.btnStack}>
                        <TouchableOpacity
                          style={styles.btnRed}
                          disabled={busy}
                          onPress={() => handleReply(a.appealId, a.donorId, "accepted")}
                        >
                          <Text style={styles.btnRedTxt}>{t.canGive}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.btnGhost}
                          disabled={busy}
                          onPress={() => handleReply(a.appealId, a.donorId, "declined")}
                        >
                          <Text style={styles.btnGhostTxt}>{t.notThisTime}</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.frame },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: C.frame },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: F.s21,
    paddingVertical: F.s13,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    backgroundColor: C.sheet,
  },
  brand: { fontSize: 21, fontWeight: "800", color: C.ink, letterSpacing: -0.5 },
  brandSub: { fontSize: 13, color: C.muted },
  langRow: {
    flexDirection: "row",
    backgroundColor: C.panel,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.line,
    padding: 3,
  },
  langBtn: { paddingHorizontal: F.s13, paddingVertical: F.s5, borderRadius: 999 },
  langBtnOn: { backgroundColor: C.ink },
  langTxt: { fontSize: 13, fontWeight: "700", color: C.muted },
  langTxtOn: { color: C.sheet },
  scroll: { padding: F.s21, gap: F.s21 },
  errorBox: { backgroundColor: C.redPale, padding: F.s13, borderRadius: F.s13 },
  errorTxt: { color: C.redDeep, fontWeight: "700", fontSize: 14 },
  card: {
    backgroundColor: C.sheet,
    borderRadius: F.s21,
    padding: F.s21,
    borderWidth: 1,
    borderColor: C.line,
  },
  h2: { fontSize: 21, fontWeight: "800", color: C.ink, marginBottom: F.s13 },
  label: { fontSize: 13, fontWeight: "700", color: C.ink, marginBottom: F.s5, marginTop: F.s8 },
  input: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: F.s8,
    padding: F.s13,
    fontSize: 15,
    backgroundColor: C.panel,
    marginBottom: F.s8,
  },
  hint: { fontSize: 12, color: C.muted, lineHeight: 18 },
  divider: { height: 1, backgroundColor: C.line, marginVertical: F.s21 },
  btnRed: {
    backgroundColor: C.red,
    borderRadius: F.s13,
    paddingVertical: F.s13 + 3,
    alignItems: "center",
  },
  btnRedTxt: { color: "#fff6f2", fontWeight: "800", fontSize: 16 },
  btnDark: {
    backgroundColor: C.ink,
    borderRadius: F.s13,
    paddingVertical: F.s13 + 2,
    alignItems: "center",
    marginTop: F.s8,
  },
  btnDarkTxt: { color: C.sheet, fontWeight: "800", fontSize: 15 },
  btnGhost: {
    backgroundColor: C.panel,
    borderRadius: F.s13,
    paddingVertical: F.s13 + 2,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.line,
  },
  btnGhostTxt: { color: C.ink, fontWeight: "700", fontSize: 15 },
  profileCard: {
    backgroundColor: C.sheet,
    borderRadius: F.s21,
    padding: F.s21,
    borderWidth: 1,
    borderColor: C.line,
    gap: F.s13,
  },
  profileTop: { flexDirection: "row", alignItems: "center", gap: F.s13 },
  bloodBadge: {
    width: F.s55,
    height: F.s55,
    borderRadius: F.s13,
    backgroundColor: C.red,
    justifyContent: "center",
    alignItems: "center",
  },
  bloodBadgeTxt: { color: "#fff6f2", fontSize: 21, fontWeight: "800" },
  profileName: { fontSize: 17, fontWeight: "800", color: C.ink },
  profileMeta: { fontSize: 13, color: C.muted, marginTop: 2 },
  logoutBtn: { paddingHorizontal: F.s13, paddingVertical: F.s8, backgroundColor: C.panel, borderRadius: F.s8 },
  logoutTxt: { fontSize: 13, fontWeight: "700", color: C.muted },
  availRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: F.s13,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  availTxt: { fontSize: 14, fontWeight: "700", color: C.ink },
  emptyCard: {
    backgroundColor: C.sheet,
    borderRadius: F.s21,
    padding: F.s34,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: C.ink, marginBottom: F.s8, textAlign: "center" },
  emptyBody: { fontSize: 14, color: C.muted, textAlign: "center", lineHeight: 22 },
  alertCard: {
    backgroundColor: C.sheet,
    borderRadius: F.s21,
    padding: F.s21,
    borderWidth: 1.5,
    borderColor: C.red,
    gap: F.s13,
  },
  alertHead: { flexDirection: "row", alignItems: "center", gap: F.s8 },
  typePill: { backgroundColor: C.red, borderRadius: F.s8, paddingHorizontal: F.s13, paddingVertical: F.s5 },
  typePillTxt: { color: "#fff6f2", fontWeight: "800", fontSize: 16 },
  codeTxt: { fontSize: 13, fontWeight: "700", color: C.muted },
  timeTxt: { marginLeft: "auto", fontSize: 13, fontWeight: "700", color: C.redDeep },
  hospTxt: { fontSize: 21, fontWeight: "800", color: C.ink },
  svcTxt: { fontSize: 14, color: C.muted, lineHeight: 21 },
  whyBox: { backgroundColor: C.panel, borderRadius: F.s13, padding: F.s13, gap: F.s5 },
  whyHead: { fontSize: 13, fontWeight: "800", color: C.ink },
  whyItem: { fontSize: 13, color: C.muted, lineHeight: 20 },
  btnStack: { gap: F.s8, marginTop: F.s5 },
  okBox: { backgroundColor: C.greenPale, borderRadius: F.s13, padding: F.s13 },
  okTxt: { color: C.green, fontWeight: "700", fontSize: 14 },
  ptsMeta: { fontSize: 13, fontWeight: "800", color: C.redDeep, marginTop: 3 },
  tabRow: { flexDirection: "row", gap: F.s8 },
  tabBtn: {
    flex: 1,
    backgroundColor: C.sheet,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: F.s13,
    paddingVertical: F.s13,
    alignItems: "center",
  },
  tabBtnOn: { backgroundColor: C.ink, borderColor: C.ink },
  tabTxt: { fontSize: 14, fontWeight: "700", color: C.ink },
  tabTxtOn: { color: C.sheet },
  rewardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: F.s13,
    paddingVertical: F.s13,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  rewardTitle: { fontSize: 15, fontWeight: "700", color: C.ink },
  rewardMeta: { fontSize: 12.5, color: C.muted, marginTop: 2 },
  redeemBtn: { backgroundColor: C.red, borderRadius: F.s8, paddingHorizontal: F.s13, paddingVertical: F.s8 },
  redeemBtnOff: { backgroundColor: C.panel, borderWidth: 1, borderColor: C.line },
  redeemTxt: { color: "#fff6f2", fontWeight: "800", fontSize: 13 },
  redeemTxtOff: { color: C.muted },
  boardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: F.s13,
    paddingVertical: F.s8 + 2,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  boardRank: { width: 30, fontSize: 15, fontWeight: "800", color: C.ink },
  boardName: { flex: 1, fontSize: 14, fontWeight: "700", color: C.ink },
  boardPts: { fontSize: 14, fontWeight: "800", color: C.redDeep },
  aiCard: {
    backgroundColor: C.amberPale,
    borderRadius: F.s21,
    padding: F.s21,
    borderWidth: 1,
    borderColor: "#f59e0b",
    gap: F.s5,
  },
  aiTitle: { fontSize: 16, fontWeight: "800", color: C.ink },
  aiBody: { fontSize: 13.5, color: C.muted, lineHeight: 20 },
});
