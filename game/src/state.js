// Emberwild — the game itself: state, the fixed-step simulation, win and loss.
// One clear job: take input, advance the world one tick, report what happened.
import {
  WORLD, STEP, DAY_SECONDS, NIGHT_SECONDS, DAYS_TO_WIN, PLAYER, VITALS,
  NODES, CAMPFIRE_RADIUS, TORCH_BURN_SECONDS, BEACON_COST,
} from './config.js';
import { createWorld, nodeAt, removeNode, regrowNodes, clampToLand, isLand } from './world.js';
import { createRandom, range } from './random.js';
import { spawnNightEnemies, stepEnemy, axeHitEnemies } from './enemies.js';
import { craftTorch, lightTorch, buildCampfire, buildPalisade, depositBeacon } from './craft.js';

export function createGameState(seed = 1) {
  const world = createWorld(seed);
  const rng = createRandom(seed * 7919 + 13);
  return {
    seed,
    world,
    rng,
    phase: 'title', // title | play | won | over
    overReason: '',
    day: 1,
    cycleT: 8, // seconds into the current day (starts mid-morning)
    isNight: false,
    nightSpawned: false,
    rain: false,
    player: {
      x: world.spawn.x,
      y: world.spawn.y,
      facing: -Math.PI / 2,
      moving: false,
      swingTimer: 0,
      swingAngle: 0,
      health: PLAYER.maxHealth,
      hunger: 82,
      warmth: PLAYER.maxWarmth,
      inv: { wood: 0, stone: 0, berry: 2, resin: 0, torch: 0, meat: 0, cooked: 0 },
    },
    torchLit: false,
    torchTime: 0,
    fires: [],
    palisades: [],
    beacon: { x: world.beacon.x, y: world.beacon.y, wood: 0, stone: 0, resin: 0, built: false, lit: false },
    enemies: [],
    pickups: [],
    floats: [],
    messages: [],
    nextEnemyId: 1,
    stats: { gathered: 0, kills: 0, crafted: 0, swings: 0, daysSurvived: 0 },
    elapsed: 0,
  };
}

export function startGame(state) {
  state.phase = 'play';
}

function addFloat(state, x, y, text, color = '#fff') {
  state.floats.push({ x, y, text, color, life: 1.1 });
  if (state.floats.length > 24) state.floats.shift();
}

function say(state, text) {
  state.messages.push({ text, life: 4 });
  if (state.messages.length > 3) state.messages.shift();
}

function dropPickup(state, kind, x, y) {
  const a = state.rng() * Math.PI * 2;
  state.pickups.push({ kind, x, y, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 25 });
}

function eatBestFood(state) {
  const inv = state.player.inv;
  const p = state.player;
  if ((inv.cooked || 0) > 0) {
    inv.cooked -= 1;
    p.hunger = Math.min(100, p.hunger + VITALS.cookedMeatHunger);
    say(state, 'Ate cooked meat (+55 hunger)');
    return;
  }
  if ((inv.berry || 0) > 0) {
    inv.berry -= 1;
    p.hunger = Math.min(100, p.hunger + VITALS.berryHunger);
    say(state, 'Ate a berry (+26 hunger)');
    return;
  }
  if ((inv.meat || 0) > 0) {
    inv.meat -= 1;
    p.hunger = Math.min(100, p.hunger + VITALS.rawMeatHunger);
    p.health = Math.max(1, p.health + VITALS.rawMeatHealth);
    say(state, 'Ate raw meat (+14 hunger, -4 health)');
    return;
  }
  say(state, 'Nothing to eat — find berries, hunt a hound');
}

function interact(state) {
  const p = state.player;
  const b = state.beacon;
  if (Math.hypot(b.x - p.x, b.y - p.y) < 110) {
    say(state, depositBeacon(state));
    return;
  }
  for (const f of state.fires) {
    if (Math.hypot(f.x - p.x, f.y - p.y) < 110 && (p.inv.meat || 0) > 0) {
      p.inv.meat -= 1;
      p.inv.cooked = (p.inv.cooked || 0) + 1;
      say(state, 'Cooked meat on the fire (+55 hunger when eaten)');
      return;
    }
  }
  say(state, 'Nothing to use here — chop, gather, build');
}

