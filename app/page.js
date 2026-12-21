"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
const MapPanel = dynamic(() => import("./MapPanel"), { ssr: false, loading: () => <div className="mapCard"><div className="map mapLoading">Carte de Casablanca…</div></div> });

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
  const h = Math.floor(ms / 3600000), m = Math.round((ms % 3600000) / 60000);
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
  const [view, setView] = useState("dispatch");
  const [role, setRole] = useState("coordinator");
  const [selectedId, setSelectedId] = useState("a1");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("active");
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);

  const load = useCallback(async () => {
    const r = await fetch("/api/state", { cache: "no-store" });
    setData(await r.json());
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (payload) => {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/action", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-9atra-role": role },
        body: JSON.stringify(payload),
      });
      const j = await r.json();
      if (!r.ok) { setError(j.error || "Action refusée"); return null; }
      setData(j);
      return j;
    } finally { setBusy(false); }
  };

  const selected = useMemo(
    () => data?.appeals.find((a) => a.id === selectedId) || data?.appeals[0],
    [data, selectedId]
  );

  if (!data) return (
    <main className="shell" aria-busy="true" aria-label="Chargement de 9atra">
      <aside className="side">
        <div className="brand">
          <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b3122e" d="M12 1.8C12 1.8 4.6 10.4 4.6 15.2a7.4 7.4 0 0 0 14.8 0C19.4 10.4 12 1.8 12 1.8Z" /></svg>
          <div><b>9atra</b><span>Dispatch don de sang, Casablanca</span></div>
        </div>
        <span className="syntheticBadge">Données synthétiques, démo FORWARD</span>
        <div className="skel skelNav" /><div className="skel skelNav" /><div className="skel skelNav" />
      </aside>
      <section className="sheet">
        <p className="pitchLine">Un appel vérifié par un humain. Des donneurs ciblés en vagues. Zéro diffusion inutile.</p>
        <div className="skel skelTitle" />
        <div className="kpis">{[0,1,2,3].map((i) => <div className="kpi" key={i}><div className="skel skelKpi" /></div>)}</div>
        <div className="skel skelLabel" /><div className="skel skelLabel" />
        <p className="sub">Chargement du dispatch en direct…</p>
      </section>
    </main>
  );
  const s = data.stats;
  const active = data.appeals.filter((a) => ["pending_verification", "mobilising", "covered"].includes(a.status));

  const openAppeal = (id) => { setSelectedId(id); setView("appeal"); };

  return (
    <main className="shell">
      <aside className="side">
        <div className="brand">
          <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b3122e" d="M12 1.8C12 1.8 4.6 10.4 4.6 15.2a7.4 7.4 0 0 0 14.8 0C19.4 10.4 12 1.8 12 1.8Z" /></svg>
          <div><b>9atra</b><span>Dispatch don de sang, Casablanca</span></div>
        </div>
        <span className="syntheticBadge">Données synthétiques, démo FORWARD</span>
        <nav className="nav" aria-label="Plateforme">
          <button className={view === "dispatch" ? "on" : ""} onClick={() => setView("dispatch")}>Dispatch</button>
          <button className={view === "appeals" ? "on" : ""} onClick={() => setView("appeals")}>Appels {s.pendingVerification > 0 && <span className="count">{s.pendingVerification} à vérifier</span>}</button>
          <button className={view === "new" ? "on" : ""} onClick={() => setView("new")}>Nouvel appel</button>
          <button className={view === "donors" ? "on" : ""} onClick={() => setView("donors")}>Donneurs</button>
          <button className={view === "audit" ? "on" : ""} onClick={() => setView("audit")}>Journal d'audit</button>
        </nav>
        <div className="role">
          <label htmlFor="role">Connecté en tant que (démo)</label>
          <select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="coordinator">Nadia, coordinatrice</option>
            <option value="donor">Donneur</option>
            <option value="public">Public</option>
          </select>
        </div>
        <div className="sideFoot">
          <button className="btn ghost small" disabled={busy} onClick={() => act({ action: "reset" })}>Réinitialiser les données synthétiques</button>
          <p className="foot">Aucune alerte réelle n'est envoyée. L'éligibilité finale reste décidée par le centre de transfusion.</p>
        </div>
      </aside>

      <section className="sheet">
        {error && <div className="error" role="alert">{error}</div>}
        {view === "dispatch" && (
          <>
            <div className="topbar">
              <div>
                <h1>{s.pendingVerification > 0 ? `${s.pendingVerification} appel attend un humain.` : "Aucun appel en attente."}</h1>
                <p className="lede">Rien ne circule avant vérification. Ensuite, des vagues ciblées de donneurs compatibles, dimensionnées au besoin restant, pas un groupe de 240 personnes.</p>
              </div>
              <button className="btn red" onClick={() => setView("new")}>Structurer un appel reçu</button>
            </div>
            <figure className="mobileArt">
              <img src="/images/donation.jpg" alt="Collecte de sang auprès d'un donneur, poche en cours de remplissage" />
              <figcaption><b>Une poche, une personne, un délai.</b><span>Vérifié par un humain, mobilisé en vagues, fermé dès que couvert.</span></figcaption>
            </figure>
            <div className="kpis">
              <div className="kpi"><span>Appels actifs</span><b>{s.activeAppeals}</b><small>{s.pendingVerification} en attente de vérification</small></div>
              <div className="kpi"><span>Unités encore cherchées</span><b>{s.unitsStillNeeded}</b><small>sur les appels actifs</small></div>
              <div className="kpi"><span>Donneurs éligibles</span><b>{s.eligibleDonors}</b><small>sur {s.totalDonors} inscrits au registre</small></div>
              <div className="kpi"><span>Alertes envoyées</span><b>{s.alertsSent}</b><small>ciblées, jamais en masse</small></div>
            </div>
            <div className="metrics" aria-label="Métriques de mobilisation">
              <div><span>Alertés, accepté, arrivés, donnés</span><b>{s.funnel.alerted} → {s.funnel.accepted} → {s.funnel.arrived} → {s.funnel.donated}</b></div>
              <div><span>Taux de réponse</span><b>{s.metrics.responseRate ?? "—"}%</b></div>
              <div><span>Acceptation des alertés</span><b>{s.metrics.acceptanceRate ?? "—"}%</b></div>
              <div><span>Vérification médiane</span><b>{s.metrics.medianVerifyMinutes ?? "—"} min</b></div>
              <div><span>Alertes par appel terminé</span><b>{s.metrics.alertsPerFinished ?? "—"}</b></div>
              <div><span>Expirés / rejetés / doublons</span><b>{s.expiredAppeals} / {s.rejectedAppeals} / {s.duplicatesFlagged}</b></div>
            </div>
            <div className="feed" aria-label="Activité récente, journal complet">
              <div className="feedHead"><span className="pulseDot" aria-hidden="true" /><b>En direct</b>
                <time>{new Date(now).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })} Casa</time></div>
              <ul>
                {data.audit.slice(0, 4).map((e) => <li key={e.id}><b>{ago(e.at)}</b><span>{e.detail}</span></li>)}
              </ul>
            </div>
            <div className="grid2 dispatchGrid">
              <div>
                <h2>File de dispatch</h2>
                <p className="sub">Cliquez une étiquette pour vérifier, mobiliser ou clôturer.</p>
                {active.length === 0 && <div className="empty">Aucun appel actif. Structurez le prochain message reçu.</div>}
                {active.map((a) => <AppealLabel key={a.id} a={a} onOpen={openAppeal} />)}
              </div>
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
                  <button className="btn ghost small" disabled={busy} onClick={() => act({ action: "reset" })}>Réinitialiser la démo</button>
                </div>
              </div>
            </div>
            <MapPanel appeals={active} donors={data.donors} selected={active[0]} onOpen={openAppeal} />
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
            <div className="filters">
              {[["active", "Actifs"], ["pending_verification", "À vérifier"], ["closed", "Clôturés"], ["expired", "Expirés"], ["rejected", "Rejetés"], ["all", "Tous"]].map(([k, label]) => (
                <button key={k} className={filter === k ? "on" : ""} onClick={() => setFilter(k)}>{label}</button>
              ))}
            </div>
            {data.appeals
              .filter((a) => filter === "all" ? true : filter === "active" ? ["pending_verification", "mobilising", "covered"].includes(a.status) : a.status === filter)
              .map((a) => <AppealLabel key={a.id} a={a} onOpen={openAppeal} />)}
          </>
        )}

        {view === "appeal" && selected && (
          <AppealDetail a={selected} role={role} busy={busy} act={act} back={() => setView("dispatch")} />
        )}

        {view === "new" && <NewAppeal act={act} busy={busy} done={(j) => { if (j) { setSelectedId(j.appeals[0].id); setView("appeal"); } }} />}

        {view === "donors" && <Donors data={data} act={act} busy={busy} />}
        {view === "audit" && (
          <>
            <div className="topbar"><div><h1>Journal d'audit</h1><p className="lede">Chaque décision humaine, chaque vague, chaque réponse. Rien sans trace.</p></div></div>
            <ul className="audit">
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
    </main>
  );
}

