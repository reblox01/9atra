"use client";
// Guided demo tour: spotlight + tooltip walkthrough of the real platform.
// Each step can switch the app view first, then highlights the live element
// (data-tour="..."). Geometry lives in lib/tourPlacement.mjs: spotlight is
// clamped to the viewport and the tooltip can never clip off-screen.
// No blurred dim layer over the target: the spotlight shadow does the
// dimming, so the highlighted element stays crisp. Keyboard: arrows, Esc.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { clampSpotlight, placeTourTip } from "../../lib/tourPlacement.mjs";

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
  const [tipSize, setTipSize] = useState({ width: 360, height: 280 });
  const tipRef = useRef(null);
  const current = TOUR_STEPS[step];

  const measure = useCallback(() => {
    const el = document.querySelector(`[data-tour="${current.target}"]`);
    if (!el) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect(clampSpotlight(
      { top: r.top, left: r.left, width: r.width, height: r.height },
      { width: window.innerWidth, height: window.innerHeight },
    ));
  }, [current]);

  useEffect(() => { if (open) setStep(0); }, [open ]);

  useEffect(() => {
    if (!open) return;
    setView(current.view);
    let raf = 0;
    const timers = [];
    // Let the view render, scroll the target into view, then measure after
    // the smooth scroll settles. Re-measure on resize/scroll so the
    // spotlight and tooltip track instead of clipping mid-scroll.
    timers.push(setTimeout(() => {
      // Auth lives in the mobile drawer: open it so the spotlight has a
      // real, visible element instead of a hidden one.
      if (current.target === "auth") window.dispatchEvent(new Event("9atra:open-menu"));
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      if (el) {
        const tall = el.getBoundingClientRect().height > window.innerHeight * 0.8;
        el.scrollIntoView({
          block: tall ? "start" : "center",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
      }
      [60, 380, 700, 1050].forEach((ms) => timers.push(setTimeout(measure, ms)));
    }, 120));
    const onMove = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, { passive: true });
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove);
    };
  }, [open, step, current, setView, measure]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setStep((s) => Math.min(TOUR_STEPS.length - 1, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    tipRef.current?.focus({ preventScroll: true });
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useLayoutEffect(() => {
    if (!open || !tipRef.current) return;
    const r = tipRef.current.getBoundingClientRect();
    if (Math.abs(r.height - tipSize.height) > 2 || Math.abs(r.width - tipSize.width) > 2) {
      setTipSize({ width: r.width, height: r.height });
    }
  });

  if (!open) return null;
  const last = step === TOUR_STEPS.length - 1;
  const placed = placeTourTip(rect, { width: window.innerWidth, height: window.innerHeight }, tipSize);
  const tipStyle = { top: placed.top, left: placed.left, width: placed.width };
  return (
    <div className="tourLayer" role="dialog" aria-modal="true" aria-label={`Visite guidée, étape ${step + 1} sur ${TOUR_STEPS.length}: ${current.title}`}>
      {/* Dim only when there is no spotlight; with one, its shadow dims the
          rest and the target itself stays unblurred and undimmed. */}
      {!rect && <div className="tourDim" onClick={onClose} />}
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
