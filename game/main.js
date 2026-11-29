// Spanwright — game state, main loop, HUD wiring and the ?scene= presets
// used to stage screenshots through the game's own build functions.
import { createWorld, stepWorld, explode, spawnDust, addPoint, addConstraint } from './physics.js';
import { spawnWagon, driveWagon, wagonCenter, buildPresetBridge, spawnBall, spawnWheel, spawnBomb, burstConfetti } from './parts.js';
import { LEVELS, levelColliders, scoreDelivery } from './levels.js';
import { drawGame } from './renderer.js';
import { createTools } from './tools.js';
import { ensureAudio, playClick, playThud, playCreak, playBoom, playChime, playSnap } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  world: null,
  level: LEVELS[0],
  levelIndex: 0,
  mode: 'build',       // 'build' | 'play' | 'done'
  selectedTool: 'beam',
  spent: 0,
  partsUsed: 0,
  score: 0,
  wagon: null,
  bombs: [],
  ghost: null,
  playSeconds: 0,
  flashTimer: 0,
  flashText: '',
};

const $ = (id) => document.getElementById(id);

function refreshHud() {
  $('budget').textContent = String(Math.max(0, game.level.budget - game.spent));
  $('parts').textContent = String(game.partsUsed);
  $('score').textContent = String(game.score);
  $('playBtn').textContent = game.mode === 'play' ? '⏸ Pause' : '▶ Play';
  $('gravBtn').textContent = 'Gravity: ' + (game.world && game.world.gravityOn ? 'ON' : 'OFF');
  document.querySelectorAll('.tool').forEach((b) => {
    b.classList.toggle('selected', b.dataset.tool === game.selectedTool);
  });
  document.querySelectorAll('.lvl').forEach((b, i) => {
    b.classList.toggle('active', i === game.levelIndex);
  });
}

game.flash = (text) => {
  game.flashText = text;
  game.flashTimer = 2.5;
  $('goalPill').textContent = text;
  setTimeout(() => { $('goalPill').textContent = 'Goal: cart → flag'; }, 2600);
};

game.selectTool = (tool) => {
  game.selectedTool = tool;
  playClick();
  refreshHud();
};

game.togglePlay = () => {
  ensureAudio();
  if (game.mode === 'build') {
    game.mode = 'play';
    game.playSeconds = 0;
    game.flash('Simulation running — build held, grab parts to nudge them!');
  } else if (game.mode === 'play') {
    game.mode = 'build';
  }
  refreshHud();
};

game.toggleGravity = () => {
  game.world.gravityOn = !game.world.gravityOn;
  playClick();
  refreshHud();
};

game.detonate = () => {
  if (game.bombs.length === 0) { game.flash('No bombs placed — pick the bomb tool first.'); return; }
  ensureAudio();
  playBoom();
  for (const b of game.bombs) {
    if (!b.dead) explode(game.world, b.x, b.y, 190, 900);
    b.dead = true;
  }
  game.bombs = [];
  refreshHud();
};

game.afterBuild = () => { playClick(); refreshHud(); };

game.loadLevel = (index) => {
  if (index < 0 || index >= LEVELS.length) return;
  game.levelIndex = index;
  game.level = LEVELS[index];
  game.world = createWorld({ colliders: levelColliders(game.level), killY: 1100 });
  game.mode = 'build';
  game.spent = 0;
  game.partsUsed = 0;
  game.score = 0;
  game.bombs = [];
  game.ghost = null;
  game.playSeconds = 0;
  game.wagon = spawnWagon(game.world, game.level.wagonStart.x, game.level.wagonStart.y);
  $('banner').style.display = 'none';
  refreshHud();
};

game.resetLevel = () => { game.loadLevel(game.levelIndex); };

function showBanner(html) {
  const b = $('banner');
  b.innerHTML = html;
  b.style.display = 'block';
}

function checkDelivery() {
  const w = game.wagon;
  if (!w || w.delivered || w.lost) return;
  const c = wagonCenter(w);
  if (!c) { w.lost = true; showBanner('💥 CART LOST<small>The cargo fell into the gap — press Reset and rebuild stronger.</small>'); return; }
  if (c.y > 1050) {
    w.lost = true;
    showBanner('💥 CART LOST<small>The cargo fell into the gap — press Reset and rebuild stronger.</small>');
    return;
  }
  const t = game.level.target;
  if (c.x > t.x - t.w / 2 && c.x < t.x + t.w / 2 && c.y < game.level.groundY + 10) {
    w.delivered = true;
    game.mode = 'done';
    const pts = scoreDelivery(game.partsUsed, game.level.budget, game.playSeconds);
    game.score += pts;
    burstConfetti(game.world, c.x, c.y - 40);
    playChime();
    showBanner(`🏆 PAYLOAD DELIVERED!<small>Score +${pts} · ${game.partsUsed} parts used · ${game.playSeconds.toFixed(1)}s — build leaner for a bigger score.</small>`);
    $('status').textContent = 'Payload delivered. Score ' + game.score;
    refreshHud();
  }
}

