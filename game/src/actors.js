// Actor drawing: the lantern-keeper, Biscuit the horse, villagers, wolves,
// deer, rabbits and birds. All vector-drawn on canvas — no image assets —
// with walk cycles, a fluttering scarf, a sword swing arc and night-glow eyes.

import { PALETTE } from './config.js';

function shadow(ctx, x, y, rx, ry = rx * 0.32) {
  ctx.fillStyle = 'rgba(30,45,35,0.30)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}

function leg(ctx, x, y, len, swing, color, width = 7) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.sin(swing) * len * 0.55, y + len);
  ctx.stroke();
}

/** The player: teal cloak, ember scarf, sword, and a hand lantern. */
export function drawPlayer(ctx, state, x, y, riding) {
  const p = state.player;
  const bob = p.moving && !riding ? Math.abs(Math.sin(p.walkPhase)) * 4 : Math.sin(state.time * 2.2) * 1.4;
  const baseY = y - (riding ? 52 : 0) - bob;
  if (!riding) shadow(ctx, x, y + 24, 24);
  if (p.hurtT > 0.55 && Math.floor(state.time * 18) % 2 === 0) ctx.globalAlpha = 0.45;

  if (!riding) {
    const swing = p.moving ? Math.sin(p.walkPhase) * 0.9 : 0;
    leg(ctx, x - 8, baseY + 16, 22, swing, '#4a3b2e', 8);
    leg(ctx, x + 8, baseY + 16, 22, -swing, '#4a3b2e', 8);
    ctx.fillStyle = '#3a2c20';
    ctx.beginPath(); ctx.ellipse(x - 8 + Math.sin(swing) * 12, baseY + 40, 8, 5, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 8 - Math.sin(swing) * 12, baseY + 40, 8, 5, 0, 0, 6.29); ctx.fill();
  } else {
    leg(ctx, x - 26, baseY + 26, 26, 0.5, '#4a3b2e', 9);
    leg(ctx, x + 26, baseY + 26, 26, -0.5, '#4a3b2e', 9);
  }

  // Cloak body, wider at the hem, with a gold clasp.
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(x - 13, baseY - 26);
  ctx.quadraticCurveTo(x - 24, baseY + 8, x - 20, baseY + 26);
  ctx.quadraticCurveTo(x, baseY + 33, x + 20, baseY + 26);
  ctx.quadraticCurveTo(x + 24, baseY + 8, x + 13, baseY - 26);
  ctx.quadraticCurveTo(x, baseY - 34, x - 13, baseY - 26);
  ctx.fill();
  ctx.fillStyle = PALETTE.cloakDark;
  ctx.beginPath();
  ctx.moveTo(x, baseY - 30);
  ctx.quadraticCurveTo(x + 22, baseY, x + 20, baseY + 26);
  ctx.quadraticCurveTo(x + 8, baseY + 30, x, baseY + 28);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(x, baseY - 20, 5, 0, 6.29); ctx.fill();
  // Belt and pouch.
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(x - 16, baseY + 6, 32, 7);
  ctx.fillStyle = '#8c5a33';
  ctx.beginPath(); ctx.roundRect(x + 10, baseY + 10, 13, 15, 4); ctx.fill();

  // Head with hood and hair.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(x, baseY - 42, 15, 0, 6.29); ctx.fill();
  ctx.fillStyle = PALETTE.cloakDark;
  ctx.beginPath(); ctx.arc(x, baseY - 46, 17, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 17, baseY - 46);
  ctx.quadraticCurveTo(x - 20, baseY - 24, x - 12, baseY - 22);
  ctx.quadraticCurveTo(x - 14, baseY - 38, x - 10, baseY - 50);
  ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.arc(x, baseY - 50, 13, Math.PI, Math.PI * 2); ctx.fill();
  // Eyes look toward travel.
  const lookX = Math.cos(p.dir) * 4, lookY = Math.sin(p.dir) * 2.4;
  ctx.fillStyle = '#22301f';
  ctx.beginPath(); ctx.arc(x - 5 + lookX, baseY - 41 + lookY, 2.1, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 5 + lookX, baseY - 41 + lookY, 2.1, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(232,120,90,0.55)';
  ctx.beginPath(); ctx.arc(x - 10, baseY - 35, 4, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 10, baseY - 35, 4, 0, 6.29); ctx.fill();

  // Ember scarf, fluttering behind against the direction of travel.
  const flutter = Math.sin(state.time * 7) * 5;
  const backX = -Math.cos(p.dir) * (p.moving ? 30 : 16);
  const backY = -Math.sin(p.dir) * (p.moving ? 12 : 4);
  ctx.fillStyle = PALETTE.scarf;
  ctx.beginPath();
  ctx.moveTo(x - 11, baseY - 30);
  ctx.quadraticCurveTo(x + backX * 0.6, baseY - 26 + backY + flutter * 0.4, x + backX, baseY - 18 + backY + flutter);
  ctx.quadraticCurveTo(x + backX * 0.55, baseY - 14 + backY, x + 11, baseY - 28);
  ctx.quadraticCurveTo(x, baseY - 22, x - 11, baseY - 30);
  ctx.fill();
  ctx.fillStyle = '#c94a24';
  ctx.beginPath(); ctx.ellipse(x, baseY - 29, 13, 6, 0, 0, 6.29); ctx.fill();

  // Sword arm: idle at the side, a bright arc while swinging.
  const swinging = p.swingT > 0;
  const swingProgress = swinging ? 1 - p.swingT / 0.32 : 0;
  const swordAngle = swinging
    ? p.swingDir - 1.15 + swingProgress * 2.3
    : p.dir + 0.85;
  if (swinging) {
    ctx.save();
    ctx.globalAlpha = 0.34 * (1 - swingProgress * 0.5);
    ctx.fillStyle = '#cfeaff';
    ctx.beginPath();
    ctx.moveTo(x, baseY - 8);
    ctx.arc(x, baseY - 8, 96, p.swingDir - 1.15, swordAngle);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  const handX = x + Math.cos(swordAngle) * 26;
  const handY = baseY - 8 + Math.sin(swordAngle) * 20;
  ctx.strokeStyle = PALETTE.cloakDark;
  ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + p.face * 12, baseY - 16); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.strokeStyle = '#dfe9ee';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(handX + Math.cos(swordAngle) * 44, handY + Math.sin(swordAngle) * 44);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(handX - Math.sin(swordAngle) * 9, handY + Math.cos(swordAngle) * 9);
  ctx.lineTo(handX + Math.sin(swordAngle) * 9, handY - Math.cos(swordAngle) * 9);
  ctx.stroke();

  // Hand lantern on the other side; its glow is drawn in the lighting pass.
  const lx = x - p.face * 26, ly = baseY + 4 + Math.sin(state.time * 3.1) * 2;
  ctx.strokeStyle = PALETTE.cloakDark;
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x - p.face * 12, baseY - 14); ctx.lineTo(lx, ly - 12); ctx.stroke();
  ctx.fillStyle = '#4a3b2e';
  ctx.beginPath(); ctx.roundRect(lx - 8, ly - 12, 16, 22, 4); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.roundRect(lx - 5, ly - 8, 10, 14, 3); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(lx, ly - 1, 3.4 + Math.sin(state.time * 9) * 0.7, 0, 6.29); ctx.fill();
  ctx.globalAlpha = 1;
}