function swingAxe(state) {
  const p = state.player;
  if (p.swingTimer > 0) return;
  p.swingTimer = PLAYER.axeCooldown;
  p.swingAngle = p.facing;
  state.stats.swings += 1;
  // Hit a resource node first: swings wear it down, the yield comes when it falls.
  const node = nodeAt(state.world, p.x + Math.cos(p.facing) * 30, p.y + Math.sin(p.facing) * 30, PLAYER.gatherRange);
  if (node) {
    node.hp -= 1;
    const def = NODES[node.kind];
    if (node.hp <= 0) {
      for (let i = 0; i < def.amount; i += 1) {
        dropPickup(state, def.yield, node.x + range(state.rng, -18, 18), node.y + range(state.rng, -18, 18));
      }
      state.stats.gathered += def.amount;
      addFloat(state, node.x, node.y - 26, `+${def.amount} ${def.yield}`, '#ffd76a');
      removeNode(state.world, node);
    } else {
      addFloat(state, node.x, node.y - 26, 'chop', 'rgba(255,255,255,0.7)');
    }
    return;
  }
  // Otherwise the swing is a weapon.
  const hits = axeHitEnemies(state, p.facing);
  for (const e of hits) {
    addFloat(state, e.x, e.y - 22, 'hit!', '#ff9a7a');
    if (e.hp <= 0) {
      state.enemies.splice(state.enemies.indexOf(e), 1);
      state.stats.kills += 1;
      dropPickup(state, 'meat', e.x, e.y);
      addFloat(state, e.x, e.y - 34, e.kind === 'hound' ? 'Hound down! +meat' : 'Husk down! +meat', '#ffb14d');
    }
  }
}

function stepVitals(state, dt) {
  const p = state.player;
  p.hunger = Math.max(0, p.hunger - VITALS.hungerPerSecond * dt);
  const nearFire = state.fires.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < CAMPFIRE_RADIUS);
  if (state.isNight) {
    if (nearFire) p.warmth = Math.min(100, p.warmth + VITALS.warmthNearFirePerSecond * dt);
    else {
      let drain = state.torchLit ? VITALS.warmthTorchDrain : VITALS.warmthNightPerSecond;
      if (state.rain) drain *= VITALS.warmthRainMultiplier;
      p.warmth = Math.max(0, p.warmth - drain * dt);
    }
  } else if (state.rain) {
    p.warmth = Math.max(0, p.warmth - (VITALS.warmthNightPerSecond * 0.25) * dt);
  } else {
    p.warmth = Math.min(100, p.warmth + 6 * dt);
  }
  if (p.hunger <= 0) p.health -= VITALS.starveHealthPerSecond * dt;
  if (p.warmth <= 0) p.health -= VITALS.freezeHealthPerSecond * dt;
  if (p.health <= 0) {
    p.health = 0;
    state.phase = 'over';
    state.overReason = p.hunger <= 0 ? 'starved' : p.warmth <= 0 ? 'froze' : 'slain';
  }
}

function stepDayNight(state, dt) {
  const cycleLen = DAY_SECONDS + NIGHT_SECONDS;
  state.cycleT += dt;
  const wasNight = state.isNight;
  state.isNight = state.cycleT >= DAY_SECONDS;
  if (state.cycleT >= cycleLen) {
    state.cycleT -= cycleLen;
    state.day += 1;
    state.isNight = false;
    state.nightSpawned = false;
    state.stats.daysSurvived = state.day - 1;
    if (state.day > DAYS_TO_WIN) {
      state.phase = 'over';
      state.overReason = 'missed';
      return;
    }
    // Dawn: the night's beasts flee, a few nodes regrow.
    for (const e of state.enemies) addFloat(state, e.x, e.y - 20, 'fled!', '#cfe8ff');
    state.enemies = [];
    regrowNodes(state.world, state.rng, state.day);
    say(state, `Dawn of day ${state.day} — the beasts are gone. ${DAYS_TO_WIN - state.day + 1} ${DAYS_TO_WIN - state.day + 1 === 1 ? 'night' : 'nights'} left to light the beacon.`);
  }
  if (state.isNight && !wasNight && !state.nightSpawned) {
    state.nightSpawned = true;
    const fresh = spawnNightEnemies(state, state.rng);
    state.enemies.push(...fresh);
    say(state, `Night ${state.day} falls — ${fresh.length} shapes move in the dark. Light, fire, or a wall.`);
  }
  state.rain = state.world.rainDays.has(state.day);
}

