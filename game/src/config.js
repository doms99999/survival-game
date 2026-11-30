// Emberwild — tuning constants, recipes and costs.
// One clear job: every number the game balances on lives here.
export const WORLD = {
  width: 2400,
  height: 1600,
  // The island is an ellipse of land; outside it is shallow water (impassable).
  islandX: 1200,
  islandY: 800,
  islandRX: 1120,
  islandRY: 720,
};

export const STEP = 1 / 60;
export const DAY_SECONDS = 80;
export const NIGHT_SECONDS = 60;
export const DAYS_TO_WIN = 5;

export const PLAYER = {
  radius: 14,
  speed: 160,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  axeRange: 62,
  axeArc: 1.15,
  axeCooldown: 0.38,
  axeDamage: 1,
  gatherRange: 70,
};

export const VITALS = {
  hungerPerSecond: 100 / 260,
  warmthNightPerSecond: 100 / 75,
  warmthRainMultiplier: 1.6,
  warmthNearFirePerSecond: 26,
  warmthTorchDrain: 100 / 150,
  starveHealthPerSecond: 2.2,
  freezeHealthPerSecond: 2.6,
  berryHunger: 26,
  rawMeatHunger: 14,
  rawMeatHealth: -4,
  cookedMeatHunger: 55,
};

// What a node yields when it is finally felled — one swing never feeds you.
export const NODES = {
  tree: { hp: 8, yield: 'wood', amount: 3, radius: 22 },
  rock: { hp: 10, yield: 'stone', amount: 3, radius: 24 },
  bush: { hp: 4, yield: 'berry', amount: 5, radius: 18 },
  pine: { hp: 8, yield: 'resin', amount: 2, radius: 22 },
};

export const ENEMIES = {
  hound: { hp: 2, speed: 122, damage: 8, radius: 15, score: 1, torchFear: 95 },
  husk: { hp: 5, speed: 56, damage: 15, radius: 19, score: 2, torchFear: 0 },
};

// Crafting and building. Costs are the game's real choices: wood spent on a
// torch cannot become a palisade, and a campfire eats the stone a beacon needs.
export const RECIPES = {
  torch: { wood: 2, resin: 1, label: 'Torch', key: '1', hint: 'Light that scares hounds' },
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '2', hint: 'Warmth + cook meat' },
  palisade: { wood: 4, label: 'Palisade', key: '3', hint: 'Blocks husks and hounds' },
};

export const BEACON_COST = { wood: 20, stone: 14, resin: 10 };
export const CAMPFIRE_RADIUS = 190;
export const CAMPFIRE_LIGHT = 230;
export const TORCH_LIGHT = 170;
export const TORCH_BURN_SECONDS = 75;
export const PALISADE_RADIUS = 20;

export const ITEM_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Berry',
  resin: 'Resin',
  torch: 'Torch',
  meat: 'Raw meat',
  cooked: 'Cooked meat',
};

export const DAY_NAMES = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5'];
