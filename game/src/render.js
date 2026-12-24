// World rendering: terrain slice, dotted route, scenery and buildings sorted
// by depth, shrines and landmarks with name plates, then the light itself —
// dawn gold, noon clarity, dusk amber, blue night with lantern glow, rain,
// fog and fireflies. One canvas, no assets.

import { PALETTE, WORLD } from './config.js';
import { HOUSES, LANDMARKS, SHRINES, clamp, dist } from './world-data.js';
import { TERRAIN_SCALE } from './terrain.js';
import { drawBird, drawCritter, drawHorse, drawNamePlate, drawPlayer, drawVillager, drawWolf } from './actors.js';

/** 0 at noon, 1 at midnight: how dark the vale is right now. */
export function darknessAt(dayT) {
  const sun = Math.sin((dayT - 0.25) * Math.PI * 2); // -1 midnight, +1 noon
  return clamp(0.62 - sun * 0.85, 0, 1);
}

export function viewScale(state, w, h) {
  return state.camera.zoom * clamp(Math.min(w / 1240, h / 780), 0.6, 1.12);
}

const PEAKS = [
  { x: 420, y: 330, s: 1.25 }, { x: 980, y: 240, s: 1.5 }, { x: 1520, y: 210, s: 1.7 },
  { x: 2150, y: 260, s: 1.35 }, { x: 2900, y: 300, s: 1.55 }, { x: 3650, y: 240, s: 1.4 },
  { x: 4350, y: 330, s: 1.2 },
];
const PALMS = [
  { x: 3900, y: 2540 }, { x: 4200, y: 2560 }, { x: 3980, y: 2760 },
  { x: 4160, y: 2740 }, { x: 3850, y: 2680 },
];
const STALLS = [
  { x: 930, y: 1585, c: '#e4572e' }, { x: 1175, y: 1600, c: '#2e7d6b' }, { x: 1050, y: 1525, c: '#c98a2d' },
];

