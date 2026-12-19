# HOLE CITY

**Eat the city. Grow the hole.**

A tiny black hole wakes up in a toy city. Drag it around, swallow cones, benches,
trees, cars, buses and finally whole buildings. Beat the timer, chain combos, grow
to City Eater size.

A complete, playable hyper-casual 3D web game. Three.js, vanilla ES modules, no build
step, no backend, runs on GitHub Pages as-is.

---

## Run it

Any static file server works. From the project folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

or

```bash
npx serve .
```

Opening `index.html` straight from disk (`file://`) will not work: ES modules and
`fetch` of `data/*.json` need HTTP. That is the only requirement.

### Deploy to GitHub Pages

1. Push the contents of this folder to a repository.
2. Settings -> Pages -> Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Open `https://<user>.github.io/<repo>/`.

No build step, no environment variables, no secrets. `index.html` at the root is the
entry point.

---

## Controls

| Input | Action |
| --- | --- |
| Drag anywhere on the play area (touch) | Virtual joystick appears where your finger lands; the hole moves in the drag direction |
| Click and drag (mouse) | Same as touch |
| WASD / arrow keys | Move the hole on desktop |
| Esc | Pause / resume |
| Power-up buttons (bottom right) | Tap to activate |
| Pause button (top right) | Pause menu |

One finger is enough. The game is portrait-first but plays in landscape and on desktop.

---

## What is in the build

### Core loop
- Seeded procedural city: road grid with lane markings and crosswalks, sidewalk
  blocks, tinted low-poly buildings, street props, parked cars, slow-moving traffic,
  parks with ponds, a water border the hole cannot cross.
- Five swallow tiers: **Tiny** (cones, flowers, rocks), **Small** (benches, lamps,
  small trees), **Medium** (cars, big trees), **Large** (trucks, houses), **Huge**
  (buildings). The hole only eats what fits inside it; objects that are too big
  wobble and show a "grow bigger first" hint instead of an invisible wall.
- Growth is area based (`r = sqrt(r² + k·weight)`), with a smooth scale tween, a
  growth pulse ring and a rising HUD size meter.
- Swallow animation: objects tip, spiral into the centre, shrink and sink below
  ground, with a particle burst and floating points. Buildings get a multi-stage
  swallow: shake, debris chunks, deep rumble, screen shake.
- Combo: swallows within the combo window stack a multiplier (x2, x3, x5, x10) that
  multiplies points and coins, with a draining combo meter.
- Magnet: loose small objects near the rim get pulled in.

### First run
- The first level, once ever, does not end when its goal is met: the hole swells to
  house-eating size, the clock gets a fresh 20 seconds and the goal becomes
  "Swallow a house", with the gold beacon pointing at the nearest one. It is the one
  teaching beat in the game and it happens by playing, not by reading.

### Levels and goals
- 53 hand-tuned levels in `data/levels.json` (each one shortens the clock, adds a
  cruiser or a barricade, or grows the map), then an endless seeded generator
  (districts: suburb, downtown, park, sunset, night, harbor).
- Goal types: objects, cars, reach a size tier, points, swallow N towers.
- Timer 60-95 s, red and pulsing under 10 s. Win screen with 1-3 stars, coin reward,
  "keep eating +15 s" bonus round, and a double-coins ad stub.
- Lose screen shows exact progress ("So close! 13/15"), retry, and a +10 s ad stub.

### Meta progression (localStorage only)
- Coins, stars, level unlocks, win streak flame.
- 7 permanent upgrades: Start Size, Move Speed, Magnet, Extra Time, Combo Window,
  plus two that change play rather than percentages (Second Wind: one free police
  hit per level; Wide Jaw: swallow things a quarter bigger than the hole).
- 6 hole skins: Classic Purple, Tornado, Monster Mouth, Galaxy, Golden, Rainbow.
- Daily challenge: one seeded city per calendar day, same for everyone, plus a
  day streak counter.
- Daily missions: three seeded goals per day (eat N things, eat N cars, swallow
  N buildings, chain a combo, clear N levels). They pay coins the moment they
  complete, reset at local midnight, and are the same three for everyone on a
  given day. Progress carries across levels; storage writes are throttled so a
  fast combo does not hammer localStorage.