function stepGame(dt) {
  if (game.mode !== 'play') return;
  game.playSeconds += dt;
  driveWagon(game.world, game.wagon, dt);
  stepWorld(game.world, dt);
  for (const c of game.world.broken) playSnap();
  for (const hit of game.world.impacts) {
    playThud(hit.speed);
    spawnDust(game.world, hit.x, hit.y, 3, '#b9a684', 60);
  }
  if (game.world.broken.length > 2) playCreak();
  checkDelivery();
}

// ---- ?scene= presets: stage a shot through the game's own build code ----
function applyScene(scene) {
  game.loadLevel(0);
  if (scene === 'cover') {
    // A truss bridge, cart mid-crossing, one beam about to snap.
    buildPresetBridge(game.world, game.level, { sag: false });
    spawnBall(game.world, 180, 590, 16);
    spawnWheel(game.world, 480, 580, 18);
    game.mode = 'play';
    for (let i = 0; i < 230; i++) stepGame(1 / 60);
    drawGame(ctx, game);
  } else if (scene === 'collapse') {
    // A flat deck with no truss: park the cart mid-span, then let it fold.
    buildPresetBridge(game.world, game.level, { flat: true, sag: true });
    const c0 = wagonCenter(game.wagon);
    if (c0) {
      const dx = 640 - c0.x;
      const wagonPts = [...game.wagon.corners];
      for (const w of game.wagon.wheels) wagonPts.push(w.hub, ...w.rim);
      for (const p of wagonPts) { p.x += dx; p.px = p.x; p.y += 0; p.py = p.y; }
    }
    game.mode = 'play';
    for (let i = 0; i < 30; i++) stepGame(1 / 60);
    drawGame(ctx, game);
  } else if (scene === 'build') {
    // Build mode: half a bridge built by hand, ghost beam preview, staged parts.
    const deckY = game.level.groundY - 4;
    let prev = null;
    for (let x = game.level.leftEdge; x <= 640; x += 70) {
      const pinned = x === game.level.leftEdge;
      const p = addPoint(game.world, x, deckY, { r: 5, mass: 0.6, pinned, kind: 'node' });
      if (prev) addConstraint(game.world, prev, p, { type: 'beam', material: 'wood', stiffness: 0.9, breakStrain: 0.16, width: 7 });
      prev = p;
    }
    spawnBall(game.world, 300, 590, 16);
    spawnWheel(game.world, 250, 600, 18);
    game.ghost = { x1: 640, y1: 636, x2: 760, y2: 560, width: 7 };
    game.selectedTool = 'beam';
    refreshHud();
    drawGame(ctx, game);
  } else if (scene === 'delivered') {
    buildPresetBridge(game.world, game.level, {});
    const t = game.level.target;
    game.wagon.corners.forEach((p, i) => {
      const dx = [-26, 26, 26, -26][i], dy = [-18, -18, 18, 18][i];
      p.x = t.x + dx; p.y = game.level.groundY - 40 + dy;
      p.px = p.x; p.py = p.y;
    });
    game.wagon.wheels.forEach((w, i) => {
      w.hub.x = t.x + (i === 0 ? -22 : 22); w.hub.y = game.level.groundY - 6;
      w.hub.px = w.hub.x; w.hub.py = w.hub.y;
      w.rim.forEach((rp, j) => {
        const a = (j / 6) * Math.PI * 2;
        rp.x = w.hub.x + Math.cos(a) * w.radius;
        rp.y = w.hub.y + Math.sin(a) * w.radius;
        rp.px = rp.x; rp.py = rp.y;
      });
    });
    burstConfetti(game.world, t.x, game.level.groundY - 80);
    game.score = 850;
    game.partsUsed = 14;
    game.spent = 42;
    game.mode = 'done';
    game.wagon.delivered = true;
    showBanner('🏆 PAYLOAD DELIVERED!<small>Score +850 · 14 parts used · 6.2s — build leaner for a bigger score.</small>');
    refreshHud();
    drawGame(ctx, game);
  }
}

// ---- wiring ----
document.querySelectorAll('.tool').forEach((b) => {
  b.addEventListener('click', () => { ensureAudio(); game.selectTool(b.dataset.tool); });
});
$('playBtn').addEventListener('click', () => game.togglePlay());
$('gravBtn').addEventListener('click', () => game.toggleGravity());
$('boomBtn').addEventListener('click', () => game.detonate());
$('resetBtn').addEventListener('click', () => game.resetLevel());
document.querySelectorAll('.lvl').forEach((b, i) => {
  b.addEventListener('click', () => game.loadLevel(i));
});
createTools(game, canvas);

game.loadLevel(0);

const params = new URLSearchParams(location.search);
const scene = params.get('scene');
if (scene) {
  // Staged screenshot: pre-step the real simulation, render once, hold still.
  applyScene(scene);
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    acc += dt;
    const step = 1 / 60;
    while (acc >= step) { stepGame(step); acc -= step; }
    drawGame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
