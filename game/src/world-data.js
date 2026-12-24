// The vale itself, as data: landmarks, roads, the river and lake, the seven
// lantern shrines, villagers, and the deterministic scatter of trees, rocks
// and flowers. Everything is placed by hand or by a seeded generator, so the
// minimap, the full map and the ground under your feet always agree.

import { WORLD } from './config.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Smooth value noise for biome blending and ground mottling. */
const NOISE_SEED = 20261224;
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const h = (i, j) => {
    let n = (i * 374761393 + j * 668265263 + NOISE_SEED) | 0;
    n = (n ^ (n >> 13)) | 0;
    n = Math.imul(n, 1274126177);
    return ((n ^ (n >> 16)) >>> 0) / 4294967296;
  };
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}

/** Named places. kind drives the map icon and the building drawn in-world. */
export const LANDMARKS = [
  { id: 'brindleford', name: 'Brindleford Village', kind: 'village', x: 1050, y: 1680 },
  { id: 'millbrook', name: 'Millbrook & Windmill', kind: 'windmill', x: 2050, y: 980 },
  { id: 'castle', name: 'Castle Emberwatch', kind: 'castle', x: 2480, y: 660 },
  { id: 'lighthouse', name: 'Lantern Point Lighthouse', kind: 'lighthouse', x: 3520, y: 1180 },
  { id: 'ruins', name: 'Sunken Ruins of Aru', kind: 'ruins', x: 4250, y: 1820 },
  { id: 'fisher', name: "Pell the Fisher's Hut", kind: 'hut', x: 2620, y: 1980 },
  { id: 'pinewatch', name: 'Pinewatch Camp', kind: 'camp', x: 760, y: 2620 },
  { id: 'oasis', name: 'Amber Oasis', kind: 'oasis', x: 4050, y: 2620 },
  { id: 'summit', name: 'Frostpeak Summit', kind: 'peak', x: 1520, y: 300 },
  { id: 'bridge', name: 'Old Stone Bridge', kind: 'bridge', x: 2380, y: 1720 },
];

/** The seven lantern shrines: the main quest, one per region of the vale. */
export const SHRINES = [
  { id: 'meadow', name: 'Meadow Shrine', x: 1420, y: 1420, region: 'the green meadow' },
  { id: 'mill', name: 'Windmill Shrine', x: 2260, y: 860, region: 'Millbrook hill' },
  { id: 'frost', name: 'Frostpeak Shrine', x: 1520, y: 380, region: 'the snowpeak' },
  { id: 'lake', name: 'Lakeshore Shrine', x: 3350, y: 1520, region: 'Lantern Point' },
  { id: 'ruin', name: 'Ruins Shrine', x: 4250, y: 1620, region: 'the Sunken Ruins' },
  { id: 'pine', name: 'Pinewood Shrine', x: 700, y: 2980, region: 'the deep pinewood' },
  { id: 'oasis', name: 'Oasis Shrine', x: 4050, y: 2440, region: 'the Amber Oasis' },
];

/** Roads join every landmark: the route network you travel on foot or horse. */
export const ROADS = [
  [[1050, 1680], [1420, 1560], [1850, 1660], [2220, 1700], [2380, 1720], [2620, 1980], [3000, 2050], [3350, 1800], [3520, 1400], [3520, 1180]],
  [[1050, 1680], [1300, 1300], [1650, 1080], [2050, 980], [2260, 860], [2480, 700]],
  [[2480, 660], [2150, 520], [1820, 420], [1520, 380]],
  [[1050, 1680], [900, 2150], [760, 2620], [700, 2980]],
  [[3520, 1180], [3850, 1350], [4100, 1550], [4250, 1620], [4250, 1820]],
  [[4250, 1820], [4180, 2200], [4050, 2440], [4050, 2620]],
  [[3000, 2050], [3450, 2350], [4050, 2620]],
  [[2050, 980], [2300, 1350], [2380, 1720]],
  [[1420, 1420], [1420, 1560]],
  [[3350, 1520], [3520, 1400]],
];

/** The river runs from the snowpeak, through the lake, off the south edge. */
export const RIVER = [
  [2050, 120], [2180, 480], [2320, 900], [2400, 1300], [2380, 1720],
  [2520, 2150], [2680, 2620], [2760, 3120], [2820, 3620],
];
export const LAKE = { x: 3050, y: 1580, rx: 430, ry: 330 };
export const BRIDGE = { x: 2380, y: 1720, w: 300, h: 92 };

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}

export function distToPolyline(px, py, line) {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    best = Math.min(best, distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  }
  return best;
}

export const distToRoad = (x, y) => Math.min(...ROADS.map((r) => distToPolyline(x, y, r)));
export const distToRiver = (x, y) => distToPolyline(x, y, RIVER);
export const onBridge = (x, y) =>
  Math.abs(x - BRIDGE.x) < BRIDGE.w / 2 && Math.abs(y - BRIDGE.y) < BRIDGE.h / 2;
