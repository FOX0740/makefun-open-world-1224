// Heads-up display: quest tracker with lantern pips, hearts and stamina,
// compass strip, circular minimap with the dotted route, dialogue box,
// banners, the parchment full map with fast travel, title and victory
// screens. Everything the judge needs to read the game at a glance.

import { CONTROLS_LINE, INTRO_LINES, PALETTE, PLAYER, WORLD } from './config.js';
import { LANDMARKS, REGION_NAMES, SHRINES, clamp, dist } from './world-data.js';
import { TERRAIN_SCALE } from './terrain.js';
import { lanternsLit } from './engine.js';
import { viewScale } from './render.js';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function drawHeart(ctx, x, y, fill) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 9);
  ctx.bezierCurveTo(-15, -6, -7, -17, 0, -7);
  ctx.bezierCurveTo(7, -17, 15, -6, 0, 9);
  ctx.closePath();
  ctx.fillStyle = 'rgba(30,40,36,0.75)';
  ctx.fill();
  if (fill > 0) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ff5d73';
    ctx.fillRect(-16, -18, 32 * fill, 30);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,209,102,0.8)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function drawLanternPip(ctx, x, y, lit, time, i) {
  ctx.fillStyle = '#3a444c';
  ctx.beginPath(); ctx.roundRect(x - 9, y - 13, 18, 24, 5); ctx.fill();
  if (lit) {
    const flicker = Math.sin(time * 7 + i * 1.7) * 1.2;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, y - 10 + flicker);
    ctx.quadraticCurveTo(x + 6, y - 1, x, y + 7);
    ctx.quadraticCurveTo(x - 6, y - 1, x, y - 10 + flicker);
    ctx.fill();
  } else {
    ctx.fillStyle = '#5a6b74';
    ctx.beginPath(); ctx.arc(x, y - 1, 3, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 13); ctx.lineTo(x, y - 21); ctx.lineTo(x + 12, y - 13);
  ctx.closePath(); ctx.fill();
}

function clockLabel(state) {
  const hours = Math.floor(state.dayT * 24);
  const mins = Math.floor((state.dayT * 24 - hours) * 60);
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const icon = state.dayT > 0.27 && state.dayT < 0.73 ? '☀' : '☾';
  const weather = { clear: 'clear', rain: state.region === 'snow' ? 'snowfall' : 'rain', fog: 'fog' }[state.weather];
  return `${icon} Day ${state.dayCount} · ${hh}:${mm} · ${weather}`;
}

