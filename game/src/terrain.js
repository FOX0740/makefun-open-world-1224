// Terrain painting: the whole vale is pre-rendered once to an offscreen
// canvas at half scale — biome ground with mottled noise, the river and lake
// with sandy shores, dirt roads with wheel ruts, the stone bridge, village
// plazas and crop fields. Each frame then blits only the visible slice.

import { WORLD } from './config.js';
import {
  BRIDGE, HOUSES, LAKE, RIVER, ROADS, biomeAt, dist, distToRiver, inLake, makeRng, noise2,
} from './world-data.js';

export const TERRAIN_SCALE = 0.5;

const GROUND = {
  meadow: ['#79b657', '#8ac46a', '#6aa84e'],
  pinewood: ['#4d7d4a', '#598a52', '#426e40'],
  desert: ['#e6c078', '#eecb8a', '#dcb26a'],
  mountain: ['#8d9a7b', '#9aa888', '#7d8b6c'],
  snow: ['#eef3f6', '#ffffff', '#dde8ee'],
  shore: ['#a8c46a', '#b5cd78', '#97b55c'],
  water: ['#3f8fae', '#4a9dbd', '#357f9c'],
};

function paintGround(ctx) {
  const tile = 60; // world units per painted cell
  for (let y = 0; y < WORLD.height; y += tile) {
    for (let x = 0; x < WORLD.width; x += tile) {
      const biome = biomeAt(x + tile / 2, y + tile / 2);
      const shades = GROUND[biome];
      const n = noise2(x / 300, y / 300);
      ctx.fillStyle = shades[n < 0.38 ? 2 : n > 0.66 ? 1 : 0];
      ctx.fillRect(x, y, tile + 1, tile + 1);
    }
  }
  // Soft painterly blotches so no two fields of grass read the same.
  const rng = makeRng(99);
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD.width, y = rng() * WORLD.height;
    const biome = biomeAt(x, y);
    if (biome === 'water') continue;
    ctx.globalAlpha = 0.10 + rng() * 0.12;
    ctx.fillStyle = GROUND[biome][rng() < 0.5 ? 1 : 2];
    ctx.beginPath();
    ctx.ellipse(x, y, 60 + rng() * 190, 40 + rng() * 120, rng() * 3.14, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function paintFieldsAndPlazas(ctx) {
  // Crop fields west and south of Brindleford, striped like ploughed rows.
  const fields = [
    { x: 420, y: 1420, w: 380, h: 260, c: '#d9b84a' },
    { x: 460, y: 1900, w: 340, h: 240, c: '#9ab54e' },
    { x: 1500, y: 1980, w: 400, h: 250, c: '#c9a24a' },
    { x: 1720, y: 760, w: 330, h: 220, c: '#a8bc58' },
  ];
  for (const f of fields) {
    ctx.fillStyle = f.c;
    ctx.fillRect(f.x, f.y, f.w, f.h);
    ctx.strokeStyle = 'rgba(90,70,30,0.35)';
    ctx.lineWidth = 5;
    for (let x = f.x + 18; x < f.x + f.w; x += 34) {
      ctx.beginPath(); ctx.moveTo(x, f.y + 6); ctx.lineTo(x, f.y + f.h - 6); ctx.stroke();
    }
    ctx.strokeStyle = '#7a5c3e'; ctx.lineWidth = 7; ctx.strokeRect(f.x, f.y, f.w, f.h);
  }
  // Village plaza: a pale stone circle with a well at its heart.
  ctx.fillStyle = '#d8c9a3';
  ctx.beginPath(); ctx.ellipse(1050, 1680, 235, 190, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(122,92,62,0.5)'; ctx.lineWidth = 6;
  for (const r of [70, 130, 190]) {
    ctx.beginPath(); ctx.ellipse(1050, 1680, r * 1.2, r, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = '#8d8578';
  ctx.beginPath(); ctx.arc(1050, 1680, 34, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#3f8fae';
  ctx.beginPath(); ctx.arc(1050, 1680, 24, 0, 6.29); ctx.fill();
}

function strokePath(ctx, line, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(line[0][0], line[0][1]);
  for (let i = 1; i < line.length; i++) ctx.lineTo(line[i][0], line[i][1]);
  ctx.stroke();
}

function paintWater(ctx) {
  // Sandy shore first, then the lake and river over it.
  ctx.fillStyle = '#e8d49a';
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 42, LAKE.ry + 42, 0, 0, 6.29); ctx.fill();
  strokePath(ctx, RIVER, 168, '#e8d49a');
  const grad = ctx.createRadialGradient(LAKE.x - 120, LAKE.y - 110, 60, LAKE.x, LAKE.y, LAKE.rx);
  grad.addColorStop(0, '#63b6cf');
  grad.addColorStop(0.65, '#4398b8');
  grad.addColorStop(1, '#2f7d9e');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 6.29); ctx.fill();
  strokePath(ctx, RIVER, 116, '#4398b8');
  strokePath(ctx, RIVER, 62, '#55a9c6');
  // A few pale current strokes so the water reads as moving.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 5;
  const rng = makeRng(5);
  for (let i = 0; i < 70; i++) {
    const x = LAKE.x + (rng() - 0.5) * LAKE.rx * 1.7;
    const y = LAKE.y + (rng() - 0.5) * LAKE.ry * 1.7;
    if (!inLake(x, y)) continue;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 34, y - 7, x + 72, y); ctx.stroke();
  }
  for (let i = 0; i + 1 < RIVER.length; i++) {
    const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1];
    for (let k = 1; k < 5; k++) {
      const x = ax + (bx - ax) * (k / 5) + (rng() - 0.5) * 40;
      const y = ay + (by - ay) * (k / 5);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 8, y + 46); ctx.stroke();
    }
  }
}

function paintRoads(ctx) {
  for (const road of ROADS) strokePath(ctx, road, 58, '#c2a06b');
  for (const road of ROADS) strokePath(ctx, road, 44, '#d3b47e');
  // Wheel ruts and a worn centre line.
  for (const road of ROADS) {
    ctx.setLineDash([26, 30]);
    strokePath(ctx, road, 5, 'rgba(122,92,62,0.55)');
    ctx.setLineDash([]);
  }
  // Stepping-stone spurs to each shrine are painted by the shrine renderer.
}

function paintBridge(ctx) {
  const { x, y, w, h } = BRIDGE;
  ctx.fillStyle = 'rgba(40,60,70,0.35)';
  ctx.fillRect(x - w / 2, y - h / 2 + 14, w, h);
  ctx.fillStyle = '#b8ab90';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.fillStyle = '#cabd9f';
  ctx.fillRect(x - w / 2, y - h / 2 + 10, w, h - 20);
  ctx.strokeStyle = 'rgba(90,78,58,0.6)';
  ctx.lineWidth = 4;
  for (let px = x - w / 2 + 30; px < x + w / 2; px += 42) {
    ctx.beginPath(); ctx.moveTo(px, y - h / 2 + 8); ctx.lineTo(px, y + h / 2 - 8); ctx.stroke();
  }
  ctx.fillStyle = '#8d7c5c';
  ctx.fillRect(x - w / 2 - 6, y - h / 2 - 12, w + 12, 16);
  ctx.fillRect(x - w / 2 - 6, y + h / 2 - 4, w + 12, 16);
}

function paintHousePlots(ctx) {
  for (const h of HOUSES) {
    ctx.fillStyle = 'rgba(216,201,163,0.85)';
    ctx.beginPath();
    ctx.ellipse(h.x, h.y + h.h / 2 + 16, h.w * 0.72, 44, 0, 0, 6.29);
    ctx.fill();
  }
  // Castle hill and summit cairn ground.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath(); ctx.ellipse(2480, 660, 330, 240, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(141,151,163,0.55)';
  ctx.beginPath(); ctx.ellipse(1520, 330, 260, 180, 0, 0, 6.29); ctx.fill();
  // Oasis pool.
  ctx.fillStyle = '#e8d49a';
  ctx.beginPath(); ctx.ellipse(4050, 2660, 190, 120, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#4a9dbd';
  ctx.beginPath(); ctx.ellipse(4050, 2660, 155, 92, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.beginPath(); ctx.ellipse(4000, 2635, 70, 26, -0.3, 0, 6.29); ctx.fill();
}

/** Build the offscreen terrain canvas once; returns it for the renderer. */
export function buildTerrain() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width * TERRAIN_SCALE;
  canvas.height = WORLD.height * TERRAIN_SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(TERRAIN_SCALE, TERRAIN_SCALE);
  paintGround(ctx);
  paintFieldsAndPlazas(ctx);
  paintWater(ctx);
  paintRoads(ctx);
  paintBridge(ctx);
  paintHousePlots(ctx);
  // A soft vignette of high ground along the northern rim.
  const grad = ctx.createLinearGradient(0, 0, 0, 700);
  grad.addColorStop(0, 'rgba(70,90,110,0.15)');
  grad.addColorStop(1, 'rgba(70,90,110,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, 700);
  return canvas;
}

/** Is a circle at (x, y) with radius r blocked by water or a building? */
export function isBlocked(x, y, r, waterOk = false) {
  if (x < r + 24 || y < r + 24 || x > WORLD.width - r - 24 || y > WORLD.height - r - 24) return true;
  if (!waterOk) {
    // Sample the rim so the character cannot clip into lake or river.
    for (const [ox, oy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
      const px = x + ox, py = y + oy;
      const inRiver = distToRiver(px, py) < 54;
      if ((inLake(px, py) || inRiver) && !(Math.abs(px - BRIDGE.x) < BRIDGE.w / 2 && Math.abs(py - BRIDGE.y) < BRIDGE.h / 2)) {
        return true;
      }
    }
  }
  for (const h of HOUSES) {
    if (Math.abs(x - h.x) < h.w / 2 + r * 0.7 && Math.abs(y - h.y) < h.h / 2 + r * 0.7) return true;
  }
  if (dist(x, y, 2480, 640) < 150 + r) return true; // castle keep
  if (dist(x, y, 3520, 1180) < 62 + r) return true; // lighthouse
  if (dist(x, y, 2050, 980) < 70 + r) return true; // windmill
  return false;
}
