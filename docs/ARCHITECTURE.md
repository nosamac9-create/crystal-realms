# Architecture

## Stack decision

three.js was kept rather than moving to Babylon.js, PlayCanvas or a native engine export. The game already had a working scene graph, physics, post-processing and UI on three.js; the visual gap was assets and art direction, not engine capability. three.js with meshopt-compressed glTF, instancing and a small post chain renders the stylized kits at interactive rates on laptops and tablets, keeps the build static (one HTML page) and works inside the artifact sandbox's Content-Security-Policy. Rapier (WASM) handles collisions; GSAP drives UI and camera tweens; Vite bundles.

## Runtime layers

```
            ┌──────────── UI (DOM) ────────────┐
            │ screens · HUD · panels · missions │  ← game-styled panels, loading cards
            └───────────────┬───────────────────┘
                            │ hooks / callbacks
   app.js (mode controller) │  title → setup → College map → realm map → district ↔ missions → house / escape room / portal
                            │
     ┌──────────────────────┼─────────────────────────┐
     │ scenes/*             │ state.js (mock agents)   │
     │ studio, worldmap,    │ learner model, knowledge │
     │ realm-map, topics,   │ tracing, recommendation, │
     │ realm-world,         │ assessment, planner      │
     │ district, house,     │                          │
     │ escape               │                          │
     └──────────┬───────────┴─────────────┬───────────┘
                │                         │
     art/* (characters, NPCs, crystals)   data/content.js (mock curriculum + items)
                │
     engine/* (renderer + grade/bloom, input, physics, terrain, sky, water, kit.js)
                │
     public/assets (gltf.json bundles + textures)
```

### Mode controller (`src/app.js`)
Owns the engine and switches modes through `fade(fn, label, destination)`, which shows the loading card (destination name, region, progress steps, a learning tip), builds the next scene, then fades in. Each scene returns a *stage* object `{ scene, camera, update(dt,t), dispose() }` plus mode-specific hooks.

### Characters (`src/art/human.js`)
- Inputs: CC0 garment parts, base heads, hair, and an animation library sharing one skeleton.
- `DESIGNS` defines each character (parts, palettes, skin, hair, accessories). `villagerDesign(biome, i)` generates crowd variety per country.
- `preloadHumans()` fetches parts, cuts the head from the base body by skin weight (vertices >50% bound to `Head`/`neck_01`), and resolves materials. `buildHuman()` clones the outfit armature, binds the head and extra parts to its bones, attaches hair to the head bone, then adds code-modelled accessories.
- `HumanAnimator` blends idle/talk/walk/jog/sprint/jump with one shared locomotion phase (no foot-sliding between blends) and plays one-shot gestures (`wave`, `cheer`, `think`, `cast`, `hit`, `yes`, `no`…) over it. Secondary motion: scarf tail and cape lift with speed.

### Worlds (`src/engine/kit.js`, `src/scenes/district.js`)
- Two bundles (`village.gltf.json`, `nature.gltf.json`) hold every kit piece as named nodes; `loadKits()` bakes each piece to float geometry once.
- `THEMES` gives each country its roof/plaster palette, storeys, corner style, tree species, undergrowth mix, snow and window glow.
- `kitHouse({W,D,floors,theme,seed})` assembles a house on the kit's 2 m grid — walls with doors/windows/shutters, corner posts, floor bands, matching roof and gables, chimney, vines — and merges it into one mesh per material.
- `scatter(piece, items)` places vegetation and rocks as `InstancedMesh`es. Near trees cast shadows; the distant ring does not.
- Shading added on top of the kit: wind sway, snow settling on up-facing surfaces (world normal + noise), warm emissive windows, glowing forest mushrooms.

| Realm (major) | World theme | Look |
|---|---|---|
| Forgehaven — Software Engineering | The Code Forge | Dense deep-green twisted trees, misty green fog, moss roofs, glowing mushroom rings, fireflies |
| Cognara — Artificial Intelligence | The Cognitive Citadel | Snow terrain, snow-capped pines and roofs, slate tiles, warm lit windows, campfire, frozen lake |
| Honeyvale — Data Science | The Pattern Gardens | Ochre plaster, terracotta roofs, mesas, cacti, dead trees, low sun and dust |
| Axiom — Computer Science | The Arcane Library | All-stone houses with wine roofs, keeps and walls, mixed oak/pine |
| Aegis Hold — Cyber Security | The Secure Fortress | White plaster, coral roofs, pink twisted trees, glowing flowers |
| Voltreach — Computer & Network Engineering | The Network Citadel | Teal roofs, palms, rivers and bridges, sand flats |

The 3D worlds still carry their original landscapes; this pass renamed and re-themed the
identity layer (data, UI, emblems) only. Matching each world to its realm's style — a
luminous citadel for Cognara, a fortress for Aegis Hold — is later work.

### Realms (`src/data/realms.js`)
One config holds every realm's name, Arabic name, major, motto, palette, four pillars and
world theme. The UI themes itself from it through `--realm-*` CSS custom properties set on
`:root`; any subtree can override them, which is how visiting another realm accents just
that panel. Emblems and pillar icons are hand-drawn SVG in `src/assets/realms/`, inlined at
build time so nothing extra is fetched under the CSP.

### Rendering
ACES tone mapping, per-scene exposure, a colour-grade pass (saturation, contrast, lift/gain, vignette) and selective bloom. Physical sky with fog colour probing; terrain uses a 4-layer splat material with anti-tiling. Quality tiers (`?q=low|high`, auto-detected) change shadow map size, terrain resolution and vegetation counts.

### Learning logic (`src/state.js`)
All in the browser, persisted to `localStorage` per account: learner model (mastery per concept, decay/dimming), event log, mission assessment with hint weighting, recommendation of main/side missions with reasons, placement with adaptive difficulty, exam planner, leaderboards, friends and escape-room simulation. Described in detail in `SIMULATED_VS_IMPLEMENTED.md`.

## Asset pipeline (`tools/`)

1. Source packs (CC0 glTF) → `build_chars.py` / `build_kits.py`: strip embedded images, merge, compress with `gltfpack -cc -kn -km -kv -vtf`, wrap the GLB as base64 inside `.gltf.json` (a file type the artifact host serves).
2. Textures are downsized (1024 colour, 512 normal) and recoloured by HSV masks into our palettes.
3. `pack_clips.py` resamples the chosen animation clips to 24 fps, drops constant tracks, quantises quaternions to int16 — 23 clips in 330 KB.
4. At runtime `fetchGlb()` decodes the JSON back into a GLB `ArrayBuffer` and `GLTFLoader.parseAsync` reads it; textures load through `TextureLoader` (`img-src`), so nothing needs `connect-src data:/blob:`.

## Performance notes

- Kit geometry is quantised; transformed copies are expanded to float once at load (needed for correct baking).
- One draw call per material per house; one instanced draw per material per vegetation piece.
- Foliage is alpha-tested with low env-map intensity; distant trees skip the shadow pass.
- Tested on desktop (1280×800) and tablet portrait (820×1180) viewports; the character setup becomes a bottom sheet in portrait so the explorer stays visible.
