"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
const MapPanel = dynamic(() => import("./MapPanel"), { ssr: false, loading: () => <div className="mapCard"><div className="map mapLoading">Carte de Casablanca…</div></div> });
import QrCode from "./QrCode";
import Tour from "./components/Tour.jsx";
import AuthModal from "./components/AuthModal.jsx";
import { NumberTicker, ShimmerButton, SpotlightCard } from "./components/magic.jsx";
import { Avatar, Badge } from "./components/ui.jsx";

const T = {
  fr: { dispatch:"Accueil", appeals:"Besoins", toVerify:"à vérifier", newAppeal:"Nouveau besoin", donors:"Donneurs", rewards:"Récompenses", donorSpace:"Mon espace", audit:"Historique",
    brandSub:"Aide au don de sang · Casablanca", synthetic:"Mode démo (données d'essai)",
    h1:(n)=> n>1?`${n} demandes attendent une vérification.`:n===1?"1 demande attend une vérification.":"Aucune demande en attente.",
    lede:"On vérifie d'abord l'hôpital. Ensuite, on prévient seulement les donneurs compatibles et proches.",
    cta:"Ajouter un besoin de sang", kpiActive:"Besoins en cours", kpiUnits:"Poches cherchées", kpiDonors:"Donneurs prêts", kpiAlerts:"Personnes prévenues",
    queue:"Besoins en cours", queueSub:"Touchez une carte pour voir les détails et la carte.", inspector:"Détail du besoin", openDetail:"Voir tout",
    launchDemo:"Lancer la démo", nextStep:"Étape suivante", restartDemo:"Recommencer", demoDone:"Démo terminée, besoin fermé.",
    excluded:"Personnes non prévenues", canGive:"Oui, je peux donner", notThisTime:"Pas cette fois" },
  ar: { dispatch:"لوحة التحكم", appeals:"النداءات", toVerify:"للتحقق", newAppeal:"نداء جديد", donors:"المتبرعون", rewards:"المكافآت", donorSpace:"فضاء المتبرع", audit:"سجل التدقيق",
    brandSub:"تنسيق التبرع بالدم، الدار البيضاء", synthetic:"بيانات تجريبية، عرض FORWARD",
    h1:(n)=> n>0?`${n} نداء كيتسنى إنسان يتحقق منو.`:"لا نداء في الانتظار.",
    lede:"حتى حاجة ما كتنتشر قبل التحقق. من بعد، موجات موجهة لمتبرعين متوافقين، على قد الحاجة اللي بقات، ماشي مجموعة ديال 240 شخص.",
    cta:"نظّم نداء توصلت به", kpiActive:"النداءات النشطة", kpiUnits:"الوحدات المطلوبة", kpiDonors:"المتبرعون المؤهلون", kpiAlerts:"التنبيهات المرسلة",
    queue:"قائمة الإرسال", queueSub:"اختار نداء، الخريطة والتفاصيل كيتبعوه.", inspector:"النداء المختار", openDetail:"افتح التفاصيل",
    launchDemo:"ابدأ العرض", nextStep:"الخطوة التالية", restartDemo:"أعد العرض", demoDone:"سالي العرض، تسد النداء.",
    excluded:"ما تنبهوش، وعلاش", canGive:"يمكنني التبرع", notThisTime:"ليس هذه المرة" },
};

const STATUS = {
  pending_verification: ["À vérifier", "amber"],
  mobilising: ["Mobilisation", "red"],
  covered: ["Besoin couvert", "green"],
  closed: ["Clôturé", ""],
  rejected: ["Rejeté", ""],
  expired: ["Expiré", ""],
};
const REPLY = {
  accepted: ["Confirmé", "green"], arrived: ["Arrivé", "green"], donated: ["A donné", "green"],
  declined: ["Indisponible", "red"],
  no_reply: ["Sans réponse", ""], notified: ["Alerté", "amber"], waiting: ["En réserve", ""],
};
const remainingLabel = (a) => {
  if (a.status === "expired") return "délai dépassé";
  const ms = a.expiresAt - Date.now();
  if (ms <= 0) return "délai dépassé";
  const totalM = Math.round(ms / 60000), h = Math.floor(totalM / 60), m = totalM % 60;
  return h >= 1 ? `reste ${h} h ${String(m).padStart(2, "0")}` : `reste ${m} min`;
};
const Funnel = ({ f }) => (
  <dl className="funnel" aria-label="Entonnoir de mobilisation">
    <div><dt>Alertés</dt><dd>{f.alerted}</dd></div>
    <div><dt>Accepté</dt><dd>{f.accepted}</dd></div>
    <div><dt>Arrivés</dt><dd>{f.arrived}</dd></div>
    <div><dt>Donnés</dt><dd>{f.donated}</dd></div>
  </dl>
);
const BLOOD = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];
const ago = (t) => {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `il y a ${h} h` : `il y a ${Math.round(h / 24)} j`;
};
const initials = (n) => n.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

