// Game engine: state, movement on foot and horseback, sword combat, wolf and
// villager AI, the seven-lantern quest chain, Pell's moonherb side quest,
// day/night and weather, pickups, particles, and road-network route finding
// for the dotted guide line. Rendering and input live in their own files.

import { DAY_SECONDS, PLAYER, WORLD } from './config.js';
import {
  HOUSES, LANDMARKS, NPC_DEFS, REGION_NAMES, ROADS, SHRINES, WOLF_DENS,
  biomeAt, clamp, dist, distToRoad, makeRng, scatterPickups, scatterScenery,
} from './world-data.js';
import { isBlocked } from './terrain.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_WIN = 'win';

const START = { x: 1050, y: 1835 };

export function createState(seed = 20261224) {
  const rng = makeRng(seed);
  const pickups = scatterPickups(11);
  const state = {
    mode: MODE_TITLE,
    showMap: false,
    time: 0,
    playSeconds: 0,
    dayT: 0.34, // 0 = midnight, 0.5 = noon; start mid-morning
    dayCount: 1,
    weather: 'clear',
    weatherT: 90,
    rng,
    scenery: scatterScenery(7),
    shardsOnGround: pickups.shards,
    herbsOnGround: pickups.herbs,
    drops: [],
    particles: [],
    events: [],
    player: {
      x: START.x, y: START.y, vx: 0, vy: 0, dir: -Math.PI / 2, face: 1,
      moving: false, walkPhase: 0, hearts: PLAYER.maxHearts, stamina: 1,
      swingT: 0, swingDir: 0, hurtT: 0, mounted: false, speedNow: 0,
    },
    horse: { x: START.x + 95, y: START.y + 26, dir: Math.PI, walkPhase: 0, moving: false, called: false },
    npcs: NPC_DEFS.map((d) => ({ ...d, tx: d.x, ty: d.y, wait: rng() * 3, walkPhase: rng() * 6, dir: 0, lineIdx: 0 })),
    wolves: WOLF_DENS.flatMap((den) =>
      Array.from({ length: den.count }, (_, i) => ({
        x: den.x + (rng() - 0.5) * 260, y: den.y + (rng() - 0.5) * 260,
        homeX: den.x, homeY: den.y, hp: 3, dir: rng() * 6.28, walkPhase: rng() * 6,
        biteCd: 0, flash: 0, wanderT: rng() * 4, tx: den.x, ty: den.y, alive: true, id: `${den.x}-${i}`,
      }))),
    critters: Array.from({ length: 26 }, (_, i) => {
      const x = 300 + rng() * (WORLD.width - 600), y = 800 + rng() * (WORLD.height - 1100);
      return { kind: i % 3 === 0 ? 'deer' : 'rabbit', x, y, tx: x, ty: y, wait: rng() * 4, phase: rng() * 6, dir: 0 };
    }),
    birds: Array.from({ length: 14 }, () => ({
      x: rng() * WORLD.width, y: rng() * WORLD.height, phase: rng() * 6, speed: 55 + rng() * 45,
    })),
    shrinesLit: SHRINES.map(() => false),
    questStage: 0, // 0 meet Elder Maren, 1 light the shrines, 2 return, 3 done
    herbQuest: 0, // 0 not asked, 1 gathering, 2 done
    herbs: 0,
    shards: 0,
    wolvesDefeated: 0,
    dialogue: null,
    banner: null,
    locationToast: null,
    region: 'meadow',
    interactTarget: null,
    route: [],
    routeT: 0,
    objective: null,
    camera: { x: START.x, y: START.y - 120, zoom: 0.92 },
    tourT: 0,
    fadeT: 0,
  };
  state.objective = currentObjective(state);
  state.route = findRoute(state);
  return state;
}

export function lanternsLit(state) {
  return state.shrinesLit.filter(Boolean).length;
}

/** The current main objective: who or what the dotted route leads to. */
export function currentObjective(state) {
  const elder = state.npcs.find((n) => n.id === 'maren');
  if (state.questStage === 0) {
    return { x: elder.x, y: elder.y, label: 'Talk to Elder Maren in Brindleford', short: 'Elder Maren' };
  }
  if (state.questStage === 1) {
    let best = null, bestD = Infinity;
    SHRINES.forEach((s, i) => {
      if (state.shrinesLit[i]) return;
      const d = dist(state.player.x, state.player.y, s.x, s.y);
      if (d < bestD) { bestD = d; best = s; }
    });
    if (best) {
      return { x: best.x, y: best.y, label: `Light the ${best.name} (${lanternsLit(state)}/7)`, short: best.name };
    }
  }
  if (state.questStage === 2) {
    return { x: elder.x, y: elder.y, label: 'Return to Elder Maren — all seven lanterns burn', short: 'Elder Maren' };
  }
  return { x: elder.x, y: elder.y, label: 'Free roam: the vale is yours. Gather shards, ride far.', short: 'Brindleford' };
}

