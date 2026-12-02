// Mossbell Garden: every tuning number in one place.
//
// Sorrel restores her grandmother's walled garden over one growing
// year: 28 days, 4 seasons of 7 days. Earn 600 coins by the Harvest
// Festival at the end of Day 28. Crops grow only on days their bed is
// moist at dawn; each harvest costs the bed 1 fertility pip.

export const CFG = {
  W: 960,
  H: 540,
  DAYS_TOTAL: 28,
  DAYS_PER_SEASON: 7,
  GOAL_COINS: 600,
  DAY_LEN: 75, // seconds of daylight play per day
  CAN_POURS: 6, // watering-can capacity
  CAN_BIG_POURS: 10,
  BEDS_START: 6,
  BEDS_MAX: 8,
  BED_W: 118,
  BED_H: 86,
  // Beds are laid out in two rows of four (the 2x2 pumpkin bed is one cell).
  BED_COLS: 4,
  BED_ROWS: 2,
  BED_X0: 150,
  BED_Y0: 118,
  BED_DX: 160,
  BED_DY: 132,
  WELL_X: 880,
  WELL_Y: 430,
  STALL_X: 80,
  STALL_Y: 440,
  COMPOST_DAYS: 1, // days to brew one compost
  PEST_LURK_DAYS: 2, // days a pest lurks before it swarms
  PEST_SPREAD_DAYS: 2, // days a swarm eats before it spreads
};

export const SEASONS = [
  { name: "Spring", color: "#65a30d", light: "#bef264", sky: "#bae6fd", soil: "#a16207" },
  { name: "Summer", color: "#ca8a04", light: "#fde047", sky: "#7dd3fc", soil: "#92400e" },
  { name: "Autumn", color: "#c2410c", light: "#fdba74", sky: "#fed7aa", soil: "#78350f" },
  { name: "Winter", color: "#475569", light: "#cbd5e1", sky: "#e2e8f0", soil: "#57534e" },
];

// Crops: days to grow, seed price, sell price, season affinity (0-3),
// whether it needs a trellis, whether it is 2x2, and what it gives.
export const CROPS = {
  radish:    { name: "Radish",    days: 2, seed: 4,  sell: 9,  season: 0, trellis: false, big: false, color: "#dc2626", leaf: "#16a34a", yield: 2, fav: 0 },
  lettuce:   { name: "Lettuce",   days: 3, seed: 6,  sell: 14, season: 1, trellis: false, big: false, color: "#65a30d", leaf: "#4ade80", yield: 2, fav: 1 },
  carrot:    { name: "Carrot",    days: 4, seed: 8,  sell: 20, season: 2, trellis: false, big: false, color: "#ea580c", leaf: "#22c55e", yield: 2, fav: 2 },
  sunflower: { name: "Sunflower", days: 5, seed: 10, sell: 26, season: 1, trellis: false, big: false, color: "#facc15", leaf: "#16a34a", yield: 2, fav: 1, bees: true },
  tomato:    { name: "Tomato",    days: 6, seed: 14, sell: 38, season: 1, trellis: true,  big: false, color: "#ef4444", leaf: "#15803d", yield: 3, fav: 1 },
  pumpkin:   { name: "Pumpkin",   days: 9, seed: 20, sell: 85, season: 2, trellis: false, big: true,  color: "#f97316", leaf: "#166534", yield: 1, fav: 2 },
};

export const CROP_ORDER = ["radish", "lettuce", "carrot", "sunflower", "tomato", "pumpkin"];

// Market prices drift with the season: a crop sells for more in its
// favourite season and less out of it.
export function sellPrice(cropId, seasonIdx) {
  const c = CROPS[cropId];
  const fav = c.season === seasonIdx;
  const off = (seasonIdx - c.season + 4) % 4 === 2; // opposite season
  if (fav) return Math.round(c.sell * 1.25);
  if (off) return Math.round(c.sell * 0.75);
  return c.sell;
}

export const SHOP = {
  canBig: { name: "Big watering can (10 pours)", cost: 60 },
  compostBin: { name: "Compost bin", cost: 45 },
  scarecrow: { name: "Scarecrow (slows pests)", cost: 50 },
  bed: { name: "Extra bed", cost: 70 },
  trellis: { name: "Trellis wood (for tomato)", cost: 12 },
  marigold: { name: "Marigold seeds (pest ward)", cost: 8 },
};

export const WEATHER = ["sun", "cloud", "rain", "storm"];

export const PAL = {
  wall: "#78350f",
  wallTop: "#92400e",
  path: "#d6b48c",
  soilDry: "#b08954",
  soilMoist: "#7c4a1e",
  soilWet: "#5b3413",
  soilSpent: "#a8a29e",
  hudBg: "rgba(20, 30, 18, 0.86)",
  hudGold: "#fde68a",
  gardener: "#f59e0b",
  gardenerHat: "#16a34a",
  well: "#0c4a6e",
  stall: "#b45309",
};