/** Biscuit the horse: chestnut, cream mane, patterned saddle blanket. */
export function drawHorse(ctx, state, x, y) {
  const horse = state.horse;
  const face = Math.cos(horse.dir) >= 0 ? 1 : -1;
  const gallop = horse.moving ? Math.sin(horse.walkPhase) : 0;
  const bob = horse.moving ? Math.abs(Math.sin(horse.walkPhase)) * 5 : Math.sin(state.time * 1.6) * 1.2;
  shadow(ctx, x, y + 34, 52, 15);
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(face, 1);
  // Tail.
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-52, -34);
  ctx.quadraticCurveTo(-74, -12 + gallop * 6, -66, 22 + Math.sin(state.time * 2.4) * 5);
  ctx.stroke();
  // Legs.
  const legSwing = horse.moving ? 0.95 : 0.06;
  leg(ctx, -38, 6, 34, Math.sin(horse.walkPhase) * legSwing, '#8a5a36', 11);
  leg(ctx, -24, 8, 34, Math.sin(horse.walkPhase + 0.6) * legSwing, '#7a4e2e', 11);
  leg(ctx, 34, 8, 34, Math.sin(horse.walkPhase + Math.PI) * legSwing, '#7a4e2e', 11);
  leg(ctx, 46, 6, 34, Math.sin(horse.walkPhase + Math.PI + 0.6) * legSwing, '#8a5a36', 11);
  // Body.
  ctx.fillStyle = '#a06a3e';
  ctx.beginPath(); ctx.ellipse(0, -22, 58, 30, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#b37a48';
  ctx.beginPath(); ctx.ellipse(-4, -30, 50, 22, 0, 0, 6.29); ctx.fill();
  // Neck and head, lowered a little at a gallop.
  const headDip = horse.moving ? 8 : Math.sin(state.time * 0.9) * 3;
  ctx.fillStyle = '#a06a3e';
  ctx.beginPath();
  ctx.moveTo(34, -44);
  ctx.quadraticCurveTo(62, -66 + headDip, 80, -52 + headDip);
  ctx.quadraticCurveTo(96, -40 + headDip, 92, -28 + headDip);
  ctx.quadraticCurveTo(76, -22 + headDip, 60, -30 + headDip);
  ctx.quadraticCurveTo(46, -18, 38, -14);
  ctx.closePath(); ctx.fill();
  // Muzzle, nostril, eye, ears.
  ctx.fillStyle = '#c08d5a';
  ctx.beginPath(); ctx.ellipse(88, -32 + headDip, 13, 10, 0.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.arc(93, -30 + headDip, 2.6, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(68, -48 + headDip, 3.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a5a36';
  ctx.beginPath(); ctx.moveTo(52, -62 + headDip); ctx.lineTo(58, -80 + headDip); ctx.lineTo(66, -62 + headDip); ctx.fill();
  ctx.beginPath(); ctx.moveTo(64, -64 + headDip); ctx.lineTo(72, -80 + headDip); ctx.lineTo(78, -60 + headDip); ctx.fill();
  // Cream mane along the neck.
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(30, -50);
  ctx.quadraticCurveTo(48, -78 + headDip, 66, -70 + headDip);
  ctx.quadraticCurveTo(52, -58 + headDip, 48, -40);
  ctx.quadraticCurveTo(38, -30, 30, -34);
  ctx.closePath(); ctx.fill();
  // Saddle blanket with a diamond pattern, leather saddle, bridle.
  ctx.fillStyle = '#b5542f';
  ctx.beginPath(); ctx.roundRect(-30, -46, 58, 40, 8); ctx.fill();
  ctx.fillStyle = '#ffd166';
  for (const dx of [-16, 0, 16]) {
    ctx.beginPath();
    ctx.moveTo(dx, -38); ctx.lineTo(dx + 8, -26); ctx.lineTo(dx, -14); ctx.lineTo(dx - 8, -26);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.ellipse(0, -48, 26, 11, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(62, -56 + headDip); ctx.lineTo(88, -36 + headDip); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28, -44); ctx.quadraticCurveTo(52, -34 + headDip, 84, -34 + headDip); ctx.stroke();
  ctx.restore();
}

/** A villager in a coloured robe and hat, with a name plate. */
export function drawVillager(ctx, state, npc) {
  const bob = npc.moving ? Math.abs(Math.sin(npc.walkPhase)) * 3.4 : Math.sin(state.time * 2 + npc.x) * 1.1;
  shadow(ctx, npc.x, npc.y + 22, 21);
  if (npc.moving) {
    const swing = Math.sin(npc.walkPhase) * 0.8;
    leg(ctx, npc.x - 7, npc.y + 8, 18, swing, '#4a3b2e', 7);
    leg(ctx, npc.x + 7, npc.y + 8, 18, -swing, '#4a3b2e', 7);
  }
  ctx.fillStyle = npc.color;
  ctx.beginPath();
  ctx.moveTo(npc.x - 12, npc.y - 30 - bob);
  ctx.quadraticCurveTo(npc.x - 21, npc.y + 2, npc.x - 18, npc.y + 20);
  ctx.quadraticCurveTo(npc.x, npc.y + 26, npc.x + 18, npc.y + 20);
  ctx.quadraticCurveTo(npc.x + 21, npc.y + 2, npc.x + 12, npc.y - 30 - bob);
  ctx.quadraticCurveTo(npc.x, npc.y - 37 - bob, npc.x - 12, npc.y - 30 - bob);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(npc.x - 3, npc.y - 30 - bob, 6, 48);
  // Arms, one holding a tool or basket by role.
  ctx.strokeStyle = npc.color;
  ctx.lineWidth = 8; ctx.lineCap = 'round';
  const armSwing = npc.moving ? Math.sin(npc.walkPhase) * 8 : 0;
  ctx.beginPath(); ctx.moveTo(npc.x - 13, npc.y - 20 - bob); ctx.lineTo(npc.x - 20, npc.y + 2 + armSwing); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(npc.x + 13, npc.y - 20 - bob); ctx.lineTo(npc.x + 20, npc.y + 2 - armSwing); ctx.stroke();
  if (npc.id === 'pell') {
    ctx.strokeStyle = '#7a5c3e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(npc.x + 20, npc.y + 2); ctx.lineTo(npc.x + 52, npc.y - 38); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,248,255,0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(npc.x + 52, npc.y - 38); ctx.lineTo(npc.x + 54, npc.y + 6); ctx.stroke();
  } else if (npc.id === 'wren') {
    ctx.fillStyle = '#c98a2d';
    ctx.beginPath(); ctx.roundRect(npc.x - 34, npc.y - 4, 24, 17, 4); ctx.fill();
    ctx.fillStyle = '#e8c078';
    for (const dx of [-28, -20, -13]) { ctx.beginPath(); ctx.ellipse(npc.x + dx, npc.y - 6, 6, 4.4, 0, 0, 6.29); ctx.fill(); }
  } else if (npc.id === 'maren') {
    ctx.strokeStyle = '#7a5c3e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(npc.x + 20, npc.y - 34); ctx.lineTo(npc.x + 24, npc.y + 24); ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(npc.x + 20, npc.y - 40, 7 + Math.sin(state.time * 5) * 1.2, 0, 6.29); ctx.fill();
  }
  // Head and hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(npc.x, npc.y - 44 - bob, 13.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = npc.hat;
  ctx.beginPath(); ctx.ellipse(npc.x, npc.y - 52 - bob, 19, 6, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(npc.x, npc.y - 53 - bob, 11.5, Math.PI, Math.PI * 2); ctx.fill();
  if (npc.id === 'maren') {
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath(); ctx.ellipse(npc.x, npc.y - 32 - bob, 8, 12, 0, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#22301f';
  ctx.beginPath(); ctx.arc(npc.x - 4.5, npc.y - 43 - bob, 1.9, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(npc.x + 4.5, npc.y - 43 - bob, 1.9, 0, 6.29); ctx.fill();
  // Quest marker: gold ! for a new task, ? to hand one in.
  const marker = markerFor(state, npc);
  if (marker) {
    const my = npc.y - 92 - bob + Math.sin(state.time * 3.4) * 4;
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(npc.x, my, 15, 0, 6.29); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a4a12';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(marker, npc.x, my + 1);
  }
  drawNamePlate(ctx, npc.x, npc.y - 74 - bob, npc.name, 15);
}

function markerFor(state, npc) {
  if (npc.id === 'maren') {
    if (state.questStage === 0) return '!';
    if (state.questStage === 2) return '?';
  }
  if (npc.id === 'pell') {
    if (state.herbQuest === 0) return '!';
    if (state.herbQuest === 1 && state.herbs >= 5) return '?';
  }
  return null;
}

/** Small dark pill with a name, readable when the screenshot is shrunk. */
export function drawNamePlate(ctx, x, y, text, size = 17) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const w = ctx.measureText(text).width + 20;
  ctx.fillStyle = 'rgba(24,34,28,0.72)';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - size * 0.78, w, size * 1.5, size * 0.7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#fdf6e3';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

/** A grey wolf: ears, snout, bushy tail, glowing eyes after dark. */
export function drawWolf(ctx, state, wolf, darkness) {
  const face = Math.cos(wolf.dir) >= 0 ? 1 : -1;
  const bob = wolf.moving ? Math.abs(Math.sin(wolf.walkPhase)) * 3.6 : 0;
  shadow(ctx, wolf.x, wolf.y + 22, 36, 11);
  ctx.save();
  ctx.translate(wolf.x, wolf.y - bob);
  ctx.scale(face, 1);
  const body = wolf.flash > 0 ? '#f4f7f8' : '#6d7a84';
  const dark = wolf.flash > 0 ? '#d7dee2' : '#4d5a63';
  ctx.strokeStyle = dark;
  ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-38, -26);
  ctx.quadraticCurveTo(-58, -18, -56, 4 + Math.sin(state.time * 3 + wolf.x) * 4);
  ctx.stroke();
  const swing = wolf.moving ? 0.9 : 0.05;
  leg(ctx, -28, -2, 26, Math.sin(wolf.walkPhase) * swing, dark, 8);
  leg(ctx, -16, 0, 26, Math.sin(wolf.walkPhase + 0.7) * swing, body, 8);
  leg(ctx, 24, 0, 26, Math.sin(wolf.walkPhase + Math.PI) * swing, body, 8);
  leg(ctx, 34, -2, 26, Math.sin(wolf.walkPhase + Math.PI + 0.7) * swing, dark, 8);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -24, 44, 23, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.ellipse(-2, -34, 38, 15, 0, Math.PI, Math.PI * 2); ctx.fill();
  // Head with snout, ears, teeth when close to the player.
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(42, -38, 19, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(54, -46); ctx.lineTo(78, -36); ctx.lineTo(76, -26); ctx.lineTo(54, -28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c343a';
  ctx.beginPath(); ctx.arc(77, -33, 4.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(30, -52); ctx.lineTo(34, -70); ctx.lineTo(44, -54); ctx.fill();
  ctx.beginPath(); ctx.moveTo(44, -54); ctx.lineTo(52, -70); ctx.lineTo(58, -50); ctx.fill();
  ctx.fillStyle = darkness > 0.35 ? '#ffcf5c' : '#22301f';
  ctx.beginPath(); ctx.arc(48, -42, 3.2, 0, 6.29); ctx.fill();
  if (darkness > 0.35) {
    ctx.fillStyle = 'rgba(255,207,92,0.35)';
    ctx.beginPath(); ctx.arc(48, -42, 7.5, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  // Health pips once wounded.
  if (wolf.hp < 3) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < wolf.hp ? '#e4572e' : 'rgba(40,50,45,0.55)';
      ctx.beginPath(); ctx.roundRect(wolf.x - 24 + i * 17, wolf.y - 84, 14, 6, 3); ctx.fill();
    }
  }
}

/** Deer and rabbits: ambient neighbours who bolt when you ride close. */
export function drawCritter(ctx, state, c) {
  const face = Math.cos(c.dir) >= 0 ? 1 : -1;
  shadow(ctx, c.x, c.y + 16, c.kind === 'deer' ? 30 : 16);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(face, 1);
  if (c.kind === 'deer') {
    const bob = c.moving ? Math.abs(Math.sin(c.phase)) * 4 : 0;
    ctx.translate(0, -bob);
    const swing = c.moving ? 0.85 : 0.05;
    leg(ctx, -22, -4, 26, Math.sin(c.phase) * swing, '#8a5a36', 6);
    leg(ctx, 22, -4, 26, Math.sin(c.phase + Math.PI) * swing, '#8a5a36', 6);
    ctx.fillStyle = '#b3804f';
    ctx.beginPath(); ctx.ellipse(0, -24, 36, 20, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f3e5c3';
    for (const [dx, dy] of [[-16, -28], [2, -20], [14, -30], [-4, -34]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 3.4, 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = '#b3804f'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(28, -32); ctx.lineTo(44, -56); ctx.stroke();
    ctx.fillStyle = '#c08d5a';
    ctx.beginPath(); ctx.ellipse(50, -58, 14, 10, 0.35, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#7a5c3e'; ctx.lineWidth = 3.6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(42, -66);
      ctx.quadraticCurveTo(38 + s * 8, -84, 30 + s * 14, -90);
      ctx.moveTo(38 + s * 5, -78); ctx.lineTo(30 + s * 16, -80);
      ctx.stroke();
    }
    ctx.fillStyle = '#22301f';
    ctx.beginPath(); ctx.arc(54, -60, 2.6, 0, 6.29); ctx.fill();
  } else {
    const hop = c.moving ? Math.abs(Math.sin(c.phase)) * 13 : 0;
    ctx.translate(0, -hop);
    ctx.fillStyle = '#e8e0d2';
    ctx.beginPath(); ctx.ellipse(0, -12, 19, 13, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(16, -20, 10, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(-18, -14, 6.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#d8cbb6';
    ctx.beginPath(); ctx.ellipse(11, -38, 4.6, 15, -0.24, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(19, -38, 4.6, 15, 0.18, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f2b8c6';
    ctx.beginPath(); ctx.ellipse(11, -38, 2.2, 10, -0.24, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(19, -38, 2.2, 10, 0.18, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#22301f';
    ctx.beginPath(); ctx.arc(19, -21, 2.2, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

/** A distant bird: two flapping arcs drifting east across the vale. */
export function drawBird(ctx, state, bird) {
  const flap = Math.sin(state.time * 9 + bird.phase) * 7;
  ctx.strokeStyle = 'rgba(34,48,31,0.75)';
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bird.x - 15, bird.y + flap);
  ctx.quadraticCurveTo(bird.x - 5, bird.y - 6, bird.x, bird.y);
  ctx.quadraticCurveTo(bird.x + 5, bird.y - 6, bird.x + 15, bird.y + flap);
  ctx.stroke();
}