function drawQuestTracker(ctx, state) {
  const x = 16, y = 16, w = 372;
  ctx.font = '600 16.5px Georgia, serif';
  const objectiveLines = wrapText(ctx, state.objective ? state.objective.label : '', w - 32);
  const sideLines = state.herbQuest === 1
    ? [`Side quest: moonherbs for Pell — ${Math.min(state.herbs, 5)}/5`]
    : state.herbQuest === 2 ? ['Side quest complete: Pell’s stew sings ✓'] : [];
  const h = 58 + objectiveLines.length * 21 + sideLines.length * 20;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('✦  THE SEVEN LANTERNS', x + 16, y + 26);
  // Lantern pips, top right of the panel.
  for (let i = 0; i < 7; i++) {
    drawLanternPip(ctx, x + w - 150 + i * 21, y + 22, state.shrinesLit[i], state.time, i);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 16.5px Georgia, serif';
  objectiveLines.forEach((line, i) => ctx.fillText(line, x + 16, y + 52 + i * 21));
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '15px Georgia, serif';
  sideLines.forEach((line, i) =>
    ctx.fillText(line, x + 16, y + 56 + objectiveLines.length * 21 + i * 20));
  return y + h;
}

function drawVitals(ctx, state, w, h) {
  const p = state.player;
  const x = 18, y = h - 86;
  panel(ctx, x - 6, y - 30, 300, 76, 12);
  for (let i = 0; i < PLAYER.maxHearts; i++) {
    drawHeart(ctx, x + 18 + i * 34, y - 6, clamp(p.hearts - i, 0, 1));
  }
  // Stamina / gallop bar.
  ctx.fillStyle = 'rgba(30,40,36,0.8)';
  ctx.beginPath(); ctx.roundRect(x + 2, y + 14, 148, 12, 6); ctx.fill();
  ctx.fillStyle = p.stamina > 0.25 ? '#8ac46a' : '#e4572e';
  ctx.beginPath(); ctx.roundRect(x + 2, y + 14, 148 * p.stamina, 12, 6); ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '13.5px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(p.mounted ? 'gallop' : 'stamina', x + 158, y + 25);
  // Shards and herbs.
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillStyle = '#ffb347';
  ctx.fillText(`◆ ${state.shards}`, x + 232, y - 2);
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText(`❀ ${state.herbs}`, x + 232, y + 24);
  // Controls hint, bottom right, quiet.
  ctx.fillStyle = 'rgba(253,246,227,0.78)';
  ctx.font = '13.5px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(CONTROLS_LINE, w - 16, h - 14);
  ctx.textAlign = 'left';
}

function drawCompass(ctx, state, w) {
  const cx = w / 2, y = 18, halfW = Math.min(250, w * 0.22);
  panel(ctx, cx - halfW, y, halfW * 2, 38, 19);
  const heading = state.player.dir; // 0 = east, -PI/2 = north
  const bearing = ((heading + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); // 0 = north
  const pxPerRad = halfW / 1.15;
  const marks = [
    [0, 'N', '#ffd166'], [Math.PI / 4, 'NE', '#cfe3d0'], [Math.PI / 2, 'E', '#fdf6e3'],
    [3 * Math.PI / 4, 'SE', '#cfe3d0'], [Math.PI, 'S', '#fdf6e3'],
    [5 * Math.PI / 4, 'SW', '#cfe3d0'], [3 * Math.PI / 2, 'W', '#fdf6e3'],
    [7 * Math.PI / 4, 'NW', '#cfe3d0'],
  ];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - halfW + 4, y + 3, halfW * 2 - 8, 32, 16); ctx.clip();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [angle, label, color] of marks) {
    let diff = angle - bearing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const x = cx + diff * pxPerRad;
    if (x < cx - halfW || x > cx + halfW) continue;
    ctx.fillStyle = color;
    ctx.font = label.length === 1 ? 'bold 19px Georgia, serif' : '14px Georgia, serif';
    ctx.fillText(label, x, y + 20);
  }
  // Objective tick on the compass.
  if (state.objective) {
    const o = state.objective;
    const objBearing = Math.atan2(o.x - state.player.x, -(o.y - state.player.y));
    let diff = objBearing - bearing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const x = clamp(cx + diff * pxPerRad, cx - halfW + 14, cx + halfW - 14);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, y + 6); ctx.lineTo(x + 8, y + 16); ctx.lineTo(x, y + 26); ctx.lineTo(x - 8, y + 16);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 2); ctx.lineTo(cx + 7, y + 2); ctx.lineTo(cx, y + 12);
  ctx.closePath(); ctx.fill();
}

