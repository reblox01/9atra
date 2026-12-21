"use client";
// Login / signup modal. Demo accounts one-click for the jury; real signup
// for donor/public. Coordinator accounts are seeded only (dispatch power
// is granted, not claimed), stated in the UI.
import { useEffect, useRef, useState } from "react";
import { Button, Input, Badge } from "./ui.jsx";
import { BorderBeam } from "./magic.jsx";

const BLOOD = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"];

export default function AuthModal({ open, onClose, onAuth, demoAccounts = [] }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "donor", bloodType: "O-", area: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useEffect(() => { if (open) { setError(""); setTimeout(() => ref.current?.querySelector("input")?.focus(), 60); } }, [open ]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    if (open) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;

  const submit = async (payload) => {
    setBusy(true); setError("");
    try {
      const r = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json();
      if (!r.ok) { setError(j.error || "Connexion refusée"); return; }
      onAuth(j.user); onClose();
    } catch { setError("Connexion perdue, réessayez."); }
    finally { setBusy(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="modalLayer" role="dialog" aria-modal="true" aria-label={mode === "login" ? "Connexion 9atra" : "Créer un compte 9atra"}>
      <div className="tourDim" onClick={onClose} />
      <BorderBeam className="authCard">
        <div ref={ref}>
          <div className="authHead">
            <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path fill="#b3122e" d="M12 1.8C12 1.8 4.6 10.4 4.6 15.2a7.4 7.4 0 0 0 14.8 0C19.4 10.4 12 1.8 12 1.8Z" /></svg>
            <div><b>{mode === "login" ? "Bon retour sur 9atra" : "Rejoindre 9atra"}</b>
              <span>Session sécurisée, mot de passe haché (scrypt), cookie httpOnly.</span></div>
            <button className="tourX" onClick={onClose} aria-label="Fermer">✕</button>
          </div>

          {demoAccounts.length > 0 && mode === "login" && (
            <div className="demoAccounts">
              <p>Comptes démo, un clic:</p>
              {demoAccounts.map((a) => (
                <button key={a.email} className="demoAccount" disabled={busy}
                  onClick={() => submit({ action: "login", email: a.email, password: a.password })}>
                  <span><b>{a.name}</b><small>{a.email}</small></span>
                  <Badge tone={a.role === "coordinator" ? "red" : "green"}>{a.role === "coordinator" ? "Coordinatrice" : "Donneur"}</Badge>
                </button>
              ))}
            </div>
          )}

          <div className="authTabs" role="tablist" aria-label="Connexion ou inscription">
            <button role="tab" aria-selected={mode === "login"} className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Se connecter</button>
            <button role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : ""} onClick={() => setMode("signup")}>Créer un compte</button>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); submit({ action: mode, ...form }); }}>
            {mode === "signup" && <Input label="Nom" id="authName" required maxLength={60} value={form.name} onChange={set("name")} placeholder="Prénom Nom" autoComplete="name" />}
            <Input label="Email" id="authEmail" type="email" required maxLength={120} value={form.email} onChange={set("email")} placeholder="vous@exemple.ma" autoComplete="email" />
            <Input label="Mot de passe" id="authPass" type="password" required minLength={mode === "signup" ? 8 : 1} maxLength={128} value={form.password} onChange={set("password")} placeholder="8 caractères minimum" autoComplete={mode === "signup" ? "new-password" : "current-password"} />
            {mode === "signup" && (
              <>
                <div className="field"><label htmlFor="authRole">Je suis</label>
                  <select id="authRole" value={form.role} onChange={set("role")}>
                    <option value="donor">Donneur, je veux recevoir les alertes ciblées</option>
                    <option value="public">Public, je signale des appels</option>
                  </select></div>
                {form.role === "donor" && (
                  <div className="frow">
                    <div className="field"><label htmlFor="authBlood">Groupe sanguin</label>
                      <select id="authBlood" value={form.bloodType} onChange={set("bloodType")}>{BLOOD.map((t) => <option key={t}>{t}</option>)}</select></div>
                    <Input label="Quartier" id="authArea" maxLength={40} value={form.area} onChange={set("area")} placeholder="Maârif" />
                  </div>
                )}
                <p className="meta">Les comptes coordinateur sont créés par l'équipe 9atra: le pouvoir de dispatch se confie, il ne se réclame pas.</p>
              </>
            )}
            {error && <div className="error" role="alert">{error}</div>}
            <Button variant="red" size="lg" disabled={busy} className="authSubmit">
              {busy ? "Un instant…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
            </Button>
          </form>
        </div>
      </BorderBeam>
    </div>
  );
}
