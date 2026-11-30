// Emberwild — staged screenshot scenes. Each one plays the REAL rules forward
// from a fresh world with a simple autopilot, so the frame is what a short game
// really looks like — and the same seed always gives the same frame.
// One clear job: steer the game to the moment each screenshot shows.
import { STEP, DAY_SECONDS, NIGHT_SECONDS, BEACON_COST } from './config.js';
import { stepGame, startGame } from './state.js';

function nearestNode(state, kinds) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const n of state.world.nodes) {
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

function nearestEnemy(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}

// The pilot: one decision per step, in priority order.
// opts.holdWin: never light the beacon (used to stage a late-game shot).
export function autopilot(state, opts = {}) {
  const p = state.player;
  const inv = p.inv;
  const input = { mx: 0, my: 0 };
  const goTo = (x, y, arrive = 26) => {
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d <= arrive) return true;
    input.mx = dx / d;
    input.my = dy / d;
    input.aimX = x;
    input.aimY = y;
    return false;
  };

  // Eat when hungry and food is on hand.
  if (p.hunger < 45 && (inv.cooked || inv.berry || inv.meat)) input.eat = true;

  // Fight what is close — face it and swing.
  const foe = nearestEnemy(state);
  if (foe && Math.hypot(foe.x - p.x, foe.y - p.y) < 78) {
    input.aimX = foe.x;
    input.aimY = foe.y;
    input.swing = true;
    return input;
  }

  const b = state.beacon;
  const totalWood = (inv.wood || 0) + b.wood;
  const totalStone = (inv.stone || 0) + b.stone;
  const totalResin = (inv.resin || 0) + b.resin;
  const haveAll = totalWood >= BEACON_COST.wood && totalStone >= BEACON_COST.stone && totalResin >= BEACON_COST.resin;

  // Night: stay by the fire, torch in hand (craft one first if need be —
  // but resin is the beacon's lifeblood, so after night one a torch is only
  // crafted when the beacon is already fully covered).
  if (state.isNight) {
    const spareResin = totalResin > BEACON_COST.resin;
    if (!state.torchLit && (inv.torch || 0) === 0 && inv.wood >= 2 && inv.resin >= 1 && (state.day === 1 || spareResin)) input.craftTorch = true;
    if (!state.torchLit && (inv.torch || 0) > 0) input.lightTorch = true;
    if (state.fires.length > 0) {
      const f = state.fires[0];
      if (goTo(f.x, f.y, 70)) {
        const near = nearestNode(state, ['tree']);
        if (near && Math.hypot(near.x - p.x, near.y - p.y) < 90) {
          input.aimX = near.x;
          input.aimY = near.y;
        }
      }
      return input;
    }
  }

  // Beacon built and a torch burning: go light it — unless this staging
  // run is holding the win for its shot, in which case keep gathering.
  if (b.built && !b.lit && !opts.holdWin) {
    if (!state.torchLit) {
      if ((inv.torch || 0) > 0) input.lightTorch = true;
      else if (inv.wood >= 2 && inv.resin >= 1) input.craftTorch = true;
      else {
        // No torch and no materials for one: fetch them first.
        const kind = inv.wood < 2 ? 'tree' : 'pine';
        const node = nearestNode(state, [kind]);
        if (node) {
          if (goTo(node.x, node.y, 46)) {
            input.aimX = node.x;
            input.aimY = node.y;
            input.swing = true;
          }
        }
        return input;
      }
    }
    if (goTo(b.x, b.y, 80)) input.interact = true;
    return input;
  }

  // Everything the beacon needs is in hand (pack + already stocked): go deposit.
  if (haveAll && !b.built) {
    if (goTo(b.x, b.y, 80)) input.interact = true;
    return input;
  }

  // First fire: the day-one priority.
  if (state.fires.length === 0) {
    if (inv.wood >= 5 && inv.stone >= 3) {
      input.campfire = true;
      return input;
    }
    const need = inv.wood < 5 ? 'tree' : 'rock';
    const node = nearestNode(state, [need]);
    if (node) {
      if (goTo(node.x, node.y, 46)) {
        input.aimX = node.x;
        input.aimY = node.y;
        input.swing = true;
      }
      return input;
    }
  }

  // A torch for the coming night, before it gets dark — same resin rule.
  const spareResin = totalResin > BEACON_COST.resin;
  if (!state.torchLit && (inv.torch || 0) === 0 && inv.wood >= 2 && inv.resin >= 1 && (state.day === 1 || spareResin)) {
    input.craftTorch = true;
    return input;
  }

  // Palisades once the fire is lit and wood allows (storm shot).
  if (state.fires.length > 0 && state.palisades.length < 2 && inv.wood >= 4 && state.day >= 2) {
    const f = state.fires[0];
    if (goTo(f.x + 60, f.y - 40, 20)) input.palisade = true;
    return input;
  }

  // Gather what the beacon still needs: resin first on day one (a torch for
  // the first night), then wood, then stone, then the rest of the resin.
  const needKind = state.day === 1 && totalResin < 2 ? 'pine'
    : totalWood < BEACON_COST.wood ? 'tree'
    : totalStone < BEACON_COST.stone ? 'rock'
    : totalResin < BEACON_COST.resin ? 'pine'
    : 'bush';
  const node = nearestNode(state, [needKind]);
  if (node) {
    if (goTo(node.x, node.y, 46)) {
      input.aimX = node.x;
      input.aimY = node.y;
      input.swing = true;
    }
    return input;
  }
  // Nothing of the needed kind left standing: stockpile wood for torches
  // and fires instead of hoarding berries.
  const tree = nearestNode(state, ['tree']);
  if (tree) {
    if (goTo(tree.x, tree.y, 46)) {
      input.aimX = tree.x;
      input.aimY = tree.y;
      input.swing = true;
    }
  }
  return input;
}

