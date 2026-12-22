import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clampSpotlight, placeTourTip, TOUR_PAD } from "../lib/tourPlacement.mjs";

const VP = { width: 390, height: 844 };
const TIP = { width: 360, height: 280 };
const onScreen = (p, vp = VP) => {
  assert.ok(p.top >= TOUR_PAD && p.top + Math.min(TIP.height, vp.height - 24) <= vp.height - TOUR_PAD + 1, `top ${p.top}`);
  assert.ok(p.left >= TOUR_PAD && p.left + p.width <= vp.width - TOUR_PAD + 1, `left ${p.left} w ${p.width}`);
};

test("tour tooltip never clips: below, above, tall target, off-screen target", () => {
  onScreen(placeTourTip({ top: 100, left: 16, width: 358, height: 120 }, VP, TIP));
  onScreen(placeTourTip({ top: 640, left: 16, width: 358, height: 120 }, VP, TIP));
  // Mission control taller than viewport: docked bottom, fully visible.
  const tall = clampSpotlight({ top: -300, left: 0, width: 390, height: 1600 }, VP);
  assert.ok(tall.top >= TOUR_PAD && tall.top + tall.height <= VP.height - TOUR_PAD);
  onScreen(placeTourTip(tall, VP, TIP));
  onScreen(placeTourTip(null, VP, TIP));
  onScreen(placeTourTip({ top: 60, left: 900, width: 300, height: 80 }, { width: 1440, height: 900 }, TIP), { width: 1440, height: 900 });
  assert.equal(clampSpotlight({ top: -500, left: 0, width: 300, height: 200 }, VP), null);
});

test("tour has no blur dim over spotlight, drop label has no negative margins, auth scrolls inside", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8").replace(/\s+/g, "");
  assert.ok(!/\.tourDim\{[^}]*backdrop-filter/.test(css), "tour dim must not blur the highlighted element");
  assert.ok(!/\.heroDrop(b|span)\{[^}]*margin[^}]*-\d/.test(css), "drop label must not use negative margins");
  assert.ok(/\.authCard\{[^}]*overflow:hidden/.test(css), "auth card shell must not scroll");
  assert.ok(/\.authCard>div\{[^}]*overflow-y:auto/.test(css), "auth inner must scroll");
  assert.ok(/scrollbar-width:thin/.test(css), "thin styled scrollbars");
  const page = readFileSync(new URL("../app/page.js", import.meta.url), "utf8");
  assert.equal((page.match(/data-tour="kpis"/g) || []).length, 2, "kpis tour target in skeleton and loaded view");
});

test("mobile burger drawer: aria, backdrop, numbered nav, tour opens drawer for auth", () => {
  const page = readFileSync(new URL("../app/page.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const tour = readFileSync(new URL("../app/components/Tour.jsx", import.meta.url), "utf8");
  assert.ok(page.includes('aria-expanded={menuOpen}') && page.includes('aria-controls="sidePanel"'));
  assert.ok(page.includes("menuBackdrop") && page.includes("navNum"));
  assert.ok(css.includes(".sidePanel.open") && css.includes(".burger.open span:nth-child(1)"));
  assert.ok(tour.includes("9atra:open-menu") && page.includes("9atra:open-menu"));
});

test("top navbar all sizes, burger only on mobile", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8").replace(/\s+/g, "");
  assert.ok(css.includes(".shell{grid-template-columns:minmax(0,1fr);grid-template-rows:auto"));
  assert.ok(css.includes(".side{position:sticky;top:0;z-index:70;height:auto;flex-direction:row"));
  assert.ok(css.includes(".burger{display:none}"));
});