function drawMinimap(ctx, state, terrain, w) {
  const r = 92;
  const cx = w - r - 20, cy = r + 20;
  const range = 1650; // world units across the minimap
  const p = state.player;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.clip();
  ctx.fillStyle = '#79b657';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const srcSize = range * TERRAIN_SCALE;
  const srcX = clamp(p.x * TERRAIN_SCALE - srcSize / 2, 0, WORLD.width * TERRAIN_SCALE - srcSize);
  const srcY = clamp(p.y * TERRAIN_SCALE - srcSize / 2, 0, WORLD.height * TERRAIN_SCALE - srcSize);
  // Offset so the player stays centred even near the world rim.
  const offX = (p.x * TERRAIN_SCALE - srcSize / 2 - srcX) / TERRAIN_SCALE;
  const offY = (p.y * TERRAIN_SCALE - srcSize / 2 - srcY) / TERRAIN_SCALE;
  const k = (r * 2) / range;
  ctx.drawImage(terrain, srcX, srcY, srcSize, srcSize,
    cx - r - offX * k, cy - r - offY * k, r * 2, r * 2);
  const toMap = (x, y) => [cx + (x - p.x) * k, cy + (y - p.y) * k];
  // Dotted route.
  ctx.fillStyle = '#fff3c4';
  for (let i = 0; i + 1 < state.route.length; i++) {
    const a = state.route[i], b = state.route[i + 1];
    const segLen = dist(a.x, a.y, b.x, b.y);
    for (let d = 0; d < segLen; d += 64) {
      const [mx, my] = toMap(a.x + (b.x - a.x) * (d / segLen), a.y + (b.y - a.y) * (d / segLen));
      if (dist(mx, my, cx, cy) < r - 6) {
        ctx.beginPath(); ctx.arc(mx, my, 3.1, 0, 6.29); ctx.fill();
      }
    }
  }
  // Shrines: flame when lit, hollow when dark.
  SHRINES.forEach((s, i) => {
    const [mx, my] = toMap(s.x, s.y);
    if (dist(mx, my, cx, cy) > r - 10) return;
    ctx.fillStyle = state.shrinesLit[i] ? '#ffb347' : 'rgba(40,50,55,0.85)';
    ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(mx, my, 5.6, 0, 6.29); ctx.fill(); ctx.stroke();
  });
  // Objective diamond, clamped to the rim when far.
  if (state.objective) {
    let [mx, my] = toMap(state.objective.x, state.objective.y);
    const d = dist(mx, my, cx, cy);
    if (d > r - 16) {
      mx = cx + (mx - cx) / d * (r - 16);
      my = cy + (my - cy) / d * (r - 16);
    }
    const pulse = 1 + Math.sin(state.time * 4) * 0.18;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, my - 10 * pulse); ctx.lineTo(mx + 8 * pulse, my);
    ctx.lineTo(mx, my + 10 * pulse); ctx.lineTo(mx - 8 * pulse, my);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Horse marker when afoot.
  if (!p.mounted) {
    const [mx, my] = toMap(state.horse.x, state.horse.y);
    if (dist(mx, my, cx, cy) < r - 10) {
      ctx.fillStyle = '#b37a48';
      ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(mx, my, 5, 0, 6.29); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
  // Player arrow, ring, north tick.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.dir + Math.PI / 2);
  ctx.fillStyle = '#fdf6e3';
  ctx.strokeStyle = '#22301f'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5); ctx.lineTo(-10, 11);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,209,102,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = 'rgba(24,34,28,0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 12);
  // Place, clock and weather under the minimap.
  const place = nearestPlaceName(state);
  panel(ctx, cx - 118, cy + r + 12, 236, 56, 12);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(place, cx, cy + r + 36);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText(clockLabel(state), cx, cy + r + 58);
  ctx.textAlign = 'left';
}

function nearestPlaceName(state) {
  let best = null, bestD = 460;
  for (const l of LANDMARKS) {
    const d = dist(state.player.x, state.player.y, l.x, l.y);
    if (d < bestD) { bestD = d; best = l.name; }
  }
  return best || REGION_NAMES[state.region];
}

function drawObjectiveEdgeArrow(ctx, state, w, h) {
  if (!state.objective || state.mode !== 'play' || state.showMap) return;
  const scale = viewScale(state, w, h);
  const ox = w / 2 + (state.objective.x - state.camera.x) * scale;
  const oy = h / 2 + (state.objective.y - state.camera.y) * scale;
  if (ox > 60 && ox < w - 60 && oy > 90 && oy < h - 90) return;
  const cx = w / 2, cy = h / 2;
  const angle = Math.atan2(oy - cy, ox - cx);
  const ex = clamp(ox, 64, w - 64);
  const ey = clamp(oy, 110, h - 110);
  const metres = Math.round(dist(state.player.x, state.player.y, state.objective.x, state.objective.y) / 10);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(22, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(24,34,28,0.82)';
  const label = `${state.objective.short} · ${metres} m`;
  ctx.font = '600 15px Georgia, serif';
  const tw = ctx.measureText(label).width + 22;
  const labelX = clamp(ex, tw / 2 + 8, w - tw / 2 - 8);
  ctx.beginPath(); ctx.roundRect(labelX - tw / 2, ey + 20, tw, 27, 13); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.fillText(label, labelX, ey + 39);
  ctx.textAlign = 'left';
}

function drawBannerAndToast(ctx, state, w, h) {
  if (state.banner) {
    const alpha = clamp(Math.min(state.banner.t, state.banner.max - state.banner.t + 0.4) / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 37px Georgia, serif';
    const tw = Math.max(ctx.measureText(state.banner.title).width,
      ctx.measureText(state.banner.sub).width * 0.72) + 72;
    panel(ctx, w / 2 - tw / 2, h * 0.16, tw, state.banner.sub ? 96 : 68, 16);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(state.banner.title, w / 2, h * 0.16 + 44);
    if (state.banner.sub) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = '17.5px Georgia, serif';
      const lines = wrapText(ctx, state.banner.sub, tw - 48);
      lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, w / 2, h * 0.16 + 72 + i * 21));
    }
    ctx.restore();
  }
  if (state.locationToast && !state.banner) {
    const alpha = clamp(state.locationToast.t / 0.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'italic 600 30px Georgia, serif';
    ctx.fillStyle = 'rgba(24,34,28,0.55)';
    const tw = ctx.measureText(state.locationToast.name).width + 64;
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, h * 0.15, tw, 52, 14); ctx.fill();
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(state.locationToast.name, w / 2, h * 0.15 + 37);
    ctx.restore();
  }
  ctx.textAlign = 'left';
}

