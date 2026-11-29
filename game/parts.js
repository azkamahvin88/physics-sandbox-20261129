// Part definitions and spawners: beams, planks, wheels, balls, ropes,
// anchors, bombs and the cargo wagon. Every part is built from the
// verlet points and constraints in physics.js.
import { addPoint, addConstraint, spawnDust } from './physics.js';

export const MATERIALS = {
  wood: { color: '#b07a3e', dark: '#7d5426', breakStrain: 0.16, stiffness: 0.9, cost: 3 },
  steel: { color: '#8fa3b8', dark: '#5d7186', breakStrain: 0.09, stiffness: 1.0, cost: 6 },
  rope: { color: '#d8c08a', dark: '#a68f5e', breakStrain: 0.35, stiffness: 0.55, cost: 2 },
};

export const COSTS = { beam: 3, plank: 5, wheel: 8, ball: 4, rope: 2, anchor: 2, bomb: 6 };

export function spawnBeam(world, ax, ay, bx, by, material) {
  const mat = MATERIALS[material || 'wood'];
  const a = addPoint(world, ax, ay, { r: 5, mass: 0.6 });
  const b = addPoint(world, bx, by, { r: 5, mass: 0.6 });
  const c = addConstraint(world, a, b, {
    type: 'beam', material: material || 'wood',
    stiffness: mat.stiffness, breakStrain: mat.breakStrain, width: 7,
  });
  return { a, b, c };
}

export function spawnPlank(world, ax, ay, bx, by) {
  const a = addPoint(world, ax, ay, { r: 7, mass: 1.4 });
  const b = addPoint(world, bx, by, { r: 7, mass: 1.4 });
  const c = addConstraint(world, a, b, {
    type: 'beam', material: 'wood',
    stiffness: 1.0, breakStrain: 0.20, width: 15,
  });
  return { a, b, c };
}

export function spawnBall(world, x, y, r) {
  const p = addPoint(world, x, y, { r: r || 16, mass: 2.2, kind: 'ball', color: '#e2574c' });
  return p;
}

export function spawnWheel(world, x, y, r) {
  const radius = r || 18;
  // The hub's radius IS the wheel: it rolls on the hub circle, the rim
  // points are spokes' ends and draw the wheel, nothing more.
  const hub = addPoint(world, x, y, { r: radius + 2, mass: 1.2, kind: 'wheel-hub', color: '#3d4a5c' });
  const rim = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rp = addPoint(world, x + Math.cos(a) * radius, y + Math.sin(a) * radius,
      { r: 5, mass: 0.5, kind: 'wheel-rim', color: '#222b38' });
    rim.push(rp);
    addConstraint(world, hub, rp, { type: 'spoke', material: 'steel', stiffness: 1, breakStrain: Infinity, width: 3 });
  }
  for (let i = 0; i < 6; i++) {
    addConstraint(world, rim[i], rim[(i + 1) % 6], { type: 'rim', material: 'steel', stiffness: 1, breakStrain: Infinity, width: 3 });
  }
  hub.wheel = { rim, radius };
  return { hub, rim, radius };
}

export function spawnRope(world, ax, ay, bx, by, segments) {
  const n = segments || 8;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = addPoint(world, ax + (bx - ax) * t, ay + (by - ay) * t,
      { r: 3, mass: 0.3, kind: 'rope', color: '#d8c08a', pinned: i === 0 });
    pts.push(p);
    if (i > 0) {
      addConstraint(world, pts[i - 1], p, {
        type: 'rope', material: 'rope',
        stiffness: MATERIALS.rope.stiffness, breakStrain: MATERIALS.rope.breakStrain, width: 2,
      });
    }
  }
  return pts;
}

export function spawnAnchor(world, x, y) {
  return addPoint(world, x, y, { r: 7, pinned: true, kind: 'anchor', color: '#ffd166' });
}

export function spawnBomb(world, x, y) {
  const p = addPoint(world, x, y, { r: 11, mass: 1.5, kind: 'bomb', color: '#222222' });
  p.fuse = 0;
  return p;
}

