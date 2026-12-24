// Emberfall Vale — boot and main loop. Builds the terrain once, wires input,
// audio and the engine together, and draws world + HUD every frame.
// An original open-world game: cross the vale on foot or on horseback, follow
// the dotted route between landmarks, and light the seven lantern shrines.

import { clamp } from './world-data.js';
import { buildTerrain } from './terrain.js';
import {
  MODE_PLAY, MODE_TITLE, MODE_WIN, createState, fastTravel, interact,
  startGame, stepGame, swingSword,
} from './engine.js';
import { darknessAt, drawWorld } from './render.js';
import { drawHud, shrineAtMapPoint } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const terrain = buildTerrain();
const state = createState();
const audio = createAudio();

let viewW = window.innerWidth;
let viewH = window.innerHeight;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const input = createInput(canvas, {
  onAnyGesture() {
    audio.unlock();
  },
  onMute() {
    const muted = audio.toggleMute();
    state.banner = { title: muted ? 'Sound off' : 'Sound on', sub: '', t: 1.2, max: 1.2 };
  },
  onEscape() {
    if (state.showMap) state.showMap = false;
    else if (state.dialogue) state.dialogue = null;
  },
  onClick(x, y) {
    if (state.mode === MODE_TITLE) {
      startGame(state);
      return true;
    }
    if (state.mode === MODE_WIN) {
      state.mode = MODE_PLAY;
      return true;
    }
    if (state.showMap) {
      const index = shrineAtMapPoint(state, viewW, viewH, x, y);
      if (index >= 0 && state.shrinesLit[index]) {
        fastTravel(state, index);
      } else if (index >= 0) {
        state.banner = {
          title: 'That shrine is still dark',
          sub: 'Light its lantern first; then its flame becomes a door home.',
          t: 2, max: 2,
        };
        state.showMap = false;
      }
      return true;
    }
    if (state.dialogue) {
      interact(state);
      return true;
    }
    return false;
  },
  screenToWorldAngle(x, y) {
    return Math.atan2(y - viewH / 2, x - viewW / 2);
  },
});
state.touch = input.touch;

// Screenshot staging (?shot=cover|map|night|summit): deterministic frames.
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) stageShot(shotName, state);
window.__emberfall = state;

let lastStatus = '';
function announce() {
  const text = state.mode === MODE_TITLE
    ? 'Emberfall Vale title screen. Press Enter to begin.'
    : state.objective
      ? `Objective: ${state.objective.label}. Lanterns lit: ${state.shrinesLit.filter(Boolean).length} of 7.`
      : '';
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;

  if (!state.frozen) {
    const frameInput = input.poll();

    if (frameInput.confirmPressed) {
      if (state.mode === MODE_TITLE) startGame(state);
      else if (state.mode === MODE_WIN) state.mode = MODE_PLAY;
      else if (state.dialogue) interact(state);
    }
    if (state.mode === MODE_PLAY) {
      if (frameInput.mapPressed) state.showMap = !state.showMap;
      if (frameInput.whistlePressed && !state.player.mounted && !state.showMap) {
        state.horse.called = true;
        state.banner = { title: 'You whistle for Biscuit', sub: 'Hooves on the road — he is coming.', t: 1.8, max: 1.8 };
        audio.play('mount');
      }
      if (frameInput.interactPressed && !state.showMap) interact(state);
      if (frameInput.attackPressed && !state.showMap) {
        swingSword(state, frameInput.attackDir ?? state.player.dir);
      }
      if (frameInput.zoomDelta !== 0) {
        state.camera.zoom = clamp(state.camera.zoom + frameInput.zoomDelta * 0.09, 0.6, 1.5);
      }
    }

    stepGame(state, frameInput, dt);
    for (const event of state.events.splice(0)) audio.play(event);
    audio.update(darknessAt(state.dayT) > 0.45);
    announce();
  }

  drawWorld(ctx, state, terrain, viewW, viewH);
  drawHud(ctx, state, terrain, viewW, viewH);
}
requestAnimationFrame(frame);
