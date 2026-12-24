// Screenshot scenes behind ?shot=cover|map|night|summit|title|win. Each one
// stages the real game state — position, quest progress, time of day — so the
// frame is exactly what playing looks like at that moment, then freezes the
// simulation so the capture is deterministic. See shots.json.

import { SHRINES } from './world-data.js';
import { MODE_PLAY, MODE_TITLE, MODE_WIN, currentObjective, findRoute, startGame } from './engine.js';

function place(state, x, y, dir, mounted) {
  const p = state.player;
  p.x = x; p.y = y; p.dir = dir; p.face = Math.cos(dir) >= 0 ? 1 : -1;
  p.mounted = mounted;
  p.moving = mounted;
  p.walkPhase = 2.2;
  if (mounted) {
    state.horse.x = x; state.horse.y = y;
    state.horse.dir = dir; state.horse.moving = true; state.horse.walkPhase = 2.2;
  }
  state.camera.x = x;
  state.camera.y = y;
  state.camera.zoom = 0.92;
}

function setProgress(state, { stage = 1, lit = [], shards = 9, herbs = 0, herbQuest = 0 }) {
  state.questStage = stage;
  state.shrinesLit = SHRINES.map((s) => lit.includes(s.id));
  state.shards = shards;
  state.herbs = herbs;
  state.herbQuest = herbQuest;
  state.objective = currentObjective(state);
  state.route = findRoute(state);
}

function sparkleBurst(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const v = 60 + state.rng() * 170;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
      life: 0.9, maxLife: 1.1, color, size: 4 + state.rng() * 4, gravity: -30,
    });
  }
}

/** Stage the named scene on a fresh state. Returns true if it was a shot. */
export function stageShot(name, state) {
  if (!name) return false;
  state.time = 12.34;
  state.frozen = true;
  state.banner = null;
  state.dialogue = null;
  state.showMap = false;

  if (name === 'title') {
    state.mode = MODE_TITLE;
    state.dayT = 0.38;
    state.camera.x = 1150; state.camera.y = 1600; state.camera.zoom = 0.9;
    return true;
  }

  startGame(state);
  state.banner = null;
  state.mode = MODE_PLAY;

  if (name === 'cover') {
    // Morning in Brindleford, mounted, route dotted toward the Meadow Shrine.
    state.dayT = 0.365;
    state.weather = 'clear';
    place(state, 1115, 1748, -0.22, true);
    state.camera.x = 1105; state.camera.y = 1575;
    setProgress(state, { stage: 1, lit: [], shards: 6, herbs: 1, herbQuest: 1 });
    state.player.hearts = 6;
    state.player.stamina = 0.86;
    // Villagers about the plaza for life.
    const spots = { maren: [1005, 1785], wren: [985, 1655], odo: [925, 1915], tomas: [2010, 1010] };
    for (const npc of state.npcs) {
      if (spots[npc.id]) { npc.x = spots[npc.id][0]; npc.y = spots[npc.id][1]; npc.moving = false; }
    }
    state.interactTarget = null;
    return true;
  }

  if (name === 'map') {
    // Mid-quest on the Old Stone Bridge, parchment map open, route to the ruins.
    state.dayT = 0.43;
    state.weather = 'clear';
    place(state, 2380, 1720, 0.1, true);
    setProgress(state, { stage: 1, lit: ['meadow', 'mill', 'frost', 'lake'], shards: 23, herbs: 3, herbQuest: 1 });
    state.showMap = true;
    return true;
  }

  if (name === 'night') {
    // Lantern Point after dark: lighthouse beam, lit shrine, wolves closing in.
    state.dayT = 0.83;
    state.weather = 'clear';
    place(state, 3470, 1595, 0.3, false);
    state.camera.x = 3455; state.camera.y = 1325; state.camera.zoom = 0.82;
    state.horse.x = 3345; state.horse.y = 1685; state.horse.dir = 0.5; state.horse.moving = false;
    setProgress(state, { stage: 1, lit: ['meadow', 'mill', 'frost', 'lake'], shards: 27, herbs: 5, herbQuest: 1 });
    state.player.swingT = 0.19;
    state.player.swingDir = 0.3;
    state.player.hearts = 5;
    const wolves = state.wolves.filter((w) => w.alive);
    wolves[0].x = 3635; wolves[0].y = 1545; wolves[0].dir = Math.PI + 0.25; wolves[0].hp = 2; wolves[0].moving = true;
    wolves[1].x = 3705; wolves[1].y = 1665; wolves[1].dir = Math.PI - 0.3; wolves[1].moving = true;
    sparkleBurst(state, 3350, 1427, '#ffb347', 16);
    return true;
  }

  if (name === 'summit') {
    // Dawn on Frostpeak the moment its lantern catches: five of seven lit.
    state.dayT = 0.285;
    state.weather = 'clear';
    place(state, 1485, 530, -Math.PI / 2 + 0.25, false);
    state.camera.x = 1520; state.camera.y = 450;
    state.horse.x = 1675; state.horse.y = 600; state.horse.dir = Math.PI; state.horse.moving = false;
    // Keep the peak's wolf pack at a respectful distance for the dawn frame.
    for (const wolf of state.wolves) {
      if (Math.abs(wolf.x - 1520) < 900 && wolf.y < 900) { wolf.x = 760; wolf.y = 560; }
    }
    setProgress(state, { stage: 1, lit: ['meadow', 'mill', 'frost', 'lake', 'pine'], shards: 34, herbs: 0, herbQuest: 2 });
    state.banner = {
      title: 'Frostpeak Shrine lit — 5 of 7',
      sub: 'Two lanterns remain: the Ruins and the Oasis.',
      t: 3.2, max: 3.4,
    };
    sparkleBurst(state, 1520, 287, '#ffb347', 34);
    sparkleBurst(state, 1520, 287, '#ffd166', 20);
    const deer = state.critters.find((c) => c.kind === 'deer');
    if (deer) { deer.x = 1280; deer.y = 640; deer.dir = 0.4; deer.moving = false; }
    return true;
  }

  if (name === 'win') {
    state.dayT = 0.72;
    place(state, 1085, 1835, -Math.PI / 2, false);
    state.horse.x = 1210; state.horse.y = 1870;
    setProgress(state, { stage: 3, lit: SHRINES.map((s) => s.id), shards: 41, herbQuest: 2 });
    state.wolvesDefeated = 9;
    state.playSeconds = 754;
    state.mode = MODE_WIN;
    return true;
  }

  return false;
}