// A cargo wagon: a crate on two wheels with its own little motor.
// drive() pushes it forward while the game is in play mode.
export function spawnWagon(world, x, y) {
  const hw = 26, hh = 18;
  const tl = addPoint(world, x - hw, y - hh, { r: 6, mass: 1.5, kind: 'wagon', color: '#ffd166' });
  const tr = addPoint(world, x + hw, y - hh, { r: 6, mass: 1.5, kind: 'wagon', color: '#ffd166' });
  const br = addPoint(world, x + hw, y + hh, { r: 6, mass: 1.5, kind: 'wagon', color: '#ffd166' });
  const bl = addPoint(world, x - hw, y + hh, { r: 6, mass: 1.5, kind: 'wagon', color: '#ffd166' });
  const edges = [[tl, tr], [tr, br], [br, bl], [bl, tl], [tl, br], [tr, bl]];
  for (const [a, b] of edges) {
    addConstraint(world, a, b, { type: 'crate', material: 'steel', stiffness: 1, breakStrain: Infinity, width: 5 });
  }
  const w1 = spawnWheel(world, x - hw + 4, y + hh + 16, 15);
  const w2 = spawnWheel(world, x + hw - 4, y + hh + 16, 15);
  addConstraint(world, bl, w1.hub, { type: 'axle', material: 'steel', stiffness: 1, breakStrain: Infinity, width: 4 });
  addConstraint(world, br, w2.hub, { type: 'axle', material: 'steel', stiffness: 1, breakStrain: Infinity, width: 4 });
  addConstraint(world, tl, w2.hub, { type: 'axle', material: 'steel', stiffness: 1, breakStrain: Infinity, width: 4 });
  const wagon = { corners: [tl, tr, br, bl], wheels: [w1, w2], delivered: false, lost: false };
  return wagon;
}

export function driveWagon(world, wagon, dt) {
  if (wagon.delivered || wagon.lost) return;
  // Cruise at ~260 px/s: push only while slower than that.
  for (const p of wagon.corners) {
    if (!p.dead && (p.x - p.px) / dt < 260) p.fx += 900;
  }
  for (const w of wagon.wheels) {
    if (!w.hub.dead && (w.hub.x - w.hub.px) / dt < 260) w.hub.fx += 450;
  }
}

export function wagonCenter(wagon) {
  let x = 0, y = 0, n = 0;
  for (const p of wagon.corners) {
    if (!p.dead) { x += p.x; y += p.y; n++; }
  }
  if (n === 0) return null;
  return { x: x / n, y: y / n };
}

// Build a truss bridge across the level's gap using the game's own parts.
// `sag` weakens one mid-span beam so a collapse shot can be staged.
export function buildPresetBridge(world, level, options) {
  const o = options || {};
  const deckY = level.groundY - 4;
  const step = 70;
  const xs = [];
  for (let x = level.leftEdge; x <= level.rightEdge + 1; x += step) xs.push(x);
  if (xs[xs.length - 1] < level.rightEdge) xs.push(level.rightEdge);
  const deck = [];
  for (const x of xs) {
    const pinned = x === level.leftEdge || x === level.rightEdge;
    deck.push(addPoint(world, x, deckY, { r: 5, mass: 0.6, pinned, kind: 'node' }));
  }
  for (let i = 0; i < deck.length - 1; i++) {
    const weak = o.sag && i === Math.floor((deck.length - 1) / 2);
    addConstraint(world, deck[i], deck[i + 1], {
      type: 'beam', material: 'wood',
      stiffness: 1.0, breakStrain: weak ? 0.02 : 0.16, width: 7,
    });
  }
  if (!o.flat) {
    // Triangular truss underneath the deck, plus a bottom chord so the
    // bays brace each other instead of folding at the deck joints.
    const lows = [];
    for (let i = 0; i < deck.length - 1; i++) {
      const mx = (deck[i].x + deck[i + 1].x) / 2;
      const low = addPoint(world, mx, deckY + 46, { r: 5, mass: 0.6, kind: 'node' });
      lows.push(low);
      addConstraint(world, deck[i], low, { type: 'beam', material: 'wood', stiffness: 1.0, breakStrain: 0.16, width: 6 });
      addConstraint(world, deck[i + 1], low, { type: 'beam', material: 'wood', stiffness: 1.0, breakStrain: 0.16, width: 6 });
    }
    for (let i = 0; i < lows.length - 1; i++) {
      addConstraint(world, lows[i], lows[i + 1], { type: 'beam', material: 'wood', stiffness: 1.0, breakStrain: 0.16, width: 5 });
    }
  }
  return deck;
}

export function burstConfetti(world, x, y) {
  const colors = ['#ffd166', '#e2574c', '#7ec8ff', '#7ddc7d', '#ff9de2'];
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 120 + Math.random() * 260;
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 220,
      life: 1 + Math.random(), max: 2,
      size: 3 + Math.random() * 4,
      color: colors[i % colors.length],
    });
  }
  spawnDust(world, x, y, 10, '#ffd166', 160);
}
