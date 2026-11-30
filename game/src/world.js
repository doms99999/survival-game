// Emberwild — the island: terrain, resource nodes, the beacon site, the pond.
// One clear job: build a fresh world from a seed and answer "what is here".
import { WORLD, NODES } from './config.js';
import { createRandom, range, pick } from './random.js';

const NODE_COUNTS = { tree: 24, rock: 10, bush: 12, pine: 6 };

function insideIsland(x, y) {
  const dx = (x - WORLD.islandX) / WORLD.islandRX;
  const dy = (y - WORLD.islandY) / WORLD.islandRY;
  return dx * dx + dy * dy < 0.92;
}

function scatter(rng, count, margin) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, WORLD.islandX - WORLD.islandRX + margin, WORLD.islandX + WORLD.islandRX - margin);
    const y = range(rng, WORLD.islandY - WORLD.islandRY + margin, WORLD.islandY + WORLD.islandRY - margin);
    if (!insideIsland(x, y)) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < 150)) continue;
    spots.push({ x, y });
  }
  return spots;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  const nodes = [];
  let id = 1;
  for (const kind of Object.keys(NODE_COUNTS)) {
    for (const spot of scatter(rng, NODE_COUNTS[kind], 70)) {
      const def = NODES[kind];
      nodes.push({
        id: id++,
        kind,
        x: spot.x,
        y: spot.y,
        hp: def.hp,
        maxHp: def.hp,
        radius: def.radius,
        sway: rng() * Math.PI * 2,
      });
    }
  }
  // The beacon site: a stone circle on the northern headland.
  const beacon = { x: WORLD.islandX - 60, y: WORLD.islandY - WORLD.islandRY + 150, radius: 46 };
  // A still pond in the south-east, good fishing shade, no mechanic attached.
  const pond = { x: WORLD.islandX + 560, y: WORLD.islandY + 380, rx: 150, ry: 95 };
  // Decor: grass tufts, flowers, pebbles, driftwood — pure look, seeded.
  const decor = [];
  for (let i = 0; i < 420; i += 1) {
    const x = range(rng, 80, WORLD.width - 80);
    const y = range(rng, 80, WORLD.height - 80);
    if (!insideIsland(x, y)) continue;
    decor.push({ x, y, kind: pick(rng, ['tuft', 'tuft', 'tuft', 'flower', 'pebble', 'shell']), rot: rng() * Math.PI * 2 });
  }
  // Weather is decided per day: rain on some days, clear on others.
  const rainDays = new Set();
  for (let d = 2; d <= 5; d += 1) if (rng() < 0.55) rainDays.add(d);
  return {
    seed,
    nodes,
    beacon,
    pond,
    decor,
    rainDays,
    // Spawn point: the wrecked rowboat on the southern beach.
    spawn: { x: WORLD.islandX + 40, y: WORLD.islandY + WORLD.islandRY - 130 },
  };
}

export function nodeAt(world, x, y, rangePx) {
  let best = null;
  let bestD = Infinity;
  for (const node of world.nodes) {
    const d = Math.hypot(node.x - x, node.y - y) - node.radius;
    if (d < rangePx && d < bestD) {
      best = node;
      bestD = d;
    }
  }
  return best;
}

export function removeNode(world, node) {
  const i = world.nodes.indexOf(node);
  if (i >= 0) world.nodes.splice(i, 1);
}

// Respawn a few nodes each dawn so a long game never runs dry.
export function regrowNodes(world, rng, day) {
  const want = { tree: 22, rock: 9, bush: 11, pine: 6 };
  for (const kind of Object.keys(want)) {
    const have = world.nodes.filter((n) => n.kind === kind).length;
    for (let i = have; i < want[kind]; i += 1) {
      const spot = scatter(rng, 1, 70)[0];
      if (!spot) break;
      const def = NODES[kind];
      world.nodes.push({ id: 1000 + day * 100 + i, kind, x: spot.x, y: spot.y, hp: def.hp, maxHp: def.hp, radius: def.radius, sway: rng() * Math.PI * 2 });
    }
  }
}

export function isLand(x, y) {
  return insideIsland(x, y);
}

export function clampToLand(x, y, radius) {
  // Pull a point back inside the island ellipse.
  const dx = (x - WORLD.islandX) / WORLD.islandRX;
  const dy = (y - WORLD.islandY) / WORLD.islandRY;
  const d = Math.hypot(dx, dy);
  if (d < 0.95) return { x, y };
  const s = 0.95 / d;
  return { x: WORLD.islandX + dx * s * WORLD.islandRX, y: WORLD.islandY + dy * s * WORLD.islandRY };
}
