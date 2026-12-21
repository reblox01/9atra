"use client";
// Guided demo tour: spotlight + tooltip walkthrough of the real platform.
// Each step can switch the app view first, then highlights the live element
// (data-tour="..."). Keyboard: arrows, Esc. Reduced motion respected in CSS.
import { useCallback, useEffect, useRef, useState } from "react";

export const TOUR_STEPS = [
  { view: "dispatch", target: "hero", title: "Bienvenue sur 9atra", body: "Un appel au don de sang vérifié par un humain, des donneurs mobilisés en vagues ciblées, puis l'appel se ferme. Cette visite dure une minute." },
  { view: "dispatch", target: "kpis", title: "Le dispatch en un coup d'œil", body: "Appels actifs, unités cherchées, donneurs éligibles, alertes ciblées. Les chiffres bougent en direct quand une vague part." },
  { view: "dispatch", target: "demo", title: "Le scénario de pitch", body: "« Lancer démo » rejoue toujours le même appel O- au CHU Ibn Rochd, étape par étape. Connectez-vous en coordinatrice démo pour le piloter." },
  { view: "dispatch", target: "mission", title: "Mission control", body: "File de dispatch, carte de Casablanca et inspecteur synchronisés. Sélectionnez un appel, la carte vole vers l'hôpital et les routes des donneurs s'allument." },
  { view: "new", target: "newAppeal", title: "Structurer un message reçu", body: "Collez le WhatsApp transféré: 9atra extrait groupe, unités et hôpital, signale les risques et les doublons. Rien n'est diffusé à ce stade." },
  { view: "appeals", target: "appealsList", title: "Vérification humaine", body: "Ouvrez un appel « À vérifier »: trois confirmations obligatoires, hôpital contacté de vive voix. Le serveur refuse toute vague avant." },
  { view: "donor", target: "donorPhone", title: "Côté donneur", body: "Une alerte claire, deux boutons, zéro pression. Le donneur voit pourquoi il a été choisi et répond en un tap." },
  { view: "audit", target: "auditList", title: "Journal d'audit", body: "Chaque décision, chaque vague, chaque réponse est tracée. C'est la preuve que la mobilisation était contrôlée, pas virale." },
  { view: "dispatch", target: "auth", title: "Comptes et rôles", body: "Coordinatrice, donneur, public: chaque rôle voit et peut faire des choses différentes, enforced côté serveur. Essayez les comptes démo en un clic." },
];

export default function Tour({ open, onClose, setView }) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState(null);
  const tipRef = useRef(null);
  const current = TOUR_STEPS[step];

  const locate = useCallback(() => {
    const el = document.querySelector(`[data-tour="${current.target}"]`);
    if (!el) { setRect(null); return; }
    el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setTimeout(() => {
      const r = el.getBoundingClientRect();
      setRect({ top: r.top - 8, left: r.left - 8, width: r.width + 16, height: r.height + 16 });
    }, 350);
  }, [current]);

  useEffect(() => { if (open) { setStep(0); } }, [open ]);
  useEffect(() => {
    if (!open) return;
    setView(current.view);
    const t = setTimeout(locate, 120);
    const onResize = () => locate();
    window.addEventListener("resize", onResize);
    return () => { clearTimeout(t); window.removeEventListener("resize", onResize); };
  }, [open, step, current, setView, locate]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    tipRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const last = step === TOUR_STEPS.length - 1;
  const tipStyle = rect
    ? { top: Math.min(window.innerHeight - 240, rect.top + rect.height + 14), left: Math.max(12, Math.min(window.innerWidth - 372, rect.left)) }
    : { top: "38%", left: "50%", transform: "translateX(-50%)" };
  return (
    <div className="tourLayer" role="dialog" aria-modal="true" aria-label={`Visite guidée, étape ${step + 1} sur ${TOUR_STEPS.length}: ${current.title}`}>
      <div className="tourDim" onClick={onClose} />
      {rect && <div className="tourSpot" style={rect} aria-hidden="true" />}
      <div className="tourTip" style={tipStyle} ref={tipRef} tabIndex={-1}>
        <div className="tourHead"><span className="tourCount">{step + 1} / {TOUR_STEPS.length}</span>
          <button className="tourX" onClick={onClose} aria-label="Fermer la visite">✕</button></div>
        <h3>{current.title}</h3>
        <p>{current.body}</p>
        <div className="tourDots" aria-hidden="true">{TOUR_STEPS.map((_, i) => <span key={i} className={i <= step ? "on" : ""} />)}</div>
        <div className="tourBtns">
          <button className="btn ghost small" onClick={onClose}>Passer</button>
          <span>
            {step > 0 && <button className="btn ghost small" onClick={() => setStep(step - 1)}>Retour</button>}
            <button className="btn red small" onClick={() => last ? onClose() : setStep(step + 1)}>{last ? "Terminer" : "Suivant →"}</button>
          </span>
        </div>
      </div>
    </div>
  );
}
