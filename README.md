# 9atra

Verified blood-donation dispatch platform for Morocco. A forwarded WhatsApp appeal is
structured, never diffused. A human coordinator verifies hospital, blood type/units
and deadline. Only then 9atra mobilises compatible, eligible, nearby donors in waves
sized to the remaining units and their historical response rate. When covered, the coordinator closes the appeal and sharing stops.

Live: https://9atra.vercel.app

## Platform (not a maquette)

- Dispatch board: active queue as transfusion labels, computed stats, eligible donors by type
- Appeal intake: paste a forwarded message, parser extracts type/units/hospital and flags risks
- Human verification gate: 3 confirmations, enforced server-side, no wave before
- Matching engine: red-cell compatibility, 56-day eligibility, ranking (exact type,
  proximity, responsiveness, preserve O- universal donors), waves of 3
- Donor registry: add donors, pause/reactivate, eligibility computed
- Replies recorded per donor through alerted, accepted, arrived, donated;
  covered state stops new waves, closure by coordinator
- Public appeal link /a/9TR-xxxx with live status (active, covered, expired,
  closed, rejected, in verification): share the link, never the forward
- Auto-expiry at the deadline, enforced server-side: expired appeals cannot
  be verified, waved or answered
- Duplicate detection on intake (same type and hospital, or near-identical
  text), flagged and kept blocked pending human verification
- Verification record (who, when, phone method, hospital contact), funnel
  counts and metrics (response, acceptance, median verification time)
- Status-aware WhatsApp preview in French and Darija, copy-ready; why each
  donor was picked, explained per donor
- Audit journal: every intake, verification, wave, reply, rejection, closure
- Real auth: scrypt password hashing, hashed session tokens in httpOnly
  cookies, roles (coordinator / donor / public) enforced server-side from the
  account, never a header. Demo accounts one-click (nadia@9atra.demo /
  yassine@9atra.demo, demo1234); donor/public self-signup; coordinator
  accounts seeded only, dispatch power is granted not claimed
- Guided demo tour: 9-step spotlight walkthrough of the live platform
  (hero, KPIs, pitch demo, mission control, intake, verification, donor,
  audit, accounts), keyboard navigable, auto-offered on first visit
- Fibonacci & Golden Ratio (φ = 1.618) UX/UI: modular spacing and typography,
  minimalist top navbar, plain-language labels for accessibility, and
  Mission Control positioned above the fold
- Dark Mode & AI Voice Mode: high-contrast dark theme and hands-free voice
  assistance (FR/AR speech narration + voice commands) for visually impaired users
- AI Engine (`ai models/`): `shortage_forecaster.joblib` (XGBRegressor, 7-day
  blood demand & shortage risk) and `donor_matcher.joblib` (CalibratedClassifierCV,
  donor response propensity score) served via `ai models/infer.py` and `/api/ai`
- Standalone React Native Donor App (`donor-app/`, Expo SDK 58): mobile donor
  client with Expo Push & local notifications (`/api/notifications`), Bearer
  token auth, FR/AR RTL toggle, availability switch, and 2-button replies
- Access & Hospital Code Controls: main dispatch page open without login;
  secondary tabs (`Besoins`, `Nouveau besoin`, `Donneurs`, `Mon espace`,
  `Historique`) require login; creating a blood demand requires a valid
  hospital code (`CHU-2026`, `KHALIFA-2026`, `CASA-SANG`, `9ATRA-HOSP`)
- Abuse guard: rate limits (hardened against `X-Forwarded-For` spoofing +
  per-email login throttling), donor IDOR protection, body/field caps,
  security headers (CSP, frame denial)
- Leaflet map of Casablanca (OpenStreetMap tiles): hospital pins, quartier-level
  donor points (never exact addresses), 3/6 km radius rings, animated wave routes
- Live pulse strip from the audit journal, appeal progress stepper, real donation
  photo (MartinD, CC BY-SA 2.5, Wikimedia Commons), responsive mobile shell
- Deterministic pitch demo: Lancer démo resets the exact same seeded scenario
  (O-, 2 units, CHU Ibn Rochd), each step advances one scripted beat to closure
- Three-pane mission control on desktop (queue, synced Leaflet map, inspector
  with units bar, wave stepper, exclusions and QR), stacking cleanly on mobile
- Exclusions explained per donor (incompatible, paused, too recent), next to
  why-picked; donor mobile screen with two buttons, Je peux donner / Pas cette fois
- QR code for the public appeal link, generated locally; FR/AR toggle with RTL
  on dispatch, donor and public screens

## Honest limits

Synthetic data only, clearly labelled. Server state is in-memory and resets on cold
start. No real alerts, no hospital integration, auth users/sessions also in-memory. Production needs:
donor registry with consent and blood-card verification, coordinator MFA,
WhatsApp/SMS sending, transfusion-centre partnership, persistent database.

## Run

```bash
npm test                     # 28 tests: engine, platform, geo, auth + tour/UI
npm run build && npm start   # Web dispatch + AI API (http://localhost:3000)
```

### Donor Mobile App (Expo Go, SDK 58)

```bash
cd donor-app
npm install
npx expo login               # Sign in with the same Expo account as Expo Go
npx expo start --lan
```