// --- Route finding over the road network (Dijkstra) -------------------------
const ROAD_NODES = (() => {
  const seen = new Map();
  const nodes = [];
  const idOf = (x, y) => {
    const key = `${x},${y}`;
    if (!seen.has(key)) { seen.set(key, nodes.length); nodes.push({ x, y, edges: [] }); }
    return seen.get(key);
  };
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const a = idOf(road[i][0], road[i][1]);
      const b = idOf(road[i + 1][0], road[i + 1][1]);
      const w = dist(road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]);
      nodes[a].edges.push([b, w]);
      nodes[b].edges.push([a, w]);
    }
  }
  return nodes;
})();

function nearestNodes(x, y, count) {
  return ROAD_NODES
    .map((n, i) => [dist(x, y, n.x, n.y), i])
    .sort((a, b) => a[0] - b[0])
    .slice(0, count);
}

/** A path from the player to the objective that mostly follows the roads. */
export function findRoute(state) {
  const from = state.player, to = state.objective;
  if (!to) return [];
  if (dist(from.x, from.y, to.x, to.y) < 240) return [{ x: from.x, y: from.y }, { x: to.x, y: to.y }];
  const N = ROAD_NODES.length;
  const distArr = new Array(N).fill(Infinity);
  const prev = new Array(N).fill(-1);
  const queue = [];
  for (const [d, i] of nearestNodes(from.x, from.y, 3)) {
    distArr[i] = d * 1.5; queue.push([distArr[i], i]);
  }
  const targets = new Map(nearestNodes(to.x, to.y, 3).map(([d, i]) => [i, d * 1.5]));
  let endNode = -1, endCost = Infinity;
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, u] = queue.shift();
    if (d > distArr[u]) continue;
    if (targets.has(u) && d + targets.get(u) < endCost) { endCost = d + targets.get(u); endNode = u; }
    for (const [v, w] of ROAD_NODES[u].edges) {
      if (d + w < distArr[v]) { distArr[v] = d + w; prev[v] = u; queue.push([distArr[v], v]); }
    }
  }
  if (endNode < 0) return [{ x: from.x, y: from.y }, { x: to.x, y: to.y }];
  const path = [];
  for (let u = endNode; u >= 0; u = prev[u]) path.unshift({ x: ROAD_NODES[u].x, y: ROAD_NODES[u].y });
  return [{ x: from.x, y: from.y }, ...path, { x: to.x, y: to.y }];
}

// --- Small helpers -----------------------------------------------------------
function burst(state, x, y, color, count = 14, speed = 130, life = 0.7, size = 5, gravity = -60) {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2;
    const v = speed * (0.35 + state.rng() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      life: life * (0.6 + state.rng() * 0.7), maxLife: life, color,
      size: size * (0.6 + state.rng() * 0.8), gravity,
    });
  }
}

function showBanner(state, title, sub = '', seconds = 3.4) {
  state.banner = { title, sub, t: seconds, max: seconds };
}

function say(state, name, lines) {
  state.dialogue = { name, lines, idx: 0 };
  state.events.push('talk');
}

/** What pressing E would do right now, for the prompt and for interact(). */
export function findInteractTarget(state) {
  const p = state.player;
  if (state.dialogue) return { kind: 'dialogue', label: 'E — continue' };
  if (!p.mounted) {
    for (let i = 0; i < SHRINES.length; i++) {
      const s = SHRINES[i];
      if (!state.shrinesLit[i] && dist(p.x, p.y, s.x, s.y) < 120) {
        return { kind: 'shrine', index: i, label: `E — light the ${s.name}` };
      }
    }
    for (const npc of state.npcs) {
      if (dist(p.x, p.y, npc.x, npc.y) < 96) return { kind: 'npc', npc, label: `E — talk to ${npc.name}` };
    }
    if (dist(p.x, p.y, state.horse.x, state.horse.y) < 110) {
      return { kind: 'mount', label: 'E — ride Biscuit your horse' };
    }
  } else {
    return { kind: 'dismount', label: 'E — dismount' };
  }
  return null;
}

