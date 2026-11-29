// Levels: the cliffs, the gap, the anchor sockets, the target flag and
// the budget for each challenge. One clear goal everywhere: get the
// cargo cart from the left cliff to the flag on the right.
export const LEVELS = [
  {
    name: 'Narrow Gap',
    groundY: 640,
    leftEdge: 360,
    rightEdge: 920,
    budget: 100,
    wagonStart: { x: 250, y: 586 },
    target: { x: 1060, y: 640, w: 120 },
    anchors: [
      { x: 360, y: 640 }, { x: 360, y: 560 }, { x: 360, y: 480 },
      { x: 920, y: 640 }, { x: 920, y: 560 }, { x: 920, y: 480 },
      { x: 300, y: 640 }, { x: 980, y: 640 },
    ],
    hint: 'Span the gap — a truss under the deck holds the cart.',
  },
  {
    name: 'Wide Gap',
    groundY: 640,
    leftEdge: 300,
    rightEdge: 980,
    budget: 130,
    wagonStart: { x: 200, y: 586 },
    target: { x: 1100, y: 640, w: 100 },
    anchors: [
      { x: 300, y: 640 }, { x: 300, y: 560 }, { x: 300, y: 480 }, { x: 300, y: 400 },
      { x: 980, y: 640 }, { x: 980, y: 560 }, { x: 980, y: 480 }, { x: 980, y: 400 },
      { x: 240, y: 640 }, { x: 1040, y: 640 },
    ],
    hint: 'A long span needs triangles — ropes from high anchors help.',
  },
  {
    name: 'Twin Gap',
    groundY: 640,
    leftEdge: 300,
    rightEdge: 980,
    island: { x: 560, w: 160 },
    budget: 150,
    wagonStart: { x: 200, y: 586 },
    target: { x: 1100, y: 640, w: 100 },
    anchors: [
      { x: 300, y: 640 }, { x: 300, y: 560 }, { x: 300, y: 480 },
      { x: 560, y: 640 }, { x: 560, y: 560 },
      { x: 720, y: 640 }, { x: 720, y: 560 },
      { x: 980, y: 640 }, { x: 980, y: 560 }, { x: 980, y: 480 },
      { x: 240, y: 640 }, { x: 1040, y: 640 },
    ],
    hint: 'Two gaps, one island in the middle — rest the bridge on it.',
  },
];

// Axis-aligned terrain blocks the physics points collide with.
export function levelColliders(level) {
  const blocks = [
    { x: -40, y: level.groundY, w: level.leftEdge + 40, h: 400 },
    { x: level.rightEdge, y: level.groundY, w: 1280 - level.rightEdge + 40, h: 400 },
  ];
  if (level.island) {
    blocks.push({ x: level.island.x, y: level.groundY, w: level.island.w, h: 400 });
  }
  return blocks;
}

export function scoreDelivery(partsUsed, budget, seconds) {
  const efficiency = Math.max(0, budget - partsUsed * 3);
  const timeBonus = Math.max(0, Math.round(300 - seconds * 8));
  return 400 + efficiency * 4 + timeBonus;
}
