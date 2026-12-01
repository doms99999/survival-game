# Emberwild — Survive the Ashen Tide

[![competition](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/doms99999/survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/doms99999/survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

**Pitch: five nights, one beacon, and a ship that only comes if you light it.**

Shipwrecked on Cinder Isle, you are Wren the cartographer — and the island does not
want you alive. Gather wood, stone, berries and resin by day. Craft torches that
scare the ashhounds, raise campfires that keep you warm and cook your meat, and
stake palisades against the drowned husks that shamble out of the dark. Stock the
stone-circle beacon and light it before dawn of day 6, or the rescue ship sails
past and the isle keeps you.

## What makes it a survival game

- **A real loop, not a checklist:** gathering leads to crafting that answers a
  danger — torches push hounds back, fires restore warmth, palisades hold husks,
  cooked meat is worth twice raw meat, and every plank you burn is a plank the
  beacon never gets.
- **A day-night rhythm that changes what is safe:** days are for gathering,
  nights are for the fire. Warmth drains in the dark and in the rain; hunger
  never stops. Dawn sends the beasts fleeing and regrows a few nodes.
- **A clear win and a clear loss:** light the beacon before dawn of day 6 and
  the ship turns toward the smoke. Starve, freeze, get mauled, or miss the ship
  — the isle keeps you, with the count of what the beacon still needed.
- **Weather and mood of its own:** rain days, dusk ramps, firelight and torch
  light cutting the dark, and two creatures you can tell apart at a glance —
  red-eyed ashhounds that fear flame, and pale drowned husks that do not.

## Play

Open `game/index.html` in a desktop browser — no build step, no network, all
files local. `node serve.ts` serves it at http://localhost:8080 if you prefer.

- **WASD / arrows** — move · **mouse** — aim · **Space / click** — swing the axe
  (chop, mine, gather, fight)
- **E** — use: stock or light the beacon, cook meat at a fire
- **1** — craft a torch (2 wood + 1 resin) · **2** — build a campfire
  (5 wood + 3 stone) · **3** — raise a palisade (4 wood)
- **T** — light your torch · **F** — eat the best food you carry
- **R** — play again after the end · **Enter** — start

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` and writes
  `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; `game/src/` — the game, one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `world.js` (the island),
  `state.js` (the simulation), `enemies.js` (hounds and husks), `craft.js`
  (recipes and building), `input.js` (keyboard and mouse), `render.js`
  (everything you see), `audio.js` (synthesized sound, no files),
  `shots.js` (the staged screenshot scenes), `main.js` (the loop).
- `screenshots/` — four real headless-Chromium renders of the game's own code:
  day-one gathering by the fire, night one with the hounds closing in, the
  rain-soaked beacon on night three, and the rescue.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.

## Verification

- `main.ts` runs grader-way (from `/tmp` against a read-only copy) twice,
  exit 0, byte-identical output.
- Play-tested in headless Chrome: title → play, walk, fell a tree (+3 wood),
  zero console errors.
- The autopilot wins the full arc (beacon lit, day 2) and loses it too
  (missed ship, day 6) — both ends of the game are reachable.

Original work: Emberwild's idea, art, sounds and names are its own, drawn in
code — no asset or name is borrowed from any commercial game.
