// Canvas renderer: textured terrain, stress-coloured beams, wheels,
// particles and the placement ghost. Everything is drawn with plain
// canvas calls — no images, no network.
import { MATERIALS } from './parts.js';

function sky(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#8ec9ee');
  g.addColorStop(0.55, '#cfe8f7');
  g.addColorStop(1, '#f7e3b5');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sun and lazy clouds.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(1120, 110, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[220, 110, 1], [560, 80, 0.7], [860, 150, 0.9]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40 * s, cy + 8 * s, 46 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#9db98a';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= 1280; x += 80) ctx.lineTo(x, 640 - 60 - 40 * Math.sin(x * 0.008 + 2));
  ctx.lineTo(1280, 640); ctx.closePath(); ctx.fill();
}

function terrain(ctx, level) {
  const gy = level.groundY;
  const blocks = [
    { x: 0, w: level.leftEdge },
    { x: level.rightEdge, w: 1280 - level.rightEdge },
  ];
  if (level.island) blocks.push({ x: level.island.x, w: level.island.w });
  // The pit below the gap: a dark drop so the gap reads as depth.
  ctx.fillStyle = '#241a10';
  ctx.fillRect(level.leftEdge, gy, level.rightEdge - level.leftEdge, 800 - gy);
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(level.leftEdge, gy, 10, 800 - gy);
  ctx.fillRect(level.rightEdge - 10, gy, 10, 800 - gy);
  for (const b of blocks) {
    // Rock face with strata and speckles.
    const g = ctx.createLinearGradient(b.x, gy, b.x, 800);
    g.addColorStop(0, '#8a6f4d');
    g.addColorStop(0.12, '#6f5638');
    g.addColorStop(1, '#4a3823');
    ctx.fillStyle = g;
    ctx.fillRect(b.x, gy, b.w, 800 - gy);
    ctx.fillStyle = '#7ddc7d';
    ctx.fillRect(b.x, gy, b.w, 14);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let y = gy + 40; y < 800; y += 46) {
      ctx.beginPath();
      ctx.moveTo(b.x, y);
      ctx.lineTo(b.x + b.w, y + 8);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < b.w / 14; i++) {
      const sx = b.x + ((i * 37) % Math.max(1, b.w - 8)) + 4;
      const sy = gy + 30 + ((i * 53) % 130);
      ctx.fillRect(sx, sy, 4, 3);
    }
  }
}

