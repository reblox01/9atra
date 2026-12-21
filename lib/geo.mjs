// Casablanca geography for the dispatch map. Donor points are quartier
// centroids with a deterministic offset, never a home address: privacy by
// design, and the UI says so. Hospital points are public locations.
export const HOSPITALS = {
  "CHU Ibn Rochd": { lat: 33.5786, lng: -7.6053 },
  "Hôpital Cheikh Khalifa": { lat: 33.5389, lng: -7.6367 },
  "Clinique Ain Borja": { lat: 33.5902, lng: -7.5689 },
  "Hôpital Mohammed V": { lat: 33.5719, lng: -7.5636 },
  "Hôpital 20 Août": { lat: 33.5822, lng: -7.6122 },
  "CHU Mohammed VI": { lat: 33.5650, lng: -7.6200 },
};
export const AREAS = {
  "Maârif": [33.5850, -7.6330], "Aïn Sebaâ": [33.6040, -7.5380],
  "Sidi Bernoussi": [33.6130, -7.5030], "Centre-ville": [33.5950, -7.6180],
  "Bourgogne": [33.5970, -7.6400], "Hay Hassani": [33.5470, -7.6750],
  "Derb Sultan": [33.5720, -7.6010], "Aïn Chock": [33.5290, -7.6060],
  "Gauthier": [33.5900, -7.6310], "Hay Mohammadi": [33.5900, -7.5530],
  "Sidi Maârouf": [33.5260, -7.6400], "Belvédère": [33.5940, -7.5820],
  "Aïn Sebaâ ": [33.6040, -7.5380], "Dar Bouazza": [33.5160, -7.8070],
  "Casablanca": [33.5890, -7.6030],
};
export function hospitalPoint(name) {
  if (HOSPITALS[name]) return HOSPITALS[name];
  const hit = Object.entries(HOSPITALS).find(([k]) => name?.toLowerCase().includes(k.split(" ").slice(-1)[0].toLowerCase()));
  return hit ? hit[1] : { lat: 33.5890, lng: -7.6030 };
}
export function donorPoint(donor) {
  const [lat, lng] = AREAS[donor.area] || AREAS.Casablanca;
  // Deterministic jitter from id so donors in one quartier do not stack.
  let h = 0; for (const c of String(donor.id)) h = (h * 31 + c.charCodeAt(0)) % 997;
  const a = (h / 997) * Math.PI * 2, r = 0.004 + (h % 7) * 0.0012;
  return { lat: +(lat + Math.sin(a) * r).toFixed(5), lng: +(lng + Math.cos(a) * r).toFixed(5) };
}
export function haversineKm(p, q) {
  const R = 6371, d = (x) => x * Math.PI / 180;
  const a = Math.sin(d(q.lat - p.lat) / 2) ** 2 + Math.cos(d(p.lat)) * Math.cos(d(q.lat)) * Math.sin(d(q.lng - p.lng) / 2) ** 2;
  return +(2 * R * Math.asin(Math.sqrt(a))).toFixed(1);
}