function lightShrine(state, index) {
  const shrine = SHRINES[index];
  state.shrinesLit[index] = true;
  if (state.questStage === 0) state.questStage = 1;
  const lit = lanternsLit(state);
  burst(state, shrine.x, shrine.y - 90, '#ffb347', 42, 190, 1.3, 6);
  burst(state, shrine.x, shrine.y - 90, '#ffd166', 24, 120, 1.7, 4);
  state.events.push('shrine');
  if (lit >= 7) {
    state.questStage = 2;
    showBanner(state, 'All seven lanterns burn!', 'Return to Elder Maren in Brindleford.', 4.5);
  } else {
    showBanner(state, `${shrine.name} lit — ${lit} of 7`,
      `The flame of ${shrine.region} joins the vale. Lit shrines are fast-travel doors on your map (M).`);
  }
  state.objective = currentObjective(state);
  state.route = findRoute(state);
}

function talkTo(state, npc) {
  const p = state.player;
  npc.dir = Math.atan2(p.y - npc.y, p.x - npc.x);
  if (npc.id === 'maren') {
    if (state.questStage === 0) {
      state.questStage = 1;
      say(state, npc.name, [
        'Ah, the lantern-keeper. Look at the vale: meadow, pinewood, lake, desert, snowpeak — one open world, and night coming for all of it.',
        'Seven shrines stand dark. Follow the dotted route on your map, walk or ride Biscuit, and light every lantern. Come back when all seven burn.',
        'Wolves hunt the wild corners — Space or a click swings your sword. And press M: your map knows every road.',
      ]);
      showBanner(state, 'Quest: The Seven Lanterns', 'Light all 7 shrines across Emberfall Vale.');
      state.events.push('quest');
    } else if (state.questStage === 1) {
      say(state, npc.name, [`${lanternsLit(state)} of seven lanterns burn. The dotted route leads to the nearest dark shrine — trust the roads, and ride when the way is long.`]);
    } else if (state.questStage === 2) {
      state.questStage = 3;
      state.mode = MODE_WIN;
      state.events.push('win');
      burst(state, p.x, p.y - 60, '#ffd166', 70, 260, 1.8, 6);
      burst(state, p.x, p.y - 60, '#ffb347', 50, 190, 2.2, 5);
    } else {
      say(state, npc.name, ['Seven flames, one vale, and a keeper who crossed it all. The roads are yours now — roam free.']);
    }
  } else if (npc.id === 'pell') {
    if (state.herbQuest === 0) {
      state.herbQuest = 1;
      say(state, npc.name, [
        'Moonherbs, friend. Pale blue flowers that glow near water and in the pinewood shade.',
        'Bring me five and I will trade you a pouch of ember shards and a hot meal. Mind the wolves south of the lake.',
      ]);
      showBanner(state, 'Side quest: Pell’s Moonherb Stew', 'Gather 5 moonherbs (pale blue glowing flowers).');
      state.events.push('quest');
    } else if (state.herbQuest === 1 && state.herbs >= 5) {
      state.herbQuest = 2;
      state.herbs -= 5;
      state.shards += 12;
      p.hearts = PLAYER.maxHearts;
      say(state, npc.name, ['Five moonherbs! The stew sings, the fisher pays: twelve ember shards, and eat — you look half wolf-chewed.']);
      showBanner(state, 'Side quest complete', '+12 ember shards · hearts restored');
      state.events.push('quest');
    } else if (state.herbQuest === 1) {
      say(state, npc.name, [`Moonherbs so far: ${state.herbs} of 5. They glow pale blue by the lake shore and under the pines.`]);
    } else {
      say(state, npc.name, ['Best stew on Mirror Lake, thanks to you. The fish tell stories about it now.']);
    }
  } else {
    say(state, npc.name, [npc.lines[npc.lineIdx % npc.lines.length]]);
    npc.lineIdx++;
  }
  state.objective = currentObjective(state);
  state.route = findRoute(state);
}

