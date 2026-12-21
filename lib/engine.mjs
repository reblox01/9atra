// 9atra core logic. Synthetic demo data only, no real donors or patients.

// Red-cell compatibility: recipient type -> donor types that can give.
export const COMPATIBLE = {
  "O-": ["O-"],
  "O+": ["O-", "O+"],
  "A-": ["O-", "A-"],
  "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"],
  "B+": ["O-", "O+", "B-", "B+"],
  "AB-": ["O-", "A-", "B-", "AB-"],
  "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
};

export const MIN_DAYS_BETWEEN_DONATIONS = 56;

export function isCompatible(donorType, recipientType) {
  return (COMPATIBLE[recipientType] || []).includes(donorType);
}

export function isEligible(donor) {
  return donor.available === true && donor.consent !== false && donor.daysSinceLastDonation >= MIN_DAYS_BETWEEN_DONATIONS;
}

// Score: exact type first, then proximity, then responsiveness history.
export function scoreDonor(donor, appeal) {
  let score = 100;
  if (donor.bloodType === appeal.bloodType) score += 40;
  score -= Math.min(donor.distanceKm, 30) * 2;
  score += Math.round((donor.responseRate ?? 0.5) * 20);
  if (donor.bloodType === "O-" && appeal.bloodType !== "O-") score -= 25; // preserve universal donors
  return score;
}

export function rankDonors(donors, appeal) {
  return donors
    .filter((d) => isCompatible(d.bloodType, appeal.bloodType) && isEligible(d))
    .map((d) => ({ ...d, score: scoreDonor(d, appeal) }))
    .sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm);
}

// Split ranked donors into alert waves so we never blast everyone at once.
export function makeWaves(ranked, waveSize = 3) {
  const waves = [];
  for (let i = 0; i < ranked.length; i += waveSize) waves.push(ranked.slice(i, i + waveSize));
  return waves;
}

export function appealStatus(appeal) {
  if (appeal.closed) return "closed";
  if (!appeal.verified) return "pending_verification";
  if (appeal.confirmedUnits >= appeal.unitsNeeded) return "covered";
  return "mobilising";
}

export const SYNTHETIC_DONORS = [
  { id: "d1", name: "Yasmine B.", bloodType: "O-", distanceKm: 1.8, available: true, daysSinceLastDonation: 120, responseRate: 0.9, area: "Maârif" },
  { id: "d2", name: "Omar E.", bloodType: "O-", distanceKm: 3.4, available: true, daysSinceLastDonation: 200, responseRate: 0.8, area: "Aïn Sebaâ" },
  { id: "d3", name: "Salma R.", bloodType: "O-", distanceKm: 5.1, available: true, daysSinceLastDonation: 90, responseRate: 0.95, area: "Sidi Bernoussi" },
  { id: "d4", name: "Karim T.", bloodType: "O+", distanceKm: 1.2, available: true, daysSinceLastDonation: 150, responseRate: 0.85, area: "Centre-ville" },
  { id: "d5", name: "Nour A.", bloodType: "A+", distanceKm: 2.6, available: true, daysSinceLastDonation: 300, responseRate: 0.7, area: "Bourgogne" },
  { id: "d6", name: "Mehdi L.", bloodType: "O-", distanceKm: 2.0, available: true, daysSinceLastDonation: 20, responseRate: 0.9, area: "Maârif" },
  { id: "d7", name: "Sara M.", bloodType: "O-", distanceKm: 7.9, available: false, daysSinceLastDonation: 180, responseRate: 0.6, area: "Hay Hassani" },
  { id: "d8", name: "Adam K.", bloodType: "B+", distanceKm: 4.0, available: true, daysSinceLastDonation: 140, responseRate: 0.75, area: "Derb Sultan" },
  { id: "d9", name: "Lina H.", bloodType: "O-", distanceKm: 9.6, available: true, daysSinceLastDonation: 400, responseRate: 0.65, area: "Aïn Chock" },
  { id: "d10", name: "Yassine F.", bloodType: "A-", distanceKm: 3.0, available: true, daysSinceLastDonation: 110, responseRate: 0.8, area: "Gauthier" },
];
