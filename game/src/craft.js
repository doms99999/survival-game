// Emberwild — crafting and building: recipes, the campfire, palisades, the beacon.
// One clear job: turn inventory into survival.
import { RECIPES, BEACON_COST, CAMPFIRE_RADIUS, PALISADE_RADIUS, TORCH_BURN_SECONDS } from './config.js';

export function canAfford(inv, cost) {
  for (const k of Object.keys(cost)) {
    if ((inv[k] || 0) < cost[k]) return false;
  }
  return true;
}

export function pay(inv, cost) {
  for (const k of Object.keys(cost)) inv[k] -= cost[k];
}

export function missingFor(inv, cost) {
  return Object.keys(cost)
    .filter((k) => (inv[k] || 0) < cost[k])
    .map((k) => `${cost[k] - (inv[k] || 0)} ${k}`);
}

// Craft a torch from the pack. Returns a message for the HUD, or null.
export function craftTorch(state) {
  const inv = state.player.inv;
  if (!canAfford(inv, { wood: RECIPES.torch.wood, resin: RECIPES.torch.resin })) {
    return `Need ${missingFor(inv, { wood: 2, resin: 1 }).join(', ')} for a torch`;
  }
  pay(inv, { wood: 2, resin: 1 });
  inv.torch = (inv.torch || 0) + 1;
  state.stats.crafted += 1;
  return 'Torch crafted — press T to light it';
}

// Light the torch you carry. Burns down in real time.
export function lightTorch(state) {
  const inv = state.player.inv;
  if (state.torchLit) return 'Torch already burning';
  if ((inv.torch || 0) <= 0) return 'No torch — craft one first (key 1)';
  inv.torch -= 1;
  state.torchLit = true;
  state.torchTime = TORCH_BURN_SECONDS;
  return 'Torch lit — the dark keeps its distance';
}

// Drop a campfire at the player's feet.
export function buildCampfire(state) {
  const inv = state.player.inv;
  const cost = { wood: RECIPES.campfire.wood, stone: RECIPES.campfire.stone };
  if (!canAfford(inv, cost)) return `Need ${missingFor(inv, cost).join(', ')} for a campfire`;
  if (state.fires.length >= 3) return 'Three fires is plenty — tend the ones you have';
  pay(inv, cost);
  state.fires.push({ x: state.player.x + 26, y: state.player.y + 18, fuel: 999, kind: 'campfire' });
  state.stats.crafted += 1;
  return 'Campfire built — warmth and cooked meat';
}

// Raise a palisade stake wall where the player stands.
export function buildPalisade(state) {
  const inv = state.player.inv;
  if (!canAfford(inv, { wood: RECIPES.palisade.wood })) return `Need ${missingFor(inv, { wood: 4 }).join(', ')} for a palisade`;
  pay(inv, { wood: 4 });
  state.palisades.push({ x: state.player.x, y: state.player.y - 30, radius: PALISADE_RADIUS, hp: 6 });
  state.stats.crafted += 1;
  return 'Palisade raised — it will hold a husk, for a while';
}

// The beacon takes materials one deposit at a time, then a lit torch to wake it.
export function depositBeacon(state) {
  const inv = state.player.inv;
  const b = state.beacon;
  let moved = false;
  for (const k of ['wood', 'stone', 'resin']) {
    const need = BEACON_COST[k] - b[k];
    const give = Math.min(need, inv[k] || 0);
    if (give > 0) {
      inv[k] -= give;
      b[k] += give;
      moved = true;
    }
  }
  if (b.wood >= BEACON_COST.wood && b.stone >= BEACON_COST.stone && b.resin >= BEACON_COST.resin) {
    if (!b.built) {
      b.built = true;
      return 'Beacon built! Light it with your torch (E)';
    }
    return lightBeacon(state);
  }
  if (!moved) return `Beacon needs ${BEACON_COST.wood - b.wood} wood, ${BEACON_COST.stone - b.stone} stone, ${BEACON_COST.resin - b.resin} resin`;
  return `Beacon stocked: ${b.wood}/${BEACON_COST.wood} wood, ${b.stone}/${BEACON_COST.stone} stone, ${b.resin}/${BEACON_COST.resin} resin`;
}

export function lightBeacon(state) {
  if (!state.beacon.built) return depositBeacon(state);
  if (state.beacon.lit) return 'The beacon is already burning';
  if (!state.torchLit) return 'Light a torch first (T), then wake the beacon';
  state.beacon.lit = true;
  state.phase = 'won';
  state.stats.wonAtDay = state.day;
  return 'The beacon is lit — a ship turns toward the smoke!';
}

export function beaconProgress(state) {
  const b = state.beacon;
  return { wood: b.wood, stone: b.stone, resin: b.resin, built: b.built, lit: b.lit };
}