/** Pressing E: advance dialogue, light a shrine, talk, mount or dismount. */
export function interact(state) {
  const target = findInteractTarget(state);
  if (!target) return;
  const p = state.player, horse = state.horse;
  if (target.kind === 'dialogue') {
    state.dialogue.idx++;
    state.events.push('talk');
    if (state.dialogue.idx >= state.dialogue.lines.length) state.dialogue = null;
  } else if (target.kind === 'shrine') {
    lightShrine(state, target.index);
  } else if (target.kind === 'npc') {
    talkTo(state, target.npc);
  } else if (target.kind === 'mount') {
    p.mounted = true;
    horse.called = false;
    horse.dir = p.dir;
    state.events.push('mount');
    showBanner(state, 'Riding Biscuit', 'Shift gallops · E dismounts · F whistles him back when afoot.', 2.2);
  } else if (target.kind === 'dismount') {
    p.mounted = false;
    horse.x = p.x; horse.y = p.y; horse.dir = p.dir;
    p.x += Math.cos(p.dir + Math.PI / 2) * 44;
    p.y += Math.sin(p.dir + Math.PI / 2) * 44;
    if (isBlocked(p.x, p.y, 18)) { p.x = horse.x; p.y = horse.y + 48; }
    state.events.push('mount');
  }
}

/** Sword swing toward aimDir (radians); wolves in the arc take a hit. */
export function swingSword(state, aimDir) {
  const p = state.player;
  if (p.swingT > 0.08 || state.dialogue || state.showMap) return;
  p.swingT = 0.32;
  p.swingDir = aimDir;
  p.dir = aimDir;
  p.face = Math.cos(aimDir) >= 0 ? 1 : -1;
  state.events.push('swing');
  let hitAny = false;
  for (const wolf of state.wolves) {
    if (!wolf.alive) continue;
    const d = dist(p.x, p.y, wolf.x, wolf.y);
    if (d > PLAYER.swordRange + 46) continue;
    let diff = Math.atan2(wolf.y - p.y, wolf.x - p.x) - aimDir;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > PLAYER.swordArc / 2 && d > 54) continue;
    hitAny = true;
    wolf.hp--;
    wolf.flash = 0.18;
    const kb = 240;
    wolf.x += Math.cos(aimDir) * kb * 0.22;
    wolf.y += Math.sin(aimDir) * kb * 0.22;
    burst(state, wolf.x, wolf.y - 24, '#e4572e', 10, 150, 0.5, 5);
    if (wolf.hp <= 0) {
      wolf.alive = false;
      state.wolvesDefeated++;
      state.events.push('wolfDie');
      burst(state, wolf.x, wolf.y - 20, '#cfd8dc', 22, 170, 0.9, 6);
      state.drops.push({ kind: state.rng() < 0.45 ? 'heart' : 'shard', x: wolf.x, y: wolf.y, phase: 0 });
      showBanner(state, 'Wolf driven off', `${state.wolvesDefeated} defeated · it dropped something shiny.`, 1.8);
    }
  }
  if (hitAny) state.events.push('hit');
}

/** Fast travel: only to a lit shrine, only from the map. */
export function fastTravel(state, index) {
  if (!state.shrinesLit[index]) return false;
  const s = SHRINES[index];
  state.player.x = s.x + 70;
  state.player.y = s.y + 84;
  if (state.player.mounted) { state.horse.x = state.player.x; state.horse.y = state.player.y; }
  state.showMap = false;
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;
  burst(state, state.player.x, state.player.y - 40, '#ffb347', 30, 160, 1, 5);
  showBanner(state, s.name, 'You step out of the lantern flame.', 2);
  state.events.push('shrine');
  state.objective = currentObjective(state);
  state.route = findRoute(state);
  return true;
}

function moveActor(state, actor, dx, dy, radius) {
  if (dx !== 0 && !isBlocked(actor.x + dx, actor.y, radius)) actor.x += dx;
  if (dy !== 0 && !isBlocked(actor.x, actor.y + dy, radius)) actor.y += dy;
}