function runFor(state, seconds, stopWhen, pilot = autopilot) {
  const steps = Math.ceil(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.phase !== 'play') break;
    if (stopWhen && stopWhen(state)) break;
    stepGame(state, pilot(state), STEP);
  }
}

// The night shot's final stretch: the pilot stops swinging, so the hounds
// closing on the firelight stay in frame instead of dying off-camera.
function pacifistPilot(state) {
  const input = autopilot(state);
  input.swing = false;
  return input;
}

// Chop the nearest sturdy node close to a centre point (the fire, or the
// beacon), walking there first and staying there — one committed target, so
// the pilot never ping-pongs between the centre and the node.
function chopNear(state, cx, cy) {
  const p = state.player;
  const input = { mx: 0, my: 0 };
  const pick = (kinds) => {
    let best = null;
    let bestD = Infinity;
    for (const n of state.world.nodes) {
      if (kinds && !kinds.includes(n.kind)) continue;
      const nd = Math.hypot(n.x - cx, n.y - cy);
      if (nd < 420 && nd < bestD) {
        best = n;
        bestD = nd;
      }
    }
    return best;
  };
  const best = pick(['tree', 'rock', 'pine']) || pick(null);
  if (!best) return input;
  const bx = best.x - p.x;
  const by = best.y - p.y;
  const bd = Math.hypot(bx, by);
  if (bd > 46) {
    input.mx = bx / bd;
    input.my = by / bd;
  }
  input.aimX = best.x;
  input.aimY = best.y;
  if (bd <= 70) input.swing = true;
  return input;
}

// The dawn shot's final stretch: end at the campfire, chopping beside it.
function firePilot(state) {
  const f = state.fires[0];
  if (!f) return autopilot(state);
  return chopNear(state, f.x, f.y);
}

// The storm shot's final stretch: end at the beacon with a palisade beside
// it, torch lit against the rain as night falls.
function beaconPilot(state) {
  const b = state.beacon;
  const p = state.player;
  const input = chopNear(state, b.x, b.y);
  if (state.isNight && !state.torchLit && (p.inv.torch || 0) > 0) input.lightTorch = true;
  const nearPal = state.palisades.some((pa) => Math.hypot(pa.x - b.x, pa.y - b.y) < 130);
  if (!nearPal && (p.inv.wood || 0) >= 4 && Math.hypot(b.x - p.x, b.y - p.y) < 100) {
    input.palisade = true;
    input.swing = false;
  }
  return input;
}

/**
 * Set `state` to the named scene and return the phase to render.
 * dawn: day 1, fire built, chopping a tree. night: night 1 by the fire, torch
 * lit, hounds closing in. storm: day 3 dusk in the rain, palisades up, the
 * beacon half stocked. rescue: the full arc — beacon lit, ship coming.
 */
export function stageShot(name, state) {
  startGame(state);
  if (name === 'night') {
    runFor(state, DAY_SECONDS + 10);
    runFor(state, 18, null, pacifistPilot);
    return state.phase;
  }
  if (name === 'storm') {
    state.world.rainDays.add(3);
    runFor(state, 2 * (DAY_SECONDS + NIGHT_SECONDS) + DAY_SECONDS * 0.86, null, (s) => autopilot(s, { holdWin: true }));
    runFor(state, 14, null, beaconPilot);
    return state.phase;
  }
  if (name === 'rescue') {
    runFor(state, 6 * (DAY_SECONDS + NIGHT_SECONDS), (s) => s.phase === 'won');
    return state.phase;
  }
  // dawn (default): most of day one, then end at the fire, chopping beside it.
  runFor(state, 40);
  runFor(state, 15, null, firePilot);
  return state.phase;
}