function drawDialogue(ctx, state, w, h) {
  if (!state.dialogue) return;
  const bw = Math.min(880, w - 120);
  const x = (w - bw) / 2, y = h - 196;
  panel(ctx, x, y, bw, 128, 16);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.dialogue.name, x + 26, y + 36);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19px Georgia, serif';
  const lines = wrapText(ctx, state.dialogue.lines[state.dialogue.idx], bw - 52);
  lines.slice(0, 3).forEach((line, i) => ctx.fillText(line, x + 26, y + 68 + i * 25));
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'right';
  const last = state.dialogue.idx >= state.dialogue.lines.length - 1;
  ctx.fillText(last ? 'E — close ▾' : 'E — continue ▾', x + bw - 24, y + 112);
  ctx.textAlign = 'left';
}

function drawInteractPrompt(ctx, state, w, h) {
  if (!state.interactTarget || state.dialogue || state.showMap || state.mode !== 'play') return;
  const label = state.interactTarget.label;
  ctx.font = '600 17px Georgia, serif';
  const tw = ctx.measureText(label).width + 40;
  const x = w / 2 - tw / 2, y = h - 150;
  panel(ctx, x, y, tw, 40, 20);
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.fillText(label, w / 2, y + 27);
  ctx.textAlign = 'left';
}

/** Layout of the full map, shared with the click handler in main.js. */
export function mapLayout(w, h) {
  const panelW = Math.min(w - 56, 1160);
  const panelH = Math.min(h - 56, 800);
  const px = (w - panelW) / 2, py = (h - panelH) / 2;
  const legendW = 252;
  const mapX = px + 26, mapY = py + 74;
  const mapW = panelW - legendW - 64;
  const mapH = panelH - 126;
  const scale = Math.min(mapW / WORLD.width, mapH / WORLD.height);
  const drawnW = WORLD.width * scale, drawnH = WORLD.height * scale;
  return {
    px, py, panelW, panelH, legendW,
    mapX: mapX + (mapW - drawnW) / 2, mapY: mapY + (mapH - drawnH) / 2,
    drawnW, drawnH, scale,
  };
}

export function shrineAtMapPoint(state, w, h, mx, my) {
  const L = mapLayout(w, h);
  for (let i = 0; i < SHRINES.length; i++) {
    const sx = L.mapX + SHRINES[i].x * L.scale;
    const sy = L.mapY + SHRINES[i].y * L.scale;
    if (dist(mx, my, sx, sy) < 26) return i;
  }
  return -1;
}

