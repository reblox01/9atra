// Pure tour geometry: spotlight rect clamped to the visible viewport and
// tooltip placement that can never clip off-screen, whatever the target
// size (mission control is taller than the viewport on most screens).
export const TOUR_PAD = 12;

export function clampSpotlight(rect, viewport, pad = 8) {
  if (!rect) return null;
  const left = Math.max(TOUR_PAD, rect.left - pad);
  const top = Math.max(TOUR_PAD, rect.top - pad);
  const right = Math.min(viewport.width - TOUR_PAD, rect.left + rect.width + pad);
  // Tall targets (new-appeal form, mission control) show their top portion
  // only, leaving room for the tooltip below instead of under it.
  const maxBottom = top + Math.min(viewport.height - TOUR_PAD * 2, viewport.height * 0.58);
  const bottom = Math.min(viewport.height - TOUR_PAD, rect.top + rect.height + pad, maxBottom);
  if (right - left < 24 || bottom - top < 24) return null;
  return { top, left, width: right - left, height: bottom - top };
}

export function placeTourTip(spot, viewport, tip = { width: 360, height: 280 }) {
  const width = Math.min(tip.width, viewport.width - TOUR_PAD * 2);
  const height = Math.min(tip.height, viewport.height - TOUR_PAD * 2);
  const clampTop = (y) => Math.max(TOUR_PAD, Math.min(viewport.height - height - TOUR_PAD, y));
  const clampLeft = (x) => Math.max(TOUR_PAD, Math.min(viewport.width - width - TOUR_PAD, x));
  if (!spot) {
    return { top: clampTop((viewport.height - height) / 2), left: clampLeft((viewport.width - width) / 2), width };
  }
  const below = spot.top + spot.height + 14;
  const above = spot.top - height - 14;
  // Prefer below, then above; a tall target that fills the viewport gets
  // the tooltip docked to the bottom edge, fully on-screen, instead of
  // being pushed past the fold (the old clipping bug).
  const top = below + height <= viewport.height - TOUR_PAD
    ? below
    : above >= TOUR_PAD
      ? above
      : viewport.height - height - TOUR_PAD;
  return { top: clampTop(top), left: clampLeft(spot.left), width };
}
