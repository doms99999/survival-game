// Emberwild — entry point: the loop, the screens, the screenshot staging hook.
// One clear job: wire input, state and rendering together, and nothing else.
import { STEP } from './config.js';
import { createGameState, startGame, stepGame } from './state.js';
import { createInput, attachInput, readInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { unlockAudio, sfx, fireAmbience } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot');

let state = createGameState(seed);
const input = createInput();
attachInput(input, canvas);

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function camera() {
  return { x: state.player.x - canvas.width / 2, y: state.player.y - canvas.height / 2, w: canvas.width, h: canvas.height };
}

let last = performance.now();
let acc = 0;
let prev = { gathered: 0, kills: 0, crafted: 0, health: 100, phase: 'title' };

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.phase === 'play') {
    acc += dt;
    while (acc >= STEP) {
      stepGame(state, readInput(input, camera(), canvas.width, canvas.height), STEP);
      acc -= STEP;
      if (state.phase !== 'play') break;
    }
    // Sound on what changed.
    if (state.stats.gathered > prev.gathered) sfx.chop();
    if (state.stats.kills > prev.kills) sfx.hit();
    if (state.stats.crafted > prev.crafted) sfx.craft();
    if (state.player.health < prev.health) sfx.hurt();
    if (state.phase === 'won' && prev.phase === 'play') sfx.win();
    if (state.phase === 'over' && prev.phase === 'play') sfx.lose();
    prev = { gathered: state.stats.gathered, kills: state.stats.kills, crafted: state.stats.crafted, health: state.player.health, phase: state.phase };
    fireAmbience(state.fires.length > 0 && state.phase === 'play');
  }
  render(ctx, state, canvas.width, canvas.height, now / 1000);
  requestAnimationFrame(frame);
}

canvas.addEventListener('mousedown', () => {
  unlockAudio();
  if (state.phase === 'title') startGame(state);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && (state.phase === 'won' || state.phase === 'over')) {
    state = createGameState(seed + 1);
    prev = { gathered: 0, kills: 0, crafted: 0, health: 100, phase: 'title' };
  }
  if (e.code === 'Enter' && state.phase === 'title') startGame(state);
});

// Test and screenshot hook: the staged scene, and the live state.
window.__emberwild = { get state() { return state; }, stageShot };

if (shot) {
  // Staged screenshot: play the real game forward, render once, signal ready.
  stageShot(shot, state);
  render(ctx, state, canvas.width, canvas.height, 12.345);
  document.title = `Emberwild — shot ${shot}`;
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
