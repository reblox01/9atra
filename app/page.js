"use client";
import { useMemo, useState } from "react";
import { SYNTHETIC_DONORS, rankDonors, makeWaves } from "../lib/engine.mjs";

const APPEAL = { bloodType: "O-", unitsNeeded: 2, hospital: "CHU Ibn Rochd, Casablanca", urgency: "Urgent, sous 4 h" };
// Deterministic simulated replies for the pitch demo.
const REPLIES = { d1: "accepted", d2: "no_reply", d3: "declined", d9: "accepted" };
const REPLY_LABEL = { accepted: ["Confirmé", "green"], declined: ["Indisponible", "red"], no_reply: ["Sans réponse", ""], notified: ["Alerté", "navy"], waiting: ["En attente", ""] };

export default function Page() {
  const [checks, setChecks] = useState([false, false, false]);
  const [verified, setVerified] = useState(false);
  const [wave, setWave] = useState(0); // waves already sent
  const [closed, setClosed] = useState(false);
  const [log, setLog] = useState([["T+0 min", "Appel reçu depuis un groupe WhatsApp, structuré par 9atra."]]);

  const ranked = useMemo(() => rankDonors(SYNTHETIC_DONORS, APPEAL), []);
  const waves = useMemo(() => makeWaves(ranked, 3), [ranked]);
  const notified = waves.slice(0, wave).flat();
  const confirmed = notified.filter((d) => REPLIES[d.id] === "accepted");
  const covered = confirmed.length >= APPEAL.unitsNeeded;

  const addLog = (t, msg) => setLog((l) => [...l, [t, msg]]);
  const verify = () => { setVerified(true); addLog("T+6 min", "Coordinateur: besoin confirmé auprès de l'hôpital. Appel vérifié."); };
  const sendWave = () => {
    const n = wave + 1; setWave(n);
    addLog(`T+${6 + n * 4} min`, `Vague ${n}: ${waves[n - 1].length} donneurs compatibles alertés, pas un de plus.`);
    waves[n - 1].forEach((d) => {
      if (REPLIES[d.id] === "accepted") addLog(`T+${8 + n * 4} min`, `${d.name} (${d.area}) confirme, unité sécurisée.`);
    });
  };
  const close = () => { setClosed(true); addLog("T+22 min", "Besoin couvert. Coordinateur clôture l'appel, les partages s'arrêtent."); };
  const reset = () => { setChecks([false, false, false]); setVerified(false); setWave(0); setClosed(false); setLog([["T+0 min", "Appel reçu depuis un groupe WhatsApp, structuré par 9atra."]]); };

  const step = closed ? 3 : wave > 0 ? 2 : verified ? 1 : 0;
  const steps = ["1. Appel structuré", "2. Vérification humaine", "3. Vagues ciblées", "4. Clôture"];

  return (
    <main className="wrap">
      <header>
        <div className="logo">
          <svg width="42" height="42" viewBox="0 0 24 24" aria-hidden="true"><path fill="#B3122E" d="M12 2C12 2 5 10.2 5 15a7 7 0 0 0 14 0C19 10.2 12 2 12 2Z"/></svg>
          <span>9atra<small>Chaque goutte compte</small></span>
        </div>
        <span className="badge">Démo FORWARD, données 100% synthétiques</span>
      </header>

      <section className="hero">
        <h1>Un appel au don de sang <em>vérifié</em>, pas un message qui circule.</h1>
        <p>Le coordinateur humain confirme le besoin auprès de l'hôpital. Ensuite seulement, 9atra mobilise en vagues les donneurs compatibles, proches et éligibles. Quand c'est couvert, l'appel se ferme.</p>
      </section>

      <nav className="steps">{steps.map((s, i) => <span key={s} className={`step ${i === step ? "on" : i < step ? "done" : ""}`}>{s}</span>)}</nav>

      <div className="grid">
        <section className="card">
          <div className="kicker">Appel entrant</div>
          <h2>Le chaos WhatsApp, structuré</h2>
          <p className="sub">Message transféré trois fois, aucune source. 9atra en extrait une demande claire, sans la diffuser.</p>
          <div className="wa">« Urgent svp !! On cherche du sang O- pour un patient au CHU Ibn Rochd Casablanca, il faut 2 poches aujourd'hui, partagez au maximum 🙏 »</div>
          <div className="fields">
            <div className="field"><b>Groupe sanguin</b><span className="blood">O-</span></div>
            <div className="field"><b>Unités demandées</b><span>2 poches</span></div>
            <div className="field"><b>Hôpital</b><span style={{fontSize:15}}>{APPEAL.hospital}</span></div>
            <div className="field"><b>Urgence</b><span style={{fontSize:15}}>{APPEAL.urgency}</span></div>
          </div>
          <div className="row"><span className={`pill ${verified ? "green" : "red"}`}>{verified ? "Appel vérifié par un humain" : "Non vérifié, diffusion bloquée"}</span></div>
        </section>

        <section className="card">
          <div className="kicker">Coordinateur humain</div>
          <h2>L'humain vérifie, l'IA accélère</h2>
          <p className="sub">Aucune alerte ne part avant ces trois confirmations. C'est le Human Advantage de 9atra.</p>
          {["Hôpital contacté, patient et service confirmés", "Groupe O- et 2 unités confirmés par le service", "Délai réel confirmé, ce n'est pas un ancien appel"].map((label, i) => (
            <label className="check" key={label}>
              <input type="checkbox" checked={checks[i]} disabled={verified} onChange={(e) => setChecks(checks.map((c, j) => j === i ? e.target.checked : c))} />
              <span>{label}</span>
            </label>
          ))}
          <div className="row">
            <button disabled={!checks.every(Boolean) || verified} onClick={verify}>{verified ? "Besoin vérifié" : "Vérifier l'appel"}</button>
            <button className="ghost" onClick={reset}>Recommencer la démo</button>
          </div>
        </section>
      </div>

      {verified && (
        <div className="grid" style={{marginTop:20}}>
          <section className="card">
            <div className="kicker">Mobilisation en vagues</div>
            <h2>{ranked.length} donneurs compatibles et éligibles</h2>
            <p className="sub">Classés par proximité et réactivité. Les donneurs récents ou indisponibles sont exclus automatiquement. On alerte 3 personnes, pas 240.</p>
            <div className="progress"><i style={{width: `${Math.min(100, confirmed.length / APPEAL.unitsNeeded * 100)}%`}} /></div>
            <p><b>{confirmed.length} / {APPEAL.unitsNeeded} unités confirmées</b>{covered ? ", besoin couvert." : ""}</p>
            {ranked.map((d, i) => {
              const sent = i < notified.length;
              const state = sent ? (REPLIES[d.id] || "notified") : "waiting";
              const [label, cls] = REPLY_LABEL[state];
              return (
                <div className="donor" key={d.id}>
                  <div><b>{d.name}</b> <span className="pill red">{d.bloodType}</span>
                    <small>{d.area}, à {d.distanceKm} km, dernier don il y a {d.daysSinceLastDonation} jours, vague {Math.floor(i / 3) + 1}</small></div>
                  <span className={`pill ${cls}`}>{label}</span>
                </div>
              );
            })}
            <div className="row">
              {!covered && wave < waves.length && <button onClick={sendWave}>Envoyer la vague {wave + 1}</button>}
              {covered && !closed && <button onClick={close}>Clôturer l'appel</button>}
            </div>
          </section>

          <section className="card">
            <div className="kicker">Journal de l'appel</div>
            <h2>Traçable, du début à la fin</h2>
            <p className="sub">Chaque décision humaine et chaque alerte est datée. Rien ne circule sans trace.</p>
            <ul className="log">{log.map(([t, m], i) => <li key={i}><time>{t}</time>{m}</li>)}</ul>
          </section>
        </div>
      )}

      {closed && (
        <section className="closed">
          <h2>Appel clôturé. Les partages s'arrêtent ici.</h2>
          <p>2 unités confirmées en 22 minutes simulées, {notified.length} donneurs alertés au lieu d'un groupe de 240 personnes, et aucun message périmé ne continue de circuler. C'est exactement ce que WhatsApp ne sait pas faire.</p>
        </section>
      )}

      <section className="stats">
        <div className="stat"><b>22 min</b><span>pour couvrir le besoin dans cette simulation, contre des heures de partages</span></div>
        <div className="stat"><b>{notified.length || 3} alertes</b><span>ciblées et compatibles, au lieu de 240 personnes dérangées</span></div>
        <div className="stat"><b>0 faux appel</b><span>diffusé, la vérification humaine bloque avant la première alerte</span></div>
      </section>

      <footer>9atra, démo de pitch FORWARD Human Advantage AI Challenge. Tous les noms, donneurs et délais sont synthétiques. Aucune donnée réelle de patient ou de donneur. La compatibilité affichée suit les règles de transfusion de globules rouges, l'éligibilité finale reste décidée par le centre de transfusion.</footer>
    </main>
  );
}