function drawPeak(ctx, peak) {
  const w = 340 * peak.s, h = 300 * peak.s;
  // Foothill skirt so the mountain melts into the high ground, no slab edge.
  ctx.fillStyle = 'rgba(141,154,138,0.55)';
  ctx.beginPath(); ctx.ellipse(peak.x, peak.y + h * 0.40, w * 0.62, h * 0.20, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(226,236,242,0.5)';
  ctx.beginPath(); ctx.ellipse(peak.x - w * 0.1, peak.y + h * 0.34, w * 0.44, h * 0.15, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#7d8b9a';
  ctx.beginPath();
  ctx.moveTo(peak.x - w / 2, peak.y + h * 0.42);
  ctx.lineTo(peak.x - w * 0.12, peak.y - h * 0.58);
  ctx.lineTo(peak.x + w * 0.16, peak.y - h * 0.34);
  ctx.lineTo(peak.x + w / 2, peak.y + h * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#93a5b5';
  ctx.beginPath();
  ctx.moveTo(peak.x - w * 0.12, peak.y - h * 0.58);
  ctx.lineTo(peak.x + w * 0.16, peak.y - h * 0.34);
  ctx.lineTo(peak.x + w * 0.05, peak.y + h * 0.42);
  ctx.lineTo(peak.x - w * 0.2, peak.y + h * 0.42);
  ctx.closePath(); ctx.fill();
  // Snow cap with a dripping edge.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(peak.x - w * 0.30, peak.y - h * 0.20);
  ctx.lineTo(peak.x - w * 0.12, peak.y - h * 0.58);
  ctx.lineTo(peak.x + w * 0.05, peak.y - h * 0.42);
  ctx.lineTo(peak.x + w * 0.16, peak.y - h * 0.34);
  ctx.lineTo(peak.x + w * 0.02, peak.y - h * 0.18);
  ctx.lineTo(peak.x - w * 0.08, peak.y - h * 0.28);
  ctx.lineTo(peak.x - w * 0.18, peak.y - h * 0.14);
  ctx.closePath(); ctx.fill();
}

function drawTree(ctx, tree, time) {
  const sway = Math.sin(time * 1.3 + tree.x * 0.01 + tree.y * 0.013) * 2.2;
  ctx.fillStyle = 'rgba(30,45,35,0.28)';
  ctx.beginPath(); ctx.ellipse(tree.x + 8, tree.y + 6, 30 * tree.s, 10 * tree.s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(tree.x - 5 * tree.s, tree.y - 26 * tree.s, 10 * tree.s, 30 * tree.s);
  if (tree.kind === 'pine') {
    const greens = ['#2f5d3a', '#386b42', '#437a4c'];
    for (let i = 0; i < 3; i++) {
      const wdt = (58 - i * 14) * tree.s;
      const topY = tree.y - (52 + i * 34) * tree.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(tree.x - wdt / 2 + sway * i * 0.4, topY + 44 * tree.s);
      ctx.lineTo(tree.x + sway * (i + 1) * 0.5, topY);
      ctx.lineTo(tree.x + wdt / 2 + sway * i * 0.4, topY + 44 * tree.s);
      ctx.closePath(); ctx.fill();
      if (tree.snow) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.moveTo(tree.x - wdt * 0.22 + sway * i * 0.4, topY + 20 * tree.s);
        ctx.lineTo(tree.x + sway * (i + 1) * 0.5, topY);
        ctx.lineTo(tree.x + wdt * 0.22 + sway * i * 0.4, topY + 20 * tree.s);
        ctx.closePath(); ctx.fill();
      }
    }
  } else {
    const tones = ['#4d8a3d', '#5c9a47', '#6cab52'];
    const base = tones[Math.floor(tree.tone * 3) % 3];
    ctx.fillStyle = base;
    for (const [dx, dy, r] of [[-24, -52, 30], [24, -54, 32], [0, -78, 38], [-6, -40, 30]]) {
      ctx.beginPath();
      ctx.arc(tree.x + dx * tree.s + sway, tree.y + dy * tree.s, r * tree.s, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,180,0.35)';
    ctx.beginPath(); ctx.arc(tree.x - 12 * tree.s + sway, tree.y - 84 * tree.s, 17 * tree.s, 0, 6.29); ctx.fill();
    if (tree.tone > 0.82) { // fruit tree
      ctx.fillStyle = '#e4572e';
      for (const [dx, dy] of [[-26, -58], [8, -88], [28, -48], [-4, -44], [18, -70]]) {
        ctx.beginPath(); ctx.arc(tree.x + dx * tree.s + sway, tree.y + dy * tree.s, 4.6 * tree.s, 0, 6.29); ctx.fill();
      }
    }
  }
}

function drawPalm(ctx, palm, time) {
  const sway = Math.sin(time * 1.1 + palm.x * 0.02) * 4;
  ctx.fillStyle = 'rgba(90,70,30,0.30)';
  ctx.beginPath(); ctx.ellipse(palm.x + 14, palm.y + 8, 40, 12, 0.3, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(palm.x, palm.y);
  ctx.quadraticCurveTo(palm.x + 16, palm.y - 70, palm.x + 34 + sway, palm.y - 128);
  ctx.stroke();
  ctx.strokeStyle = '#3d8a4d'; ctx.lineWidth = 9;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const tx = palm.x + 34 + sway, ty = palm.y - 128;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * 52, ty + Math.sin(a) * 26 - 22,
      tx + Math.cos(a) * 88, ty + Math.sin(a) * 44 + 14);
    ctx.stroke();
  }
  ctx.fillStyle = '#c98a2d';
  for (const dx of [-8, 6, 0]) {
    ctx.beginPath(); ctx.arc(palm.x + 34 + sway + dx, palm.y - 118 + Math.abs(dx), 7, 0, 6.29); ctx.fill();
  }
}

function drawRock(ctx, rock) {
  ctx.fillStyle = 'rgba(40,50,55,0.25)';
  ctx.beginPath(); ctx.ellipse(rock.x + 6, rock.y + 8, 30 * rock.s, 10 * rock.s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = rock.snow ? '#aebfcc' : '#8d979e';
  ctx.beginPath();
  ctx.moveTo(rock.x - 30 * rock.s, rock.y + 10 * rock.s);
  ctx.lineTo(rock.x - 16 * rock.s, rock.y - 24 * rock.s);
  ctx.lineTo(rock.x + 10 * rock.s, rock.y - 34 * rock.s);
  ctx.lineTo(rock.x + 30 * rock.s, rock.y - 8 * rock.s);
  ctx.lineTo(rock.x + 24 * rock.s, rock.y + 12 * rock.s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = rock.snow ? '#ffffff' : '#a7b2b8';
  ctx.beginPath();
  ctx.moveTo(rock.x - 16 * rock.s, rock.y - 24 * rock.s);
  ctx.lineTo(rock.x + 10 * rock.s, rock.y - 34 * rock.s);
  ctx.lineTo(rock.x + 16 * rock.s, rock.y - 12 * rock.s);
  ctx.lineTo(rock.x - 4 * rock.s, rock.y - 6 * rock.s);
  ctx.closePath(); ctx.fill();
}

function drawCactus(ctx, cactus) {
  const s = cactus.s;
  ctx.fillStyle = 'rgba(90,70,30,0.30)';
  ctx.beginPath(); ctx.ellipse(cactus.x + 8, cactus.y + 6, 22 * s, 8 * s, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#3d8a5d'; ctx.lineCap = 'round';
  ctx.lineWidth = 20 * s;
  ctx.beginPath(); ctx.moveTo(cactus.x, cactus.y); ctx.lineTo(cactus.x, cactus.y - 72 * s); ctx.stroke();
  ctx.lineWidth = 13 * s;
  ctx.beginPath();
  ctx.moveTo(cactus.x, cactus.y - 40 * s);
  ctx.quadraticCurveTo(cactus.x - 30 * s, cactus.y - 42 * s, cactus.x - 30 * s, cactus.y - 66 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cactus.x, cactus.y - 52 * s);
  ctx.quadraticCurveTo(cactus.x + 28 * s, cactus.y - 54 * s, cactus.x + 28 * s, cactus.y - 80 * s);
  ctx.stroke();
  ctx.fillStyle = '#ff8fab';
  ctx.beginPath(); ctx.arc(cactus.x, cactus.y - 80 * s, 7 * s, 0, 6.29); ctx.fill();
}

function drawHouse(ctx, house, darkness, time) {
  const { x, y, w, h } = house;
  ctx.fillStyle = 'rgba(40,55,40,0.30)';
  ctx.beginPath(); ctx.ellipse(x + 10, y + h / 2 + 8, w * 0.58, 18, 0, 0, 6.29); ctx.fill();
  // Walls with timber framing.
  ctx.fillStyle = '#f0e2c4';
  ctx.fillRect(x - w / 2, y - h / 2 + 26, w, h - 26);
  ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 6;
  ctx.strokeRect(x - w / 2, y - h / 2 + 26, w, h - 26);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + 6); ctx.lineTo(x + w / 2, y + 6);
  ctx.moveTo(x - w / 4, y - h / 2 + 26); ctx.lineTo(x - w / 4, y + h / 2);
  ctx.moveTo(x + w / 4, y - h / 2 + 26); ctx.lineTo(x + w / 4, y + h / 2);
  ctx.stroke();
  // Roof with ridge and shingle lines.
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 22, y - h / 2 + 34);
  ctx.lineTo(x, y - h / 2 - 52);
  ctx.lineTo(x + w / 2 + 22, y - h / 2 + 34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 4;
  for (const t of [0.3, 0.55, 0.8]) {
    ctx.beginPath();
    ctx.moveTo(x - (w / 2 + 22) * (1 - t), y - h / 2 + 34 - 86 * t);
    ctx.lineTo(x + (w / 2 + 22) * (1 - t), y - h / 2 + 34 - 86 * t);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(x, y - h / 2 - 52);
  ctx.lineTo(x + w / 2 + 22, y - h / 2 + 34);
  ctx.lineTo(x + w / 4, y - h / 2 + 34);
  ctx.closePath(); ctx.fill();
  // Chimney with drifting smoke.
  ctx.fillStyle = '#9a8d7d';
  ctx.fillRect(x + w / 4 - 11, y - h / 2 - 58, 22, 42);
  ctx.fillStyle = 'rgba(245,248,250,0.55)';
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.24 + i / 3 + x * 0.001) % 1;
    ctx.globalAlpha = 0.5 * (1 - t);
    ctx.beginPath();
    ctx.arc(x + w / 4 + t * 34, y - h / 2 - 66 - t * 56, 8 + t * 15, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Door and glowing windows.
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.roundRect(x - 17, y + h / 2 - 58, 34, 58, 14); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x + 9, y + h / 2 - 28, 3.4, 0, 6.29); ctx.fill();
  for (const dx of [-w / 3.1, w / 3.1]) {
    ctx.fillStyle = darkness > 0.25 ? '#ffcf6e' : '#bfe0ea';
    ctx.fillRect(x + dx - 15, y - 6, 30, 34);
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 4;
    ctx.strokeRect(x + dx - 15, y - 6, 30, 34);
    ctx.beginPath();
    ctx.moveTo(x + dx, y - 6); ctx.lineTo(x + dx, y + 28);
    ctx.moveTo(x + dx - 15, y + 11); ctx.lineTo(x + dx + 15, y + 11);
    ctx.stroke();
    // Flower box.
    ctx.fillStyle = '#b5542f';
    ctx.fillRect(x + dx - 17, y + 28, 34, 9);
    ctx.fillStyle = '#e4572e';
    for (const fx of [-11, 0, 11]) {
      ctx.beginPath(); ctx.arc(x + dx + fx, y + 27, 4.4, 0, 6.29); ctx.fill();
    }
  }
  drawNamePlate(ctx, x, y - h / 2 - 74, house.label, 15);
}

function drawStall(ctx, stall, time) {
  ctx.fillStyle = 'rgba(40,55,40,0.28)';
  ctx.beginPath(); ctx.ellipse(stall.x, stall.y + 34, 58, 14, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(stall.x - 48, stall.y, 96, 34);
  ctx.fillStyle = '#a87f52';
  ctx.fillRect(stall.x - 48, stall.y, 96, 9);
  // Goods: fruit piles and jars.
  const goods = ['#e4572e', '#ffb347', '#8ac46a', '#c94a63'];
  goods.forEach((c, i) => {
    ctx.fillStyle = c;
    for (const [dx, dy] of [[-36 + i * 24, -6], [-30 + i * 24, -13], [-42 + i * 24, -13]]) {
      ctx.beginPath(); ctx.arc(stall.x + dx, stall.y + dy, 8, 0, 6.29); ctx.fill();
    }
  });
  for (const dx of [-50, 50]) {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(stall.x + dx - 4, stall.y - 62, 8, 66);
  }
  // Striped awning, rippling a little.
  const ripple = Math.sin(time * 2.6 + stall.x) * 2.4;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#fdf6e3' : stall.c;
    ctx.beginPath();
    ctx.moveTo(stall.x - 62 + i * 21, stall.y - 58 + (i % 2) * ripple);
    ctx.lineTo(stall.x - 41 + i * 21, stall.y - 58 + ((i + 1) % 2) * ripple);
    ctx.lineTo(stall.x - 34 + i * 21, stall.y - 30);
    ctx.lineTo(stall.x - 55 + i * 21, stall.y - 30);
    ctx.closePath(); ctx.fill();
  }
}

function drawCastle(ctx, x, y, darkness, time) {
  ctx.fillStyle = 'rgba(40,55,40,0.30)';
  ctx.beginPath(); ctx.ellipse(x, y + 96, 190, 30, 0, 0, 6.29); ctx.fill();
  const stone = '#a8a29a', stoneDark = '#8d877e', roof = '#7a3b4f';
  // Curtain wall with crenellations and a gate.
  ctx.fillStyle = stone;
  ctx.fillRect(x - 168, y + 6, 336, 88);
  ctx.fillStyle = stoneDark;
  for (let dx = -168; dx < 168; dx += 34) ctx.fillRect(x + dx, y - 14, 20, 22);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let row = 0; row < 3; row++) ctx.fillRect(x - 168, y + 30 + row * 24, 336, 3);
  ctx.fillStyle = '#4a3b2e';
  ctx.beginPath();
  ctx.moveTo(x - 36, y + 94); ctx.lineTo(x - 36, y + 34);
  ctx.quadraticCurveTo(x, y + 8, x + 36, y + 34);
  ctx.lineTo(x + 36, y + 94); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2e241a'; ctx.lineWidth = 4;
  for (const dx of [-18, 0, 18]) {
    ctx.beginPath(); ctx.moveTo(x + dx, y + 26); ctx.lineTo(x + dx, y + 94); ctx.stroke();
  }
  // Twin towers and the tall keep.
  for (const [dx, tw, th] of [[-168, 74, 196], [168, 74, 196], [0, 118, 292]]) {
    ctx.fillStyle = stone;
    ctx.fillRect(x + dx - tw / 2, y + 30 - th, tw, th);
    ctx.fillStyle = stoneDark;
    ctx.fillRect(x + dx + tw / 6, y + 30 - th, tw / 3, th);
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(x + dx - tw / 2 - 14, y + 30 - th);
    ctx.lineTo(x + dx, y + 30 - th - 86);
    ctx.lineTo(x + dx + tw / 2 + 14, y + 30 - th);
    ctx.closePath(); ctx.fill();
    // Banner and lit slit windows.
    ctx.fillStyle = '#e2703a';
    const wave = Math.sin(time * 3.4 + dx) * 6;
    ctx.beginPath();
    ctx.moveTo(x + dx, y + 30 - th - 84);
    ctx.quadraticCurveTo(x + dx + 30, y + 30 - th - 78 + wave, x + dx + 52, y + 30 - th - 68 + wave);
    ctx.quadraticCurveTo(x + dx + 28, y + 30 - th - 62, x + dx, y + 30 - th - 58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = darkness > 0.25 ? '#ffcf6e' : '#5a6b74';
    for (let i = 0; i < Math.floor(th / 62); i++) {
      ctx.beginPath();
      ctx.roundRect(x + dx - 7, y + 30 - th + 34 + i * 62, 14, 26, 7);
      ctx.fill();
    }
  }
  drawNamePlate(ctx, x, y - 392, 'Castle Emberwatch', 21);
}

function drawLighthouse(ctx, x, y, darkness, time) {
  ctx.fillStyle = 'rgba(40,55,60,0.30)';
  ctx.beginPath(); ctx.ellipse(x, y + 66, 86, 18, 0, 0, 6.29); ctx.fill();
  // Striped tapering tower on a rocky foot.
  ctx.fillStyle = '#8d979e';
  ctx.beginPath(); ctx.ellipse(x, y + 52, 78, 30, 0, 0, 6.29); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const wTop = 34 - i * 2.6, wBot = 37 - i * 2.6;
    const yTop = y + 44 - (i + 1) * 52, yBot = y + 44 - i * 52;
    ctx.fillStyle = i % 2 ? '#fdf6e3' : '#c94a3d';
    ctx.beginPath();
    ctx.moveTo(x - wBot, yBot); ctx.lineTo(x - wTop, yTop);
    ctx.lineTo(x + wTop, yTop); ctx.lineTo(x + wBot, yBot);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = darkness > 0.25 ? '#ffcf6e' : '#bfe0ea';
  for (const dy of [-60, -150]) ctx.fillRect(x - 8, y + dy, 16, 22);
  // Lamp room and cap.
  ctx.fillStyle = '#3a444c';
  ctx.fillRect(x - 30, y - 244, 60, 14);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x - 20, y - 278, 40, 34);
  ctx.strokeStyle = '#3a444c'; ctx.lineWidth = 4;
  ctx.strokeRect(x - 20, y - 278, 40, 34);
  ctx.beginPath(); ctx.moveTo(x, y - 278); ctx.lineTo(x, y - 244); ctx.stroke();
  ctx.fillStyle = '#c94a3d';
  ctx.beginPath();
  ctx.moveTo(x - 30, y - 278); ctx.lineTo(x, y - 318); ctx.lineTo(x + 30, y - 278);
  ctx.closePath(); ctx.fill();
  // The rotating beam, glorious after dark.
  if (darkness > 0.18) {
    const a = time * 0.55;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const dir of [a, a + Math.PI]) {
      const grad = ctx.createLinearGradient(x, y - 261, x + Math.cos(dir) * 620, y - 261 + Math.sin(dir) * 620);
      grad.addColorStop(0, `rgba(255,233,168,${0.34 * darkness})`);
      grad.addColorStop(1, 'rgba(255,233,168,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y - 261);
      ctx.lineTo(x + Math.cos(dir - 0.09) * 620, y - 261 + Math.sin(dir - 0.09) * 620);
      ctx.lineTo(x + Math.cos(dir + 0.09) * 620, y - 261 + Math.sin(dir + 0.09) * 620);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  drawNamePlate(ctx, x, y - 348, 'Lantern Point Lighthouse', 20);
}

function drawWindmill(ctx, x, y, darkness, time) {
  ctx.fillStyle = 'rgba(40,55,40,0.30)';
  ctx.beginPath(); ctx.ellipse(x, y + 74, 96, 20, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(x - 58, y + 72); ctx.lineTo(x - 34, y - 128);
  ctx.lineTo(x + 34, y - 128); ctx.lineTo(x + 58, y + 72);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 128); ctx.lineTo(x + 34, y - 128);
  ctx.lineTo(x + 58, y + 72); ctx.lineTo(x + 14, y + 72);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8c5a33';
  ctx.beginPath();
  ctx.moveTo(x - 48, y - 124); ctx.lineTo(x, y - 196); ctx.lineTo(x + 48, y - 124);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.roundRect(x - 16, y + 18, 32, 54, 13); ctx.fill();
  ctx.fillStyle = darkness > 0.25 ? '#ffcf6e' : '#bfe0ea';
  ctx.fillRect(x - 11, y - 78, 22, 28);
  ctx.fillRect(x - 11, y - 18, 22, 28);
  // Four lattice sails turning in the peak wind.
  const hubY = y - 148;
  ctx.save();
  ctx.translate(x, hubY);
  ctx.rotate(time * 0.7);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#7a5c3e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -138); ctx.stroke();
    ctx.fillStyle = 'rgba(253,246,227,0.92)';
    ctx.beginPath();
    ctx.moveTo(4, -34); ctx.lineTo(44, -44); ctx.lineTo(44, -132); ctx.lineTo(4, -136);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(122,92,62,0.7)'; ctx.lineWidth = 3;
    for (const t of [0.3, 0.55, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(4, -34 - 102 * t); ctx.lineTo(44, -44 - 88 * t);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.arc(x, hubY, 13, 0, 6.29); ctx.fill();
  drawNamePlate(ctx, x, y - 330, 'Millbrook Windmill', 20);
}

function drawRuins(ctx, x, y, time) {
  ctx.fillStyle = 'rgba(90,70,30,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y + 70, 210, 34, 0, 0, 6.29); ctx.fill();
  const cols = [
    [-150, 150], [-88, 216], [-26, 118], [42, 238], [104, 164], [158, 96],
  ];
  for (const [dx, hgt] of cols) {
    ctx.fillStyle = '#cdbb96';
    ctx.fillRect(x + dx - 17, y + 64 - hgt, 34, hgt);
    ctx.fillStyle = '#b8a37e';
    ctx.fillRect(x + dx + 4, y + 64 - hgt, 13, hgt);
    ctx.fillStyle = '#dcc9a4';
    ctx.fillRect(x + dx - 23, y + 64 - hgt - 14, 46, 16);
    ctx.fillRect(x + dx - 23, y + 50, 46, 16);
    ctx.strokeStyle = 'rgba(122,92,62,0.45)'; ctx.lineWidth = 3;
    for (let yy = y + 64 - hgt + 34; yy < y + 44; yy += 38) {
      ctx.beginPath(); ctx.moveTo(x + dx - 17, yy); ctx.lineTo(x + dx + 17, yy); ctx.stroke();
    }
  }
  // A fallen column and a broken architrave.
  ctx.save();
  ctx.translate(x - 40, y + 96);
  ctx.rotate(0.12);
  ctx.fillStyle = '#cdbb96';
  ctx.beginPath(); ctx.roundRect(-110, -17, 220, 34, 15); ctx.fill();
  ctx.strokeStyle = 'rgba(122,92,62,0.5)'; ctx.lineWidth = 4;
  for (let dx = -80; dx <= 80; dx += 40) {
    ctx.beginPath(); ctx.moveTo(dx, -17); ctx.lineTo(dx, 17); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#dcc9a4';
  ctx.fillRect(x - 112, y - 166, 190, 24);
  // Carved sun disc, faintly humming with ember light at dusk.
  const glow = 0.35 + Math.sin(time * 2.2) * 0.14;
  ctx.fillStyle = `rgba(255,179,71,${glow})`;
  ctx.beginPath(); ctx.arc(x - 17, y - 154, 17, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#a8874f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x - 17, y - 154, 17, 0, 6.29); ctx.stroke();
  drawNamePlate(ctx, x, y - 212, 'Sunken Ruins of Aru', 20);
}

function drawShrine(ctx, state, shrine, index, darkness) {
  const lit = state.shrinesLit[index];
  const { x, y } = shrine;
  // Stone circle plaza.
  ctx.fillStyle = 'rgba(216,201,163,0.9)';
  ctx.beginPath(); ctx.ellipse(x, y + 26, 96, 44, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(122,92,62,0.55)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(x, y + 26, 74, 32, 0, 0, 6.29); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x, y + 26, 48, 20, 0, 0, 6.29); ctx.stroke();
  // Ring of standing stones.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    const sx = x + Math.cos(a) * 84, sy = y + 26 + Math.sin(a) * 38;
    ctx.fillStyle = '#9aa39c';
    ctx.beginPath();
    ctx.moveTo(sx - 11, sy + 12);
    ctx.lineTo(sx - 8, sy - 26 - (i % 3) * 7);
    ctx.lineTo(sx + 8, sy - 30 - (i % 2) * 8);
    ctx.lineTo(sx + 11, sy + 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(sx - 8, sy - 26 - (i % 3) * 7, 6, 34);
  }
  // The lantern tower: stone post, iron cage, flame when lit.
  ctx.fillStyle = 'rgba(40,50,45,0.28)';
  ctx.beginPath(); ctx.ellipse(x + 6, y + 34, 40, 12, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8d979e';
  ctx.beginPath();
  ctx.moveTo(x - 24, y + 30); ctx.lineTo(x - 15, y - 66);
  ctx.lineTo(x + 15, y - 66); ctx.lineTo(x + 24, y + 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a7b2b8';
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 66); ctx.lineTo(x, y - 66);
  ctx.lineTo(x + 4, y + 30); ctx.lineTo(x - 24, y + 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a444c';
  ctx.beginPath(); ctx.roundRect(x - 27, y - 122, 54, 58, 9); ctx.fill();
  if (lit) {
    const flicker = Math.sin(state.time * 8 + index * 2) * 2.4;
    const grad = ctx.createRadialGradient(x, y - 93, 4, x, y - 93, 34);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.45, '#ffd166');
    grad.addColorStop(1, '#e2703a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, y - 122 + flicker);
    ctx.quadraticCurveTo(x + 17, y - 96, x + 11, y - 76);
    ctx.quadraticCurveTo(x, y - 66, x - 11, y - 76);
    ctx.quadraticCurveTo(x - 17, y - 96, x, y - 122 + flicker);
    ctx.fill();
  } else {
    ctx.fillStyle = '#232d33';
    ctx.beginPath(); ctx.roundRect(x - 19, y - 114, 38, 42, 7); ctx.fill();
    ctx.fillStyle = 'rgba(159,216,255,0.75)';
    const pulse = 3 + Math.sin(state.time * 3 + index) * 1.3;
    ctx.beginPath(); ctx.arc(x, y - 93, pulse, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.moveTo(x - 36, y - 120); ctx.lineTo(x, y - 156); ctx.lineTo(x + 36, y - 120);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = lit ? '#ffd166' : '#8d979e';
  ctx.beginPath(); ctx.arc(x, y - 160, 6, 0, 6.29); ctx.fill();
  // Banners either side.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + side * 52, y + 26); ctx.lineTo(x + side * 52, y - 78); ctx.stroke();
    ctx.fillStyle = lit ? '#e2703a' : '#7d8b8c';
    const wave = Math.sin(state.time * 3 + side + index) * 4;
    ctx.beginPath();
    ctx.moveTo(x + side * 52, y - 78);
    ctx.lineTo(x + side * 88, y - 68 + wave);
    ctx.lineTo(x + side * 52, y - 44);
    ctx.closePath(); ctx.fill();
  }
  drawNamePlate(ctx, x, y - 188, `${lit ? '✦ ' : ''}${shrine.name}${lit ? ' — lit' : ''}`, 19);
}

function drawLamp(ctx, lamp, darkness, time) {
  ctx.strokeStyle = '#4a3b2e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y); ctx.lineTo(lamp.x, lamp.y - 58); ctx.stroke();
  ctx.fillStyle = '#3a3230';
  ctx.beginPath(); ctx.roundRect(lamp.x - 11, lamp.y - 82, 22, 26, 5); ctx.fill();
  ctx.fillStyle = darkness > 0.12 ? '#ffd166' : '#e8dcc0';
  ctx.beginPath(); ctx.roundRect(lamp.x - 7, lamp.y - 78, 14, 18, 4); ctx.fill();
  if (darkness > 0.12) {
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 69, 3.6 + Math.sin(time * 7 + lamp.x) * 0.7, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.moveTo(lamp.x - 15, lamp.y - 82); ctx.lineTo(lamp.x, lamp.y - 96); ctx.lineTo(lamp.x + 15, lamp.y - 82);
  ctx.closePath(); ctx.fill();
}

function drawSignpost(ctx, x, y) {
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x - 5, y - 86, 10, 92);
  const boards = [
    ['Castle Emberwatch →', -82, 1], ['Mirror Lake →', -54, 1], ['← Pinewood', -26, -1],
  ];
  ctx.font = '600 16px Georgia, serif';
  for (const [text, dy, dir] of boards) {
    const w = ctx.measureText(text).width + 26;
    ctx.fillStyle = '#a87f52';
    ctx.beginPath();
    if (dir > 0) {
      ctx.moveTo(x - 8, y + dy); ctx.lineTo(x + w, y + dy);
      ctx.lineTo(x + w + 16, y + dy + 12); ctx.lineTo(x + w, y + dy + 24);
      ctx.lineTo(x - 8, y + dy + 24);
    } else {
      ctx.moveTo(x + 8, y + dy); ctx.lineTo(x - w, y + dy);
      ctx.lineTo(x - w - 16, y + dy + 12); ctx.lineTo(x - w, y + dy + 24);
      ctx.lineTo(x + 8, y + dy + 24);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5c3e'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#3a2c20';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + dir * (w / 2 - 4), y + dy + 13);
  }
}

function drawBoat(ctx, state, x, y) {
  const bob = Math.sin(state.time * 1.7) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(state.time * 1.3) * 0.03);
  ctx.fillStyle = 'rgba(30,60,80,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 16, 74, 16, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a5a36';
  ctx.beginPath();
  ctx.moveTo(-72, -6); ctx.quadraticCurveTo(0, 30, 72, -6);
  ctx.lineTo(56, -20); ctx.quadraticCurveTo(0, 2, -56, -20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a87f52';
  ctx.fillRect(-40, -16, 80, 9);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-3, -92, 6, 78);
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.moveTo(4, -90);
  ctx.quadraticCurveTo(46, -58, 6, -24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e2703a';
  ctx.beginPath(); ctx.arc(18, -58, 9, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawRouteDots(ctx, state, view) {
  if (state.mode !== 'play' || state.route.length < 2) return;
  const spacing = 52;
  let carry = (state.time * 66) % spacing;
  ctx.save();
  for (let i = 0; i + 1 < state.route.length; i++) {
    const a = state.route[i], b = state.route[i + 1];
    const segLen = dist(a.x, a.y, b.x, b.y);
    for (let d = spacing - carry; d < segLen; d += spacing) {
      const t = d / segLen;
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      if (x < view.x0 - 40 || x > view.x1 + 40 || y < view.y0 - 40 || y > view.y1 + 40) continue;
      const pulse = 0.78 + Math.sin(state.time * 4 - (i * 7 + d) * 0.02) * 0.22;
      ctx.fillStyle = `rgba(226,112,58,${0.50 * pulse})`;
      ctx.beginPath(); ctx.arc(x, y, 14.5, 0, 6.29); ctx.fill();
      ctx.fillStyle = `rgba(255,209,102,${0.95 * pulse})`;
      ctx.beginPath(); ctx.arc(x, y, 8.6, 0, 6.29); ctx.fill();
      ctx.strokeStyle = `rgba(122,74,18,${0.85 * pulse})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#fff8e1';
      ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 6.29); ctx.fill();
    }
    carry = (carry + segLen) % spacing;
  }
  ctx.restore();
  // Bouncing objective diamond.
  const o = state.objective;
  if (o && o.x > view.x0 && o.x < view.x1 && o.y > view.y0 && o.y < view.y1) {
    const bobY = Math.sin(state.time * 3.6) * 7;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(o.x, o.y - 246 + bobY);
    ctx.lineTo(o.x + 17, o.y - 218 + bobY);
    ctx.lineTo(o.x, o.y - 190 + bobY);
    ctx.lineTo(o.x - 17, o.y - 218 + bobY);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,209,102,0.35)';
    ctx.beginPath(); ctx.ellipse(o.x, o.y + 18, 52 + Math.sin(state.time * 3.6) * 8, 17, 0, 0, 6.29); ctx.fill();
  }
}

function drawPickups(ctx, state, view, darkness) {
  for (const shard of state.shardsOnGround) {
    if (shard.taken || shard.x < view.x0 || shard.x > view.x1 || shard.y < view.y0 || shard.y > view.y1) continue;
    const bob = Math.sin(state.time * 3 + shard.phase) * 4;
    ctx.fillStyle = 'rgba(255,179,71,0.30)';
    ctx.beginPath(); ctx.arc(shard.x, shard.y - 16 + bob, 19, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(shard.x, shard.y - 34 + bob);
    ctx.lineTo(shard.x + 11, shard.y - 15 + bob);
    ctx.lineTo(shard.x, shard.y + 2 + bob);
    ctx.lineTo(shard.x - 11, shard.y - 15 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(shard.x, shard.y - 34 + bob);
    ctx.lineTo(shard.x + 5, shard.y - 15 + bob);
    ctx.lineTo(shard.x, shard.y - 4 + bob);
    ctx.lineTo(shard.x - 5, shard.y - 15 + bob);
    ctx.closePath(); ctx.fill();
  }
  for (const herb of state.herbsOnGround) {
    if (herb.taken || herb.x < view.x0 || herb.x > view.x1 || herb.y < view.y0 || herb.y > view.y1) continue;
    const sway = Math.sin(state.time * 2.4 + herb.phase) * 3;
    ctx.strokeStyle = '#3d7a4d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const dx of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.moveTo(herb.x + dx, herb.y + 8);
      ctx.quadraticCurveTo(herb.x + dx + sway, herb.y - 14, herb.x + dx * 1.5 + sway, herb.y - 28);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(159,216,255,${0.35 + darkness * 0.4})`;
    ctx.beginPath(); ctx.arc(herb.x + sway, herb.y - 30, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#cfeaff';
    for (const [dx, dy] of [[-13, -27], [0, -36], [13, -27], [-6, -20], [7, -21]]) {
      ctx.beginPath(); ctx.arc(herb.x + dx + sway, herb.y + dy, 5.6, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#7fb8e8';
    ctx.beginPath(); ctx.arc(herb.x + sway, herb.y - 27, 3.6, 0, 6.29); ctx.fill();
  }
  for (const drop of state.drops) {
    const bob = Math.sin(state.time * 4 + drop.x) * 4;
    if (drop.kind === 'heart') {
      ctx.fillStyle = '#ff5d73';
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y - 4 + bob);
      ctx.bezierCurveTo(drop.x - 20, drop.y - 24 + bob, drop.x - 9, drop.y - 40 + bob, drop.x, drop.y - 28 + bob);
      ctx.bezierCurveTo(drop.x + 9, drop.y - 40 + bob, drop.x + 20, drop.y - 24 + bob, drop.x, drop.y - 4 + bob);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y - 36 + bob);
      ctx.lineTo(drop.x + 12, drop.y - 16 + bob);
      ctx.lineTo(drop.x, drop.y + 2 + bob);
      ctx.lineTo(drop.x - 12, drop.y - 16 + bob);
      ctx.closePath(); ctx.fill();
    }
  }
}

/** Draw the whole world for the current camera. HUD is hud.js's job. */
export function drawWorld(ctx, state, terrain, w, h) {
  const scale = viewScale(state, w, h);
  const cam = state.camera;
  const viewW = w / scale, viewH = h / scale;
  const view = {
    x0: cam.x - viewW / 2, x1: cam.x + viewW / 2,
    y0: cam.y - viewH / 2, y1: cam.y + viewH / 2,
  };
  const darkness = darknessAt(state.dayT);

  ctx.fillStyle = '#79b657';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cam.x, -cam.y);

  // Terrain slice (clamped to the world; beyond the rim is meadow green).
  const sx = clamp(view.x0, 0, WORLD.width), sy = clamp(view.y0, 0, WORLD.height);
  const ex = clamp(view.x1, 0, WORLD.width), ey = clamp(view.y1, 0, WORLD.height);
  if (ex > sx && ey > sy) {
    ctx.drawImage(terrain,
      sx * TERRAIN_SCALE, sy * TERRAIN_SCALE, (ex - sx) * TERRAIN_SCALE, (ey - sy) * TERRAIN_SCALE,
      sx, sy, ex - sx, ey - sy);
  }

  drawPickups(ctx, state, view, darkness);

  // Everything with a foot on the ground, sorted by depth.
  const drawables = [];
  const add = (y, fn) => drawables.push([y, fn]);
  const visible = (x, y, pad = 190) => x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;

  for (const peak of PEAKS) if (visible(peak.x, peak.y, 420)) add(peak.y - 260, () => drawPeak(ctx, peak));
  const sc = state.scenery;
  for (const t of sc.tufts) {
    if (!visible(t.x, t.y, 40)) continue;
    add(t.y - 1, () => {
      ctx.strokeStyle = t.dry ? '#c9a24a' : '#4d8a3d';
      ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      const sway = Math.sin(state.time * 2 + t.x * 0.05) * 2.4;
      for (const dx of [-7, 0, 7]) {
        ctx.beginPath();
        ctx.moveTo(t.x + dx, t.y);
        ctx.quadraticCurveTo(t.x + dx + sway, t.y - 12 * t.s, t.x + dx * 1.7 + sway, t.y - 20 * t.s);
        ctx.stroke();
      }
    });
  }
  for (const f of sc.flowers) {
    if (!visible(f.x, f.y, 40)) continue;
    add(f.y - 1, () => {
      const colors = ['#ff8fab', '#ffd166', '#fdf6e3', '#c39bd3', '#ff7b54'];
      ctx.fillStyle = colors[Math.floor(f.tone * colors.length) % colors.length];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + f.tone * 3;
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * 5.4 * f.s, f.y - 8 + Math.sin(a) * 5.4 * f.s, 4.2 * f.s, 0, 6.29);
        ctx.fill();
      }
      ctx.fillStyle = '#e2703a';
      ctx.beginPath(); ctx.arc(f.x, f.y - 8, 3.2 * f.s, 0, 6.29); ctx.fill();
    });
  }
  for (const t of sc.trees) if (visible(t.x, t.y)) add(t.y, () => drawTree(ctx, t, state.time));
  for (const r of sc.rocks) if (visible(r.x, r.y)) add(r.y, () => drawRock(ctx, r));
  for (const c of sc.cacti) if (visible(c.x, c.y)) add(c.y, () => drawCactus(ctx, c));
  for (const palm of PALMS) if (visible(palm.x, palm.y)) add(palm.y, () => drawPalm(ctx, palm, state.time));
  for (const lamp of sc.lamps) if (visible(lamp.x, lamp.y)) add(lamp.y, () => drawLamp(ctx, lamp, darkness, state.time));
  for (const house of HOUSES) if (visible(house.x, house.y, 300)) add(house.y + house.h / 2, () => drawHouse(ctx, house, darkness, state.time));
  for (const stall of STALLS) if (visible(stall.x, stall.y)) add(stall.y + 34, () => drawStall(ctx, stall, state.time));
  if (visible(2480, 660, 520)) add(760, () => drawCastle(ctx, 2480, 660, darkness, state.time));
  if (visible(3520, 1180, 520)) add(1250, () => drawLighthouse(ctx, 3520, 1180, darkness, state.time));
  if (visible(2050, 980, 520)) add(1060, () => drawWindmill(ctx, 2050, 980, darkness, state.time));
  if (visible(4250, 1820, 520)) add(1900, () => drawRuins(ctx, 4250, 1820, state.time));
  if (visible(1495, 1595)) add(1601, () => drawSignpost(ctx, 1495, 1595));
  if (visible(2920, 1660)) add(1660, () => drawBoat(ctx, state, 2920, 1660));
  SHRINES.forEach((shrine, i) => {
    if (visible(shrine.x, shrine.y, 320)) add(shrine.y + 34, () => drawShrine(ctx, state, shrine, i, darkness));
  });
  for (const npc of state.npcs) if (visible(npc.x, npc.y)) add(npc.y + 22, () => drawVillager(ctx, state, npc));
  for (const c of state.critters) if (visible(c.x, c.y)) add(c.y + 16, () => drawCritter(ctx, state, c));
  for (const wolf of state.wolves) {
    if (wolf.alive && visible(wolf.x, wolf.y)) add(wolf.y + 22, () => drawWolf(ctx, state, wolf, darkness));
  }
  const p = state.player;
  if (!p.mounted) add(state.horse.y + 36, () => drawHorse(ctx, state, state.horse.x, state.horse.y));
  add(p.y + 40, () => {
    if (p.mounted) {
      drawHorse(ctx, state, p.x, p.y);
      drawPlayer(ctx, state, p.x, p.y, true);
    } else {
      drawPlayer(ctx, state, p.x, p.y, false);
    }
  });

  drawables.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of drawables) fn();

  // The dotted route floats above scenery so it is never lost behind a roof.
  drawRouteDots(ctx, state, view);

  // Particles.
  for (const pt of state.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Birds cross above everything.
  for (const bird of state.birds) if (visible(bird.x, bird.y, 60)) drawBird(ctx, state, bird);

  ctx.restore();

  drawLighting(ctx, state, w, h, scale, view, darkness);
  drawWeather(ctx, state, w, h, darkness);
}

/** Dawn gold, dusk amber, blue night — then every warm light in the vale. */
function drawLighting(ctx, state, w, h, scale, view, darkness) {
  const dayT = state.dayT;
  const dawn = Math.exp(-Math.pow((dayT - 0.27) / 0.045, 2));
  const dusk = Math.exp(-Math.pow((dayT - 0.73) / 0.045, 2));
  if (dawn + dusk > 0.02) {
    ctx.fillStyle = `rgba(255,150,80,${0.20 * Math.max(dawn, dusk)})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (darkness > 0.02) {
    ctx.fillStyle = `rgba(18,28,64,${darkness * 0.52})`;
    ctx.fillRect(0, 0, w, h);
    // Stars fade in overhead (screen-space, parallax-free and calm).
    if (darkness > 0.45) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 110; i++) {
        const sx = ((i * 137.5) % 1 + ((i * 7919) % 997) / 997) * w % w;
        const sy = ((i * 31.7) % 1) * h * 0.7;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.time * 1.7 + i * 2.3));
        ctx.globalAlpha = (darkness - 0.45) * 1.6 * tw;
        ctx.fillRect(sx, sy, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
      // The moon, top right.
      const mx = w - 120, my = 92;
      ctx.fillStyle = `rgba(250,246,220,${darkness})`;
      ctx.beginPath(); ctx.arc(mx, my, 27, 0, 6.29); ctx.fill();
      ctx.fillStyle = `rgba(18,28,64,${darkness * 0.9})`;
      ctx.beginPath(); ctx.arc(mx + 13, my - 7, 23, 0, 6.29); ctx.fill();
    }
  }
  // Warm glows punch through the dark: lamps, shrines, windows, your lantern.
  if (darkness > 0.10) {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);
    ctx.translate(-state.camera.x, -state.camera.y);
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, strength) => {
      if (x < view.x0 - r || x > view.x1 + r || y < view.y0 - r || y > view.y1 + r) return;
      const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, `rgba(255,196,96,${strength * darkness})`);
      grad.addColorStop(1, 'rgba(255,196,96,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
    };
    for (const lamp of state.scenery.lamps) glow(lamp.x, lamp.y - 69, 130, 0.34);
    SHRINES.forEach((s, i) => { if (state.shrinesLit[i]) glow(s.x, s.y - 93, 300, 0.5); });
    for (const house of HOUSES) glow(house.x, house.y, 170, 0.26);
    glow(3520, 1180 - 261, 260, 0.5);
    const p = state.player;
    glow(p.x - p.face * 26, p.y - (p.mounted ? 48 : 0), 210, 0.42);
    // Fireflies over meadow and pinewood.
    for (let i = 0; i < 40; i++) {
      const fx = view.x0 + ((i * 613.7 + Math.sin(state.time * 0.4 + i) * 90) % Math.max(1, view.x1 - view.x0));
      const fy = view.y0 + ((i * 389.3 + Math.cos(state.time * 0.33 + i * 1.7) * 70) % Math.max(1, view.y1 - view.y0));
      const blink = Math.max(0, Math.sin(state.time * 2.2 + i * 2.9));
      ctx.fillStyle = `rgba(255,240,160,${blink * darkness * 0.9})`;
      ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }
  // Gentle vignette to frame the view.
  const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.52, w / 2, h / 2, Math.max(w, h) * 0.78);
  grad.addColorStop(0, 'rgba(20,30,25,0)');
  grad.addColorStop(1, 'rgba(20,30,25,0.30)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

/** Rain streaks (snow on the peak) or drifting fog banks. */
function drawWeather(ctx, state, w, h, darkness) {
  if (state.weather === 'rain') {
    const snowy = state.region === 'snow' || state.region === 'mountain';
    ctx.save();
    if (snowy) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let i = 0; i < 170; i++) {
        const x = ((i * 173.3 + state.time * 46) % (w + 40)) - 20;
        const y = ((i * 271.9 + state.time * 128) % (h + 30)) - 15;
        ctx.beginPath();
        ctx.arc(x + Math.sin(state.time * 2 + i) * 9, y, 2 + (i % 3), 0, 6.29);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = `rgba(190,220,245,${0.55 - darkness * 0.2})`;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 150; i++) {
        const x = ((i * 191.7 + state.time * 330) % (w + 120)) - 60;
        const y = ((i * 307.3 + state.time * 880) % (h + 60)) - 30;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 7, y + 26);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(70,100,130,0.13)';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  } else if (state.weather === 'fog') {
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const x = ((i * 431.7 + state.time * 26) % (w + 700)) - 350;
      const y = (i / 9) * h + Math.sin(state.time * 0.3 + i * 2) * 36;
      const grad = ctx.createRadialGradient(x, y, 10, x, y, 330);
      grad.addColorStop(0, 'rgba(235,242,240,0.34)');
      grad.addColorStop(1, 'rgba(235,242,240,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(x, y, 360, 130, 0, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = 'rgba(225,235,232,0.16)';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

export { LANDMARKS, PALETTE };