function stepPlayer(state, input, dt) {
  const p = state.player;
  const mx = input.moveX, my = input.moveY;
  const len = Math.hypot(mx, my);
  p.moving = len > 0.05 && !state.dialogue;
  let speed = 0;
  if (p.moving) {
    const biome = biomeAt(p.x, p.y);
    let base = p.mounted ? PLAYER.horseSpeed : PLAYER.walkSpeed;
    const wantFast = input.sprint && p.stamina > 0.02;
    if (wantFast) {
      base = p.mounted ? PLAYER.gallopSpeed : PLAYER.sprintSpeed;
      p.stamina = Math.max(0, p.stamina - dt * (p.mounted ? 0.16 : 0.30));
    } else {
      p.stamina = Math.min(1, p.stamina + dt * 0.22);
    }
    if (distToRoad(p.x, p.y) < 34) base *= 1.13; // roads are faster: choose your route
    if (biome === 'snow') base *= 0.80;
    if (biome === 'desert') base *= 0.92;
    speed = base;
    const vx = (mx / len) * base, vy = (my / len) * base;
    moveActor(state, p, vx * dt, vy * dt, p.mounted ? 27 : 18);
    p.dir = Math.atan2(vy, vx);
    p.face = vx >= 0 ? 1 : -1;
    p.walkPhase += dt * (p.mounted ? speed / 34 : speed / 26);
    if (state.rng() < dt * (p.mounted ? 14 : 5)) {
      state.particles.push({
        x: p.x - Math.cos(p.dir) * 22, y: p.y + 16, vx: -Math.cos(p.dir) * 26,
        vy: -14 - state.rng() * 22, life: 0.55, maxLife: 0.55,
        color: biome === 'snow' ? '#ffffff' : biome === 'desert' ? '#e6c078' : 'rgba(190,215,170,0.8)',
        size: 4 + state.rng() * 5, gravity: 30,
      });
    }
  } else {
    p.stamina = Math.min(1, p.stamina + dt * 0.30);
  }
  p.speedNow = speed;
  if (p.swingT > 0) p.swingT -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;

  // The horse: under you, trotting to your whistle, or grazing where left.
  const horse = state.horse;
  if (p.mounted) {
    horse.x = p.x; horse.y = p.y; horse.dir = p.dir;
    horse.walkPhase = p.walkPhase; horse.moving = p.moving;
  } else if (horse.called) {
    const d = dist(horse.x, horse.y, p.x, p.y);
    if (d < 84) { horse.called = false; horse.moving = false; }
    else {
      horse.dir = Math.atan2(p.y - horse.y, p.x - horse.x);
      const sp = d > 700 ? 640 : 470;
      moveActor(state, horse, Math.cos(horse.dir) * sp * dt, Math.sin(horse.dir) * sp * dt, 26);
      horse.walkPhase += dt * sp / 34;
      horse.moving = true;
    }
  } else {
    horse.moving = false;
  }

  // Pickups drift to you when close.
  const grabR = p.mounted ? 74 : 56;
  for (const shard of state.shardsOnGround) {
    if (shard.taken) continue;
    if (dist(p.x, p.y, shard.x, shard.y) < grabR) {
      shard.taken = true; state.shards++;
      burst(state, shard.x, shard.y - 18, '#ffb347', 8, 90, 0.6, 4);
      state.events.push('shard');
    }
  }
  for (const herb of state.herbsOnGround) {
    if (herb.taken) continue;
    if (dist(p.x, p.y, herb.x, herb.y) < grabR) {
      herb.taken = true; state.herbs++;
      burst(state, herb.x, herb.y - 16, '#9fd8ff', 9, 90, 0.7, 4);
      state.events.push('herb');
      if (state.herbQuest === 1) {
        showBanner(state, `Moonherb gathered — ${Math.min(state.herbs, 5)} of 5`,
          state.herbs >= 5 ? 'Take them back to Pell at Mirror Lake.' : 'Pale blue flowers by water and pine shade.', 1.9);
      }
    }
  }
  for (let i = state.drops.length - 1; i >= 0; i--) {
    const drop = state.drops[i];
    if (dist(p.x, p.y, drop.x, drop.y) < grabR) {
      if (drop.kind === 'heart') p.hearts = Math.min(PLAYER.maxHearts, p.hearts + 1);
      else state.shards += 2;
      burst(state, drop.x, drop.y - 18, drop.kind === 'heart' ? '#ff7b8a' : '#ffb347', 10, 100, 0.7, 5);
      state.events.push(drop.kind === 'heart' ? 'herb' : 'shard');
      state.drops.splice(i, 1);
    }
  }
}

