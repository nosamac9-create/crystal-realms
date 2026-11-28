# Crystal Realms — G13 (stylized edition)

A browser-based 3D adventure game for the College of Computer Science and Engineering, University of Jeddah. Each major is a country, each course a city, each chapter a walkable district. Players restore knowledge crystals by completing missions that a (simulated) multi-agent system chooses from their learner model.

This is a **frontend-only prototype**: no backend, database, real AI or external APIs. All "agent" behaviour runs in the browser on mock data and is described in `SIMULATED_VS_IMPLEMENTED.md`.

## Run it

Requirements: Node.js 18+ (22 tested) and npm. Python 3.10+ only if you want to rebuild assets.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build into dist/
npm run preview    # serve dist/ locally
```

`dist/` is fully static (relative paths, `base: './'`), so it can be opened from any static host. It is also written to run under a strict Content-Security-Policy (`connect-src 'self'`, no `data:`/`blob:` fetches): glTF assets are stored as `.gltf.json` and rebuilt into GLB buffers in memory.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Player-learner | sam@uj.edu.sa | crystal1 |
| Admin | admin@uj.edu.sa | admin123 |
| Instructor | instructor@uj.edu.sa | teach123 |

Add `?reset` to the URL to wipe local progress. Add `?q=low` or `?q=high` to force a graphics quality tier (default: auto — tablets and machines with ≤4 cores get `low`).

### Controls

WASD / arrow keys to move, Shift to run, Space to jump, drag to look, E to interact. On touch screens a joystick and action button appear.

### Developer views

- `?lineup` — every character design side by side; `?lineup=face`, `?lineup=back` for close-ups; `?lineup=forest` (or `snow`, `desert`, `castle`, `blossom`, `lagoon`) shows that country's villagers.
- In the console, `GX` exposes the mode switches: `GX.title()`, `GX.setup()`, `GX.worldMap()`, `GX.district('ds201','c1')`, `GX.house()`, `GX.escapeRoom({mode:'coop', mate:{name:'Lina'}})`, `GX.portal('admin')`.

## Rebuilding assets

The shipped assets in `public/assets/` are already built. To regenerate them you need the original CC0 packs (see `THIRD_PARTY.md`) staged locally and `gltfpack` available through npx.

```bash
npm run assets:textures   # tools/gen_textures.py — our procedural textures
npm run assets:chars      # tools/build_chars.py  — character parts + recoloured palettes
npm run assets:kits       # tools/build_kits.py   — village + nature bundles, roof/plaster/leaf variants
python3 tools/pack_clips.py <clips.json> public/assets/chars/anims.json   # animation clips
```

Paths to the source packs are set at the top of each script.

## Folder map

```
src/
  main.js, app.js          entry, mode controller (title → setup → map → district → missions …)
  state.js                 local store + mock agents (learner model, recommendations, assessment)
  data/content.js          majors, courses, chapters, concepts, items, quests, library, escape rooms
  engine/                  renderer + post, input, physics (Rapier), sky, terrain, water, nature, kit.js
  art/                     human.js (characters), npc.js, crystal.js, buildings.js, props.js
  scenes/                  studio (title/setup), worldmap, district, house, escape, biomes
  ui/                      HUD, panels, missions, screens, styles
  portal/                  Admin and Instructor web portal
  dev/lineup.js            character lineup developer view
public/assets/             chars/, kits/, env/ (all served as .json / .jpg / .png)
tools/                     asset pipeline scripts
docs/                      this documentation
```

## Documentation

- `ARCHITECTURE.md` — how the game is put together
- `THIRD_PARTY.md` — every third-party resource, licence and attribution
- `SIMULATED_VS_IMPLEMENTED.md` — what is real, what is mocked
- `TRACEABILITY.md` — report requirements → where they live in the build
- `IMPROVEMENTS.md` — what changed in this edition
- `LIMITATIONS.md` — known limits and next steps
