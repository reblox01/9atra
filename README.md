# 9atra

Verified urgent blood-donation appeals for Morocco. A human coordinator confirms the need with the hospital first, then 9atra mobilises compatible, nearby, eligible donors in small waves. When the need is covered, the appeal closes and sharing stops.

FORWARD Human Advantage AI Challenge pitch demo. All names, donors and timings are synthetic. No real patient or donor data.

## Demo flow
1. A forwarded WhatsApp appeal is structured: blood type, units, hospital, urgency. Diffusion stays blocked.
2. Coordinator checklist: hospital contacted, type and units confirmed, deadline real. Only then can the appeal be verified.
3. Ranked eligible donors (red-cell compatibility, 56+ days since last donation, available) are alerted in waves of 3.
4. Confirmations fill the units, coordinator closes the appeal, audit log shows every step.

## Run
npm install, npm test, npm run dev

Engine: lib/engine.mjs, tests: tests/engine.test.mjs (6 tests).
