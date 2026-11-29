// Verlet physics engine: points, distance constraints, breakable joints,
// terrain collision, explosions and dust particles. No dependencies.
export function createWorld(options) {
  const o = options || {};
  return {
    points: [],
    constraints: [],
    particles: [],
    gravity: o.gravity !== undefined ? o.gravity : 900,
    gravityOn: true,
    colliders: o.colliders || [],
    killY: o.killY !== undefined ? o.killY : 1200,
    time: 0,
    broken: [],
    impacts: [],
  };
}

export function addPoint(world, x, y, options) {
  const o = options || {};
  const p = {
    x, y, px: x, py: y, fx: 0, fy: 0,
    invMass: o.pinned ? 0 : 1 / (o.mass !== undefined ? o.mass : 1),
    r: o.r !== undefined ? o.r : 6,
    pinned: !!o.pinned,
    kind: o.kind || 'node',
    color: o.color || '#c8d2e0',
    dead: false,
    wheel: null,
  };
  world.points.push(p);
  return p;
}

export function addConstraint(world, a, b, options) {
  const o = options || {};
  const c = {
    a, b,
    rest: o.rest !== undefined ? o.rest : Math.hypot(a.x - b.x, a.y - b.y),
    stiffness: o.stiffness !== undefined ? o.stiffness : 1,
    breakStrain: o.breakStrain !== undefined ? o.breakStrain : Infinity,
    type: o.type || 'beam',
    material: o.material || 'wood',
    width: o.width !== undefined ? o.width : 6,
    alive: true,
    strain: 0,
  };
  world.constraints.push(c);
  return c;
}

export function removePoint(world, p) {
  p.dead = true;
  for (const c of world.constraints) {
    if (c.a === p || c.b === p) c.alive = false;
  }
}

export function spawnDust(world, x, y, n, color, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (speed || 90) * (0.3 + Math.random() * 0.9);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 40,
      life: 0.5 + Math.random() * 0.7,
      max: 1.2,
      size: 2 + Math.random() * 5,
      color: color || '#b9a684',
    });
  }
}

export function explode(world, x, y, radius, power) {
  spawnDust(world, x, y, 42, '#ff9d3c', 420);
  spawnDust(world, x, y, 24, '#5a5a5a', 260);
  for (const p of world.points) {
    if (p.dead || p.pinned) continue;
    const dx = p.x - x, dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d < radius && d > 1) {
      const f = (1 - d / radius) * power;
      p.px -= (dx / d) * f * 0.016;
      p.py -= (dy / d) * f * 0.016;
    }
  }
  for (const c of world.constraints) {
    if (!c.alive) continue;
    const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.75) {
      c.alive = false;
      world.broken.push(c);
      spawnDust(world, mx, my, 5, '#8a6f4d', 120);
    }
  }
}

function collidePointRect(p, rect) {
  const cx = Math.max(rect.x, Math.min(p.x, rect.x + rect.w));
  const cy = Math.max(rect.y, Math.min(p.y, rect.y + rect.h));
  let dx = p.x - cx, dy = p.y - cy;
  let d = Math.hypot(dx, dy);
  if (d >= p.r) return 0;
  if (d < 0.001) { dx = 0; dy = -1; d = 1; }
  const push = p.r - d;
  const nx = dx / d, ny = dy / d;
  p.x += nx * push;
  p.y += ny * push;
  // friction: damp the tangential velocity a little on contact
  const vx = p.x - p.px, vy = p.y - p.py;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    p.px = p.x - (vx - vn * nx) * 0.995 - vn * nx * -0.25;
    p.py = p.y - (vy - vn * ny) * 0.995 - vn * ny * -0.25;
    return -vn;
  }
  return 0;
}

function collideSegments(world) {
  const solids = [];
  for (const p of world.points) {
    if (p.dead) continue;
    // Rim points are visual: the hub circle is the wheel's rolling surface.
    if (p.kind === 'ball' || p.kind === 'wheel-hub' || p.kind === 'wagon' || p.kind === 'bomb') solids.push(p);
  }
  for (const p of solids) {
    for (const c of world.constraints) {
      if (!c.alive) continue;
      if (c.type !== 'beam' && c.type !== 'crate') continue;
      // A wheel hub never collides with crate edges (its own wagon's box).
      if (p.kind === 'wheel-hub' && c.type !== 'beam') continue;
      if (c.a === p || c.b === p) continue;
      const ax = c.a.x, ay = c.a.y, bx = c.b.x, by = c.b.y;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      if (len2 < 0.001) continue;
      let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + dx * t, cy = ay + dy * t;
      let nx = p.x - cx, ny = p.y - cy;
      let d = Math.hypot(nx, ny);
      if (d >= p.r) continue;
      if (d < 0.001) { nx = 0; ny = -1; d = 1; }
      const push = p.r - d;
      p.x += (nx / d) * push;
      p.y += (ny / d) * push;
      const vx = p.x - p.px, vy = p.y - p.py;
      p.px = p.x - vx * 0.995;
      p.py = p.y - vy * 0.995;
    }
  }
}

export function stepWorld(world, dt) {
  world.time += dt;
  world.broken.length = 0;
  world.impacts.length = 0;
  const g = world.gravityOn ? world.gravity : 0;
  const damping = 0.995;
  for (const p of world.points) {
    if (p.dead || p.pinned) continue;
    const vx = (p.x - p.px) * damping;
    const vy = (p.y - p.py) * damping;
    p.px = p.x; p.py = p.y;
    p.x += vx + p.fx * p.invMass * dt * dt;
    p.y += vy + (p.fy * p.invMass + g) * dt * dt;
    p.fx = 0; p.fy = 0;
    if (p.y > world.killY) p.dead = true;
  }
  // Solve distance constraints several passes; a joint snaps when over-strained.
  for (let iter = 0; iter < 10; iter++) {
    for (const c of world.constraints) {
      if (!c.alive) continue;
      const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.001) continue;
      const strain = Math.abs(d - c.rest) / c.rest;
      c.strain = strain;
      if (strain > c.breakStrain) {
        c.alive = false;
        world.broken.push(c);
        spawnDust(world, (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 6, '#8a6f4d', 110);
        continue;
      }
      const diff = (d - c.rest) / d;
      const w1 = c.a.invMass, w2 = c.b.invMass;
      const wsum = w1 + w2;
      if (wsum === 0) continue;
      const k = c.stiffness;
      const ox = dx * diff * k, oy = dy * diff * k;
      c.a.x += ox * (w1 / wsum);
      c.a.y += oy * (w1 / wsum);
      c.b.x -= ox * (w2 / wsum);
      c.b.y -= oy * (w2 / wsum);
    }
    for (const p of world.points) {
      if (p.dead || p.pinned) continue;
      if (p.kind === 'wheel-rim') continue; // visual only; the hub is the wheel
      for (const rect of world.colliders) {
        const impact = collidePointRect(p, rect);
        if (impact > 140) world.impacts.push({ x: p.x, y: p.y, speed: impact });
      }
    }
  }
  // Solid surfaces: heavy round parts roll on beam and crate segments,
  // so a wagon can drive across a deck instead of falling through it.
  collideSegments(world);
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 300 * dt;
    pt.vx *= 0.98;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
}
