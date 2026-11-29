# Spanwright — Bridge Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/azkamahvin88/physics-sandbox-20261129/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/azkamahvin88/physics-sandbox-20261129/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

Build a bridge across the gap and drive the cargo cart to the flag — a 2D
physics sandbox with a hand-written verlet engine, breakable joints,
stress-glowing beams, ropes, wheels, bombs and three gap challenges.

## Play

Open `game/index.html` from any static server (or run `node serve.ts` and
open http://localhost:8080). Keyboard + mouse, plays fully offline.

- **Build mode:** drag to place beams, planks and ropes (they snap to the
  grid, to other joints and to the ⚓ anchor sockets on the cliffs). Click to
  drop balls, wheels, anchors and bombs. Right-click erases.
- **Play (Space):** the simulation runs and the cargo cart drives itself
  across your bridge. Grab parts mid-flight to nudge them. Beams glow red
  as they strain and snap when overloaded — dust flies, the bridge folds.
- **Goal:** get the cart into the delivery zone on the far cliff. Score
  rewards lean builds and fast deliveries. **G** toggles gravity,
  **D** detonates every placed bomb, **C** resets the level.
- **Levels:** Narrow Gap, Wide Gap and Twin Gap (two gaps, one island).

## How it works

A small verlet physics engine (`game/physics.js` — points, distance
constraints, terrain collision, explosions) drives parts spawned by
`game/parts.js` (beams, planks, wheels, balls, ropes, anchors, bombs and the
cargo wagon). `game/levels.js` defines the three gaps and the scoring,
`game/renderer.js` draws the textured cliffs, stress colours and particles,
`game/tools.js` handles mouse/keyboard placement, `game/audio.js` synthesises
every sound with WebAudio, and `game/main.js` runs the loop and the HUD.
No libraries, no network requests, no audio files.

## Screenshots

The four shots in `screenshots/` are real renders of this game in a browser,
staged through the game's own build functions with `?scene=`:
`1-cover` (truss bridge, cart mid-crossing), `2-collapse` (deck folding
under the cart), `3-build` (half-built bridge with ghost preview) and
`4-delivered` (cart in the delivery zone, score banner).

## Entry

Built for the [best physics sandbox game](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
bounty on [make.fun](https://make.fun). `main.ts` copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library.