export const inLake = (x, y) => {
  const dx = (x - LAKE.x) / LAKE.rx, dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy < 1;
};
export const inWater = (x, y) => !onBridge(x, y) && (inLake(x, y) || distToRiver(x, y) < 58);

/** Which biome a point belongs to; drives ground colour, trees and weather. */
export function biomeAt(x, y) {
  if (inWater(x, y)) return 'water';
  const n = noise2(x / 520, y / 520) * 220 - 110;
  // A second, tighter noise wobbles the desert and pinewood borders so no
  // biome ends in a ruler-straight line across the vale.
  const edge = noise2(x / 235 + 9.2, y / 235 + 3.7) * 400 - 200;
  if (y + n < 470) return 'snow';
  if (y + n < 760) return 'mountain';
  if (x + edge > 3680 && y > 820 && y < 3050) return 'desert';
  if (x + edge < 1750 && y + edge > 2250) return 'pinewood';
  if (dist(x, y, LAKE.x, LAKE.y) < 640) return 'shore';
  return 'meadow';
}

export const REGION_NAMES = {
  meadow: 'Emberfall Meadow', pinewood: 'The Deep Pinewood', desert: 'Amber Desert',
  mountain: 'Emberwatch Highlands', snow: 'Frostpeak', shore: 'Mirror Lake Shore', water: 'Mirror Lake',
};

/** Houses of Brindleford and the hamlets: position, size, roof colour. */
export const HOUSES = [
  { x: 880, y: 1560, w: 150, h: 118, roof: '#b5542f', label: 'Bakery' },
  { x: 1180, y: 1540, w: 164, h: 126, roof: '#8c4a63', label: 'Inn' },
  { x: 850, y: 1830, w: 140, h: 110, roof: '#2e7d6b', label: 'Smithy' },
  { x: 1210, y: 1850, w: 150, h: 116, roof: '#c98a2d', label: "Elder's House" },
  { x: 1030, y: 1380, w: 128, h: 102, roof: '#7a5c3e', label: 'Stable' },
  { x: 1960, y: 1080, w: 132, h: 104, roof: '#b5542f', label: "Miller's House" },
  { x: 2620, y: 1900, w: 124, h: 98, roof: '#4a6b8c', label: "Fisher's Hut" },
  { x: 760, y: 2520, w: 120, h: 96, roof: '#5c7a4a', label: 'Pinewatch Lodge' },
];

/** Villagers with somewhere to be and something to say. */
export const NPC_DEFS = [
  { id: 'maren', name: 'Elder Maren', role: 'quest', x: 1085, y: 1745, home: [1085, 1745], wander: 60,
    color: '#8c4a63', hat: '#f3e5c3',
    lines: ['Seven shrines, seven lanterns. Light them all, and the vale sleeps safe.'] },
  { id: 'pell', name: 'Pell the Fisher', role: 'herbs', x: 2660, y: 2050, home: [2660, 2050], wander: 90,
    color: '#4a6b8c', hat: '#c98a2d',
    lines: ['Moonherbs glow by the water. Five of them and my stew sings.'] },
  { id: 'tomas', name: 'Tomas the Miller', role: 'chat', x: 2010, y: 1010, home: [2010, 1010], wander: 130,
    color: '#b5542f', hat: '#f3e5c3',
    lines: ['Wind from the peak today. The sails will earn their keep.',
            'Castle road is steep, but the view pays you back double.'] },
  { id: 'wren', name: 'Wren the Baker', role: 'chat', x: 930, y: 1660, home: [930, 1660], wander: 150,
    color: '#c98a2d', hat: '#fdf6e3',
    lines: ['Fresh ember-buns! Mind you do not feed the wolves, love.',
            'Your horse Biscuit ate a whole fence rail yesterday. Again.'] },
  { id: 'sable', name: 'Sable the Ranger', role: 'chat', x: 800, y: 2680, home: [800, 2680], wander: 170,
    color: '#3d5a3a', hat: '#2e7d6b',
    lines: ['Wolves den deep in the pinewood. Sword out, or ride fast.',
            'A lit shrine is a door home: open your map and touch its flame.'] },
  { id: 'odo', name: 'Odo the Smith', role: 'chat', x: 920, y: 1930, home: [920, 1930], wander: 110,
    color: '#5a4a42', hat: '#3a3230',
    lines: ['That sword of yours sings true. Swing it with Space, or click.',
            'Ember shards? The shrines hum when you carry a pocketful.'] },
  { id: 'mira', name: 'Mira of the Oasis', role: 'chat', x: 4000, y: 2560, home: [4000, 2560], wander: 160,
    color: '#e2703a', hat: '#ffd166',
    lines: ['The desert gives shade to those who follow the road stones.',
            'Ruins of Aru hum at dusk. Nobody knows the words. Yet.'] },
  { id: 'keeper', name: 'Keeper Bram', role: 'chat', x: 3460, y: 1260, home: [3460, 1260], wander: 100,
    color: '#7a3b2e', hat: '#22301f',
    lines: ['My light guides boats. Yours will guide the whole vale.',
            'Rain rolls off the lake fast. Watch the sky, traveller.'] },
];

