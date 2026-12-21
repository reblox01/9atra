# 9atra

Verified blood-donation dispatch platform for Morocco. A forwarded WhatsApp appeal is
structured, never diffused. A human coordinator verifies hospital, blood type/units
and deadline. Only then 9atra mobilises compatible, eligible, nearby donors in waves
of 3. When covered, the coordinator closes the appeal and sharing stops.

Live: https://9atra.vercel.app

## Platform (not a maquette)

- Dispatch board: active queue as transfusion labels, computed stats, eligible donors by type
- Appeal intake: paste a forwarded message, parser extracts type/units/hospital and flags risks
- Human verification gate: 3 confirmations, enforced server-side, no wave before
- Matching engine: red-cell compatibility, 56-day eligibility, ranking (exact type,
  proximity, responsiveness, preserve O- universal donors), waves of 3
- Donor registry: add donors, pause/reactivate, eligibility computed
- Replies recorded per donor, covered state stops new waves, closure by coordinator
- Audit journal: every intake, verification, wave, reply, rejection, closure
- Mock role auth (coordinator / donor / public) enforced in API routes via header
- Leaflet map of Casablanca (OpenStreetMap tiles): hospital pins, quartier-level
  donor points (never exact addresses), 3/6 km radius rings, animated wave routes
- Live pulse strip from the audit journal, appeal progress stepper, real donation
  photo (MartinD, CC BY-SA 2.5, Wikimedia Commons), responsive mobile shell

## Honest limits

Synthetic data only, clearly labelled. Server state is in-memory and resets on cold
start. No real alerts, no hospital integration, no real auth yet. Production needs:
donor registry with consent and blood-card verification, coordinator accounts,
WhatsApp/SMS sending, transfusion-centre partnership, persistent database.

## Run

npm test   # 13 tests: engine + platform lifecycle + geo
npm run build && npm run start