export default function Page() {
  const [data, setData] = useState(null);
  const [aiData, setAiData] = useState(null);
  const [view, setView] = useState("dispatch");
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const role = user?.role || "public";
  const [selectedId, setSelectedId] = useState("a1");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("active");
  const [now, setNow] = useState(Date.now());
  const [lang, setLang] = useState("fr");
  const [darkMode, setDarkMode] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const t = T[lang];
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  useEffect(() => {
    try {
      if (localStorage.getItem("9atra-theme") === "dark") setDarkMode(true);
      if (localStorage.getItem("9atra-a11y") === "1") setVoiceMode(true);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
    try { localStorage.setItem("9atra-theme", darkMode ? "dark" : "light"); } catch {}
  }, [darkMode]);
  useEffect(() => {
    document.documentElement.dataset.a11y = voiceMode ? "true" : "false";
    try { localStorage.setItem("9atra-a11y", voiceMode ? "1" : "0"); } catch {}
  }, [voiceMode]);

  const speak = useCallback((text) => {
    if (!text) return;
    setVoiceNote(text);
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === "ar" ? "ar-MA" : "fr-FR";
      u.rate = 1.0;
      window.speechSynthesis.speak(u);
    } catch {}
  }, [lang]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const [loadError, setLoadError] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      if (!r.ok) throw new Error("state " + r.status);
      setData(await r.json()); setLoadError("");
    } catch { setLoadError("Impossible de charger le dispatch. Vérifiez la connexion, puis réessayez."); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    fetch("/api/ai", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((j) => { if (j) setAiData(j); }).catch(() => {});
  }, [data?.appeals?.length, data?.donors?.length]);
  useEffect(() => {
    fetch("/api/auth").then((r) => r.json()).then((j) => { setUser(j.user); setDemoAccounts(j.demoAccounts || []); setAuthReady(true); }).catch(() => setAuthReady(true));
    try { if (!localStorage.getItem("9atra-tour-seen")) setTourOpen(true); } catch {}
  }, []);
  const closeTour = () => { setTourOpen(false); try { localStorage.setItem("9atra-tour-seen", "1"); } catch {} };
  const navTo = (v) => { setView(v); setMenuOpen(false); };
  useEffect(() => {
    const open = () => setMenuOpen(true);
    window.addEventListener("9atra:open-menu", open);
    return () => window.removeEventListener("9atra:open-menu", open);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [menuOpen]);
  const logout = async () => {
    await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) }).catch(() => {});
    setUser(null); setView("dispatch");
  };

  const act = async (payload) => {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await r.json();
      if (!r.ok) { setError(j.error || "Action refusée"); return null; }
      setData(j);
      return j;
    } catch { setError("Connexion perdue, action non envoyée. Réessayez."); return null; }
    finally { setBusy(false); }
  };

  const selected = useMemo(
    () => data?.appeals.find((a) => a.id === selectedId) || data?.appeals[0],
    [data, selectedId]
  );
  const selectAppeal = useCallback((id) => setSelectedId(id), []);

  if (!data) return (
    <main className="shell" aria-busy="true" aria-label="Chargement de 9atra">
      <aside className="side">
        <div className="sideHead">
          <div className="brand">
            <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b3122e" d="M12 1.8C12 1.8 4.6 10.4 4.6 15.2a7.4 7.4 0 0 0 14.8 0C19.4 10.4 12 1.8 12 1.8Z" /></svg>
            <div><b>9atra</b><span>{t.brandSub}</span></div>
          </div>
          <button type="button" className={`burger${menuOpen ? " open" : ""}`} aria-expanded={menuOpen}
            aria-controls="sidePanel" aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            onClick={() => setMenuOpen((o) => !o)}>
            <span /><span /><span />
          </button>
        </div>
        {menuOpen && <button type="button" className="menuBackdrop" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />}
        <div className={`sidePanel${menuOpen ? " open" : ""}`} id="sidePanel">
        <span className="syntheticBadge">{t.synthetic}</span>
        <div className="langToggle" role="group" aria-label="Langue / اللغة">
          <button className={lang === "fr" ? "on" : ""} onClick={() => setLang("fr")}>FR</button>
          <button className={lang === "ar" ? "on" : ""} onClick={() => setLang("ar")}>العربية</button>
        </div>
        <div className="skel skelNav" /><div className="skel skelNav" /><div className="skel skelNav" />
        </div>
      </aside>
      <section className="sheet">
        <div className="srOnly" aria-live="polite">{voiceNote}</div>
        {voiceMode && (
          <div className="voiceBar" role="region" aria-label="Assistant vocal IA pour malvoyants">
            <div>
              <b>🔊 Assistant Vocal IA (Mode Malvoyant)</b>
              <small>Lecture vocale du dispatch, des prévisions IA et navigation mains libres.</small>
            </div>
            <div className="voiceBtns">
              <button type="button" className="btn red small" onClick={readAiSummary}>▶ Lire le résumé IA</button>
              <button type="button" className="btn small" onClick={listenVoice} disabled={listening}>
                {listening ? "🎙️ Écoute…" : "🎤 Commande vocale"}
              </button>
              <button type="button" className="btn ghost small" onClick={stopSpeaking}>⏹ Stop</button>
            </div>
          </div>
        )}
        <p className="pitchLine">Un appel vérifié par un humain. Des donneurs ciblés en vagues. Zéro diffusion inutile.</p>
        <div className="skel skelTitle" />
        <div className="kpis" data-tour="kpis">{[0,1,2,3].map((i) => <div className="kpi" key={i}><div className="skel skelKpi" /></div>)}</div>
        <div className="skel skelLabel" /><div className="skel skelLabel" />
        {loadError
          ? <><div className="error" role="alert">{loadError}</div><button className="btn red" onClick={load}>Réessayer</button></>
          : <p className="sub">Chargement du dispatch en direct…</p>}
      </section>
    </main>
  );
  const s = data.stats;
  const active = data.appeals.filter((a) => ["pending_verification", "mobilising", "covered"].includes(a.status));

  const openAppeal = (id) => { setSelectedId(id); setView("appeal"); };
  const sel = data.appeals.find((a) => a.id === selectedId) || active[0] || selected;
  const missionList = sel && !active.some((a) => a.id === sel.id) ? [sel, ...active] : active;
  const startDemo = async () => { const j = await act({ action: "demoStart" }); if (j) { setSelectedId("a1"); setView("dispatch"); } };
  const nextDemo = async () => { const j = await act({ action: "demoNext" }); if (j) { setSelectedId("a1"); setView("dispatch"); } };

  const readAiSummary = () => {
    const critical = (aiData?.forecasts || []).filter((f) => f.risk === "critique").map((f) => f.bloodType).join(", ");
    const selText = sel
      ? `Appel sélectionné : ${sel.bloodType} à ${sel.hospital}, ${sel.remaining} unités restantes, statut ${STATUS[sel.status]?.[0] || sel.status}.`
      : "Aucun appel sélectionné.";
    const summary = lang === "ar"
      ? `مرحبا في قطرة. كاين ${s.activeAppeals} نداءات نشطة و ${s.pendingVerification} للتحقق، و ${s.unitsStillNeeded} وحدات مطلوبة.`
      : `9atra Dispatch. ${s.activeAppeals} appels actifs, dont ${s.pendingVerification} à vérifier, pour ${s.unitsStillNeeded} unités encore cherchées et ${s.eligibleDonors} donneurs éligibles. ${selText} ${critical ? `Alerte IA pénurie critique sur les groupes : ${critical}.` : ""}`;
    speak(summary);
  };

  const listenVoice = () => {
    const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      speak(lang === "ar" ? "المتصفح لا يدعم الأوامر الصوتية." : "La reconnaissance vocale n'est pas supportée sur ce navigateur.");
      return;
    }
    const rec = new SR();
    rec.lang = lang === "ar" ? "ar-MA" : "fr-FR";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (ev) => {
      const cmd = (ev.results[0]?.[0]?.transcript || "").toLowerCase();
      if (cmd.includes("nouvel") || cmd.includes("appel")) { setView("new"); speak("Ouverture de Nouvel appel."); }
      else if (cmd.includes("donneur")) { setView("donors"); speak("Ouverture du registre des donneurs."); }
      else if (cmd.includes("journal") || cmd.includes("audit")) { setView("audit"); speak("Ouverture du journal d'audit."); }
      else if (cmd.includes("sombre") || cmd.includes("dark")) { setDarkMode((d) => !d); speak("Thème basculé."); }
      else if (cmd.includes("résumé") || cmd.includes("lire")) { readAiSummary(); }
      else if (cmd.includes("dispatch") || cmd.includes("accueil")) { setView("dispatch"); speak("Retour au dispatch."); }
      else { speak(`Commande entendue : ${cmd}. Dites par exemple : lire le résumé, nouvel appel, donneurs, journal, ou mode sombre.`); }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <main className="shell" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
      <aside className="side">
        <div className="sideHead">
          <div className="brand">
            <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b3122e" d="M12 1.8C12 1.8 4.6 10.4 4.6 15.2a7.4 7.4 0 0 0 14.8 0C19.4 10.4 12 1.8 12 1.8Z" /></svg>
            <div><b>9atra</b><span>{t.brandSub}</span></div>
          </div>
          <button type="button" className={`burger${menuOpen ? " open" : ""}`} aria-expanded={menuOpen}
            aria-controls="sidePanel" aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            onClick={() => setMenuOpen((o) => !o)}>
            <span /><span /><span />
          </button>
        </div>
        {menuOpen && <button type="button" className="menuBackdrop" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />}
        <div className={`sidePanel${menuOpen ? " open" : ""}`} id="sidePanel">
        <span className="syntheticBadge">{t.synthetic}</span>
        <div className="modeToggles" role="group" aria-label="Langue, thème et voix">
          <button type="button" className="iconToggle" onClick={() => setLang((l) => l === "fr" ? "ar" : "fr")}
            aria-label={lang === "fr" ? "Passer en arabe" : "Passer en français"} title="FR / العربية">
            {lang === "fr" ? "العربية" : "FR"}
          </button>
          <button type="button" className={`iconToggle${darkMode ? " on" : ""}`} aria-pressed={darkMode}
            onClick={() => setDarkMode((d) => !d)} aria-label="Mode sombre" title="Mode sombre / clair">
            {darkMode ? "☀️" : "🌙"}
          </button>
          <button type="button" className={`iconToggle${voiceMode ? " on" : ""}`} aria-pressed={voiceMode}
            onClick={() => {
              const next = !voiceMode;
              setVoiceMode(next);
              if (next) speak(lang === "ar" ? "تم تفعيل الوضع الصوتي للمكفوفين." : "Mode vocal IA activé pour les personnes malvoyantes.");
              else stopSpeaking();
            }} aria-label="Mode vocal pour malvoyants" title="Mode vocal IA">
            🔊
          </button>
        </div>
        <nav className="nav" aria-label="Plateforme">
          <button aria-current={view === "dispatch" ? "page" : undefined} className={view === "dispatch" ? "on" : ""} onClick={() => navTo("dispatch")}><span className="navLabel"><i className="navNum">01</i>{t.dispatch}</span></button>
          <button aria-current={view === "appeals" ? "page" : undefined} className={view === "appeals" ? "on" : ""} onClick={() => navTo("appeals")}><span className="navLabel"><i className="navNum">02</i>{t.appeals}</span> {s.pendingVerification > 0 && <span className="count">{s.pendingVerification}</span>}</button>
          <button aria-current={view === "new" ? "page" : undefined} className={view === "new" ? "on" : ""} onClick={() => navTo("new")}><span className="navLabel"><i className="navNum">03</i>+ {t.newAppeal}</span></button>
          <button aria-current={view === "donors" ? "page" : undefined} className={view === "donors" ? "on" : ""} onClick={() => navTo("donors")}><span className="navLabel"><i className="navNum">04</i>{t.donors}</span></button>
          <button aria-current={view === "rewards" ? "page" : undefined} className={view === "rewards" ? "on" : ""} onClick={() => navTo("rewards")}><span className="navLabel"><i className="navNum">05</i>🏆 {t.rewards}</span></button>
          <button aria-current={view === "donor" ? "page" : undefined} className={view === "donor" ? "on" : ""} onClick={() => navTo("donor")}><span className="navLabel"><i className="navNum">06</i>{t.donorSpace}</span></button>
          <button aria-current={view === "audit" ? "page" : undefined} className={view === "audit" ? "on" : ""} onClick={() => navTo("audit")}><span className="navLabel"><i className="navNum">07</i>{t.audit}</span></button>
        </nav>
        <div className="authBlock" data-tour="auth">
          {user ? (
            <>
              <div className="userChip"><Avatar name={user.name} /><div><b>{user.name}</b><small>{user.role === "coordinator" ? "Coordinatrice" : user.role === "donor" ? `Donneur ${user.bloodType || ""}` : "Public"}</small></div></div>
              <button className="btn ghost small" onClick={logout}>Sortir</button>
            </>
          ) : (
            <>
              <p className="authHint">Connectez-vous pour agir.</p>
              <button className="btn red small" onClick={() => { setMenuOpen(false); setAuthOpen(true); }}>Connexion</button>
            </>
          )}
          <button className="btn ghost small tourBtn" onClick={() => { setMenuOpen(false); setTourOpen(true); }}>◉ Visite guidée</button>
        </div>
        <div className="sideFoot">
          <button className="btn red demoLaunch" disabled={busy || role !== "coordinator"} title={role !== "coordinator" ? "Réservé au rôle coordinateur" : undefined} onClick={startDemo}>▶ {t.launchDemo}</button>
          <button className="btn ghost small" disabled={busy || role !== "coordinator"} onClick={() => act({ action: "reset" })}>Réinitialiser les données synthétiques</button>
          <p className="foot">Comptes réels, session httpOnly, rôles enforced côté serveur. Données synthétiques: aucune alerte réelle n'est envoyée. L'éligibilité finale reste décidée par le centre de transfusion.</p>
        </div>
        </div>
      </aside>

      <section className="sheet">
        <div className="srOnly" aria-live="polite">{voiceNote}</div>
        {voiceMode && (
          <div className="voiceBar" role="region" aria-label="Assistant vocal IA pour malvoyants">
            <div>
              <b>🔊 Assistant Vocal IA (Mode Malvoyant)</b>
              <small>Lecture vocale du dispatch, des prévisions IA et navigation mains libres.</small>
            </div>
            <div className="voiceBtns">
              <button type="button" className="btn red small" onClick={readAiSummary}>▶ Lire le résumé IA</button>
              <button type="button" className="btn small" onClick={listenVoice} disabled={listening}>
                {listening ? "🎙️ Écoute…" : "🎤 Commande vocale"}
              </button>
              <button type="button" className="btn ghost small" onClick={stopSpeaking}>⏹ Stop</button>
            </div>
          </div>
        )}
        {error && <div className="error" role="alert">{error}</div>}
        {view === "dispatch" && (
          <>
            <div className="hero" data-tour="hero">
              <div className="heroText">
                <span className="heroKicker"><span className="pulseDot" /> Dispatch en direct, Casablanca</span>
                <h1>{t.h1(s.pendingVerification)}</h1>
                <p className="lede">{t.lede}</p>
                <div className="heroBtns">
                  <ShimmerButton onClick={() => navTo("new")}>{t.cta}</ShimmerButton>
                  <button className="btn ghost" onClick={() => setTourOpen(true)}>◉ Visite guidée, 1 min</button>
                </div>
              </div>
              <div className="heroDrop" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M12 1.8C12 1.8 4.6 10.4 4.6 15.2a7.4 7.4 0 0 0 14.8 0C19.4 10.4 12 1.8 12 1.8Z" /></svg>
                <div className="heroDropLabel"><b>{s.unitsStillNeeded}</b><span>unités cherchées</span></div>
              </div>
            </div>
            <figure className="mobileArt">
              <img src="/images/donation.jpg" alt="Collecte de sang auprès d'un donneur, poche en cours de remplissage" />
              <figcaption><b>Une poche, une personne, un délai.</b><span>Vérifié par un humain, mobilisé en vagues, fermé dès que couvert.</span></figcaption>
            </figure>
            <div className="kpis" data-tour="kpis">
              <SpotlightCard className="kpi"><span>{t.kpiActive}</span><b><NumberTicker value={s.activeAppeals} /></b><small>{s.pendingVerification} en attente de vérification</small></SpotlightCard>
              <SpotlightCard className="kpi"><span>{t.kpiUnits}</span><b><NumberTicker value={s.unitsStillNeeded} /></b><small>sur les appels actifs</small></SpotlightCard>
              <SpotlightCard className="kpi"><span>{t.kpiDonors}</span><b><NumberTicker value={s.eligibleDonors} /></b><small>sur {s.totalDonors} inscrits au registre</small></SpotlightCard>
              <SpotlightCard className="kpi"><span>{t.kpiAlerts}</span><b><NumberTicker value={s.alertsSent} /></b><small>ciblées, jamais en masse</small></SpotlightCard>
            </div>
            <div data-tour="demo"><DemoBar demo={data.demo} t={t} lang={lang} role={role} busy={busy} onStart={startDemo} onNext={nextDemo} onAuthOpen={() => setAuthOpen(true)} /></div>
            <div className="mission" data-tour="mission">
              <div className="pane queuePane">
                <h2>{t.queue}</h2>
                <p className="sub">{t.queueSub}</p>
                {active.length === 0 && <div className="empty">Aucun appel actif. Structurez le prochain message reçu.</div>}
                {missionList.map((a) => <AppealLabel key={a.id} a={a} selected={sel?.id === a.id} onOpen={selectAppeal} />)}
              </div>
              <div className="pane mapPane">
                <MapPanel appeals={missionList} donors={data.donors} selected={sel} onOpen={selectAppeal} />
              </div>
              {sel && <Inspector a={sel} t={t} role={role} busy={busy} act={act} onOpen={openAppeal} onAuthOpen={() => setAuthOpen(true)} aiScores={aiData?.scores} />}
            </div>
            <div className="belowMission">
              <div className="panel">
                <h2>Donneurs éligibles par groupe</h2>
                <p className="sub">Registre synthétique, demande active à droite.</p>
                <div className="bars">
                  {s.byType.map((t) => (
                    <div className="bar" key={t.type}>
                      <b>{t.type}</b>
                      <div className="track"><div className="fill" style={{ width: `${Math.min(100, t.donors * 22)}%` }} /></div>
                      <small>{t.donors} dispo{t.demand ? ` · ${t.demand} cherchée${t.demand > 1 ? "s" : ""}` : ""}</small>
                    </div>
                  ))}
                </div>
                <div className="rule">
                  <h3>Règle de dispatch</h3>
                  <ul>
                    <li>Vagues dimensionnées selon les unités restantes et la réactivité historique, jamais tout le registre.</li>
                    <li>Groupe exact et proximité d'abord, O- préservé pour les urgences sans alternative.</li>
                    <li>Besoin couvert, le coordinateur clôture et les partages s'arrêtent.</li>
                  </ul>
                </div>
                <div className="actions panelFoot">
                  <button className="btn ghost small" disabled={busy || role !== "coordinator"} onClick={() => act({ action: "reset" })}>Réinitialiser la démo</button>
                </div>
              </div>
              <div className="belowSide">
                <div className="feed" style={{ marginBottom: 0 }} aria-label="Activité récente, journal complet">
                  <div className="feedHead"><span className="pulseDot" aria-hidden="true" /><b>En direct</b>
                    <time>{new Date(now).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} Casa</time></div>
                  <ul>
                    {data.audit.slice(0, 4).map((e) => <li key={e.id}><b>{ago(e.at)}</b><span>{e.detail}</span></li>)}
                  </ul>
                </div>
                <div className="panel">
                  <h2>Résumé simple</h2>
                  <p className="sub">Réponses : {s.funnel.alerted} prévenus → {s.funnel.accepted} oui → {s.funnel.arrived} arrivés → {s.funnel.donated} dons</p>
                  <div className="metricsCompact" aria-label="Résumé des réponses">
                    <div><span>Ont répondu</span><b>{s.metrics.responseRate ?? "—"}%</b></div>
                    <div><span>Ont dit oui</span><b>{s.metrics.acceptanceRate ?? "—"}%</b></div>
                    <div><span>Temps pour vérifier</span><b>{s.metrics.medianVerifyMinutes ?? "—"} min</b></div>
                    <div><span>Expirés / refusés / doublons</span><b>{s.expiredAppeals} / {s.rejectedAppeals} / {s.duplicatesFlagged}</b></div>
                  </div>
                </div>
                {aiData?.forecasts?.length > 0 && (
                  <div className="panel">
                    <h2>Besoins prévus (7 jours)</h2>
                    <p className="sub">Estimation automatique pour éviter les manques de sang.</p>
                    <div className="aiForecastGrid">
                      {aiData.forecasts.map((f) => (
                        <div className="aiCell" key={f.bloodType}>
                          <div>
                            <b>{f.bloodType}</b>
                            <small>Demain: {f.tomorrowUnits} poches · 7j: {f.weekUnits}</small>
                          </div>
                          <span className={`pill ${f.risk === "critique" ? "red" : f.risk === "élevé" ? "amber" : "green"}`}>{f.risk}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            <figure className="photoStrip">
              <img src="/images/donation.jpg" alt="Collecte de sang auprès d'un donneur, poche en cours de remplissage" loading="lazy" />
              <figcaption>
                <b>Une poche, une personne, un délai.</b>
                <span>9atra existe pour que cette poche arrive avant que le délai expire, sans alerter 240 personnes pour rien. Photo MartinD, CC BY-SA 2.5, Wikimedia Commons.</span>
              </figcaption>
            </figure>
          </>
        )}

        {view === "appeals" && (
          <>
            <div className="topbar"><div><h1>Appels</h1><p className="lede">Chaque appel suit le même chemin: structuré, vérifié par un humain, mobilisé en vagues, clôturé.</p></div></div>
            <div className="filters" data-tour="appealsList">
              {[["active", "Actifs"], ["pending_verification", "À vérifier"], ["closed", "Clôturés"], ["expired", "Expirés"], ["rejected", "Rejetés"], ["all", "Tous"]].map(([k, label]) => (
                <button key={k} aria-pressed={filter === k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{label}</button>
              ))}
            </div>
            {(() => { const list = data.appeals.filter((a) => filter === "all" ? true : filter === "active" ? ["pending_verification", "mobilising", "covered"].includes(a.status) : a.status === filter);
              return list.length ? list.map((a) => <AppealLabel key={a.id} a={a} onOpen={openAppeal} />)
                : <div className="empty">Aucun appel dans cette catégorie.</div>; })()}
          </>
        )}

        {view === "appeal" && selected && (
          <AppealDetail a={selected} role={role} busy={busy} act={act} back={() => setView("dispatch")} aiScores={aiData?.scores} />
        )}

        {view === "new" && <div data-tour="newAppeal"><NewAppeal act={act} busy={busy} done={(j) => { if (j) { setSelectedId(j.appeals[0].id); setView("appeal"); } }} /></div>}

        {view === "donors" && <Donors data={data} act={act} busy={busy} />}
        {view === "rewards" && <RewardsView data={data} aiData={aiData} lang={lang} role={role} user={user} act={act} busy={busy} onAuthOpen={() => setAuthOpen(true)} />}
        {view === "donor" && <DonorMobile data={data} t={t} lang={lang} role={role} user={user} act={act} busy={busy} onStartDemo={startDemo} onAuthOpen={() => setAuthOpen(true)} />}
        {view === "audit" && (
          <>
            <div className="topbar"><div><h1>Journal d'audit</h1><p className="lede">Chaque décision humaine, chaque vague, chaque réponse. Rien sans trace.</p></div></div>
            <ul className="audit" data-tour="auditList">
              {data.audit.map((e) => (
                <li key={e.id}>
                  <time>{ago(e.at)}</time>
                  <div><p>{e.detail}</p><small>{e.actor}{e.appealCode ? `, appel ${e.appealCode}` : ""}</small></div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <Tour open={tourOpen} onClose={closeTour} setView={setView} />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} demoAccounts={demoAccounts}
        onAuth={(u) => { setUser(u); if (u.role === "donor") setView("donor"); }} />
    </main>
  );
}


function UnitsBar({ a }) {
  const pct = Math.min(100, Math.round((a.confirmed / a.unitsNeeded) * 100));
  return (
    <div className="unitsBar" aria-label={`${a.confirmed} unités confirmées sur ${a.unitsNeeded}`}>
      <div className="unitsBarHead"><b>{a.confirmed}/{a.unitsNeeded} unités confirmées</b><span>{a.remaining > 0 ? `${a.remaining} encore cherchée${a.remaining > 1 ? "s" : ""}` : "Besoin couvert"}</span></div>
      <div className="unitsTrack">{Array.from({ length: a.unitsNeeded }).map((_, i) => (
        <span key={i} className={i < a.confirmed ? "seg full" : "seg"} />))}
      </div>
      <small>{pct}% du besoin sécurisé, {a.funnel.donated} déjà donnée{a.funnel.donated > 1 ? "s" : ""}</small>
    </div>
  );
}

function WaveStepper({ a, aiScores }) {
  if (!a.waveGroups?.length) return (
    <div className="waveStepper emptyWaves"><b>Aucune vague envoyée</b><span>La mobilisation démarre après vérification humaine.</span></div>
  );
  return (
    <ol className="waveStepper" aria-label="Vagues de mobilisation">
      {a.waveGroups.map((g) => (
        <li key={g.n} className={g.sent ? "sent" : "next"}>
          <div className="waveHead"><span className="waveNum">{g.n}</span>
            <b>Vague {g.n}</b><span className={`pill ${g.sent ? "red" : "amber"}`}>{g.sent ? "Envoyée" : "Prochaine, dimensionnée au besoin"}</span></div>
          <ul>{g.donors.map((d) => { const [rl, rc] = REPLY[d.state] || REPLY.waiting; return (
            <li key={d.id}><span>{d.name} <b>{d.bloodType}</b> · {d.area}{aiScores?.[d.id] != null && <span className="aiBadge">⭐ {aiScores[d.id]}%</span>}</span><span className={`pill ${rc}`}>{rl}</span></li>); })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

function Exclusions({ a, compact }) {
  const list = compact ? a.excluded.slice(0, 3) : a.excluded;
  return (
    <div className="exclusions">
      <h3>Non alertés, et pourquoi <span className="count">{a.excluded.length}</span></h3>
      <p className="sub">Chaque exclusion est expliquée, comme chaque sélection.</p>
      <ul>{list.map((d) => (
        <li key={d.id}><div><b>{d.name}</b> <span className="pill">{d.bloodType}</span> <span className="meta">{d.area}</span>
          <div className="why">{d.reasons.join(" · ")}</div></div></li>))}
      </ul>
      {compact && a.excluded.length > 3 && <small className="meta">+ {a.excluded.length - 3} autres dans le détail de l'appel.</small>}
    </div>
  );
}

function DemoBar({ demo, t, lang, role, busy, onStart, onNext, onAuthOpen }) {
  if (!demo) return (
    <div className="demoBar">
      <div><b>Scénario de pitch, déterministe</b><span>Même appel O-, mêmes donneurs, même issue à chaque lancement. Zéro improvisation devant le jury.</span></div>
      {role === "coordinator"
        ? <button className="btn red" disabled={busy} onClick={onStart}>▶ {t.launchDemo}</button>
        : <button className="btn red" onClick={onAuthOpen}>Se connecter en coordinatrice démo →</button>}
    </div>
  );
  const step = demo.steps[demo.step];
  return (
    <div className="demoBar live" aria-live="polite">
      <div className="demoStep">
        <span className="demoCount">Démo {demo.step}/{demo.total}</span>
        <b>{lang === "ar" ? step.ar : step.fr}</b>
        <div className="demoTrack">{demo.steps.slice(1).map((_, i) => <span key={i} className={i < demo.step ? "on" : ""} />)}</div>
      </div>
      {demo.completed
        ? <><span className="pill green">{t.demoDone}</span><button className="btn ghost small" disabled={busy || role !== "coordinator"} onClick={onStart}>{t.restartDemo}</button></>
        : <button className="btn red" disabled={busy || role !== "coordinator"} onClick={onNext}>{t.nextStep} →</button>}
    </div>
  );
}

function Inspector({ a, t, role, busy, act, onOpen, onAuthOpen, aiScores }) {
  const [label, cls] = STATUS[a.status];
  return (
    <div className="pane inspector">
      <div className="inspHead"><h2>{t.inspector}</h2><span className={`pill ${cls}`}>{label}</span></div>
      <p className="inspTitle"><b className="inspType">{a.bloodType}</b> {a.hospital}</p>
      <p className="sub">{a.service}, {a.city} · <span className="code">{a.code}</span> · {remainingLabel(a)}</p>
      <UnitsBar a={a} />
      <WaveStepper a={a} aiScores={aiScores} />
      <div className="actions">
        {a.status === "pending_verification" && (
          <button className="btn red" onClick={() => onOpen(a.id)}>Vérifier cet appel →</button>)}
        {a.status === "mobilising" && a.nextWaveSize > 0 && (
          <button className="btn red" disabled={busy || role !== "coordinator"} onClick={() => act({ action: "wave", appealId: a.id })}>
            Envoyer la vague {a.wavesSent + 1} ({a.nextWaveSize})</button>)}
        {a.status === "covered" && (
          <button className="btn red" disabled={busy || role !== "coordinator"} onClick={() => act({ action: "close", appealId: a.id })}>Clôturer, arrêter les partages</button>)}
        {a.status !== "pending_verification" && (
          <button className="btn ghost" onClick={() => onOpen(a.id)}>{t.openDetail}</button>)}
      </div>
      {role !== "coordinator" && (
        <p className="sub" style={{ marginTop: 10 }}>
          Rôle {role} : <button type="button" className="backLink" style={{ marginBottom: 0, textDecoration: "underline" }} onClick={onAuthOpen}>connectez-vous en coordinatrice</button> pour piloter les vagues.
        </p>
      )}
      <Exclusions a={a} compact />
      <QrCode path={a.publicPath} size={112} />
    </div>
  );
}

function DonorMobile({ data, t, lang, role, user, act, busy, onStartDemo, onAuthOpen }) {
  const alert = data.appeals
    .filter((a) => ["mobilising", "covered"].includes(a.status))
    .flatMap((a) => a.ranked.filter((d) => ["notified", "no_reply", "accepted"].includes(d.state)).map((d) => ({ a, d })))[0];
  return (
    <div className="donorWrap">
      <div className="topbar"><div>
        <h1>{t.donorSpace}</h1>
        <p className="lede">{lang === "ar" ? "تنبيه واحد واضح، جوج أزرار، بلا ضغط. الرفض ما كيبدل حتى حاجة في بلاصتك في السجل." : "Une alerte claire, deux boutons, zéro pression. Refuser ne change rien à votre place dans le registre."}</p>
      </div></div>
      <div className="phone" data-tour="donorPhone" role="region" aria-label="Alerte donneur, vue mobile">
        <div className="phoneBar"><span>9atra</span><span className="syntheticBadge">{t.synthetic}</span></div>
        {!alert ? (
          <div className="phoneBody">
            <p className="phoneTitle">{lang === "ar" ? "لا تنبيه دابا" : "Aucune alerte pour le moment"}</p>
            <p className="sub">Vous ne recevez une alerte que si un appel vérifié a besoin de votre groupe, près de chez vous, et que vous êtes éligible.</p>
            {role === "coordinator"
              ? <button className="btn red big" disabled={busy} onClick={onStartDemo}>▶ {t.launchDemo}</button>
              : <button className="btn red big" onClick={onAuthOpen}>Se connecter en coordinatrice démo pour lancer la démo</button>}
            <p className="meta">Puis avancez la démo jusqu'à la vague 1 et revenez ici.</p>
          </div>
        ) : (
          <div className="phoneBody">
            <p className="phoneHello">{lang === "ar" ? "السلام" : "Bonjour"} {user?.role === "donor" ? user.name : alert.d.name}</p>
            <p className="phoneTitle"><b>{alert.a.bloodType}</b> · {alert.a.hospital}</p>
            <p className="sub">{alert.a.service}, {alert.a.city}. {alert.a.remaining} unité{alert.a.remaining > 1 ? "s" : ""} encore cherchée{alert.a.remaining > 1 ? "s" : ""}, {remainingLabel(alert.a)}. Appel vérifié par un coordinateur, code {alert.a.code}.</p>
            <ul className="phoneWhy">{alert.d.why.slice(0, 3).map((w) => <li key={w}>{w}</li>)}</ul>
            {alert.d.state === "accepted" ? (
              <>
                <p className="phoneOk">✓ {lang === "ar" ? "شكرا، تأكد الحضور ديالك. المركز كيتسناك." : "Merci, votre venue est confirmée. Le centre vous attend."}</p>
                <button className="btn big" disabled={busy} onClick={() => act({ action: "reply", appealId: alert.a.id, donorId: alert.d.id, reply: "arrived" })}>
                  {lang === "ar" ? "وصلت للمركز" : "Je suis arrivé au centre"}</button>
              </>
            ) : (
              <div className="donorButtons">
                <button className="btn red big" disabled={busy} onClick={() => act({ action: "reply", appealId: alert.a.id, donorId: alert.d.id, reply: "accepted" })}>{t.canGive}</button>
                <button className="btn ghost big" disabled={busy} onClick={() => act({ action: "reply", appealId: alert.a.id, donorId: alert.d.id, reply: "declined" })}>{t.notThisTime}</button>
              </div>
            )}
            <p className="meta">L'éligibilité finale reste décidée par le centre de transfusion. Statut public: {alert.a.publicPath}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function AppealLabel({ a, onOpen, selected }) {
  const [label, cls] = STATUS[a.status];
  return (
    <button className={`label ${selected ? "sel" : ""}`} aria-pressed={!!selected} onClick={() => onOpen(a.id)} aria-label={`Ouvrir l'appel ${a.code}, ${a.bloodType}, ${a.hospital}`}>
      <div className="type"><b>{a.bloodType}</b><span className="urgency">{a.urgency === "critique" ? "Critique" : a.urgency === "urgent" ? "Urgent" : "Standard"}<span className="deadline">sous {a.deadlineHours} h</span></span></div>
      <div className="body">
        <div className="row1"><span className="hosp">{a.hospital}, {a.city}</span><span className={`pill ${cls}`}>{label}</span></div>
        <div className="meta">{a.service}, reçu {ago(a.createdAt)} via {a.source}, <span className="code">{a.code}</span>, {remainingLabel(a)}{a.duplicateOf ? <> · <b className="dupFlag">doublon possible de {a.duplicateOf}</b></> : null}</div>
        <div className="units">
          {Array.from({ length: a.unitsNeeded }).map((_, i) => <span key={i} className={`drop ${i < a.confirmed ? "full" : ""}`} />)}
          <span>{a.confirmed}/{a.unitsNeeded} unités confirmées{a.notified ? `, ${a.notified} alertés en ${a.wavesSent} vague${a.wavesSent > 1 ? "s" : ""}, ${a.funnel.accepted} accepté, ${a.funnel.arrived} arrivés, ${a.funnel.donated} donnés` : ", aucune alerte envoyée"}</span>
        </div>
      </div>
    </button>
  );
}

function AppealDetail({ a, role, busy, act, back, aiScores }) {
  const [checks, setChecks] = useState({ hospital: false, typeUnits: false, deadline: false });
  const [reason, setReason] = useState("");
  const [waLang, setWaLang] = useState("fr");
  const [copied, setCopied] = useState("");
  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); }
    catch { setCopied("fail"); }
  };
  useEffect(() => { setChecks({ hospital: false, typeUnits: false, deadline: false }); setReason(""); }, [a.id]);
  const [label, cls] = STATUS[a.status];
  const allChecked = checks.hospital && checks.typeUnits && checks.deadline;
  return (
    <>
      <div className="topbar">
        <div>
          <button type="button" className="backLink" onClick={back}>← Retour au dispatch</button>
          <h1>{a.bloodType}, {a.hospital}</h1>
          <p className="lede">{a.service}, {a.city}. {a.unitsNeeded} unité{a.unitsNeeded > 1 ? "s" : ""} sous {a.deadlineHours} h, {remainingLabel(a)}. Reçu {ago(a.createdAt)} via {a.source}. <span className="code">{a.code}</span></p>
        </div>
        <span className={`pill ${cls}`}>{label}</span>
      </div>
      <ol className="steps" aria-label="Progression de l'appel">
        {[["Structuré", true], ["Vérifié par un humain", !!a.verifiedAt], ["Vagues envoyées", a.wavesSent > 0], ["Besoin couvert", a.confirmed >= a.unitsNeeded], ["Clôturé", a.status === "closed"]].map(([t, done], i) => (
          <li key={t} className={done ? "done" : ""}><span>{done ? "✓" : i + 1}</span>{t}</li>
        ))}
      </ol>
      {a.duplicateOf && <div className="flags dupBanner"><b>Doublon possible de {a.duplicateOf}</b><span>Même groupe et même hôpital, ou texte quasi identique. Vérifiez l'appel existant avant toute diffusion, le serveur garde celui-ci bloqué en attente.</span></div>}
      <Funnel f={a.funnel} />
      <UnitsBar a={a} />
      <WaveStepper a={a} aiScores={aiScores} />
      <div className="grid2">
        <div>
          <h2>Message d'origine</h2>
          <p className="sub">Tel que reçu, avant structuration. Il n'a été diffusé à personne.</p>
          <div className="raw">« {a.rawText || "Saisie directe, pas de message d'origine."} »</div>
          {a.parseFlags?.length > 0 && (
            <div className="flags" style={{ marginTop: 14 }}><b>Signaux de risque détectés</b>
              <ul style={{ margin: 0, paddingLeft: 18 }}>{a.parseFlags.map((f) => <li key={f}>{f}</li>)}</ul>
            </div>
          )}
          {a.status === "pending_verification" && (
            <>
              <h2 style={{ marginTop: 26 }}>Vérification humaine</h2>
              <p className="sub">Les trois confirmations sont obligatoires. Le serveur refuse toute vague avant.</p>
              {[
                ["hospital", "Hôpital contacté", "Patient et service confirmés de vive voix, pas par le message transféré."],
                ["typeUnits", `Groupe ${a.bloodType} et ${a.unitsNeeded} unité${a.unitsNeeded > 1 ? "s" : ""} confirmés`, "Confirmés par le service demandeur."],
                ["deadline", "Délai réel confirmé", "Ce n'est pas un ancien appel qui recircule."],
              ].map(([k, title, hint]) => (
                <label className="check" key={k}>
                  <input type="checkbox" checked={checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} />
                  <span>{title}<small>{hint}</small></span>
                </label>
              ))}
              <div className="actions">
                <button className="btn red" disabled={!allChecked || busy} onClick={() => act({ action: "verify", appealId: a.id, checks })}>Vérifier et autoriser la mobilisation</button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); act({ action: "reject", appealId: a.id, reason }); }} style={{ marginTop: 22 }}>
                <div className="field"><label htmlFor="reason">Rejeter cet appel (périmé, faux, doublon)</label>
                  <input id="reason" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif, visible dans le journal" /></div>
                <button className="btn ghost small" disabled={busy}>Rejeter sans diffuser</button>
              </form>
            </>
          )}
          {a.verification && (
            <div className="verifyRecord">
              <h2>Preuve de vérification</h2>
              <p className="sub">Qui a vérifié, quand, comment. C'est la trace que le jury et l'hôpital peuvent auditer.</p>
              <dl>
                <div><dt>Vérifié par</dt><dd>{a.verification.by}</dd></div>
                <div><dt>Le</dt><dd>{new Date(a.verification.at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</dd></div>
                <div><dt>Méthode</dt><dd>{a.verification.method}</dd></div>
                <div><dt>Contact</dt><dd>{a.verification.hospitalContact}</dd></div>
                <div><dt>Confirmé</dt><dd>Hôpital, groupe {a.bloodType} et {a.unitsNeeded} unité{a.unitsNeeded > 1 ? "s" : ""}, délai réel</dd></div>
              </dl>
            </div>
          )}
          <div className="shareBox">
            <h2>Lien public et message WhatsApp</h2>
            <p className="sub">On partage le lien de statut, jamais le message transféré. Le texte change tout seul quand l'appel est couvert, clôturé ou expiré.</p>
            <div className="shareTop">
              <QrCode path={a.publicPath} />
              <div>
            <div className="actions" style={{ marginTop: 0 }}>
              <a className="btn ghost small" href={a.publicPath} target="_blank" rel="noreferrer">Ouvrir {a.publicPath}</a>
              <button className="btn ghost small" onClick={() => copy(`https://9atra.vercel.app${a.publicPath}`, "link")}>{copied === "link" ? "Lien copié" : copied === "fail" ? "Copie bloquée, sélectionnez le lien" : "Copier le lien public"}</button>
            </div>
              </div>
            </div>
            <div className="mapToggles" role="group" aria-label="Langue du message WhatsApp" style={{ marginTop: 14 }}>
              <button className={waLang === "fr" ? "on" : ""} onClick={() => setWaLang("fr")}>Français</button>
              <button className={waLang === "darija" ? "on" : ""} onClick={() => setWaLang("darija")}>Darija</button>
            </div>
            <div className="waBubble" aria-label="Aperçu du message WhatsApp">{a.whatsapp[waLang]}</div>
            <div className="actions">
              <button className="btn small" onClick={() => copy(a.whatsapp[waLang], "wa")}>{copied === "wa" ? "Message copié" : copied === "fail" ? "Copie bloquée par le navigateur" : "Copier le message"}</button>
              {!a.shareable && <span className="pill amber">Non diffusable dans ce statut</span>}
            </div>
          </div>
          {a.status === "expired" && <p className="raw" style={{ marginTop: 18 }}>Appel expiré automatiquement à la fin du délai. Le serveur bloque vérification, vagues et réponses. Le lien public affiche expiré pour arrêter les partages.</p>}
          {a.status === "rejected" && <p className="raw" style={{ marginTop: 18 }}>Rejeté: {a.rejectReason} Aucune alerte n'est partie.</p>}
          {a.status === "closed" && <p className="raw" style={{ marginTop: 18 }}>Appel clôturé par {a.coordinator}. {a.confirmed}/{a.unitsNeeded} unités confirmées, {a.notified} donneurs alertés au total. Les partages s'arrêtent ici.</p>}
          <div className="actions"><button className="btn ghost small" onClick={back}>Retour au dispatch</button></div>
        </div>
        <div>
          <h2>Donneurs compatibles et éligibles</h2>
          <p className="sub">{a.ranked.length} classés par groupe exact, proximité et réactivité, avec la raison de chaque choix. Récents (moins de 56 jours) et indisponibles exclus.{a.status === "mobilising" ? ` Prochaine vague: ${a.nextWaveSize} donneurs pour ${a.remaining} unité${a.remaining > 1 ? "s" : ""} restante${a.remaining > 1 ? "s" : ""}, dimensionnée selon leur réactivité historique.` : ""}</p>
          {a.ranked.length === 0 && <div className="empty">Aucun donneur éligible pour ce groupe dans le registre.</div>}
          {a.ranked.length > 0 && (
            <table>
              <thead><tr><th>Donneur</th><th className="hideS">Vague</th><th>État</th><th className="num">Réponse</th></tr></thead>
              <tbody>
                {a.ranked.map((d) => {
                  const [rl, rc] = REPLY[d.state];
                  return (
                    <tr key={d.id}>
                      <td><div className="who"><span className="avatar">{initials(d.name)}</span><div>{d.name} <span className="pill red">{d.bloodType}</span>{aiScores?.[d.id] != null && <span className="aiBadge">⭐ {aiScores[d.id]}%</span>}<div className="meta">{d.area}, {d.distanceKm} km, dernier don il y a {d.daysSinceLastDonation} j</div>
                        <div className="why">Pourquoi lui: {d.why.join(" · ")}</div></div></div></td>
                      <td className="hideS">{d.wave}</td>
                      <td><span className={`pill ${rc}`}>{rl}</span></td>
                      <td className="num">
                        {d.state === "notified" || d.state === "no_reply" ? (
                          <span className="replybtns">
                            <button className="btn small" disabled={busy} onClick={() => act({ action: "reply", appealId: a.id, donorId: d.id, reply: "accepted" })}>Accepte</button>
                            {d.state === "notified" && <button className="btn ghost small" disabled={busy} onClick={() => act({ action: "reply", appealId: a.id, donorId: d.id, reply: "no_reply" })}>Sans réponse</button>}
                            <button className="btn ghost small" disabled={busy} onClick={() => act({ action: "reply", appealId: a.id, donorId: d.id, reply: "declined" })}>Indisponible</button>
                          </span>
                        ) : d.state === "accepted" ? (
                          <span className="replybtns"><button className="btn small" disabled={busy} onClick={() => act({ action: "reply", appealId: a.id, donorId: d.id, reply: "arrived" })}>Arrivé au centre</button></span>
                        ) : d.state === "arrived" ? (
                          <span className="replybtns"><button className="btn small" disabled={busy} onClick={() => act({ action: "reply", appealId: a.id, donorId: d.id, reply: "donated" })}>A donné</button></span>
                        ) : <span className="meta">score {d.score}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <div className="actions">
            {a.status === "mobilising" && (
              <button className="btn red" disabled={busy || a.nextWaveSize === 0} onClick={() => act({ action: "wave", appealId: a.id })}>
                {a.nextWaveSize === 0 ? "Tous les donneurs éligibles alertés" : `Envoyer la vague ${a.wavesSent + 1} (${a.nextWaveSize} donneurs pour ${a.remaining} restante${a.remaining > 1 ? "s" : ""})`}
              </button>
            )}
            {a.status === "covered" && (
              <button className="btn red" disabled={busy} onClick={() => act({ action: "close", appealId: a.id })}>Clôturer l'appel, arrêter les partages</button>
            )}
            {a.status === "pending_verification" && <span className="pill amber">Mobilisation bloquée jusqu'à vérification humaine</span>}
          </div>
          {role !== "coordinator" && <p className="sub" style={{ marginTop: 12 }}>Vous êtes en rôle {role}: vérification, vagues et clôture sont réservées au coordinateur, le serveur les refuse.</p>}
          <Exclusions a={a} />
        </div>
      </div>
    </>
  );
}

function NewAppeal({ act, busy, done }) {
  const [raw, setRaw] = useState("");
  const [parsed, setParsed] = useState(null);
  const [form, setForm] = useState({ bloodType: "O-", unitsNeeded: 2, hospital: "", service: "", urgency: "urgent", deadlineHours: 12, source: "WhatsApp transféré" });
  const [parseError, setParseError] = useState("");
  const parse = async (textOverride) => {
    const src = typeof textOverride === "string" ? textOverride : raw;
    if (!src.trim()) return;
    setParseError("");
    let p;
    try {
      const r = await fetch("/api/parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: src }) });
      p = await r.json();
      if (!r.ok) { setParseError(p.error || "Structuration refusée"); return; }
    } catch { setParseError("Connexion perdue, structuration non envoyée."); return; }
    setParsed(p);
    setForm((f) => ({ ...f, bloodType: p.bloodType || f.bloodType, unitsNeeded: p.unitsNeeded || f.unitsNeeded, hospital: p.hospital || f.hospital }));
  };
  const useSample = (text) => { setRaw(text); parse(text); };
  const submit = async (e) => {
    e.preventDefault();
    const j = await act({ action: "createAppeal", input: { ...form, rawText: raw } });
    done(j);
  };
  return (
    <>
      <div className="topbar"><div><h1>Nouvel appel</h1><p className="lede">Collez le message reçu. 9atra le structure et signale les risques, un humain vérifie avant toute alerte.</p></div></div>
      <div className="grid2">
        <form onSubmit={submit}>
          <div className="sampleChips" aria-label="Exemples rapides">
            <span>Exemples rapides :</span>
            <button type="button" className="sampleChip" onClick={() => useSample("Urgent svp, on cherche 2 poches de sang O- au CHU Ibn Rochd réanimation aujourd'hui, partagez svp")}>O- · CHU Ibn Rochd</button>
            <button type="button" className="sampleChip" onClick={() => useSample("Besoin urgent de 3 unités A+ à l'Hôpital Cheikh Khalifa Casablanca pour chirurgie")}>A+ · Cheikh Khalifa</button>
          </div>
          <div className="field"><label htmlFor="raw">Message reçu (WhatsApp, SMS, appel noté)</label>
            <textarea id="raw" maxLength={2000} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Urgent svp, on cherche du sang O- au CHU Ibn Rochd, 2 poches aujourd'hui, partagez…" /></div>
          <div className="actions" style={{ marginTop: 0, marginBottom: 20 }}>
            <button type="button" className="btn ghost small" onClick={() => parse()} disabled={!raw.trim()}>Structurer le message</button>
            {parsed && <span className="meta">Groupe {parsed.bloodType || "?"}, {parsed.unitsNeeded || "?"} unités, {parsed.hospital || "hôpital ?"}</span>}
          </div>
          {parseError && <div className="error" role="alert">{parseError}</div>}
          {parsed?.flags?.length > 0 && <div className="flags"><b>À vérifier par le coordinateur</b><ul style={{ margin: 0, paddingLeft: 18 }}>{parsed.flags.map((f) => <li key={f}>{f}</li>)}</ul></div>}
          {parsed?.duplicates?.length > 0 && <div className="flags dupBanner"><b>Doublon possible détecté</b><ul style={{ margin: 0, paddingLeft: 18 }}>{parsed.duplicates.map((d) => <li key={d.id}>{d.reasons.join(", ")} ({d.hospital}, statut {d.status}). Créez seulement si c'est un besoin distinct, il restera bloqué en vérification.</li>)}</ul></div>}
          <div className="frow">
            <div className="field"><label htmlFor="bt">Groupe sanguin</label>
              <select id="bt" value={form.bloodType} onChange={(e) => setForm({ ...form, bloodType: e.target.value })}>{BLOOD.map((t) => <option key={t}>{t}</option>)}</select></div>
            <div className="field"><label htmlFor="units">Unités demandées</label>
              <input id="units" type="number" min="1" max="10" value={form.unitsNeeded} onChange={(e) => setForm({ ...form, unitsNeeded: e.target.value })} /></div>
          </div>
          <div className="frow">
            <div className="field"><label htmlFor="hosp">Hôpital</label>
              <input id="hosp" required maxLength={80} value={form.hospital} onChange={(e) => setForm({ ...form, hospital: e.target.value })} placeholder="CHU Ibn Rochd" /></div>
            <div className="field"><label htmlFor="svc">Service</label>
              <input id="svc" maxLength={60} value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })} placeholder="Réanimation" /></div>
          </div>
          <div className="frow">
            <div className="field"><label htmlFor="urg">Urgence</label>
              <select id="urg" value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value })}>
                <option value="critique">Critique</option><option value="urgent">Urgent</option><option value="standard">Standard</option>
              </select></div>
            <div className="field"><label htmlFor="dl">Délai (heures)</label>
              <input id="dl" type="number" min="1" max="168" value={form.deadlineHours} onChange={(e) => setForm({ ...form, deadlineHours: e.target.value })} /></div>
          </div>
          <button className="btn red" disabled={busy}>Créer l'appel, diffusion bloquée</button>
        </form>
        <div className="panel">
          <h2>Ce qui se passe ensuite</h2>
          <p className="sub">Le chemin est le même pour chaque appel, sans exception.</p>
          <ol style={{ paddingLeft: 20, lineHeight: 1.9, margin: 0 }}>
            <li>L'appel est structuré, jamais diffusé.</li>
            <li>Un coordinateur appelle l'hôpital et confirme groupe, unités et délai.</li>
            <li>9atra alerte une vague dimensionnée au besoin restant et à la réactivité des donneurs compatibles, proches et éligibles.</li>
            <li>Pas assez de confirmations, vague suivante. Jamais tout le registre.</li>
            <li>Besoin couvert, le coordinateur clôture. Les partages s'arrêtent.</li>
          </ol>
        </div>
      </div>
    </>
  );
}

function Donors({ data, act, busy }) {
  const [form, setForm] = useState({ name: "", bloodType: "O-", area: "", distanceKm: 4, daysSinceLastDonation: 120 });
  const submit = async (e) => {
    e.preventDefault();
    const j = await act({ action: "addDonor", input: form });
    if (j) setForm({ name: "", bloodType: "O-", area: "", distanceKm: 4, daysSinceLastDonation: 120 });
  };
  return (
    <>
      <div className="topbar"><div><h1>Registre des donneurs</h1><p className="lede">{data.stats.eligibleDonors} éligibles sur {data.stats.totalDonors} inscrits. Éligible veut dire disponible et dernier don il y a au moins 56 jours.</p></div></div>
      <div className="grid2">
        <table>
          <thead><tr><th>Donneur</th><th>Groupe</th><th className="hideS">Dernier don</th><th>État</th><th className="num">Action</th></tr></thead>
          <tbody>
            {data.donors.map((d) => {
              const eligible = d.available && d.daysSinceLastDonation >= 56;
              return (
                <tr key={d.id}>
                  <td><div className="who"><span className="avatar">{initials(d.name)}</span><div>{d.name}<div className="meta">{d.area}, {d.distanceKm} km, {d.donations} don{d.donations > 1 ? "s" : ""}</div></div></div></td>
                  <td><span className="pill red">{d.bloodType}</span></td>
                  <td className="hideS">il y a {d.daysSinceLastDonation} j</td>
                  <td><span className={`pill ${eligible ? "green" : ""}`}>{eligible ? "Éligible" : !d.available ? "En pause" : "Trop récent"}</span></td>
                  <td className="num"><button className="btn ghost small" disabled={busy} onClick={() => act({ action: "toggleDonor", donorId: d.id })}>{d.available ? "Mettre en pause" : "Réactiver"}</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <form className="panel" onSubmit={submit}>
          <h2>Inscrire un donneur</h2>
          <p className="sub">Consentement explicite requis. En production, vérification du groupe par carte de donneur.</p>
          <div className="field"><label htmlFor="dn">Nom</label><input id="dn" required maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Prénom N." /></div>
          <div className="frow">
            <div className="field"><label htmlFor="dbt">Groupe</label>
              <select id="dbt" value={form.bloodType} onChange={(e) => setForm({ ...form, bloodType: e.target.value })}>{BLOOD.map((t) => <option key={t}>{t}</option>)}</select></div>
            <div className="field"><label htmlFor="darea">Quartier</label><input id="darea" maxLength={40} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="Maârif" /></div>
          </div>
          <div className="frow">
            <div className="field"><label htmlFor="ddist">Distance (km)</label><input id="ddist" type="number" min="0" step="0.1" value={form.distanceKm} onChange={(e) => setForm({ ...form, distanceKm: e.target.value })} /></div>
            <div className="field"><label htmlFor="ddays">Dernier don (jours)</label><input id="ddays" type="number" min="0" value={form.daysSinceLastDonation} onChange={(e) => setForm({ ...form, daysSinceLastDonation: e.target.value })} /></div>
          </div>
          <button className="btn" disabled={busy}>Inscrire au registre</button>
        </form>
      </div>
    </>
  );
}

function RewardsView({ data, aiData, lang, role, user, act, busy, onAuthOpen }) {
  const board = data.scoreboard || [];
  const rewards = data.rewards || [];
  const redemptions = data.redemptions || [];
  const defaultDonor = (user?.role === "donor"
    ? board.find((d) => d.name === user.name || d.bloodType === user.bloodType)
    : board[0]) || board[0];
  const [selectedDonorId, setSelectedDonorId] = useState(defaultDonor?.id || "");
  const activeDonor = board.find((d) => d.id === selectedDonorId) || defaultDonor;
  const forecast = activeDonor && (aiData?.forecasts || []).find((f) => f.bloodType === activeDonor.bloodType);
  const bonusMult = forecast?.risk === "critique" ? 1.5 : forecast?.risk === "élevé" ? 1.25 : 1;
  const affordable = activeDonor ? rewards.filter((r) => activeDonor.availablePoints >= r.cost) : [];
  const aiPick = activeDonor && (
    (activeDonor.distanceKm >= 4 && affordable.find((r) => r.id === "r2"))
    || affordable[affordable.length - 1]
    || rewards[0]
  );

  return (
    <>
      <div className="topbar">
        <div>
          <h1>🏆 Classement &amp; Récompenses</h1>
          <p className="lede">Chaque don vérifié rapporte 100 points. Échangez vos points contre des bilans gratuits, bons de transport ou scanners médicaux chez nos partenaires.</p>
        </div>
      </div>

      <div className="grid2">
        <div className="panel">
          <h2>Classement des donneurs</h2>
          <p className="sub">Points calculés selon les dons effectués et la réactivité.</p>
          <table>
            <thead>
              <tr><th>Rang</th><th>Donneur</th><th>Dons</th><th className="num">Points</th></tr>
            </thead>
            <tbody>
              {board.map((d, idx) => (
                <tr key={d.id}>
                  <td><span className={`rankBadge${idx < 3 ? ` top${idx + 1}` : ""}`}>{idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}</span></td>
                  <td>
                    <div className="who">
                      <span className="avatar">{initials(d.name)}</span>
                      <div>
                        <b>{d.name}</b> <span className="pill red">{d.bloodType}</span>
                        <div className="meta">{d.area} · {d.availablePoints} pts dispo</div>
                      </div>
                    </div>
                  </td>
                  <td>{d.donations}</td>
                  <td className="num"><b>{d.earnedPoints} pts</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="belowSide">
          <div className="panel">
            <h2>Avantages &amp; Bons gratuits</h2>
            {activeDonor && (
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="rwdDonor">Donneur sélectionné ({activeDonor.availablePoints} pts disponibles)</label>
                {role === "coordinator" ? (
                  <select id="rwdDonor" value={activeDonor.id} onChange={(e) => setSelectedDonorId(e.target.value)}>
                    {board.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.bloodType}) — {d.availablePoints} pts</option>)}
                  </select>
                ) : (
                  <p className="sub" style={{ marginBottom: 6 }}><b>{activeDonor.name}</b> · {activeDonor.availablePoints} points disponibles</p>
                )}
              </div>
            )}
            {activeDonor && aiPick && (
              <div className="flags" style={{ marginBottom: 13 }}>
                <b>⭐ Recommandé pour {activeDonor.name} : {lang === "ar" ? aiPick.titleAr : aiPick.title}</b>
                <span style={{ fontSize: 13 }}>
                  {bonusMult > 1 ? `⚡ Bonus IA x${bonusMult} actif (${activeDonor.bloodType} en pénurie ${forecast.risk}). ` : ""}
                  {activeDonor.availablePoints >= aiPick.cost
                    ? (activeDonor.distanceKm >= 4 && aiPick.id === "r2"
                      ? `À ${activeDonor.distanceKm} km du centre, ce bon couvre votre trajet.`
                      : "Meilleur avantage santé débloqué avec vos points actuels.")
                    : `Plus que ${aiPick.cost - activeDonor.availablePoints} pts pour le débloquer.`}
                </span>
              </div>
            )}
            <div className="rewardsList">
              {rewards.map((r) => {
                const canAfford = activeDonor && activeDonor.availablePoints >= r.cost;
                return (
                  <div className="rewardCard" key={r.id}>
                    <div>
                      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <b>{lang === "ar" ? r.titleAr : r.title}</b>
                        <span className="pill green">{r.badge}</span>
                        {aiPick?.id === r.id && <span className="aiBadge">⭐ Recommandé</span>}
                      </div>
                      <small className="meta">{r.partner}</small>
                    </div>
                    <div className="rewardRight">
                      <b>{r.cost} pts</b>
                      {role === "coordinator" || role === "donor" ? (
                        <button className="btn red small" disabled={busy || !canAfford}
                          onClick={() => act({ action: "redeem", donorId: activeDonor.id, rewardId: r.id })}>
                          {canAfford ? "Échanger" : "Pas assez"}
                        </button>
                      ) : (
                        <button className="btn ghost small" onClick={onAuthOpen}>Connexion</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {redemptions.length > 0 && (
            <div className="panel">
              <h2>Bons générés récemment</h2>
              <ul className="exclusions" style={{ borderTop: 0, marginTop: 8, paddingTop: 0 }}>
                {redemptions.slice(0, 6).map((v) => (
                  <li key={v.id}>
                    <b>{v.rewardTitle}</b> — {v.donorName} ({v.bloodType})
                    <div className="meta">Bon <span className="code">{v.code}</span> · -{v.cost} pts · {ago(v.at)}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