function AppealLabel({ a, onOpen }) {
  const [label, cls] = STATUS[a.status];
  return (
    <button className="label" onClick={() => onOpen(a.id)} aria-label={`Ouvrir l'appel ${a.code}, ${a.bloodType}, ${a.hospital}`}>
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

function AppealDetail({ a, role, busy, act, back }) {
  const [checks, setChecks] = useState({ hospital: false, typeUnits: false, deadline: false });
  const [reason, setReason] = useState("");
  const [waLang, setWaLang] = useState("fr");
  const [copied, setCopied] = useState("");
  const copy = async (text, key) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); }
    catch { setCopied(""); }
  };
  useEffect(() => { setChecks({ hospital: false, typeUnits: false, deadline: false }); setReason(""); }, [a.id]);
  const [label, cls] = STATUS[a.status];
  const allChecked = checks.hospital && checks.typeUnits && checks.deadline;
  return (
    <>
      <div className="topbar">
        <div>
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
                  <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif, visible dans le journal" /></div>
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
            <div className="actions" style={{ marginTop: 0 }}>
              <a className="btn ghost small" href={a.publicPath} target="_blank" rel="noreferrer">Ouvrir {a.publicPath}</a>
              <button className="btn ghost small" onClick={() => copy(`https://9atra.vercel.app${a.publicPath}`, "link")}>{copied === "link" ? "Lien copié" : "Copier le lien public"}</button>
            </div>
            <div className="mapToggles" role="group" aria-label="Langue du message WhatsApp" style={{ marginTop: 14 }}>
              <button className={waLang === "fr" ? "on" : ""} onClick={() => setWaLang("fr")}>Français</button>
              <button className={waLang === "darija" ? "on" : ""} onClick={() => setWaLang("darija")}>Darija</button>
            </div>
            <div className="waBubble" aria-label="Aperçu du message WhatsApp">{a.whatsapp[waLang]}</div>
            <div className="actions">
              <button className="btn small" onClick={() => copy(a.whatsapp[waLang], "wa")}>{copied === "wa" ? "Message copié" : "Copier le message"}</button>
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
                      <td><div className="who"><span className="avatar">{initials(d.name)}</span><div>{d.name} <span className="pill red">{d.bloodType}</span><div className="meta">{d.area}, {d.distanceKm} km, dernier don il y a {d.daysSinceLastDonation} j</div>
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
        </div>
      </div>
    </>
  );
}