function targetFlag(ctx, level, t) {
  const tx = level.target.x, ty = level.groundY;
  ctx.strokeStyle = '#3d2c17';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 92); ctx.stroke();
  const wave = Math.sin(t * 5) * 6;
  ctx.fillStyle = '#e2574c';
  ctx.beginPath();
  ctx.moveTo(tx, ty - 92);
  ctx.quadraticCurveTo(tx + 34, ty - 88 + wave, tx + 62, ty - 80 + wave);
  ctx.lineTo(tx, ty - 62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(226,87,76,0.18)';
  ctx.fillRect(tx - level.target.w / 2, ty - 4, level.target.w, 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DELIVERY ZONE', tx, ty - 104);
}

function drawBeam(ctx, c) {
  const mat = MATERIALS[c.material] || MATERIALS.wood;
  const strain = Math.min(1, c.strain / (c.breakStrain === Infinity ? 1 : c.breakStrain));
  // Strain glows red so force is visible.
  let color = mat.color;
  if (c.breakStrain !== Infinity && strain > 0.25) {
    const r = Math.round(176 + (255 - 176) * strain);
    const g = Math.round(122 * (1 - strain) + 40 * strain);
    color = `rgb(${r},${g},40)`;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = c.width;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
  if (c.material === 'wood' && c.width >= 6) {
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
  }
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(c.a.x, c.a.y, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(c.b.x, c.b.y, 3, 0, Math.PI * 2); ctx.fill();
}

function drawPoint(ctx, p) {
  if (p.kind === 'anchor') {
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#7a4d00';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a4d00';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚓', p.x, p.y + 4);
    return;
  }
  if (p.kind === 'bomb') {
    ctx.fillStyle = '#1d1d1d';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff9d3c';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - p.r); ctx.quadraticCurveTo(p.x + 6, p.y - p.r - 8, p.x + 10, p.y - p.r - 4); ctx.stroke();
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath(); ctx.arc(p.x + 10, p.y - p.r - 4, 3, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (p.kind === 'ball') {
    const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, p.r);
    g.addColorStop(0, '#ff8a7a');
    g.addColorStop(1, '#c22e22');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }
  if (p.kind === 'wheel-hub' || p.kind === 'wheel-rim') return; // drawn with the wheel
  if (p.kind === 'wagon') {
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a4d00';
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }
}

function drawWheel(ctx, hub) {
  if (!hub.wheel) return;
  const { rim, radius } = hub.wheel;
  ctx.fillStyle = '#222b38';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8fa3b8';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hub.x, hub.y, radius, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#c8d2e0';
  ctx.lineWidth = 2;
  for (const rp of rim) {
    // A rim point flung far from its hub (a broken wheel) draws no spoke.
    if (Math.hypot(rp.x - hub.x, rp.y - hub.y) > radius * 2.2) continue;
    ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(rp.x, rp.y); ctx.stroke();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(hub.x, hub.y, 5, 0, Math.PI * 2); ctx.fill();
}

export function drawGame(ctx, game) {
  const { world, level } = game;
  ctx.clearRect(0, 0, 1280, 800);
  sky(ctx, 1280, 800);
  terrain(ctx, level);
  targetFlag(ctx, level, world.time);
  // Anchor sockets.
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  for (const a of level.anchors) {
    ctx.strokeStyle = 'rgba(255,209,102,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(a.x, a.y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.fillText('⚓', a.x, a.y + 4);
  }
  // Constraints first, then points, so joints sit on top.
  for (const c of world.constraints) {
    if (!c.alive) continue;
    if (c.type === 'beam' || c.type === 'crate') drawBeam(ctx, c);
    else if (c.type === 'rope') {
      ctx.strokeStyle = MATERIALS.rope.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(60,70,85,0.7)';
      ctx.lineWidth = c.width || 3;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    }
  }
  for (const p of world.points) {
    if (p.dead) continue;
    drawPoint(ctx, p);
  }
  for (const p of world.points) {
    if (p.dead || p.kind !== 'wheel-hub') continue;
    drawWheel(ctx, p);
  }
  // Wagon cargo box.
  if (game.wagon) {
    const cs = game.wagon.corners.filter((p) => !p.dead);
    if (cs.length >= 3) {
      ctx.fillStyle = 'rgba(255,209,102,0.92)';
      ctx.strokeStyle = '#7a4d00';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cs[0].x, cs[0].y);
      for (let i = 1; i < cs.length; i++) ctx.lineTo(cs[i].x, cs[i].y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a4d00';
      ctx.font = 'bold 13px Verdana, sans-serif';
      ctx.textAlign = 'center';
      const cx = cs.reduce((s, p) => s + p.x, 0) / cs.length;
      const cy = cs.reduce((s, p) => s + p.y, 0) / cs.length;
      ctx.fillText('CARGO', cx, cy + 5);
    }
  }
  // Dust and confetti.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Placement ghost.
  if (game.ghost) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = game.ghost.width || 7;
    ctx.beginPath();
    ctx.moveTo(game.ghost.x1, game.ghost.y1);
    ctx.lineTo(game.ghost.x2, game.ghost.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(game.ghost.x1, game.ghost.y1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(game.ghost.x2, game.ghost.y2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Goal caption.
  ctx.fillStyle = 'rgba(20,28,44,0.75)';
  ctx.fillRect(14, 14, 430, 54);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(level.name.toUpperCase(), 26, 36);
  ctx.fillStyle = '#e8eefc';
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText(level.hint, 26, 56);
}