function stepWolves(state, dt) {
  const p = state.player;
  for (const wolf of state.wolves) {
    if (!wolf.alive) continue;
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.biteCd > 0) wolf.biteCd -= dt;
    const dPlayer = dist(wolf.x, wolf.y, p.x, p.y);
    const aggro = state.mode === MODE_PLAY && dPlayer < (state.weather === 'fog' ? 250 : 350);
    let tx, ty, speed;
    if (aggro) {
      tx = p.x; ty = p.y; speed = 218;
    } else {
      wolf.wanderT -= dt;
      if (wolf.wanderT <= 0) {
        wolf.wanderT = 2.5 + state.rng() * 3.5;
        wolf.tx = wolf.homeX + (state.rng() - 0.5) * 520;
        wolf.ty = wolf.homeY + (state.rng() - 0.5) * 520;
      }
      tx = wolf.tx; ty = wolf.ty; speed = 82;
    }
    const d = dist(wolf.x, wolf.y, tx, ty);
    if (d > (aggro ? 46 : 24)) {
      wolf.dir = Math.atan2(ty - wolf.y, tx - wolf.x);
      moveActor(state, wolf, Math.cos(wolf.dir) * speed * dt, Math.sin(wolf.dir) * speed * dt, 18);
      wolf.walkPhase += dt * speed / 24;
      wolf.moving = true;
    } else wolf.moving = false;

    if (aggro && dPlayer < 58 && wolf.biteCd <= 0 && p.hurtT <= 0 && state.mode === MODE_PLAY) {
      wolf.biteCd = 1.15;
      p.hurtT = 0.9;
      p.hearts -= p.mounted ? 0.5 : 1;
      state.events.push('hurt');
      burst(state, p.x, p.y - 34, '#e4572e', 12, 150, 0.6, 5);
      const away = Math.atan2(p.y - wolf.y, p.x - wolf.x);
      moveActor(state, p, Math.cos(away) * 56, Math.sin(away) * 56, 18);
      if (p.hearts <= 0) {
        p.hearts = PLAYER.maxHearts;
        p.mounted = false;
        p.x = START.x; p.y = START.y;
        state.horse.x = START.x + 95; state.horse.y = START.y + 26;
        state.camera.x = p.x; state.camera.y = p.y;
        showBanner(state, 'The wolves got the better of you', 'You wake in Brindleford, lanterns still lit, pride dented.', 3.6);
        state.events.push('quest');
      } else {
        showBanner(state, 'Wolf bite!', p.mounted ? 'Biscuit shrugs off half of it. Gallop or fight.' : 'Space or click to swing your sword.', 1.4);
      }
    }
  }
}

function stepVillagersAndCritters(state, dt) {
  const p = state.player;
  for (const npc of state.npcs) {
    const dPlayer = dist(npc.x, npc.y, p.x, p.y);
    if (dPlayer < 150 && state.mode === MODE_PLAY) {
      npc.dir = Math.atan2(p.y - npc.y, p.x - npc.x);
      npc.moving = false;
      continue;
    }
    npc.wait -= dt;
    const d = dist(npc.x, npc.y, npc.tx, npc.ty);
    if (d < 18) {
      npc.moving = false;
      if (npc.wait <= 0) {
        npc.wait = 2 + state.rng() * 4;
        npc.tx = npc.home[0] + (state.rng() - 0.5) * 2 * npc.wander;
        npc.ty = npc.home[1] + (state.rng() - 0.5) * 2 * npc.wander;
      }
    } else {
      npc.dir = Math.atan2(npc.ty - npc.y, npc.tx - npc.x);
      moveActor(state, npc, Math.cos(npc.dir) * 74 * dt, Math.sin(npc.dir) * 74 * dt, 16);
      npc.walkPhase += dt * 4.4;
      npc.moving = true;
    }
  }
  for (const c of state.critters) {
    const dPlayer = dist(c.x, c.y, p.x, p.y);
    let speed = c.kind === 'deer' ? 66 : 92;
    if (dPlayer < 190) {
      c.dir = Math.atan2(c.y - p.y, c.x - p.x);
      c.tx = c.x + Math.cos(c.dir) * 320;
      c.ty = c.y + Math.sin(c.dir) * 320;
      speed = c.kind === 'deer' ? 300 : 260;
      c.wait = 0;
    }
    const d = dist(c.x, c.y, c.tx, c.ty);
    if (d < 20) {
      c.moving = false;
      c.wait -= dt;
      if (c.wait <= 0) {
        c.wait = 1.5 + state.rng() * 4;
        c.tx = clamp(c.x + (state.rng() - 0.5) * 700, 160, WORLD.width - 160);
        c.ty = clamp(c.y + (state.rng() - 0.5) * 700, 500, WORLD.height - 160);
      }
    } else {
      c.dir = Math.atan2(c.ty - c.y, c.tx - c.x);
      moveActor(state, c, Math.cos(c.dir) * speed * dt, Math.sin(c.dir) * speed * dt, 14);
      c.phase += dt * (c.kind === 'rabbit' ? 13 : 8);
      c.moving = true;
    }
  }
  for (const bird of state.birds) {
    bird.x += bird.speed * dt;
    bird.y += Math.sin(state.time * 0.7 + bird.phase) * 16 * dt;
    if (bird.x > WORLD.width + 80) { bird.x = -80; bird.y = state.rng() * WORLD.height; }
  }
}