// One fixed step. `input` is {mx, my, aimX, aimY, swing, interact, eat,
// craftTorch, lightTorch, campfire, palisade} — all optional.
export function stepGame(state, input, dt = STEP) {
  if (state.phase !== 'play') return;
  const p = state.player;
  state.elapsed += dt;

  // Movement (WASD / arrows), clamped to the island.
  const mx = input.mx || 0;
  const my = input.my || 0;
  const len = Math.hypot(mx, my);
  if (len > 0.01) {
    const nx = p.x + (mx / Math.max(1, len)) * PLAYER.speed * dt;
    const ny = p.y + (my / Math.max(1, len)) * PLAYER.speed * dt;
    const clamped = clampToLand(nx, ny, p.radius);
    p.x = clamped.x;
    p.y = clamped.y;
    p.moving = true;
  } else {
    p.moving = false;
  }
  // Aim: mouse position in world space, or keep facing while moving.
  if (input.aimX !== undefined && input.aimY !== undefined) {
    const dx = input.aimX - p.x;
    const dy = input.aimY - p.y;
    if (Math.hypot(dx, dy) > 12) p.facing = Math.atan2(dy, dx);
  } else if (len > 0.01) {
    p.facing = Math.atan2(my, mx);
  }

  p.swingTimer = Math.max(0, p.swingTimer - dt);
  if (input.swing) swingAxe(state);
  if (input.interact) interact(state);
  if (input.eat) eatBestFood(state);
  if (input.craftTorch) say(state, craftTorch(state) || '');
  if (input.lightTorch) say(state, lightTorch(state));
  if (input.campfire) say(state, buildCampfire(state));
  if (input.palisade) say(state, buildPalisade(state));

  // Torch burns down.
  if (state.torchLit) {
    state.torchTime -= dt;
    if (state.torchTime <= 0) {
      state.torchLit = false;
      say(state, 'Your torch gutters out');
    }
  }

  // Pickups drift, then wait to be collected — and drift toward the player
  // when close, so a chop never scatters its yield out of reach.
  for (const pk of state.pickups) {
    pk.x += pk.vx * dt;
    pk.y += pk.vy * dt;
    pk.vx *= 0.9;
    pk.vy *= 0.9;
    pk.life -= dt;
    const pdx = p.x - pk.x;
    const pdy = p.y - pk.y;
    const pd = Math.hypot(pdx, pdy);
    if (pd < 110 && pd > 1) {
      pk.x += (pdx / pd) * 260 * dt;
      pk.y += (pdy / pd) * 260 * dt;
    }
    if (pd < 34) {
      p.inv[pk.kind] = (p.inv[pk.kind] || 0) + 1;
      pk.life = 0;
    }
  }
  state.pickups = state.pickups.filter((pk) => pk.life > 0);

  // Enemies hunt.
  for (const e of [...state.enemies]) {
    const ev = stepEnemy(state, e, dt, state.rng);
    if (ev.hitPlayer) {
      p.health -= ev.hitPlayer;
      addFloat(state, p.x, p.y - 28, `-${ev.hitPlayer}`, '#ff6b5e');
      if (p.health <= 0) {
        p.health = 0;
        state.phase = 'over';
        state.overReason = 'slain';
      }
    }
  }

  // Floats and messages fade.
  for (const f of state.floats) {
    f.life -= dt;
    f.y -= 22 * dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
  for (const m of state.messages) m.life -= dt;
  state.messages = state.messages.filter((m) => m.life > 0);

  stepVitals(state, dt);
  if (state.phase === 'play') stepDayNight(state, dt);
}

// Helpers the renderer and the autopilot share.
export function dayProgress(state) {
  return state.isNight
    ? (state.cycleT - DAY_SECONDS) / NIGHT_SECONDS
    : state.cycleT / DAY_SECONDS;
}

export function objectiveLine(state) {
  const b = state.beacon;
  if (b.lit) return 'The beacon burns — the ship is coming!';
  if (b.built) return 'Beacon built — light it with your torch (E)';
  const need = [];
  if (b.wood < BEACON_COST.wood) need.push(`${BEACON_COST.wood - b.wood} wood`);
  if (b.stone < BEACON_COST.stone) need.push(`${BEACON_COST.stone - b.stone} stone`);
  if (b.resin < BEACON_COST.resin) need.push(`${BEACON_COST.resin - b.resin} resin`);
  return `Beacon needs ${need.join(' · ') || 'a torch'}`;
}