/** Wolf packs haunt the wild corners; deer and rabbits are just neighbours. */
export const WOLF_DENS = [
  { x: 620, y: 2780, count: 3 }, { x: 1250, y: 3200, count: 2 },
  { x: 4300, y: 2100, count: 3 }, { x: 1750, y: 520, count: 2 },
  { x: 3900, y: 1050, count: 2 }, { x: 3050, y: 2950, count: 2 },
];

/**
 * Scatter the living scenery once, deterministically: pines in the pinewood,
 * round oaks in the meadow, cacti in the desert, rocks on the high ground,
 * flowers and grass everywhere kind. Nothing grows on roads, water or roofs.
 */
export function scatterScenery(seed = 7) {
  const rng = makeRng(seed);
  const trees = [], rocks = [], flowers = [], tufts = [], cacti = [], lamps = [];
  const clear = (x, y, pad = 70) =>
    distToRoad(x, y) > pad && !inWater(x, y) &&
    HOUSES.every((h) => Math.abs(x - h.x) > h.w / 2 + 60 || Math.abs(y - h.y) > h.h / 2 + 60) &&
    LANDMARKS.every((l) => dist(x, y, l.x, l.y) > 130) &&
    SHRINES.every((s) => dist(x, y, s.x, s.y) > 110);

  for (let i = 0; i < 2600; i++) {
    const x = 60 + rng() * (WORLD.width - 120);
    const y = 60 + rng() * (WORLD.height - 120);
    const biome = biomeAt(x, y);
    const density = { pinewood: 0.92, meadow: 0.30, shore: 0.22, mountain: 0.34, snow: 0.10, desert: 0.02, water: 0 }[biome];
    if (rng() < density && clear(x, y)) {
      trees.push({ x, y, kind: biome === 'pinewood' || biome === 'mountain' || biome === 'snow' ? 'pine' : 'oak',
        s: 0.8 + rng() * 0.7, tone: rng(), snow: biome === 'snow' });
    } else if (biome === 'desert' && rng() < 0.30 && clear(x, y, 50)) {
      cacti.push({ x, y, s: 0.7 + rng() * 0.8, tone: rng() });
    } else if ((biome === 'mountain' || biome === 'snow' || biome === 'desert') && rng() < 0.4 && clear(x, y, 46)) {
      rocks.push({ x, y, s: 0.6 + rng() * 1.3, tone: rng(), snow: biome === 'snow' });
    }
  }
  for (let i = 0; i < 1500; i++) {
    const x = 40 + rng() * (WORLD.width - 80);
    const y = 40 + rng() * (WORLD.height - 80);
    const biome = biomeAt(x, y);
    if (biome === 'water' || biome === 'snow') continue;
    if (rng() < 0.55) flowers.push({ x, y, tone: rng(), s: 0.7 + rng() * 0.7 });
    else tufts.push({ x, y, tone: rng(), s: 0.7 + rng() * 0.9, dry: biome === 'desert' });
  }
  // Road lamps: a dotted line of warm light to travel by at night.
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const steps = Math.floor(dist(ax, ay, bx, by) / 330);
      for (let k = 1; k < steps; k++) {
        const t = k / steps;
        const side = k % 2 ? 1 : -1;
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        const x = lerp(ax, bx, t) + (-dy / len) * 44 * side;
        const y = lerp(ay, by, t) + (dx / len) * 44 * side;
        if (!inWater(x, y)) lamps.push({ x, y });
      }
    }
  }
  return { trees, rocks, flowers, tufts, cacti, lamps };
}

/** Collectibles: ember shards reward detours; moonherbs feed Pell's stew. */
export function scatterPickups(seed = 11) {
  const rng = makeRng(seed);
  const shards = [], herbs = [];
  const spots = [
    ...LANDMARKS.map((l) => [l.x + 150, l.y + 90]),
    ...SHRINES.map((s) => [s.x - 170, s.y + 130]),
    [500, 900], [3200, 700], [1500, 2400], [3600, 3100], [4400, 900],
    [600, 3300], [2500, 3200], [1900, 2900], [3900, 1500], [1100, 600],
  ];
  for (const [x, y] of spots) {
    for (let i = 0; i < 3; i++) {
      const px = x + (rng() - 0.5) * 260, py = y + (rng() - 0.5) * 220;
      if (!inWater(px, py)) shards.push({ x: px, y: py, taken: false, phase: rng() * 6.28 });
    }
  }
  for (let i = 0; i < 26; i++) {
    const nearLake = i < 15;
    const x = nearLake ? LAKE.x + (rng() - 0.5) * 1250 : 350 + rng() * 1400;
    const y = nearLake ? LAKE.y + (rng() - 0.5) * 1050 : 2400 + rng() * 950;
    if (!inWater(x, y) && distToRoad(x, y) > 40) herbs.push({ x, y, taken: false, phase: rng() * 6.28 });
  }
  return { shards, herbs };
}