/** Advance the whole world by dt seconds under the given input. */
export function stepGame(state, input, dt) {
  state.time += dt;
  // Day and weather turn in every mode, so the title screen lives too.
  const prevDay = state.dayT;
  state.dayT = (state.dayT + dt / DAY_SECONDS) % 1;
  if (state.dayT < prevDay) state.dayCount++;
  state.weatherT -= dt;
  if (state.weatherT <= 0) {
    state.weatherT = 75 + state.rng() * 70;
    const roll = state.rng();
    const next = roll < 0.58 ? 'clear' : roll < 0.82 ? 'rain' : 'fog';
    if (next !== state.weather && state.mode === MODE_PLAY) {
      showBanner(state,
        next === 'rain' ? 'Rain rolls over the vale' : next === 'fog' ? 'Fog settles in the hollows' : 'The sky clears',
        next === 'clear' ? 'Landmarks stand out again — good travelling weather.' : 'Road lamps and lit shrines will guide you.', 2.2);
    }
    state.weather = next;
  }

  if (state.banner) {
    state.banner.t -= dt;
    if (state.banner.t <= 0) state.banner = null;
  }
  if (state.locationToast) {
    state.locationToast.t -= dt;
    if (state.locationToast.t <= 0) state.locationToast = null;
  }
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { state.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += (pt.gravity ?? 0) * dt;
    pt.vx *= 0.985;
  }

  stepVillagersAndCritters(state, dt);
  stepWolves(state, dt);

  if (state.mode === MODE_TITLE) {
    // Attract mode: the camera tours the landmarks behind the title.
    state.tourT += dt;
    const stops = [LANDMARKS[0], LANDMARKS[2], LANDMARKS[3], LANDMARKS[4], LANDMARKS[8], LANDMARKS[6]];
    const idx = Math.floor(state.tourT / 7) % stops.length;
    const next = stops[(idx + 1) % stops.length];
    const t = (state.tourT % 7) / 7;
    const ease = t * t * (3 - 2 * t);
    state.camera.x = stops[idx].x + (next.x - stops[idx].x) * ease;
    state.camera.y = stops[idx].y + (next.y - stops[idx].y) * ease;
    return;
  }
  if (state.mode !== MODE_PLAY) return;

  state.playSeconds += dt;
  if (!state.showMap) stepPlayer(state, input, dt);

  // Region banner when crossing into a new biome.
  const region = biomeAt(state.player.x, state.player.y);
  if (region !== state.region) {
    state.region = region;
    state.locationToast = { name: REGION_NAMES[region], t: 2.6 };
  }

  state.interactTarget = state.showMap ? null : findInteractTarget(state);

  // Keep the objective and dotted route fresh as you travel.
  state.routeT -= dt;
  if (state.routeT <= 0) {
    state.routeT = 0.6;
    state.objective = currentObjective(state);
    state.route = findRoute(state);
  }

  // Camera follows with a look-ahead in the facing direction.
  const p = state.player;
  const lookX = p.x + Math.cos(p.dir) * (p.moving ? 90 : 30);
  const lookY = p.y + Math.sin(p.dir) * (p.moving ? 66 : 22);
  const k = 1 - Math.exp(-dt * 4.2);
  state.camera.x += (lookX - state.camera.x) * k;
  state.camera.y += (lookY - state.camera.y) * k;
}

export function startGame(state) {
  state.mode = MODE_PLAY;
  state.camera.x = state.player.x;
  state.camera.y = state.player.y - 60;
  showBanner(state, 'Emberfall Vale', 'Talk to Elder Maren by the village well — follow the dotted route.', 3.6);
  state.objective = currentObjective(state);
  state.route = findRoute(state);
}

export { HOUSES, LANDMARKS, SHRINES };
