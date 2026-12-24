// Emberfall Vale — shared constants: world size, speeds, palette, quest text.
// An original open-world adventure: cross one hand-built vale on foot or on
// horseback, follow the dotted route between landmarks, and light seven
// lantern shrines before the long night.

export const WORLD = { width: 4800, height: 3600 };
export const STEP = 1 / 60;
export const DAY_SECONDS = 300; // one full day/night cycle, five real minutes

export const PLAYER = {
  radius: 20,
  walkSpeed: 255,
  sprintSpeed: 390,
  horseSpeed: 560,
  gallopSpeed: 760,
  maxHearts: 6,
  swordRange: 96,
  swordArc: 1.9,
};

export const PALETTE = {
  ink: '#22301f',
  parchment: '#f3e5c3',
  parchmentDark: '#d9c08d',
  ember: '#ffb347',
  emberDeep: '#e2703a',
  cloak: '#2e7d6b',
  cloakDark: '#1f5a4d',
  scarf: '#e4572e',
  gold: '#ffd166',
  panel: 'rgba(24,34,28,0.82)',
  panelEdge: 'rgba(255,209,102,0.55)',
  text: '#fdf6e3',
  muted: '#cfe3d0',
};

export const CONTROLS_LINE =
  'WASD / arrows move · Shift sprint · E talk / mount / light · Space or click sword · M map · wheel zoom · N sound';

export const INTRO_LINES = [
  'The vale is one open world: meadow, pinewood, lake, desert and snowpeak,',
  'joined by roads you can walk or ride. Elder Maren waits in Brindleford.',
  'Light the seven Lantern Shrines, gather ember shards, and mind the wolves.',
];
