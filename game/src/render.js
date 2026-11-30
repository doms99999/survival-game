// Emberwild — everything the eye sees: the island, the night, the HUD, the screens.
// One clear job: draw the state, nothing else.
import { WORLD, DAY_SECONDS, NIGHT_SECONDS, DAYS_TO_WIN, CAMPFIRE_LIGHT, TORCH_LIGHT, BEACON_COST } from './config.js';
import { dayProgress, objectiveLine } from './state.js';
import { enemyLabel } from './enemies.js';

const FONT = "'Trebuchet MS', Verdana, sans-serif";
const lightCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function darkness(state) {
  // 0 in full day, up to 0.82 in deep night, with dawn/dusk ramps.
  if (!state.isNight) {
    const p = state.cycleT / DAY_SECONDS;
    if (p < 0.82) return 0;
    return ((p - 0.82) / 0.18) * 0.55;
  }
  const p = (state.cycleT - DAY_SECONDS) / NIGHT_SECONDS;
  if (p > 0.9) return 0.82 * (1 - (p - 0.9) / 0.1) + 0.25 * ((p - 0.9) / 0.1);
  return 0.82;
}

function cameraFor(state, viewW, viewH) {
  const p = state.player;
  const w = viewW;
  const h = viewH;
  let x = p.x - w / 2;
  let y = p.y - h / 2;
  x = Math.max(0, Math.min(WORLD.width - w, x));
  y = Math.max(0, Math.min(WORLD.height - h, y));
  return { x, y, w, h };
}

