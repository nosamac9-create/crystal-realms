# Third-party resources and attribution — Crystal Realms (G13), stylized edition

Every asset and library that ships in this build is listed here with its licence and what we did with it. Code licences and asset licences were checked separately. Nothing was taken from a commercial game, and no AI-generated images or textures are used as final assets.

## How to read this document

- **Third-party asset**: a 3D model, texture or animation made by someone else, used under its licence.
- **Open-source code**: a library we depend on, unmodified unless stated.
- **Modified**: a third-party asset we changed (recoloured, cut, recombined, re-encoded).
- **Original**: made by the G13 team for this project (code, designs, palettes, procedural textures).
- **Mock implementation**: frontend-only stand-in for something the report describes as a server or AI service.

## 3D assets and animation

| Resource | Creator | Source | Licence | What it provides | How we used it | Attribution required |
|---|---|---|---|---|---|---|
| Universal Base Characters (Standard) | Quaternius | quaternius.com (obtained via a public GitHub mirror: `prabinpebam/pose-n-composition`, `public/models`) | CC0 1.0 | Rigged base bodies, heads, eyes, eyebrows, hair meshes and textures | **Modified.** Only the head, eyes and brows are kept (cut from the body by skin weights) and re-bound to the outfit skeletons; skin textures recoloured into four tones; hair re-tinted per character | No (credit given anyway) |
| Modular Character Outfits – Fantasy (Standard) | Quaternius | quaternius.com / quaternius.itch.io/modular-character-outfits-fantasy (GitHub mirror: `shellybotmoyer/stargate-universe`, `models/quaternius/parts`) | CC0 1.0 | Rigged garment parts (body, arms, legs, feet, hood, pauldrons) | **Modified.** Parts are mixed into our own outfit designs; base-colour textures recoloured into 12 original palettes (`tools/build_chars.py`) | No |
| Universal Animation Library 1 & 2 (Standard) | Quaternius | quaternius.com (same mirrors) | CC0 1.0 | Mocap-style clips on the same skeleton (idle, walk, jog, sprint, jump, talk, interact, spell, hit, yes/no, fold arms, chest open, pick up, dance…) | **Modified.** 23 clips selected, resampled to 24 fps and packed into one int16 binary (`tools/pack_clips.py`); the gesture mapping and blend logic are ours | No |
| Medieval Village MegaKit (Standard) | Quaternius | quaternius.com (GitHub mirror: `J-Ponzo/gltf-medieval-village-megakit`, which includes the CC0 LICENSE file) | CC0 1.0 | Modular walls, doors, windows, roofs, chimneys, props | **Modified.** 67 pieces merged into one compressed bundle; roof tiles and plaster recoloured into per-country palettes; houses are assembled procedurally by our code | No |
| Stylized Nature MegaKit (Standard) | Quaternius | quaternius.com (GitHub mirror: `gustavolasch/fjordheim`, includes `License_Standard.txt`) | CC0 1.0 | Trees, pines, twisted/dead trees, bushes, ferns, flowers, grass clumps, mushrooms, rocks, path stones | **Modified.** Merged into one bundle; leaf textures recoloured (autumn, blossom, dry, deep-forest); snow-cover and glow shading added at runtime | No |
| **Companion animals** — wolf, stag, dragon, bee, spider | Quaternius | poly.pizza/u/Quaternius — wolf [`/m/P1gU3Qkr9r`](https://poly.pizza/m/P1gU3Qkr9r), stag [`/m/tQdzbZ1Cmw`](https://poly.pizza/m/tQdzbZ1Cmw), spider [`/m/yRYJiAJyiM`](https://poly.pizza/m/yRYJiAJyiM), dragon [`/m/3rUm1cN3yp`](https://poly.pizza/m/3rUm1cN3yp), bee ("Armabee") [`/m/42djT5zJnx`](https://poly.pizza/m/42djT5zJnx) | CC0 1.0 | Rigged, animated low-poly animals (1.9k–4.6k tris, no textures) for the realm companions | **Modified.** `tools/build_pets.py` keeps three clips of each (idle, move, happy), garbage-collects the accessors the rest leave behind and re-embeds the buffer as `.gltf.json`; every material is replaced at runtime with our crystal-spirit shading, and the crystal armour, rune ring, glow trail and motes are ours | No (credit given anyway) |
| **Companion owl** — "Flying Owl" | Google Data Arts Team (from the web project "3 Dreams of Black") | Poly Pizza [`/m/LxDvGVarJ2`](https://poly.pizza/m/LxDvGVarJ2) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | An animated low-poly owl (626 tris, one wing-beat clip made of 20 morph targets, vertex colours, no textures) for Cognara's companion | **Modified.** `tools/build_pets.py` splits the one mesh into five named parts by vertex colour (body, markings, claws, beak, eyes) and re-embeds it as `.gltf.json`; the shape and animation are unchanged. At runtime it gets the same crystal-spirit shading, crystal crest, rune ring, glow trail and motes as the other five | **Yes** — "Flying Owl by Google Data Arts Team, CC BY 3.0, via Poly Pizza; modified" (shown in the in-game credits and here) |
| Grass clump, rock meshes and textures (`grass.gltf.json`, `rock1–3`, `rockA_*`, `grass_blade.png`) | Daniel Greenheck (ez-tree demo assets) | github.com/dgreenheck/ez-tree, folder `src/app/public/models/`: `grass.glb`, `rock1.glb`, `rock2.glb`, `rock3.glb` | MIT | Ground grass and two boulder sets | Models re-encoded only. `rockA_0/1/2.jpg` are the normal, colour and roughness images inside `rock1.glb` (`Stones_1001_*`), resized to 512; `grass_blade.png` is the image inside `grass.glb` | Keep MIT notice (in `public/assets/env/`) |

**Companion model checks.** Each of the six pages was opened and read before download: licence ("CC0 1.0" for the five Quaternius animals, "CC-BY 3.0" for the owl), creator, `Animated: true`. The downloaded GLBs were then checked to carry no external image references (they are vertex-coloured only), which is also what lets them load under the strict CSP.

**Why the owl is CC-BY.** Cognara's companion is an owl and there is no animated CC0 owl: Poly Pizza has eight owls, all CC-BY 3.0; OpenGameArt's owls are 2D sprites or CC-BY-SA; Quaternius has no bird pack. We chose "Flying Owl" by Google Data Arts Team. CC-BY allows use and changes as long as the author is credited and the changes are stated, which is done in the table above, in `public/assets/CREDITS.md`, in the file itself (`asset.extras.source`) and in the in-game Credits. The source GLB is kept in `source-packs/pets/owl.glb`.

Why Quaternius: the packs are CC0, consistently stylized (the "stylized realism" look the brief asks for), share one skeleton across characters and animations, and are complete enough to build original characters and towns rather than placeholder geometry. The GitHub mirrors were used only because the original download hosts were unreachable from the build environment; the files match the official Standard packs.

**Mirror provenance.** Three of the four mirrors ship the author's own licence file alongside the assets, which we verified: `prabinpebam/pose-n-composition` and `gustavolasch/fjordheim` both contain Quaternius's `License_Standard.txt` ("CC0 1.0 Universal … Models by @Quaternius"), and `J-Ponzo/gltf-medieval-village-megakit` contains the full CC0 1.0 legal text. The outfits mirror `shellybotmoyer/stargate-universe` does **not** carry a licence file next to the assets — it only describes the folder as "CC0 rig + modular character parts" — so we confirmed the licence at the upstream source instead (quaternius.itch.io/modular-character-outfits-fantasy, released CC0), and the filenames and 4096px texture set match that pack exactly. CC0 attaches to the work rather than to the distribution channel, so the licence holds regardless of the mirror; if a better-documented mirror appears, prefer it. (The mirror originally used for this pack, `xiansaiful/city-life-online-game`, has since been taken down.)

**Where the source packs live.** They are ~450 MB and are deliberately *not* committed. `tools/build_chars.py` and `tools/build_kits.py` read them from `~/Projects/Crystal Project/source-packs/` by default, overridable with `CR_SOURCE_PACKS`. Expected layout: `chars-base/` (pose-n-composition), `outfits/` (stargate-universe), `village/` (medieval-village-megakit), `nature/` (fjordheim).

**Texture resolution.** Colour maps are exported at 2048 and normals at 1024 for characters, buildings and trees; small props stay at 1024. Every size is capped at the pack's own native resolution — a few leaf atlases (`Leaves_NormalTree_C`, `Leaves_TwistedTree_C`) ship at 1024 and are left there rather than upscaled. Normal maps are written as 4:4:4 JPEG rather than PNG: measured mean angular error is 0.5–1.2°, invisible in shading, for about a third of the bytes.

## Textures

| Resource | Source | Licence | Used for | Attribution required |
|---|---|---|---|---|
| Roof, wood, cloud textures | BabylonJS Assets (github.com/BabylonJS/Assets), folder `textures/`: `roof.jpg`, `woodAlbedo.png` (ours is `wood.jpg`), `cloud.png` | CC BY 4.0 | Distant mountains, castle walls, clouds on the world map | **Yes** — "Textures from BabylonJS Assets, CC BY 4.0" (shown in the in-game credits and here) |
| Brick, hardwood planks, water normals | three.js examples (github.com/mrdoob/three.js), folder `examples/textures/`: `brick_diffuse.jpg`, `brick_bump.jpg`, `hardwood2_diffuse.jpg`, `hardwood2_bump.jpg`, `waternormals.jpg`. Our two `_n` files are normal maps computed from the bump maps | MIT | Escape room, house interior, water | Keep MIT notice |
| Bark (willow) | Poly Haven, "Bark Willow 02" (polyhaven.com/a/bark_willow_02), 1k colour and normal maps resized to 512 | CC0 | Palm trunks | No |
| Snow, plaster, palm frond, flower atlas | **Original** — procedurally generated by `tools/gen_textures.py` (noise + vector drawing) | Ours | Snow terrain, keep walls, palms, small flowers | — |
| **Terrain ground set** — `grass`, `grass2`, `grass_n`, `dirt`, `dirt_n`, `rock`, `rock_n`, `cobble`, `cobble_n`, `sand`, `cracked` | **Original** — procedurally generated by `tools/gen_textures.py` (tileable value noise, Worley cells, posterised tonal banding) | Ours | All terrain layers: grass, soil, cliffs, paths, sand, dry earth | — |

The ground layers above previously came from BabylonJS Assets (photo-scanned, CC BY 4.0). They were replaced with our own painterly procedural versions in the stylized edition — photographic grain fought the hand-painted kits. The BabylonJS attribution is still required for the roof, wood and cloud textures, which remain in use.
| Character and kit colour variants (`assets/chars/tex/*`, `assets/kits/tex/roof_*`, `plaster_*`, `Leaves_*_{autumn,blossom,dry,deep,gold}`) | **Modified** from the Quaternius textures above by our HSV recolour scripts | CC0 base, our edits | All characters and buildings | No |
| **Academy uniform cloth** — `academy_coat`, `academy_trouser`, `academy_shirt` | **Modified** from the Quaternius Ranger and Peasant base-colour maps by `tools/build_chars.py` (HSV region remap to navy and charcoal) | CC0 base, our edits | The uniform worn by every player and student NPC | No |

## Code libraries

| Library | Version | Licence | Purpose | Modified? |
|---|---|---|---|---|
| three.js | 0.187 | MIT | Rendering, glTF loading, post-processing | No |
| meshoptimizer decoder (bundled with three.js) | — | MIT | Decoding compressed geometry | No |
| gltfpack (build tool, not shipped) | npm `gltfpack` | MIT | Compressing glTF assets | No |
| Rapier (`@dimforge/rapier3d-compat`) | 0.21 | Apache-2.0 | Character physics and collisions | No |
| GSAP | 3.15 | GSAP Standard "no charge" licence | UI and camera tweens | No |
| Vite | 8.3 | MIT | Dev server and bundling | No |
| FastAPI (with Pydantic) | 0.166 (2.14) | MIT | Backend: the API routes and request checks | No |
| Uvicorn | 0.56 | BSD-3-Clause | Backend: runs the FastAPI server | No |
| SQLAlchemy | 2.1 | MIT | Backend: reads and writes the database tables | No |
| psycopg | 3.3 | LGPL-3.0 | Backend: PostgreSQL driver | No |
| bcrypt | 5.1 | Apache-2.0 | Backend: password hashing | No |
| PyJWT | 2.15 | MIT | Backend: login tokens | No |
| boto3 | 1.44 | Apache-2.0 | Backend: S3 file storage for the PDFs | No |
| python-multipart | 0.0.34 | Apache-2.0 | Backend: reading uploaded files | No |
| python-dotenv | 1.2 | BSD-3-Clause | Backend: reading settings from `backend/.env` | No |
| pytest, httpx2 (test tools, not deployed) | 9.2, 2.18 | MIT, BSD-3-Clause | Backend tests | No |
| Fontsource: Cormorant Garamond, Alegreya Sans, IBM Plex Sans Arabic | 5.x | SIL Open Font License 1.1 | Typography (Latin + Arabic) | No |

The procedural-tree library ez-tree is **no longer used** in this edition (replaced by the stylized kit trees); its demo grass/rock assets remain, under MIT.

## Original work (G13)

- Character designs: the pre-uniform Wayfarers kept for the dev lineup, and the part mixes,
  palettes, skin tones and hair colours throughout — `src/art/human.js`.
- **The two guides** (`src/art/guides.js`): the Tutor Guide and the Hint
  Guide. Their bodies, heads, hair and animations are the CC0 Quaternius parts listed
  above, recoloured. Everything they wear on top is modelled by script by G13: the Tutor's
  long robe skirt, bell sleeves, six-colour stole, mantle and crystal staff
  (`src/art/tutor-outfit.js`), and the Hint Guide's capelet and lantern
  (`src/art/prefect-outfit.js`). Their portraits are rendered in the game from the same 3D
  models (`src/art/portrait.js`). No AI models or textures.
- **The realm companions** (`src/art/companion.js`): the five CC0 Quaternius animals and
  the CC-BY owl above, re-shaded as realm spirits — crystal materials mixed from the realm
  palette with glowing eyes and horns, a crystal gorget and back crest hung off the
  model's own bones (the owl has no bones, so its pieces follow the nearest vertex), a
  drawn rune ring, rim light, a glow trail and motes, plus the idle/move/happy clip
  blending.
- **The academy uniform** (`src/art/uniform.js`): one cut for the whole college, worn by
  every player and student NPC. The cloth is CC0 Quaternius garment geometry with our
  recoloured maps; everything that carries a realm colour is our own geometry — the
  standing collar, tie and knot, front piping, cuff bands, house buckle, pleated skirt
  and the flowing cape with its realm hem. The **female cut** carries no trousers: the
  bare legs are cut out of the CC0 base character by bone weight, and the thigh-high
  stockings are that same cut pushed out along its normals, so they share its vertices
  and skin weights. The skirt and both capes are simulated (`src/art/cloth.js`): verlet
  strands driving a bone chain, with segment-versus-capsule collision against the legs.
  The chest badge paints the realm's own 32px
  mark onto a canvas by replaying its SVG through Path2D, so no image is fetched and no
  data: URL is involved.
- Character accessories modelled in code: knitted cowl scarf with trailing tail, crystal pendant, leather satchel with crystal vial, scholar's mantle and mortarboard.
- Head-onto-outfit assembly, animation state machine (locomotion blend with shared phase, one-shot gestures), scarf/cape secondary motion.
- Procedural house assembler on the 2 m kit grid, country themes, snow-cover and window-glow shading, instanced scattering (`src/engine/kit.js`).
- Realm landmarks in `public/assets/realms/*.gltf.json` — modelled by us in Blender from
  primitives with a Python script (no AI model generation), exported as GLB and converted by
  `tools/build_realm_assets.py`. Untextured: all colour comes from flat materials, which
  the realm shading in `src/scenes/realm-world.js` replaces at runtime. Authoring scripts
  live in `tools/blender/` (`_kit.py` plus one script per landmark), so every model can be
  rebuilt from source. Currently: `cognara-spire` (Cognara's Cognitive Citadel spire),
  `aegis-bastion` (Aegis Hold's watchtower), `forgehaven-foundry` (the Code Forge's
  furnace house), `axiom-library` (the Arcane Library's domed rotunda), `honeyvale-hive` (the Pattern
  Gardens' great hive), `voltreach-relay` (the Network Citadel's relay tower).
- Course library furniture in `public/assets/realms/library-props.gltf.json` — bookshelf,
  ladder, tables, lamps, lectern, study desk, chandelier, banner, globe, window, door and
  porch, modelled by us the same way (`tools/blender/library_interior.py`, no AI model
  generation). The room around them is built in code (`src/scenes/library-room.js`).
- House wardrobe in `public/assets/realms/house-props.gltf.json` — the mirror wardrobe the
  player edits their profile at, modelled by us the same way (`tools/blender/house_props.py`,
  no AI model generation).
- Realm worlds and architecture (`src/scenes/realm-world.js`) — the Cognitive Citadel's
  neural orb, floating platforms, waterfalls of light, data pylons and crystal halls; the
  Secure Fortress's rampart walls, firewall checkpoints, sentry beacons, ward dome and
  blockhouses; the Code Forge's molten channel, drive gears, steam vents, conveyor rails
  and workshops; the Arcane Library's open-air stacks, drifting tomes, lecterns, great
  orrery, road arches and scholar halls; the Pattern Gardens' hex planting terraces,
  pattern pillars, honeycomb trellises, pollen lights, bee paths and comb pavilions; the
  Network Citadel's node pylons, cable mesh with travelling packets, hub ring, dish
  arrays, marker buoys and node stations.
- Terrain, sky, water, world map islands, crystals, confusion wraiths, all UI, game logic, mock agents and mock data.
- Asset pipeline scripts in `tools/`.

## Attribution text shown in the game

"3D characters, animations, village and nature kits by Quaternius (CC0). Textures from BabylonJS Assets (CC BY 4.0), three.js examples (MIT) and Poly Haven (CC0). ez-tree demo assets by Daniel Greenheck (MIT). Fonts under the SIL Open Font License. Companion animals by Quaternius (CC0), via Poly Pizza. Cognara's owl: "Flying Owl" by Google Data Arts Team (CC BY 3.0), via Poly Pizza, modified. Realm landmarks, the library furniture and the house wardrobe modelled by us in Blender — no AI-generated models or textures."
