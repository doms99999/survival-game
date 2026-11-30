// Emberwild — the night's threats: ashhounds and drowned husks.
// One clear job: spawn them, steer them, and resolve what they do to the player.
import { WORLD, ENEMIES, CAMPFIRE_RADIUS, PALISADE_RADIUS } from './config.js';
import { createRandom, range, pick } from './random.js';

export function spawnNightEnemies(state, rng) {
  // More mouths every night: 2 + day hounds, and husks from night 2 on.
  const day = state.day;
  const count = 2 + day;
  const kinds = [];
  for (let i = 0; i < count; i += 1) kinds.push('hound');
  if (day >= 2) for (let i = 0; i < day - 1; i += 1) kinds.push('husk');
  const made = [];
  for (const kind of kinds) {
    const angle = rng() * Math.PI * 2;
    const def = ENEMIES[kind];
    const x = WORLD.islandX + Math.cos(angle) * (WORLD.islandRX - 60);
    const y = WORLD.islandY + Math.sin(angle) * (WORLD.islandRY - 60);
    made.push({
      id: state.nextEnemyId++,
      kind,
      x,
      y,
      hp: def.hp,
      maxHp: def.hp,
      radius: def.radius,
      speed: def.speed * range(rng, 0.9, 1.1),
      hitCooldown: 0,
      flash: 0,
      wander: rng() * Math.PI * 2,
      stuck: 0,
    });
  }
  return made;
}

function distToFire(state, x, y) {
  let best = Infinity;
  for (const f of state.fires) {
    best = Math.min(best, Math.hypot(f.x - x, f.y - y));
  }
  return best;
}

function blockedByPalisade(state, x, y, radius) {
  for (const p of state.palisades) {
    if (Math.hypot(p.x - x, p.y - y) < p.radius + radius) return p;
  }
  return null;
}

// Steer one enemy for dt seconds. Returns events: { hitPlayer } when it lands a bite.
export function stepEnemy(state, enemy, dt, rng) {
  const def = ENEMIES[enemy.kind];
  const p = state.player;
  enemy.hitCooldown = Math.max(0, enemy.hitCooldown - dt);
  enemy.flash = Math.max(0, enemy.flash - dt);
  const dx = p.x - enemy.x;
  const dy = p.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const events = {};

  // Hounds fear a lit torch: they hold off at arm's length instead of closing in.
  const torchOut = state.torchLit && state.torchTime > 0;
  const fear = torchOut && def.torchFear > 0 && dist < def.torchFear + 60;
  // Nothing crosses a campfire's glow willingly: they pace around its edge.
  const fireNear = distToFire(state, enemy.x, enemy.y) < CAMPFIRE_RADIUS + 30;

  let mx = dx / dist;
  let my = dy / dist;
  if (fear && dist < def.torchFear) {
    mx = -mx;
    my = -my;
  } else if (fireNear && dist > 90) {
    // Circle the fire instead of walking through it: tangent drift.
    const fx = enemy.x - state.fires[0].x;
    const fy = enemy.y - state.fires[0].y;
    const fl = Math.hypot(fx, fy) || 1;
    mx = (-fy / fl) * 0.6 + mx * 0.4;
    my = (fx / fl) * 0.6 + my * 0.4;
  }
  let nx = enemy.x + mx * enemy.speed * dt;
  let ny = enemy.y + my * enemy.speed * dt;
  const pal = blockedByPalisade(state, nx, ny, enemy.radius);
  if (pal) {
    // Slide along the palisade instead of pushing through it.
    const px = nx - pal.x;
    const py = ny - pal.y;
    const pl = Math.hypot(px, py) || 1;
    nx = pal.x + (px / pl) * (pal.radius + enemy.radius + 1);
    ny = pal.y + (py / pl) * (pal.radius + enemy.radius + 1);
    enemy.stuck += dt;
    if (enemy.stuck > 2.5) {
      // A frustrated beast chews the palisade down.
      pal.hp -= 1;
      enemy.stuck = 0;
      if (pal.hp <= 0) state.palisades.splice(state.palisades.indexOf(pal), 1);
    }
  } else {
    enemy.stuck = 0;
  }
  // Stay on the island.
  const cx = (nx - WORLD.islandX) / WORLD.islandRX;
  const cy = (ny - WORLD.islandY) / WORLD.islandRY;
  if (Math.hypot(cx, cy) < 0.95) {
    enemy.x = nx;
    enemy.y = ny;
  }
  enemy.wander += dt;

  if (dist < p.radius + enemy.radius + 6 && enemy.hitCooldown <= 0) {
    enemy.hitCooldown = 1.0;
    events.hitPlayer = def.damage;
  }
  return events;
}

// The axe swing: everything in the arc in front of the player takes a hit.
export function axeHitEnemies(state, angle) {
  const p = state.player;
  const hits = [];
  for (const e of state.enemies) {
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 62 + e.radius) continue;
    let rel = Math.atan2(dy, dx) - angle;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 1.15) continue;
    e.hp -= 1;
    e.flash = 0.18;
    hits.push(e);
  }
  return hits;
}

export function enemyLabel(kind) {
  return kind === 'hound' ? 'Ashhound' : 'Drowned Husk';
}
