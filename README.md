[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/FOX0740/makefun-open-world-1224/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/FOX0740/makefun-open-world-1224/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

# Emberfall Vale — The Seven Lanterns

An original open-world adventure in one HTML page. The vale is a single
hand-built world — green meadow, deep pinewood, Mirror Lake, amber desert and
the Frostpeak snowfields — joined by a road network you cross **on foot or on
horseback** (your horse is Biscuit; whistle and he comes). Elder Maren sends
you to light the **seven Lantern Shrines**, one in each region, before the
long night. A dotted gold route follows the roads to your objective, the
circular minimap and parchment full map match the ground exactly, and lit
shrines become fast-travel doors.

![Cover: morning in Brindleford, mounted, route dotted toward the Meadow Shrine](screenshots/1-cover.jpg)

## The world

- **Landmarks you navigate by:** Brindleford Village with market stalls and a
  well, Millbrook's turning windmill, Castle Emberwatch on its hill, the
  Lantern Point Lighthouse (its beam sweeps the lake at night), the Sunken
  Ruins of Aru, Pinewatch Camp, the Amber Oasis, Frostpeak Summit, and the
  Old Stone Bridge over the river.
- **Systems that reward the route you choose:** roads are faster than wild
  ground, snow and sand slow you, the river and lake block you except at the
  bridge, stamina gates sprinting and galloping, and the compass, minimap,
  edge-of-screen objective arrow and full map all agree.
- **People and quests:** eight named villagers wander their homes and talk;
  Elder Maren gives the main quest, Pell the Fisher wants five glowing
  moonherbs for his stew (side quest, real reward), the rest trade local
  knowledge. Quest markers, a tracker with seven lantern pips, and dialogue
  boxes keep the task readable.
- **Danger and discovery:** wolf packs den in the pinewood, desert and high
  snow — sword combat with swing arcs, knockback, health pips and drops;
  deer and rabbits bolt as you ride past; ember shards reward detours to
  every landmark.
- **A living sky:** a five-minute day/night cycle with dawn and dusk gold,
  stars, moon, fireflies and warm lantern glow; weather rolls through clear,
  rain (snow on the peak) and fog. Procedural WebAudio plucked melody, wind
  and effects — no audio files, `N` mutes.

![The parchment map: whole vale, landmarks, shrines, route and legend](screenshots/2-map.jpg)
![Lantern Point at night: lighthouse beam, lit shrine, wolves closing in](screenshots/3-night.jpg)
![Dawn on Frostpeak as the fifth lantern catches](screenshots/4-summit.jpg)

## Controls

| Input | Action |
|---|---|
| WASD / arrows | move (on foot or mounted) |
| Shift | sprint / gallop (stamina) |
| E | talk · mount / dismount · light a shrine · advance dialogue |
| Space or mouse click | sword swing (click aims) |
| M | parchment map — click a lit shrine to fast-travel |
| F | whistle Biscuit to you |
| Mouse wheel | zoom |
| N | sound on/off |
| Touch | left-half joystick, ⚔ / E / 🗺 buttons |

Win by lighting all seven shrines and returning to Elder Maren; the victory
screen tallies lanterns, shards, wolves, time and days, then free roam
continues.

## How to open the game

No build step and no network requests; the game is plain static files under
`game/`. ES modules need HTTP, so serve it locally:

```sh
node serve.ts          # then open http://localhost:8080
```

Any static HTTP server pointed at `game/` works the same. Screenshot scenes:
`?shot=cover`, `?shot=map`, `?shot=night`, `?shot=summit` (see `shots.json`;
also `?shot=title` and `?shot=win`).

## Layout

- `game/index.html`, `game/src/` — the game, split by job: `config.js`
  (constants), `world-data.js` (landmarks, roads, shrines, villagers,
  scenery scatter), `terrain.js` (pre-rendered ground, water, roads,
  collision), `engine.js` (state, movement, horse, combat, AI, quests,
  Dijkstra route finding, day/night and weather), `actors.js` (keeper,
  horse, villagers, wolves, critters), `render.js` (world, buildings,
  lighting, weather), `hud.js` (tracker, compass, minimap, full map, title
  and victory), `audio.js` (procedural music and effects), `input.js`
  (keyboard, mouse, touch), `shots.js` (screenshot staging), `main.js`
  (boot and loop), `style.css`.
- `main.ts` — Node 22 entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
  (`vendor/makefun-game.ts`, unchanged). Locally:
  `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
- `screenshots/` — 1-cover, 2-map, 3-night, 4-summit (real captures of the
  running game, 1280×800).
- `serve.ts`, `shots.json` — local static server and screenshot recipes.

No libraries, fonts, images, tracking or network requests anywhere: every
pixel and sound is generated by the game's own code.

## License

MIT — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/?ref=89k0z65b&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