function NewAppeal({ act, busy, done }) {
  const [raw, setRaw] = useState("");
  const [parsed, setParsed] = useState(null);
  const [form, setForm] = useState({ bloodType: "O-", unitsNeeded: 2, hospital: "", service: "", urgency: "urgent", deadlineHours: 12, source: "WhatsApp transféré" });
  const parse = async () => {
    const r = await fetch("/api/parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: raw }) });
    const p = await r.json();
    setParsed(p);
    setForm((f) => ({ ...f, bloodType: p.bloodType || f.bloodType, unitsNeeded: p.unitsNeeded || f.unitsNeeded, hospital: p.hospital || f.hospital }));
  };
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
          <div className="field"><label htmlFor="raw">Message reçu (WhatsApp, SMS, appel noté)</label>
            <textarea id="raw" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Urgent svp, on cherche du sang O- au CHU Ibn Rochd, 2 poches aujourd'hui, partagez…" /></div>
          <div className="actions" style={{ marginTop: 0, marginBottom: 20 }}>
            <button type="button" className="btn ghost small" onClick={parse} disabled={!raw.trim()}>Structurer le message</button>
            {parsed && <span className="meta">Groupe {parsed.bloodType || "?"}, {parsed.unitsNeeded || "?"} unités, {parsed.hospital || "hôpital ?"}</span>}
          </div>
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
              <input id="hosp" required value={form.hospital} onChange={(e) => setForm({ ...form, hospital: e.target.value })} placeholder="CHU Ibn Rochd" /></div>
            <div className="field"><label htmlFor="svc">Service</label>
              <input id="svc" value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })} placeholder="Réanimation" /></div>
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
          <div className="field"><label htmlFor="dn">Nom</label><input id="dn" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Prénom N." /></div>
          <div className="frow">
            <div className="field"><label htmlFor="dbt">Groupe</label>
              <select id="dbt" value={form.bloodType} onChange={(e) => setForm({ ...form, bloodType: e.target.value })}>{BLOOD.map((t) => <option key={t}>{t}</option>)}</select></div>
            <div className="field"><label htmlFor="darea">Quartier</label><input id="darea" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="Maârif" /></div>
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