- Level map with stars per level.
- Settings: sound, music, vibration, graphics quality (auto/high/low), language
  English / Arabic with full RTL layout, reset progress.

### Audio
Every sound is generated with the WebAudio API: gulp (pitch rises with combo),
growth chime, combo riser, building rumble, win fanfare, lose tone, clicks, power-up
zaps and a soft background loop. No audio files. Audio starts after the first tap,
as browsers require.

### Stubs (deliberately inert in v1)
`showRewardedAd(reason, cb)`, `showInterstitial()`, `trackEvent(name, data)`,
`iapRemoveAds()`, `iapCoinPack()` in `js/main.js`. No SDK, no keys, no network, no
identifiers. The rewarded-ad stub shows a small "this is a stub" card and then grants
the reward so the flow can be tested.

---

## Project structure

```
hole-city/
├── index.html              entry, import map, UI overlay
├── css/style.css           all UI styling, portrait-first + landscape
├── js/
│   ├── main.js             boot, renderer, scene, loop, state machine, input, effects
│   ├── hole.js             hole mesh, shader, movement, growth, sparks
│   ├── city.js             seeded city generation, districts, cars, props
│   ├── assets.js           manifest, GLB loader, normalisation, fallbacks
│   ├── levels.js           hand-tuned levels, endless generator, daily, tiers
│   ├── ui.js               HUD, screens, floating text, i18n (EN/AR)
│   ├── audio.js            procedural WebAudio sounds and music
│   ├── save.js             localStorage save, upgrades, skins, settings
│   └── powerups.js         magnet, speed, freeze, lightning, compass
├── assets/models/          38 CC0 GLB files (Kenney), one folder per kit
├── data/assets.json        asset manifest (size class, points, fallback...)
├── data/levels.json        53 hand-tuned levels + generator parameters
├── CREDITS.md              every asset: file, author, licence
└── README.md
```

---

## Decisions made where the brief left room

The brief said: when something is ambiguous, choose what makes the first 30 seconds
more fun and the game lighter to load.

- **Camera:** an orthographic 3/4 camera instead of perspective. It keeps object sizes
  honest (a car is never bigger than a building because it is closer) and matches the
  concept art's diorama look. It also zooms out smoothly as the hole grows.
- **Start radius 0.65** and a ring of small props placed around the spawn point, so the
  first swallow happens within a couple of seconds without reading anything.
- **Level 1 goal is 10 objects** with no power-ups, so the first level teaches drag and
  swallow and can be won in about 15 seconds.
- **Traffic never runs out:** on a level whose goal counts cars, a swallowed traffic
  car drives back in from the edge of the map after 2.5 s, so the roads stay alive and
  the counter can always be finished.
- **Goals are capped by the city:** before a level starts, each counted goal is
  clamped to what the map actually holds (45% of the cars, 50% of the towers, 55% of
  all objects, 45% of the raw points available). Levels 8 and 20 had been asking for
  14 of 15 and 34 of 41 towers, and generated object goals for up to 89% of the map.
- **Growth constant k = 0.26** with class weights 1 / 3 / 8 / 22 / 70: about 3 tiny
  objects to reach Small, ~4 more for Medium, ~4 cars for Large and ~3 trucks for Huge.
  Buildings are reachable inside a 90 s level without perfect play.
- **Colour:** Kenney's city kits are mostly white/grey, so each building gets a pastel
  tint on a cloned material plus a saturated roof slab (or ridge cap on houses) and a
  street-facing awning. Sidewalks and asphalt use small tiling canvas textures tinted per
  district, so the ground reads as paving and tarmac rather than flat grey. A distant ring
  of silhouette blocks fills the horizon, and the sky is a CSS gradient behind a
  transparent canvas (no extra draw calls).
- **No fonts, no sprite sheets, no audio files.** Icons are inline SVG, the logo is CSS,
  every sound is synthesised. Total download is about 3.4 MB of models plus the Three.js
  module from the CDN. Ground textures are 160 px canvases (96 px on the low preset) and
  awnings are skipped at low, so the visual pass adds no per-pixel cost beyond the hole
  shader.