function drawTerrain(ctx, state, cam, t) {
  // Deep water everywhere, then the island.
  ctx.fillStyle = '#16324a';
  ctx.fillRect(cam.x - 40, cam.y - 40, cam.w + 80, cam.h + 80);
  ctx.strokeStyle = 'rgba(140,200,230,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i += 1) {
    const wy = cam.y + ((i * 137 + Math.floor(t * 12)) % (cam.h + 80)) - 40;
    ctx.beginPath();
    for (let x = cam.x - 20; x < cam.x + cam.w + 20; x += 40) {
      ctx.lineTo(x, wy + Math.sin(x * 0.02 + i) * 4);
    }
    ctx.stroke();
  }
  // Sand ring, then grass.
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.ellipse(WORLD.islandX, WORLD.islandY, WORLD.islandRX, WORLD.islandRY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d7d43';
  ctx.beginPath();
  ctx.ellipse(WORLD.islandX, WORLD.islandY, WORLD.islandRX - 46, WORLD.islandRY - 42, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grass patchwork: deterministic blobs from decor seeds.
  for (const d of state.world.decor) {
    if (d.x < cam.x - 30 || d.x > cam.x + cam.w + 30 || d.y < cam.y - 30 || d.y > cam.y + cam.h + 30) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = '#6f9a4e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - 5, d.y);
      ctx.lineTo(d.x - 7, d.y - 9);
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x, d.y - 11);
      ctx.moveTo(d.x + 5, d.y);
      ctx.lineTo(d.x + 7, d.y - 9);
      ctx.stroke();
    } else if (d.kind === 'flower') {
      ctx.fillStyle = '#e8a2c0';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'pebble') {
      ctx.fillStyle = '#8d8578';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#efe3d0';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 5, 3, d.rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The pond.
  const pond = state.world.pond;
  ctx.fillStyle = '#2e6d8f';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f8ab0';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // The wrecked rowboat where you wash up.
  const s = state.world.spawn;
  ctx.save();
  ctx.translate(s.x, s.y + 26);
  ctx.rotate(0.5);
  ctx.fillStyle = '#7a5230';
  rr(ctx, -26, -9, 52, 18, 8);
  ctx.fill();
  ctx.fillStyle = '#5d3d22';
  ctx.fillRect(-26, -2, 52, 3);
  ctx.restore();
}

function drawBeaconSite(ctx, state, t) {
  const b = state.beacon;
  // Stone circle.
  ctx.fillStyle = '#9a938a';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 44, b.y + Math.sin(a) * 44, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  // The beacon pyre grows as you stock it.
  const stocked = (b.wood + b.stone + b.resin) / 20;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(b.x - 16, b.y - 26 - stocked * 22, 32, 30 + stocked * 22);
  ctx.fillStyle = '#8a6a42';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(b.x - 18, b.y - 18 - i * 9, 36, 4);
  }
  if (b.lit) {
    const flick = Math.sin(t * 9) * 4;
    const g = ctx.createRadialGradient(b.x, b.y - 30, 4, b.x, b.y - 30, 90);
    g.addColorStop(0, 'rgba(255,210,110,0.9)');
    g.addColorStop(0.5, 'rgba(255,140,50,0.35)');
    g.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 30, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y - 26);
    ctx.quadraticCurveTo(b.x - 6, b.y - 66 - flick, b.x, b.y - 52);
    ctx.quadraticCurveTo(b.x + 6, b.y - 66 - flick, b.x + 12, b.y - 26);
    ctx.closePath();
    ctx.fill();
    // Smoke column.
    ctx.fillStyle = 'rgba(200,200,200,0.35)';
    for (let i = 0; i < 5; i += 1) {
      const sy = b.y - 70 - i * 22 - ((t * 14 + i * 30) % 22);
      ctx.beginPath();
      ctx.arc(b.x + Math.sin(t + i) * 8 + i * 4, sy, 8 + i * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.built) {
    ctx.fillStyle = '#fff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('BEACON READY — press E with a lit torch', b.x, b.y - 58);
  }
}

function drawNode(ctx, node, t) {
  const sway = Math.sin(t * 1.2 + node.sway) * 0.05;
  if (node.kind === 'tree' || node.kind === 'pine') {
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.rotate(sway);
    ctx.fillStyle = '#5d3d22';
    ctx.fillRect(-5, -6, 10, 22);
    if (node.kind === 'tree') {
      ctx.fillStyle = '#2f6b33';
      ctx.beginPath();
      ctx.arc(0, -22, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f8a3f';
      ctx.beginPath();
      ctx.arc(-8, -30, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(9, -28, 14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1f4d2e';
      ctx.beginPath();
      ctx.moveTo(0, -58);
      ctx.lineTo(-22, -8);
      ctx.lineTo(22, -8);
      ctx.closePath();
      ctx.fill();
      // Amber resin glints.
      ctx.fillStyle = '#ffb347';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(-8 + i * 8, -34 + (i % 2) * 10, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    // Chop progress ring.
    if (node.hp < node.maxHp) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(node.x, node.y - 30, 12, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * node.hp) / node.maxHp);
      ctx.stroke();
    }
  } else if (node.kind === 'rock') {
    ctx.fillStyle = '#8d8578';
    ctx.beginPath();
    ctx.ellipse(node.x, node.y, node.radius, node.radius * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a89f8d';
    ctx.beginPath();
    ctx.ellipse(node.x - 6, node.y - 6, node.radius * 0.55, node.radius * 0.4, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Berry bush.
    ctx.fillStyle = '#2a5d2e';
    ctx.beginPath();
    ctx.arc(node.x, node.y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.arc(node.x + Math.cos(a) * 10, node.y + Math.sin(a) * 8, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFire(ctx, fire, t) {
  const flick = Math.sin(t * 11) * 3 + Math.sin(t * 23) * 2;
  ctx.fillStyle = '#6b6f75';
  ctx.beginPath();
  ctx.ellipse(fire.x, fire.y + 6, 26, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d3d22';
  ctx.save();
  ctx.translate(fire.x, fire.y);
  ctx.rotate(0.6);
  ctx.fillRect(-18, -3, 36, 6);
  ctx.rotate(-1.2);
  ctx.fillRect(-18, -3, 36, 6);
  ctx.restore();
  const g = ctx.createRadialGradient(fire.x, fire.y - 8, 2, fire.x, fire.y - 8, 46);
  g.addColorStop(0, 'rgba(255,220,120,0.85)');
  g.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(fire.x, fire.y - 8, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.moveTo(fire.x - 11, fire.y);
  ctx.quadraticCurveTo(fire.x - 6, fire.y - 34 - flick, fire.x, fire.y - 22);
  ctx.quadraticCurveTo(fire.x + 6, fire.y - 34 - flick, fire.x + 11, fire.y);
  ctx.closePath();
  ctx.fill();
}

function drawPalisade(ctx, p) {
  ctx.fillStyle = '#7a5230';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    const x = p.x + Math.cos(a) * p.radius;
    const y = p.y + Math.sin(a) * p.radius;
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 12);
    ctx.lineTo(x, y - 22);
    ctx.lineTo(x + 5, y + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius + 14, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.hp) / 6);
  ctx.stroke();
}

function drawEnemy(ctx, e, t) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.flash > 0) {
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (e.kind === 'hound') {
    ctx.fillStyle = '#3a3340';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = Math.sin(t * 10 + e.wander) * 2;
    ctx.beginPath();
    ctx.arc(13, -4 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -11);
    ctx.lineTo(10, -19);
    ctx.lineTo(14, -11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff5340';
    ctx.beginPath();
    ctx.arc(15, -6 + bob, 2.2, 0, Math.PI * 2);
    ctx.arc(18, -5 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a3340';
    ctx.lineWidth = 3;
    for (const lx of [-10, -2, 6, 12]) {
      ctx.beginPath();
      ctx.moveTo(lx, 8);
      ctx.lineTo(lx + Math.sin(t * 10 + lx) * 3, 14);
      ctx.stroke();
    }
  } else {
    // Drowned husk: pale, dripping, slow.
    ctx.fillStyle = '#b8c4b0';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 20, Math.sin(t * 2 + e.wander) * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8fa88a';
    ctx.beginPath();
    ctx.arc(0, -22, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c2b1a';
    ctx.beginPath();
    ctx.arc(-3.5, -23, 2, 0, Math.PI * 2);
    ctx.arc(3.5, -23, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b8c4b0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(-20, 6 + Math.sin(t * 2) * 4);
    ctx.moveTo(12, -8);
    ctx.lineTo(20, 6 - Math.sin(t * 2) * 4);
    ctx.stroke();
  }
  ctx.restore();
  // Health pips above a hurt enemy.
  if (e.hp < e.maxHp) {
    ctx.fillStyle = '#ff6b5e';
    for (let i = 0; i < e.maxHp; i += 1) {
      ctx.fillRect(e.x - e.maxHp * 5 + i * 10, e.y - e.radius - 16, 8, 4);
      if (i >= e.hp) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
      }
    }
  }
}

function drawPlayer(ctx, state, t) {
  const p = state.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = p.moving ? Math.sin(t * 12) * 2 : 0;
  // Cloak body.
  ctx.fillStyle = '#c96f2e';
  ctx.beginPath();
  ctx.moveTo(0, -16 + bob);
  ctx.quadraticCurveTo(13, -4, 12, 12);
  ctx.lineTo(-12, 12);
  ctx.quadraticCurveTo(-13, -4, 0, -16 + bob);
  ctx.closePath();
  ctx.fill();
  // Hooded head.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -16 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a4d1f';
  ctx.beginPath();
  ctx.arc(0, -18 + bob, 9, Math.PI, 0);
  ctx.fill();
  // The axe, swung or resting.
  const swing = p.swingTimer > 0 ? (1 - p.swingTimer / 0.38) * Math.PI * 1.2 : 0;
  const ang = p.facing + swing;
  ctx.rotate(ang);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(30, 0);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.moveTo(30, -7);
  ctx.lineTo(40, 0);
  ctx.lineTo(30, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Torch glow follows the player when lit.
  if (state.torchLit) {
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, TORCH_LIGHT);
    g.addColorStop(0, 'rgba(255,200,110,0.5)');
    g.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, TORCH_LIGHT, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.facing) * 20, p.y + Math.sin(p.facing) * 20 - 6, 4 + Math.sin(t * 13) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Swing arc flash.
  if (p.swingTimer > 0.2) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 52, p.swingAngle - 0.7, p.swingAngle + 0.7);
    ctx.stroke();
  }
}

function drawPickups(ctx, state, t) {
  for (const pk of state.pickups) {
    const bob = Math.sin(t * 4 + pk.x) * 2;
    ctx.save();
    ctx.translate(pk.x, pk.y + bob);
    if (pk.kind === 'wood') {
      ctx.fillStyle = '#8a6a42';
      ctx.fillRect(-7, -3, 14, 6);
    } else if (pk.kind === 'stone') {
      ctx.fillStyle = '#9a938a';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (pk.kind === 'berry') {
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(-3, 0, 4, 0, Math.PI * 2);
      ctx.arc(4, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (pk.kind === 'resin') {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = pk.kind === 'cooked' ? '#a86a3d' : '#d98a7a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloats(ctx, state) {
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, state, cam, t) {
  if (!state.rain) return;
  ctx.strokeStyle = 'rgba(180,210,235,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const x = cam.x + ((i * 173 + t * 320) % (cam.w + 60)) - 30;
    const y = cam.y + ((i * 97 + t * 620) % (cam.h + 60)) - 30;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
  }
  ctx.stroke();
}

function applyNight(ctx, state, cam, viewW, viewH, t) {
  const dark = darkness(state);
  if (dark <= 0.01 || !lightCanvas) return;
  lightCanvas.width = viewW;
  lightCanvas.height = viewH;
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, viewW, viewH);
  lc.fillStyle = `rgba(5,10,30,${dark})`;
  lc.fillRect(0, 0, viewW, viewH);
  lc.globalCompositeOperation = 'destination-out';
  const p = state.player;
  const px = p.x - cam.x;
  const py = p.y - cam.y;
  const punch = (x, y, r, strength) => {
    const g = lc.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(x, y, r, 0, Math.PI * 2);
    lc.fill();
  };
  punch(px, py, state.torchLit ? TORCH_LIGHT + 60 : 110, 0.95);
  for (const f of state.fires) punch(f.x - cam.x, f.y - cam.y, CAMPFIRE_LIGHT, 0.97);
  if (state.beacon.lit) punch(state.beacon.x - cam.x, state.beacon.y - cam.y, 260, 0.97);
  lc.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
}

// ---- HUD and screens (appended to the world drawing above) ----

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  rr(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  rr(ctx, x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label} ${Math.round(frac * 100)}`, x + 8, y + h / 2 + 4);
}

function drawLogoChip(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(12,16,28,0.85)';
  rr(ctx, 0, 0, 148, 40, 9);
  ctx.fill();
  ctx.strokeStyle = '#ffb347';
  ctx.lineWidth = 2;
  rr(ctx, 0, 0, 148, 40, 9);
  ctx.stroke();
  // Flame mark.
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.moveTo(24, 30);
  ctx.quadraticCurveTo(14, 18, 22, 10);
  ctx.quadraticCurveTo(24, 16, 27, 12);
  ctx.quadraticCurveTo(33, 20, 30, 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 21px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('make.fun', 38, 27);
  ctx.restore();
}

function drawHud(ctx, state, viewW, viewH) {
  const p = state.player;
  // Top bar.
  ctx.fillStyle = 'rgba(10,14,22,0.6)';
  ctx.fillRect(0, 0, viewW, 64);
  bar(ctx, 14, 10, 190, 20, p.health / 100, '#d94f3d', 'Health', '♥');
  bar(ctx, 14, 36, 190, 20, p.hunger / 100, '#e8912d', 'Hunger', '🍖');
  bar(ctx, 214, 10, 190, 20, p.warmth / 100, '#4d9de0', 'Warmth', '🔥');
  // Day dial, top centre: title, objective, and the sun/moon arc at the
  // panel's right end, clear of the text.
  const cx = viewW / 2;
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  rr(ctx, cx - 190, 8, 380, 48, 10);
  ctx.fill();
  const prog = dayProgress(state);
  const ax = cx + 168;
  const ay = 34;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(ax, ay, 10, Math.PI, 0);
  ctx.stroke();
  const ang = Math.PI + prog * Math.PI;
  const sx = ax + Math.cos(ang) * 10;
  const sy = ay - Math.sin(ang) * 10;
  ctx.fillStyle = state.isNight ? '#dfe8ff' : '#ffd76a';
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, Math.PI * 2);
  ctx.fill();
  if (state.isNight) {
    ctx.fillStyle = '#5d6b8a';
    ctx.beginPath();
    ctx.arc(sx - 2, sy - 1, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(state.isNight ? `Night ${state.day} — the dark hunts` : `Day ${state.day} of ${DAYS_TO_WIN} — gather and build`, cx - 12, 26);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(objectiveLine(state), cx - 12, 46);
  // Inventory, bottom centre.
  const items = ['wood', 'stone', 'berry', 'resin', 'torch', 'meat', 'cooked'];
  const slotW = 74;
  const totalW = items.length * slotW + 10;
  const ix = (viewW - totalW) / 2;
  const iy = viewH - 52;
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  rr(ctx, ix - 5, iy - 5, totalW + 10, 52, 10);
  ctx.fill();
  const icons = { wood: '🪵', stone: '🪨', berry: '🫐', resin: '🟠', torch: '🔦', meat: '🥩', cooked: '🍖' };
  const shortLabels = { wood: 'Wood', stone: 'Stone', berry: 'Berry', resin: 'Resin', torch: 'Torch', meat: 'Meat', cooked: 'Cooked' };
  items.forEach((kind, i) => {
    const x = ix + i * slotW + 5;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    rr(ctx, x, iy, slotW - 6, 42, 7);
    ctx.fill();
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(icons[kind], x + (slotW - 6) / 2, iy + 20);
    ctx.fillStyle = '#fff';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText(`${shortLabels[kind]} ×${p.inv[kind] || 0}`, x + (slotW - 6) / 2, iy + 36);
  });
  // Craft hints, top right, under the top bar — clear of the inventory.
  ctx.textAlign = 'right';
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('1 Torch (2 wood + 1 resin)   2 Campfire (5 wood + 3 stone)   3 Palisade (4 wood)', viewW - 14, 82);
  ctx.fillText('T light torch · E use / cook / beacon · F eat · Space / click swing axe', viewW - 14, 100);
  if (state.torchLit) {
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`Torch burns: ${Math.ceil(state.torchTime)}s`, viewW - 14, 118);
  }
  // make.fun logo, bottom left — readable at 300 px.
  drawLogoChip(ctx, 14, viewH - 54);
  // Messages.
  ctx.textAlign = 'left';
  ctx.font = `bold 14px ${FONT}`;
  state.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.min(1, m.life);
    ctx.fillStyle = 'rgba(10,14,22,0.75)';
    const w = ctx.measureText(m.text).width + 20;
    rr(ctx, 14, 76 + i * 30, w, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(m.text, 24, 76 + i * 30 + 17);
  });
  ctx.globalAlpha = 1;
  // Edge indicators: the danger before it arrives.
  for (const e of state.enemies) {
    const cam = cameraFor(state, viewW, viewH);
    const ex = e.x - cam.x;
    const ey = e.y - cam.y;
    if (ex > -20 && ex < viewW + 20 && ey > -20 && ey < viewH + 20) continue;
    const cx2 = Math.max(30, Math.min(viewW - 30, ex));
    const cy2 = Math.max(80, Math.min(viewH - 80, ey));
    const ang = Math.atan2(ey - cy2, ex - cx2);
    ctx.save();
    ctx.translate(cx2, cy2);
    ctx.rotate(ang);
    ctx.fillStyle = '#ff5340';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff5340';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(enemyLabel(e.kind), cx2, cy2 + 24);
  }
}

function drawTitle(ctx, state, viewW, viewH) {
  ctx.fillStyle = 'rgba(8,12,24,0.55)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('EMBERWILD', viewW / 2, viewH / 2 - 120);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Survive the Ashen Tide', viewW / 2, viewH / 2 - 84);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText('Shipwrecked on Cinder Isle. Gather wood, stone and berries by day.', viewW / 2, viewH / 2 - 44);
  ctx.fillText('Craft torches, raise fires and palisades — the ashhounds hunt at night.', viewW / 2, viewH / 2 - 18);
  ctx.fillText('Stock the beacon and light it before dawn of day 6. The ship is waiting.', viewW / 2, viewH / 2 + 8);
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('WASD move · mouse aim · Space / click swing · E use · 1/2/3 craft · T torch · F eat', viewW / 2, viewH / 2 + 52);
  ctx.fillStyle = '#fff';
  const pulse = 0.6 + Math.sin(Date.now() / 400) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('— CLICK TO BEGIN —', viewW / 2, viewH / 2 + 96);
  ctx.globalAlpha = 1;
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('A complete survival game: day and night, hunger and warmth, crafting, building, and something hunting you.', viewW / 2, viewH / 2 + 128);
  drawLogoChip(ctx, viewW / 2 - 74, viewH / 2 + 148, 1.4);
}

function drawEnd(ctx, state, viewW, viewH) {
  const won = state.phase === 'won';
  ctx.fillStyle = won ? 'rgba(10,26,18,0.72)' : 'rgba(24,8,10,0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#ff8a7a';
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText(won ? 'RESCUED!' : 'THE ISLE KEEPS YOU', viewW / 2, viewH / 2 - 90);
  ctx.fillStyle = '#fff';
  ctx.font = `21px ${FONT}`;
  if (won) {
    ctx.fillText('The beacon burned through the night and a ship turned toward the smoke.', viewW / 2, viewH / 2 - 48);
    ctx.fillText(`You survived ${state.stats.wonAtDay} ${state.stats.wonAtDay === 1 ? 'day' : 'days'} on Cinder Isle.`, viewW / 2, viewH / 2 - 18);
  } else {
    const reason = { starved: 'Hunger won. The berries were right there.', froze: 'The cold took you in the dark.', slain: 'The night\'s beasts were faster tonight.', missed: 'Dawn of day 6 broke and the ship had passed.' }[state.overReason] || 'The isle keeps you.';
    ctx.fillText(reason, viewW / 2, viewH / 2 - 48);
    ctx.fillText(`You lasted ${state.day} ${state.day === 1 ? 'day' : 'days'} — the beacon needed ${BEACON_COST.wood - state.beacon.wood} more wood, ${BEACON_COST.stone - state.beacon.stone} more stone, ${BEACON_COST.resin - state.beacon.resin} more resin.`, viewW / 2, viewH / 2 - 18);
  }
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#dfe8ff';
  ctx.fillText(`Gathered ${state.stats.gathered} · beasts slain ${state.stats.kills} · built ${state.stats.crafted} · swings ${state.stats.swings}`, viewW / 2, viewH / 2 + 22);
  ctx.fillStyle = '#ffb347';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Press R to play again', viewW / 2, viewH / 2 + 64);
  drawLogoChip(ctx, viewW / 2 - 74, viewH / 2 + 84, 1.2);
}

export function render(ctx, state, viewW, viewH, t) {
  const cam = cameraFor(state, viewW, viewH);
  ctx.save();
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.translate(-cam.x, -cam.y);
  drawTerrain(ctx, state, cam, t);
  drawBeaconSite(ctx, state, t);
  for (const node of state.world.nodes) {
    if (node.x < cam.x - 60 || node.x > cam.x + cam.w + 60 || node.y < cam.y - 60 || node.y > cam.y + cam.h + 60) continue;
    drawNode(ctx, node, t);
  }
  for (const p of state.palisades) drawPalisade(ctx, p);
  for (const f of state.fires) drawFire(ctx, f, t);
  drawPickups(ctx, state, t);
  for (const e of state.enemies) drawEnemy(ctx, e, t);
  drawPlayer(ctx, state, t);
  drawFloats(ctx, state);
  drawRain(ctx, state, cam, t);
  ctx.restore();
  applyNight(ctx, state, cam, viewW, viewH, t);
  if (state.phase === 'play') drawHud(ctx, state, viewW, viewH);
  else if (state.phase === 'title') drawTitle(ctx, state, viewW, viewH);
  else drawEnd(ctx, state, viewW, viewH);
}
