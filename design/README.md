# Design files

This folder holds design work for Crystal Realms. Nothing in it is loaded by the game and none of it goes into the build.

- `blender/` has the Blender files for the six realm landmarks, the course library interior, the house interior and one showcase scene.
- `references/` has the boards and notes we used for ideas.

## How each kind of asset was made

| Asset | How it was made | Where the source is |
|---|---|---|
| Realm landmarks (six buildings) | Built in Blender by a Python script that places simple shapes. No sculpting and no AI model generator. | `tools/blender/` (one script per landmark), converted for the game by `tools/build_realm_assets.py` |
| Library furniture (shelves, tables, lamps, lectern, door) | Built in Blender by a Python script that places simple shapes, the same way as the landmarks. The room itself (walls, floor, windows) is built in code. | `tools/blender/library_interior.py`, `src/art/blender-props.js`, `src/scenes/library-room.js` |
| House wardrobe (with the mirror door) | Built in Blender by a Python script, the same way as the library furniture. The house room is built in code. | `tools/blender/house_props.py`, `src/art/blender-props.js`, `src/scenes/house-profile.js` |
| Characters: bodies, outfits, hair | Quaternius CC0 packs. We cut, mixed and recoloured them. | `tools/build_chars.py`, `src/art/human.js` |
| Character animations | Quaternius CC0 animation library. We picked 23 clips and packed them into one file. | `tools/pack_clips.py` |
| Academy uniform | Quaternius CC0 clothing with our own recoloured cloth. The collar, tie, cape and badge are drawn in code. | `tools/build_chars.py`, `src/art/uniform.js`, `src/art/cloth.js` |
| Companions: wolf, stag, dragon, bee, spider | Quaternius CC0 models from Poly Pizza. We trimmed the animations and recoloured them in code. | `tools/build_pets.py`, `src/art/companion.js` |
| Companion: owl (Cognara) | "Flying Owl" by Google Data Arts Team, CC BY 3.0, from Poly Pizza. We split it into named parts and recoloured it in code like the others. | `tools/build_pets.py`, `src/art/companion.js` |
| Houses, props, trees, plants | Quaternius CC0 village and nature kits with our own colour variants. Houses are put together by code. | `tools/build_kits.py`, `src/engine/kit.js` |
| Ground textures, snow, plaster, palm leaf, flowers | Our own Python textures made from noise and simple drawing. | `tools/gen_textures.py` |
| Other textures: roof, wood, cloud, brick, planks, water, bark | Free textures from BabylonJS Assets, the three.js examples and Poly Haven. | Listed in `docs/THIRD_PARTY.md` |
| Grass clump and boulders | From the ez-tree demo assets (MIT licence). | Listed in `docs/THIRD_PARTY.md` |
| Realm emblems, small marks and pillar icons | SVG files written as code: shapes, paths and gradients. The Cognara and Aegis emblems are computed by a script. | `src/assets/realms/`, `tools/build_emblems.py` |
| Realm worlds, crystals, sky, water, terrain, particles | Drawn in code with three.js. | `src/scenes/`, `src/engine/`, `src/art/` |
| Screens, HUD and panels | HTML and CSS written by us. | `src/ui/` |
| Fonts | Open fonts from Fontsource (SIL Open Font License). | `package.json` |

The full file-by-file list is in `docs/ASSET_AUDIT.md`.

## Blender files

| File | What is in it |
|---|---|
| `blender/cognara-landmark.blend` | Cognara spire |
| `blender/aegis-landmark.blend` | Aegis Hold bastion |
| `blender/forgehaven-landmark.blend` | Forgehaven foundry |
| `blender/axiom-landmark.blend` | Axiom library |
| `blender/honeyvale-landmark.blend` | Honeyvale hive |
| `blender/voltreach-landmark.blend` | Voltreach relay tower |
| `blender/library-interior.blend` | The course library room with all its furniture, as the game puts it together (Forgehaven colours), with lights and two cameras |
| `blender/house-interior.blend` | The player's house with the new wardrobe in its corner, as the game puts it together, with lights and two cameras |
| `blender/crystal-realms-showcase.blend` | All six landmarks, the six companions, two students in uniform and the two guides (Tutor Guide and Hint Guide), with lights and three cameras |

Each file has a preview picture next to it with the same name and `.png`.

Things to know when you open them:

- All six landmark files were made by running the landmark's script from `tools/blender/` in Blender. The rebuilt models match the ones the game ships.
- The landmark files were built again after a fix in `tools/blender/_kit.py` that makes box faces point outwards. The shape is the same as the models the game ships, which were not exported again. The showcase file still holds the earlier copies.
- Landmarks use plain flat colours here. The game gives them their realm shading and glow when it loads them. In the showcase file only, the glowing parts were given a simple glow so they read on screen.
- The students, guides and companions in the showcase are copies taken from the running game in a standing pose. They are plain meshes with no skeleton, so they cannot be animated in Blender. The game files were only read, not changed.
- The library interior is a copy of the room taken from the running game, so the layout is exactly what the player walks in. The furniture in it comes from `tools/blender/library_interior.py`. The ceiling is in its own collection and is hidden in renders so the cameras can see in. The wood shows as a plain colour here; the game adds the wood texture.
- The house interior is also a copy of the room taken from the running game, without the player and companion. Only the wardrobe is a Blender model (`tools/blender/house_props.py`); it sits in its own collection. The cameras are `Camera_Room` and `Camera_Wardrobe`. The floor shows as a plain colour here; the game adds the plank texture.
- The showcase has three cameras: `Camera_Hero` (everything), `Camera_Characters` (students, guides and companions) and `Camera_Landmarks` (the six buildings from above).
- No AI generator was used for any of these files.

## Reference boards

**Used as reference only, not in the game.**

| File | What it is |
|---|---|
| `references/character-vision-board.png` | Character vision board: the student uniform and how each realm colours it |
| `references/realm-logos-board.png` | Realm logos board: the six realm emblems, names, mottos and colour swatches |

These two pictures were made to agree on a direction. We looked at them for ideas and for the colour swatches. They are not loaded by the game and are not in the build. Everything the game shows was rebuilt by the methods in the table above.

`references/INSPIRATION.md` lists the games whose art style inspired us.