- **Cache safety:** GitHub Pages serves assets with a ten-minute HTTP cache, so every
  local module is imported with the same `?v=` query as `index.html`'s entry script.
  Bumping that one number gives the browser a whole new module graph, and a stale
  cached module can never meet a newer one. A network-first service worker
  (`sw.js`, no-store for same-origin) keeps the deployed bundle current after that.
- **One quality switch** (auto/high/low) instead of a graphics menu: low drops shadows
  and caps the pixel ratio, which is the difference that matters on a mid-range phone.

---

## Asset fallbacks

If a GLB is missing or fails to load, `assets.js` builds a coloured primitive of the
same footprint and size class, logs a warning, and the game keeps running. This is
tested by renaming a model file: the city still generates, the object is still
swallowable, and it still counts toward goals.

To check it yourself:

```bash
mv assets/models/cars/sedan.glb /tmp/sedan.glb
# reload the page: red boxes appear instead of sedans, no crash
mv /tmp/sedan.glb assets/models/cars/sedan.glb
```

---

## Performance notes

- Shared geometries and materials from the GLB templates; no per-frame allocation in
  the game loop.
- Instanced meshes for lane dashes and crosswalk stripes.
- One shadow-casting directional light with a shadow camera that follows the hole.
- Particles are a single pooled `Points` object; debris is a 42-mesh pool.
- Pixel ratio capped at 2 (1 on low), shadow map 2048 (1024 on low).
- `City.dispose()` removes the scene group and disposes every geometry/material the
  city created (tinted materials included) when a level ends. Verified stable across
  20 consecutive level builds in the browser: geometry and texture counts stop
  changing after the second build.
- Pause on tab hide, resize/orientation handling, no page scroll, no pull-to-refresh,
  no text selection during play.

---

## Debug hook

`window.__holeCity` exposes the live game object, and `window.__holeCity.debug` has
small helpers used for automated testing: `info()`, `startLevel(n)`, `setRadius(r)`,
`teleport(x, z)`, `nearest(kind)`, `input(x, y)`, `setTime(s)`, `setCoins(n)`.
They only exist in the page, not in the UI, and change nothing about normal play.

---

## Known gaps / next steps

- Real ads and IAP are stubs, as specified.
- One music loop; more districts would want their own tracks.
- The generator cycles six districts and five goal types; more variety (harbour
  cranes, bridges as Huge objects, night neon) is the natural next content pass.
- Capacitor wrap for Google Play, plus a service worker for offline play, are the next
  platform steps.
- Arabic copy is a first pass; a native review would tighten the tone.

## How levels are measured

Every level number in `data/levels.json` comes from the game's own headless harness, not
from playing it by eye.

- **Objects levels** are measured with the built-in bot, five or more jittered runs each at
  Normal. The target is a 75-80% win rate with 10-20% of the clock left. The bot is the
  reference for this family.
- **Landmark levels** cannot be measured with the bot: it does not path to a corner target,
  so it reads 0-2/5 on every one of them and the number says nothing about the level. They
  are measured with a scripted eater that walks at the landmark and, while it is still too
  small to eat it, detours to food.
- **The paced route is the reference for every new level, not the bot.** It runs at a human
  pace: it re-plans three times a second instead of every frame, and steers with a seeded
  error of up to 2.6 units. It is a pessimistic bound on player skill, close to a worst case.
  On level 52 the bot wins 5/5 with 8-20% of the clock left while the paced route wins at
  0.0-0.2%, so the route is much harsher than the bot. A landmark level should land at 0-15%
  left under it.
- **Two eaters are kept on purpose**: one takes the nearest thing it can eat, the other takes
  the biggest. When they disagree about a level, the level is usually fine and the greedy
  route is bad at it. Level 49 stalled at radius 4.9 against a 5.0 target under the
  nearest-first eater and won in 19 seconds under the best-value one. Measure twice before
  changing a level on the strength of one route.
