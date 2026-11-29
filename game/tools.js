// Mouse and keyboard tools: drag-to-place with snap, click-to-spawn,
// right-click erase, and grabbing parts while the simulation runs.
import { addPoint, addConstraint, spawnDust, removePoint } from './physics.js';
import { COSTS, MATERIALS, spawnBall, spawnWheel, spawnRope, spawnAnchor, spawnBomb, spawnBeam, spawnPlank } from './parts.js';

const GRID = 20;
const SNAP_POINT = 22;
const SNAP_ANCHOR = 26;

export function snapToGrid(v) { return Math.round(v / GRID) * GRID; }

export function createTools(game, canvas) {
  const tools = {
    drag: null,      // {x1,y1,x2,y2} while dragging a beam/rope
    grabbed: null,   // point held while playing
  };

  function canvasPos(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (1280 / rect.width),
      y: (ev.clientY - rect.top) * (800 / rect.height),
    };
  }

  // Snap a placement point to a grid intersection, a nearby free point,
  // or a level anchor socket.
  function snapPoint(x, y) {
    for (const a of game.level.anchors) {
      if (Math.hypot(a.x - x, a.y - y) < SNAP_ANCHOR) return { x: a.x, y: a.y, anchor: true };
    }
    let best = null, bestD = SNAP_POINT;
    for (const p of game.world.points) {
      if (p.dead || p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    if (best) return { x: best.x, y: best.y, point: best };
    return { x: snapToGrid(x), y: snapToGrid(y) };
  }

  function pointAt(x, y, maxD) {
    let best = null, bestD = maxD || 26;
    for (const p of game.world.points) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  function nearestConstraint(x, y, maxD) {
    let best = null, bestD = maxD || 18;
    for (const c of game.world.constraints) {
      if (!c.alive) continue;
      const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { best = c; bestD = d; }
    }
    return best;
  }

  function findOrMakePoint(snapped) {
    if (snapped.point) return snapped.point;
    if (snapped.anchor) {
      for (const p of game.world.points) {
        if (p.pinned && p.x === snapped.x && p.y === snapped.y) return p;
      }
      return addPoint(game.world, snapped.x, snapped.y, { pinned: true, r: 7, kind: 'anchor', color: '#ffd166' });
    }
    return addPoint(game.world, snapped.x, snapped.y, { r: 5, mass: 0.6 });
  }

  function spend(tool) {
    const cost = COSTS[tool] || 0;
    if (game.spent + cost > game.level.budget) {
      game.flash('Not enough budget — erase something first!');
      return false;
    }
    game.spent += cost;
    game.partsUsed += 1;
    return true;
  }

  function placeBeamLike(x1, y1, x2, y2, kind) {
    if (Math.hypot(x2 - x1, y2 - y1) < 24) return;
    if (!spend(kind)) return;
    const s1 = snapPoint(x1, y1), s2 = snapPoint(x2, y2);
    const a = findOrMakePoint(s1), b = findOrMakePoint(s2);
    if (a === b) return;
    if (kind === 'plank') spawnPlank(game.world, a.x, a.y, b.x, b.y);
    else spawnBeam(game.world, a.x, a.y, b.x, b.y, 'wood');
    game.afterBuild();
  }

  function placeRope(x1, y1, x2, y2) {
    if (Math.hypot(x2 - x1, y2 - y1) < 30) return;
    if (!spend('rope')) return;
    const s1 = snapPoint(x1, y1), s2 = snapPoint(x2, y2);
    const a = findOrMakePoint(s1), b = findOrMakePoint(s2);
    if (a === b) return;
    const pts = spawnRope(game.world, a.x, a.y, b.x, b.y, 8);
    // Tie the rope's ends to the snapped points.
    addConstraint(game.world, a, pts[0], { type: 'rope', material: 'rope', stiffness: 0.6, breakStrain: 0.35, width: 2 });
    addConstraint(game.world, pts[pts.length - 1], b, { type: 'rope', material: 'rope', stiffness: 0.6, breakStrain: 0.35, width: 2 });
    game.afterBuild();
  }

  function placeClick(x, y) {
    const tool = game.selectedTool;
    if (tool === 'ball') {
      if (!spend('ball')) return;
      spawnBall(game.world, snapToGrid(x), snapToGrid(y), 16);
    } else if (tool === 'wheel') {
      if (!spend('wheel')) return;
      spawnWheel(game.world, snapToGrid(x), snapToGrid(y), 18);
    } else if (tool === 'anchor') {
      if (!spend('anchor')) return;
      spawnAnchor(game.world, snapToGrid(x), snapToGrid(y));
    } else if (tool === 'bomb') {
      if (!spend('bomb')) return;
      const b = spawnBomb(game.world, snapToGrid(x), snapToGrid(y));
      game.bombs.push(b);
    }
    game.afterBuild();
  }

  function eraseAt(x, y) {
    const p = pointAt(x, y, 26);
    if (p && !p.pinned) {
      removePoint(game.world, p);
      spawnDust(game.world, p.x, p.y, 6, '#8a6f4d', 80);
      game.partsUsed = Math.max(0, game.partsUsed - 1);
      game.afterBuild();
      return;
    }
    const c = nearestConstraint(x, y, 20);
    if (c) {
      c.alive = false;
      spawnDust(game.world, (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 6, '#8a6f4d', 80);
      game.partsUsed = Math.max(0, game.partsUsed - 1);
      game.afterBuild();
    }
  }

  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const { x, y } = canvasPos(ev);
    if (ev.button === 2) { eraseAt(x, y); return; }
    if (game.mode === 'play') {
      const p = pointAt(x, y, 30);
      if (p && !p.pinned) tools.grabbed = p;
      return;
    }
    const tool = game.selectedTool;
    if (tool === 'beam' || tool === 'plank' || tool === 'rope') {
      const s = snapPoint(x, y);
      tools.drag = { x1: s.x, y1: s.y, x2: s.x, y2: s.y, tool };
    } else if (tool === 'erase') {
      eraseAt(x, y);
    } else {
      placeClick(x, y);
    }
  });

  canvas.addEventListener('pointermove', (ev) => {
    const { x, y } = canvasPos(ev);
    if (tools.grabbed) {
      tools.grabbed.x = x; tools.grabbed.y = y;
      tools.grabbed.px = x; tools.grabbed.py = y;
      return;
    }
    if (tools.drag) {
      const s = snapPoint(x, y);
      tools.drag.x2 = s.x; tools.drag.y2 = s.y;
      game.ghost = { x1: tools.drag.x1, y1: tools.drag.y1, x2: s.x, y2: s.y, width: tools.drag.tool === 'plank' ? 15 : 7 };
    }
  });

  canvas.addEventListener('pointerup', (ev) => {
    if (tools.grabbed) { tools.grabbed = null; return; }
    if (!tools.drag) return;
    const d = tools.drag;
    tools.drag = null;
    game.ghost = null;
    if (d.tool === 'rope') placeRope(d.x1, d.y1, d.x2, d.y2);
    else placeBeamLike(d.x1, d.y1, d.x2, d.y2, d.tool);
  });

  canvas.addEventListener('pointerleave', () => {
    tools.drag = null;
    tools.grabbed = null;
    game.ghost = null;
  });

  const KEY_TOOLS = { b: 'beam', p: 'plank', w: 'wheel', o: 'ball', r: 'rope', a: 'anchor', x: 'bomb', e: 'erase' };
  window.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
    const k = ev.key.toLowerCase();
    if (KEY_TOOLS[k]) game.selectTool(KEY_TOOLS[k]);
    else if (k === ' ') { ev.preventDefault(); game.togglePlay(); }
    else if (k === 'g') game.toggleGravity();
    else if (k === 'c') game.resetLevel();
    else if (k === 'd') game.detonate();
    else if (k === '1' || k === '2' || k === '3') game.loadLevel(Number(k) - 1);
  });

  return tools;
}

export { MATERIALS };