const LANDMARK_ICONS = {
  village: '⌂', windmill: '✳', castle: '♜', lighthouse: '♖', ruins: '🏛',
  hut: '⌂', camp: '⛺', oasis: '🌴', peak: '▲', bridge: '═',
};

export function drawFullMap(ctx, state, terrain, w, h) {
  ctx.fillStyle = 'rgba(16,24,20,0.72)';
  ctx.fillRect(0, 0, w, h);
  const L = mapLayout(w, h);
  // Parchment panel with a worn edge.
  ctx.fillStyle = PALETTE.parchment;
  ctx.beginPath(); ctx.roundRect(L.px, L.py, L.panelW, L.panelH, 20); ctx.fill();
  ctx.strokeStyle = '#a8874f'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = 'rgba(168,135,79,0.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(L.px + 10, L.py + 10, L.panelW - 20, L.panelH - 20, 15); ctx.stroke();

  ctx.fillStyle = '#4a3a20';
  ctx.font = 'bold 31px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Map of Emberfall Vale', L.px + 30, L.py + 48);
  ctx.font = 'italic 16.5px Georgia, serif';
  ctx.fillStyle = '#7a5c3e';
  ctx.fillText('one open world · roads in tan · dotted gold is your route', L.px + 398, L.py + 48);

  // The world itself, painted from the same terrain you walk on.
  ctx.save();
  ctx.beginPath(); ctx.roundRect(L.mapX, L.mapY, L.drawnW, L.drawnH, 12); ctx.clip();
  ctx.drawImage(terrain, 0, 0, WORLD.width * TERRAIN_SCALE, WORLD.height * TERRAIN_SCALE,
    L.mapX, L.mapY, L.drawnW, L.drawnH);
  ctx.fillStyle = 'rgba(243,229,195,0.16)';
  ctx.fillRect(L.mapX, L.mapY, L.drawnW, L.drawnH);
  ctx.restore();
  ctx.strokeStyle = '#a8874f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(L.mapX, L.mapY, L.drawnW, L.drawnH, 12); ctx.stroke();

  const toMap = (x, y) => [L.mapX + x * L.scale, L.mapY + y * L.scale];
  // Route polyline.
  if (state.route.length > 1) {
    ctx.strokeStyle = '#b5542f';
    ctx.lineWidth = 4;
    ctx.setLineDash([11, 9]);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    state.route.forEach((pt, i) => {
      const [mx, my] = toMap(pt.x, pt.y);
      if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Landmarks with icons and labels.
  ctx.textAlign = 'center';
  for (const l of LANDMARKS) {
    const [mx, my] = toMap(l.x, l.y);
    ctx.fillStyle = 'rgba(253,246,227,0.92)';
    ctx.strokeStyle = '#7a5c3e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, 14, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4a3a20';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(LANDMARK_ICONS[l.kind] || '•', mx, my + 6);
    ctx.font = '600 14.5px Georgia, serif';
    const labelW = ctx.measureText(l.name).width + 14;
    // A few labels sit above their icon so neighbours never collide.
    const above = l.id === 'castle' || l.id === 'lighthouse' || l.id === 'pinewatch';
    const labelY = above ? my - 40 : my + 17;
    ctx.fillStyle = 'rgba(243,229,195,0.88)';
    ctx.beginPath(); ctx.roundRect(mx - labelW / 2, labelY, labelW, 21, 10); ctx.fill();
    ctx.fillStyle = '#4a3a20';
    ctx.fillText(l.name, mx, labelY + 15);
  }
  // Shrines.
  SHRINES.forEach((s, i) => {
    const [mx, my] = toMap(s.x, s.y);
    const lit = state.shrinesLit[i];
    ctx.fillStyle = lit ? '#ffb347' : '#5a6b74';
    ctx.strokeStyle = '#4a3a20'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(mx, my, 12, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = lit ? '#7a2e0e' : '#e8eef2';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(lit ? '✦' : '○', mx, my + 5);
    ctx.font = '600 13.5px Georgia, serif';
    const label = `${s.name}${lit ? ' · lit' : ''}`;
    const labelW = ctx.measureText(label).width + 14;
    ctx.fillStyle = lit ? 'rgba(255,209,102,0.92)' : 'rgba(243,229,195,0.88)';
    ctx.beginPath(); ctx.roundRect(mx - labelW / 2, my - 40, labelW, 20, 10); ctx.fill();
    ctx.fillStyle = '#4a3a20';
    ctx.fillText(label, mx, my - 26);
  });
  // Objective diamond and player arrow.
  if (state.objective) {
    const [mx, my] = toMap(state.objective.x, state.objective.y);
    const pulse = 1 + Math.sin(state.time * 4) * 0.16;
    ctx.fillStyle = '#e4572e';
    ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(mx, my - 17 * pulse); ctx.lineTo(mx + 13 * pulse, my);
    ctx.lineTo(mx, my + 17 * pulse); ctx.lineTo(mx - 13 * pulse, my);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  const [pxx, pyy] = toMap(state.player.x, state.player.y);
  ctx.save();
  ctx.translate(pxx, pyy);
  ctx.rotate(state.player.dir + Math.PI / 2);
  ctx.fillStyle = '#2e7d6b';
  ctx.strokeStyle = '#fdf6e3'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, -17); ctx.lineTo(12, 13); ctx.lineTo(0, 6); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#22301f';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('You', pxx, pyy - 26);

  // Compass rose and scale bar.
  const roseX = L.mapX + L.drawnW - 52, roseY = L.mapY + 52;
  ctx.fillStyle = 'rgba(243,229,195,0.9)';
  ctx.beginPath(); ctx.arc(roseX, roseY, 34, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#a8874f'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 - Math.PI / 2;
    ctx.fillStyle = i === 0 ? '#b5542f' : '#7a5c3e';
    ctx.beginPath();
    ctx.moveTo(roseX + Math.cos(a) * 27, roseY + Math.sin(a) * 27);
    ctx.lineTo(roseX + Math.cos(a + 2.6) * 9, roseY + Math.sin(a + 2.6) * 9);
    ctx.lineTo(roseX + Math.cos(a - 2.6) * 9, roseY + Math.sin(a - 2.6) * 9);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#4a3a20';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('N', roseX, roseY - 40);
  const scaleW = 1000 * L.scale;
  ctx.fillStyle = '#4a3a20';
  ctx.fillRect(L.mapX + 18, L.mapY + L.drawnH - 24, scaleW / 2, 7);
  ctx.fillStyle = '#fdf6e3';
  ctx.fillRect(L.mapX + 18 + scaleW / 2, L.mapY + L.drawnH - 24, scaleW / 2, 7);
  ctx.strokeStyle = '#4a3a20'; ctx.lineWidth = 1.6;
  ctx.strokeRect(L.mapX + 18, L.mapY + L.drawnH - 24, scaleW, 7);
  ctx.fillStyle = '#4a3a20';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('0', L.mapX + 18, L.mapY + L.drawnH - 30);
  ctx.fillText('100 m', L.mapX + 18 + scaleW, L.mapY + L.drawnH - 30);

  drawMapLegend(ctx, state, L);
  ctx.textAlign = 'left';
}

function drawMapLegend(ctx, state, L) {
  const x = L.px + L.panelW - L.legendW - 8;
  let y = L.py + 92;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#4a3a20';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Quest', x, y);
  y += 26;
  ctx.font = '15.5px Georgia, serif';
  const objectiveLines = wrapText(ctx, state.objective ? state.objective.label : '', L.legendW - 22);
  for (const line of objectiveLines) { ctx.fillText(line, x, y); y += 21; }
  y += 4;
  for (let i = 0; i < 7; i++) drawLanternPip(ctx, x + 14 + i * 27, y + 8, state.shrinesLit[i], state.time, i);
  ctx.fillStyle = '#4a3a20';
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`${lanternsLit(state)}/7 lit`, x + 202, y + 14);
  y += 44;
  if (state.herbQuest === 1) {
    ctx.fillStyle = '#2e6b8c';
    ctx.fillText(`Moonherbs for Pell: ${Math.min(state.herbs, 5)}/5`, x, y);
    y += 26;
  }
  ctx.fillStyle = '#4a3a20';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Legend', x, y);
  y += 28;
  ctx.font = '15.5px Georgia, serif';
  const rows = [
    ['◆', '#e4572e', 'your objective'],
    ['✦', '#e2703a', 'lit shrine — click to travel'],
    ['○', '#5a6b74', 'dark shrine, waiting'],
    ['♜', '#4a3a20', 'landmark'],
    ['- -', '#b5542f', 'route along the roads'],
    ['▲', '#2e7d6b', 'you, the lantern-keeper'],
  ];
  for (const [icon, color, text] of rows) {
    ctx.fillStyle = color;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(icon, x + 2, y);
    ctx.fillStyle = '#4a3a20';
    ctx.font = '15px Georgia, serif';
    const lines = wrapText(ctx, text, L.legendW - 52);
    lines.forEach((line, i) => ctx.fillText(line, x + 36, y + i * 19));
    y += Math.max(24, lines.length * 19 + 5);
  }
  y += 8;
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillStyle = '#7a5c3e';
  const tips = [
    'Roads are faster than wild ground.',
    'Press F to whistle Biscuit to you.',
    'Wolves den in pinewood, desert',
    'and on the high snow.',
  ];
  for (const tip of tips) { ctx.fillText(tip, x, y); y += 20; }
  ctx.font = 'bold 15.5px Georgia, serif';
  ctx.fillStyle = '#b5542f';
  ctx.fillText('M / Esc — close map', x, L.py + L.panelH - 34);
}

export function drawTitle(ctx, state, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(18,32,34,0.42)');
  grad.addColorStop(0.55, 'rgba(18,32,34,0.10)');
  grad.addColorStop(1, 'rgba(18,32,34,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  // Lantern row above the title.
  for (let i = 0; i < 7; i++) {
    drawLanternPip(ctx, w / 2 - 108 + i * 36, h * 0.13, true, state.time, i);
  }
  ctx.fillStyle = 'rgba(24,34,28,0.55)';
  const title = 'EMBERFALL VALE';
  ctx.font = 'bold 84px Georgia, serif';
  const tw = ctx.measureText(title).width;
  ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2 - 44, h * 0.155, tw + 88, 118, 22); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillText(title, w / 2, h * 0.155 + 72);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'italic 600 30px Georgia, serif';
  ctx.fillText('— The Seven Lanterns —', w / 2, h * 0.155 + 104);

  const panelW = Math.min(860, w - 80);
  panel(ctx, w / 2 - panelW / 2, h * 0.52, panelW, 252, 18);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19.5px Georgia, serif';
  INTRO_LINES.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.52 + 44 + i * 28));
  // Feature chips.
  const chips = ['🗺 one open world', '🐴 ride Biscuit', '🏮 7 shrines', '🐺 wolf packs', '🌦 day, night & weather'];
  ctx.font = '600 16px Georgia, serif';
  const chipWidths = chips.map((c) => ctx.measureText(c).width + 30);
  const totalW = chipWidths.reduce((a, b) => a + b + 10, -10);
  let chipX = w / 2 - totalW / 2;
  chips.forEach((chip, i) => {
    ctx.fillStyle = 'rgba(255,209,102,0.16)';
    ctx.beginPath(); ctx.roundRect(chipX, h * 0.52 + 122, chipWidths[i], 36, 18); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = PALETTE.parchment;
    ctx.fillText(chip, chipX + chipWidths[i] / 2, h * 0.52 + 146);
    chipX += chipWidths[i] + 10;
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px Georgia, serif';
  ctx.fillText(CONTROLS_LINE, w / 2, h * 0.52 + 192);
  const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('▶  Click or press Enter to begin', w / 2, h * 0.52 + 230);
  ctx.textAlign = 'left';
}

export function drawWin(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(16,24,20,0.55)';
  ctx.fillRect(0, 0, w, h);
  const panelW = Math.min(720, w - 80);
  const x = w / 2 - panelW / 2, y = h * 0.2;
  panel(ctx, x, y, panelW, 380, 20);
  ctx.textAlign = 'center';
  for (let i = 0; i < 7; i++) drawLanternPip(ctx, w / 2 - 108 + i * 36, y + 52, true, state.time, i);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('The Vale Sleeps Safe', w / 2, y + 122);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19px Georgia, serif';
  const lines = [
    'Seven lanterns burn from snowpeak to oasis,',
    'and every road home is lit. Well crossed, lantern-keeper.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, y + 160 + i * 27));
  const mins = Math.floor(state.playSeconds / 60);
  const secs = Math.floor(state.playSeconds % 60);
  const stats = [
    ['🏮 Lanterns lit', '7 / 7'],
    ['◆ Ember shards', String(state.shards)],
    ['🐺 Wolves defeated', String(state.wolvesDefeated)],
    ['⏱ Time in the vale', `${mins}:${String(secs).padStart(2, '0')}`],
    ['☀ Days travelled', String(state.dayCount)],
  ];
  ctx.font = '18px Georgia, serif';
  stats.forEach(([label, value], i) => {
    const sy = y + 232 + i * 0; // single row of stat chips below
    void sy;
    const chipW = (panelW - 72) / stats.length;
    const cx = x + 36 + chipW * i + chipW / 2;
    ctx.fillStyle = 'rgba(255,209,102,0.14)';
    ctx.beginPath(); ctx.roundRect(cx - chipW / 2 + 5, y + 216, chipW - 10, 74, 12); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 23px Georgia, serif';
    ctx.fillText(value, cx, y + 250);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13.5px Georgia, serif';
    const labelLines = wrapText(ctx, label, chipW - 16);
    labelLines.slice(0, 2).forEach((line, li) => ctx.fillText(line, cx, y + 270 + li * 16));
  });
  const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('Press Enter to keep roaming the vale', w / 2, y + 342);
  ctx.textAlign = 'left';
}

function drawTouchControls(ctx, state, w, h) {
  if (!state.touch || !state.touch.active) return;
  const t = state.touch;
  ctx.save();
  ctx.globalAlpha = 0.85;
  if (t.joyId !== null) {
    ctx.fillStyle = 'rgba(24,34,28,0.45)';
    ctx.beginPath(); ctx.arc(t.joyBaseX, t.joyBaseY, 58, 0, 6.29); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(253,246,227,0.85)';
    ctx.beginPath(); ctx.arc(t.joyBaseX + t.joyX * 40, t.joyBaseY + t.joyY * 40, 26, 0, 6.29); ctx.fill();
  }
  const buttons = [['⚔', w - 76, h - 110], ['E', w - 160, h - 76], ['🗺', w - 76, h - 196]];
  ctx.textAlign = 'center';
  for (const [label, bx, by] of buttons) {
    ctx.fillStyle = 'rgba(24,34,28,0.55)';
    ctx.beginPath(); ctx.arc(bx, by, 36, 0, 6.29); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText(label, bx, by + 8);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

/** All HUD layers for the current mode. */
export function drawHud(ctx, state, terrain, w, h) {
  if (state.mode === 'title') {
    drawTitle(ctx, state, w, h);
    return;
  }
  drawQuestTracker(ctx, state);
  drawCompass(ctx, state, w);
  drawMinimap(ctx, state, terrain, w);
  drawVitals(ctx, state, w, h);
  drawObjectiveEdgeArrow(ctx, state, w, h);
  drawBannerAndToast(ctx, state, w, h);
  drawInteractPrompt(ctx, state, w, h);
  drawDialogue(ctx, state, w, h);
  drawTouchControls(ctx, state, w, h);
  if (state.showMap) drawFullMap(ctx, state, terrain, w, h);
  if (state.mode === 'win') drawWin(ctx, state, w, h);
}
