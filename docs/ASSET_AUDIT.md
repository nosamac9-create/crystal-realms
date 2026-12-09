# Asset audit

This is every asset file the game ships, with what it is, where it came from, its licence and how it was made.

- Files in `public/assets/`: 172
- Files in `src/assets/`: 36
- Font files added by the build: 20

## Result

- **No AI-generated assets.** By this we mean no file was made by an AI image, texture or 3D model generator. Every file is one of: a free third-party asset with a known licence, a file made by one of our scripts, a model built in Blender by script, or an SVG written as code.
- For third-party files this rests on the source: the Quaternius packs are hand-made low-poly art released as CC0, and each companion page on Poly Pizza was read before download and says nothing about AI generation.
- **The two reference boards are not in the build.** `design/references/character-vision-board.png` and `design/references/realm-logos-board.png` are reference images. The game does not import them. After `npm run build` there is no copy of them in `dist/`: the build has 17 PNG files and they are the same 17 that are in `public/assets/`.
- **Nothing has an unknown source.** A few files have a recorded source but a detail is missing. They are listed under "Things to check" below. None of them was replaced.

## Things to check

These files have a known source and licence. What is missing is one detail of how they got here.

| File | What is recorded | What is missing |
|---|---|---|
| `public/assets/realms/cognara-spire.gltf.json` | Built in Blender by script like the other five landmarks. The file was exported by Blender and has no textures. | The script was not saved in `tools/blender/`, so it cannot be rebuilt from source yet. |
| `public/assets/env/brick.jpg`, `brick_n.jpg`, `planks.jpg`, `planks_n.jpg` | From the three.js examples (MIT). | Upstream the files are called `brick_diffuse.jpg`, `brick_bump.jpg`, `hardwood2_diffuse.jpg` and `hardwood2_bump.jpg`. Ours were renamed and resized, and the two `_n` files look like the bump maps turned into normal maps. That step is not written down. |
| `public/assets/env/rockA_0.jpg`, `rockA_1.jpg`, `rockA_2.jpg`, `grass_blade.png` | From the ez-tree demo assets (MIT). | Upstream has the grass and rock models but not these as separate images, so they were most likely taken out of the models. That step is not written down. |
| `public/assets/env/roof.jpg`, `wood.jpg` | From BabylonJS Assets (CC BY 4.0). Files with these names exist upstream. | Ours are not byte-identical to upstream, most likely because they were resized. |
| `public/assets/env/bark_willow.jpg`, `bark_willow_n.jpg` | From Poly Haven (CC0). | Resized to 512, so not byte-identical to the download. |
| Character outfit parts and their textures | Quaternius, CC0. | The copy we downloaded came from a GitHub mirror with no licence file beside it. The licence was confirmed on the Quaternius itch.io page instead. Details are in `docs/THIRD_PARTY.md`. |
| `public/assets/chars/anims.json` | Packed by `tools/pack_clips.py` from the Quaternius animation library. | The in-between file with the 23 chosen clips is not kept in the project. |

## Files by group

### Character outfit parts (20 files)

- Source: Quaternius, Modular Character Outfits – Fantasy: https://quaternius.itch.io/modular-character-outfits-fantasy
- Licence: CC0 1.0
- How it was made: Third-party models. `tools/build_chars.py` removes the textures, compresses the mesh with gltfpack and wraps it as `.gltf.json`. The shapes are not changed.

| File | What it is |
|---|---|
| `public/assets/chars/Female_Peasant_Arms.gltf.json` | Peasant outfit, female: arms |
| `public/assets/chars/Female_Peasant_Body.gltf.json` | Peasant outfit, female: body |
| `public/assets/chars/Female_Peasant_Feet.gltf.json` | Peasant outfit, female: feet |
| `public/assets/chars/Female_Peasant_Legs.gltf.json` | Peasant outfit, female: legs |
| `public/assets/chars/Female_Ranger_Acc_Pauldrons.gltf.json` | Ranger outfit, female: acc pauldrons |
| `public/assets/chars/Female_Ranger_Arms.gltf.json` | Ranger outfit, female: arms |
| `public/assets/chars/Female_Ranger_Body.gltf.json` | Ranger outfit, female: body |
| `public/assets/chars/Female_Ranger_Feet.gltf.json` | Ranger outfit, female: feet |
| `public/assets/chars/Female_Ranger_Head_Hood.gltf.json` | Ranger outfit, female: head hood |
| `public/assets/chars/Female_Ranger_Legs.gltf.json` | Ranger outfit, female: legs |
| `public/assets/chars/Male_Peasant_Arms.gltf.json` | Peasant outfit, male: arms |
| `public/assets/chars/Male_Peasant_Body.gltf.json` | Peasant outfit, male: body |
| `public/assets/chars/Male_Peasant_Feet.gltf.json` | Peasant outfit, male: feet |
| `public/assets/chars/Male_Peasant_Legs.gltf.json` | Peasant outfit, male: legs |
| `public/assets/chars/Male_Ranger_Acc_Pauldron.gltf.json` | Ranger outfit, male: acc pauldron |
| `public/assets/chars/Male_Ranger_Arms.gltf.json` | Ranger outfit, male: arms |
| `public/assets/chars/Male_Ranger_Body.gltf.json` | Ranger outfit, male: body |
| `public/assets/chars/Male_Ranger_Feet_Boots.gltf.json` | Ranger outfit, male: feet boots |
| `public/assets/chars/Male_Ranger_Head_Hood.gltf.json` | Ranger outfit, male: head hood |
| `public/assets/chars/Male_Ranger_Legs.gltf.json` | Ranger outfit, male: legs |

### Character base bodies and hair (8 files)

- Source: Quaternius, Universal Base Characters: https://quaternius.com
- Licence: CC0 1.0
- How it was made: Third-party models, packed the same way by `tools/build_chars.py`. At runtime the game keeps only the head, eyes and brows of the body and puts them on the outfit.

| File | What it is |
|---|---|
| `public/assets/chars/Hair_Beard.gltf.json` | Hair: beard |
| `public/assets/chars/Hair_Buns.gltf.json` | Hair: buns |
| `public/assets/chars/Hair_Buzzed.gltf.json` | Hair: buzzed |
| `public/assets/chars/Hair_BuzzedFemale.gltf.json` | Hair: buzzed female |
| `public/assets/chars/Hair_Long.gltf.json` | Hair: long |
| `public/assets/chars/Hair_SimpleParted.gltf.json` | Hair: simple parted |
| `public/assets/chars/Superhero_Female_FullBody.gltf.json` | Base body, female |
| `public/assets/chars/Superhero_Male_FullBody.gltf.json` | Base body, male |

### Character animations (1 file)

- Source: Quaternius, Universal Animation Library 1 and 2: https://quaternius.com
- Licence: CC0 1.0
- How it was made: Third-party animation clips. We chose 23 clips and `tools/pack_clips.py` resamples them to 24 frames per second and packs them into one file.

| File | What it is |
|---|---|
| `public/assets/chars/anims.json` | 23 animation clips: idle, walk, jog, sprint, jump, talk and gestures |

### Character textures used as they are (outfit pack) (6 files)

- Source: Quaternius, Modular Character Outfits – Fantasy: https://quaternius.itch.io/modular-character-outfits-fantasy
- Licence: CC0 1.0
- How it was made: Third-party textures. `tools/build_chars.py` only resizes them and saves them as JPEG.

| File | What it is |
|---|---|
| `public/assets/chars/tex/T_Peasant_Normal.jpg` | Peasant: normal map |
| `public/assets/chars/tex/T_Peasant_ORM.jpg` | Peasant: roughness and metal map |
| `public/assets/chars/tex/T_Ranger_Normal.jpg` | Ranger: normal map |
| `public/assets/chars/tex/T_Ranger_ORM.jpg` | Ranger: roughness and metal map |
| `public/assets/chars/tex/T_Regular_Female_Normal.jpg` | Regular Female: normal map |
| `public/assets/chars/tex/T_Regular_Male_Normal.jpg` | Regular Male: normal map |

### Character textures used as they are (base pack) (7 files)

- Source: Quaternius, Universal Base Characters: https://quaternius.com
- Licence: CC0 1.0
- How it was made: Third-party textures. `tools/build_chars.py` only resizes them and saves them as JPEG.

| File | What it is |
|---|---|
| `public/assets/chars/tex/T_Eye_Brown.jpg` | Eye: colour map |
| `public/assets/chars/tex/T_Hair_1_BaseColor.jpg` | Hair 1: colour map |
| `public/assets/chars/tex/T_Hair_1_Normal.jpg` | Hair 1: normal map |
| `public/assets/chars/tex/T_Hair_2_BaseColor.jpg` | Hair 2: colour map |
| `public/assets/chars/tex/T_Hair_2_Normal.jpg` | Hair 2: normal map |
| `public/assets/chars/tex/T_Superhero_Female_Normal.jpg` | Superhero Female: normal map |
| `public/assets/chars/tex/T_Superhero_Male_Normal.jpg` | Superhero Male: normal map |

### Outfit colour variants (13 files)

- Source: Base image: Quaternius, Modular Character Outfits – Fantasy. Colours: ours.
- Licence: CC0 1.0 base, our edits
- How it was made: Modified. `tools/build_chars.py` shifts the hue, saturation and brightness of the pack's colour map to make each palette.

| File | What it is |
|---|---|
| `public/assets/chars/tex/peasant_base.jpg` | Peasant outfit colour map, pack colours, resized only |
| `public/assets/chars/tex/peasant_indigo.jpg` | Peasant outfit colour map, "indigo" palette |
| `public/assets/chars/tex/peasant_olive.jpg` | Peasant outfit colour map, "olive" palette |
| `public/assets/chars/tex/peasant_rust.jpg` | Peasant outfit colour map, "rust" palette |
| `public/assets/chars/tex/peasant_wayfarer.jpg` | Peasant outfit colour map, "wayfarer" palette |
| `public/assets/chars/tex/peasant_wine.jpg` | Peasant outfit colour map, "wine" palette |
| `public/assets/chars/tex/ranger_blossom.jpg` | Ranger outfit colour map, "blossom" palette |
| `public/assets/chars/tex/ranger_ember.jpg` | Ranger outfit colour map, "ember" palette |
| `public/assets/chars/tex/ranger_frost.jpg` | Ranger outfit colour map, "frost" palette |
| `public/assets/chars/tex/ranger_lagoon.jpg` | Ranger outfit colour map, "lagoon" palette |
| `public/assets/chars/tex/ranger_moss.jpg` | Ranger outfit colour map, "moss" palette |
| `public/assets/chars/tex/ranger_sand.jpg` | Ranger outfit colour map, "sand" palette |
| `public/assets/chars/tex/ranger_wayfarer.jpg` | Ranger outfit colour map, "wayfarer" palette |

### Academy uniform cloth (3 files)

- Source: Base image: Quaternius, Modular Character Outfits – Fantasy. Colours: ours.
- Licence: CC0 1.0 base, our edits
- How it was made: Modified. `tools/build_chars.py` recolours the Ranger and Peasant colour maps to navy, charcoal and white.

| File | What it is |
|---|---|
| `public/assets/chars/tex/academy_coat.jpg` | Uniform coat cloth |
| `public/assets/chars/tex/academy_shirt.jpg` | Uniform shirt cloth |
| `public/assets/chars/tex/academy_trouser.jpg` | Uniform trouser cloth |

### Skin tones (16 files)

- Source: Base image: Quaternius (head from Universal Base Characters, body from Modular Character Outfits). Tones: ours.
- Licence: CC0 1.0 base, our edits
- How it was made: Modified. `tools/build_chars.py` makes four skin tones from the pack's skin texture, the same way for head and body so they match.

| File | What it is |
|---|---|
| `public/assets/chars/tex/head_f_deep.jpg` | Head skin, female, deep tone |
| `public/assets/chars/tex/head_f_light.jpg` | Head skin, female, light tone |
| `public/assets/chars/tex/head_f_olive.jpg` | Head skin, female, olive tone |
| `public/assets/chars/tex/head_f_warm.jpg` | Head skin, female, warm tone |
| `public/assets/chars/tex/head_m_deep.jpg` | Head skin, male, deep tone |
| `public/assets/chars/tex/head_m_light.jpg` | Head skin, male, light tone |
| `public/assets/chars/tex/head_m_olive.jpg` | Head skin, male, olive tone |
| `public/assets/chars/tex/head_m_warm.jpg` | Head skin, male, warm tone |
| `public/assets/chars/tex/skin_f_deep.jpg` | Body skin, female, deep tone |
| `public/assets/chars/tex/skin_f_light.jpg` | Body skin, female, light tone |
| `public/assets/chars/tex/skin_f_olive.jpg` | Body skin, female, olive tone |
| `public/assets/chars/tex/skin_f_warm.jpg` | Body skin, female, warm tone |
| `public/assets/chars/tex/skin_m_deep.jpg` | Body skin, male, deep tone |
| `public/assets/chars/tex/skin_m_light.jpg` | Body skin, male, light tone |
| `public/assets/chars/tex/skin_m_olive.jpg` | Body skin, male, olive tone |
| `public/assets/chars/tex/skin_m_warm.jpg` | Body skin, male, warm tone |

### Village and nature kits (2 files)

- Source: Quaternius, Medieval Village MegaKit and Stylized Nature MegaKit: https://quaternius.com
- Licence: CC0 1.0
- How it was made: Third-party models. `tools/build_kits.py` merges the pieces into one file per kit, compresses it with gltfpack and wraps it as `.gltf.json`.

| File | What it is |
|---|---|
| `public/assets/kits/nature.gltf.json` | Trees, bushes, plants, rocks and path stones in one file |
| `public/assets/kits/village.gltf.json` | 67 house pieces and props in one file |

### Village kit textures used as they are (13 files)

- Source: Quaternius, Medieval Village MegaKit: https://quaternius.com
- Licence: CC0 1.0
- How it was made: Third-party textures. `tools/build_kits.py` only resizes and re-saves them.

| File | What it is |
|---|---|
| `public/assets/kits/tex/T_Brick_BaseColor.jpg` | Brick: colour map |
| `public/assets/kits/tex/T_Brick_Normal.jpg` | Brick: normal map |
| `public/assets/kits/tex/T_MetalOrnaments_BaseColor.jpg` | Metal Ornaments: colour map |
| `public/assets/kits/tex/T_Plaster_Normal.jpg` | Plaster: normal map |
| `public/assets/kits/tex/T_RedBrick_BaseColor.jpg` | Red Brick: colour map |
| `public/assets/kits/tex/T_RockTrim_BaseColor.jpg` | Rock Trim: colour map |
| `public/assets/kits/tex/T_RockTrim_Normal.jpg` | Rock Trim: normal map |
| `public/assets/kits/tex/T_RoundTiles_Normal.jpg` | Round Tiles: normal map |
| `public/assets/kits/tex/T_UnevenBrick_BaseColor.jpg` | Uneven Brick: colour map |
| `public/assets/kits/tex/T_UnevenBrick_Normal.jpg` | Uneven Brick: normal map |
| `public/assets/kits/tex/T_VineLeaf.png` | Vine Leaf: colour map |
| `public/assets/kits/tex/T_WoodTrim_BaseColor.jpg` | Wood Trim: colour map |
| `public/assets/kits/tex/T_WoodTrim_Normal.jpg` | Wood Trim: normal map |

### Roof and plaster colour variants (13 files)

- Source: Base image: Quaternius, Medieval Village MegaKit. Colours: ours.
- Licence: CC0 1.0 base, our edits
- How it was made: Modified. `tools/build_kits.py` recolours the pack's roof tile and plaster maps, one colour per realm.

| File | What it is |
|---|---|
| `public/assets/kits/tex/plaster_cream.jpg` | Wall plaster, cream |
| `public/assets/kits/tex/plaster_ochre.jpg` | Wall plaster, ochre |
| `public/assets/kits/tex/plaster_rose.jpg` | Wall plaster, rose |
| `public/assets/kits/tex/plaster_sky.jpg` | Wall plaster, sky |
| `public/assets/kits/tex/plaster_stone.jpg` | Wall plaster, stone |
| `public/assets/kits/tex/plaster_white.jpg` | Wall plaster, white |
| `public/assets/kits/tex/roof_coral.jpg` | Roof tiles, coral |
| `public/assets/kits/tex/roof_moss.jpg` | Roof tiles, moss |
| `public/assets/kits/tex/roof_sand.jpg` | Roof tiles, sand |
| `public/assets/kits/tex/roof_slate.jpg` | Roof tiles, slate |
| `public/assets/kits/tex/roof_teal.jpg` | Roof tiles, teal |
| `public/assets/kits/tex/roof_terracotta.jpg` | Roof tiles, terracotta |
| `public/assets/kits/tex/roof_wine.jpg` | Roof tiles, wine |

### Nature kit textures used as they are (16 files)

- Source: Quaternius, Stylized Nature MegaKit: https://quaternius.com
- Licence: CC0 1.0
- How it was made: Third-party textures. `tools/build_kits.py` only resizes and re-saves them.

| File | What it is |
|---|---|
| `public/assets/kits/tex/Bark_DeadTree.jpg` | Bark Dead Tree: colour map |
| `public/assets/kits/tex/Bark_DeadTree_Normal.jpg` | Bark Dead Tree: normal map |
| `public/assets/kits/tex/Bark_NormalTree.jpg` | Bark Normal Tree: colour map |
| `public/assets/kits/tex/Bark_NormalTree_Normal.jpg` | Bark Normal Tree: normal map |
| `public/assets/kits/tex/Bark_TwistedTree.jpg` | Bark Twisted Tree: colour map |
| `public/assets/kits/tex/Bark_TwistedTree_Normal.jpg` | Bark Twisted Tree: normal map |
| `public/assets/kits/tex/Flowers.png` | Flowers: colour map |
| `public/assets/kits/tex/Grass.png` | Grass: colour map |
| `public/assets/kits/tex/Leaf_Pine_C.png` | Leaf Pine: colour map |
| `public/assets/kits/tex/Leaves.png` | Leaves: colour map |
| `public/assets/kits/tex/Leaves_NormalTree_C.png` | Leaves Normal Tree: colour map |
| `public/assets/kits/tex/Leaves_TwistedTree_C.png` | Leaves Twisted Tree: colour map |
| `public/assets/kits/tex/Mushrooms.jpg` | Mushrooms: colour map |
| `public/assets/kits/tex/PathRocks_Diffuse.jpg` | Path Rocks: colour map |
| `public/assets/kits/tex/Rocks_Desert_Diffuse.jpg` | Rocks Desert: colour map |
| `public/assets/kits/tex/Rocks_Diffuse.jpg` | Rocks: colour map |

### Leaf colour variants (6 files)

- Source: Base image: Quaternius, Stylized Nature MegaKit. Colours: ours.
- Licence: CC0 1.0 base, our edits
- How it was made: Modified. `tools/build_kits.py` recolours the pack's leaf textures.

| File | What it is |
|---|---|
| `public/assets/kits/tex/Leaves_NormalTree_autumn.png` | Leaves Normal Tree, autumn |
| `public/assets/kits/tex/Leaves_NormalTree_blossom.png` | Leaves Normal Tree, blossom |
| `public/assets/kits/tex/Leaves_NormalTree_dry.png` | Leaves Normal Tree, dry |
| `public/assets/kits/tex/Leaves_NormalTree_gold.png` | Leaves Normal Tree, gold |
| `public/assets/kits/tex/Leaves_TwistedTree_blossom.png` | Leaves Twisted Tree, blossom |
| `public/assets/kits/tex/Leaves_TwistedTree_deep.png` | Leaves Twisted Tree, deep |

### Companion animals (5 files)

- Source: Quaternius, from Poly Pizza (link per file below)
- Licence: CC0 1.0
- How it was made: Third-party rigged models. `tools/build_pets.py` keeps three or four animation clips, drops the rest and wraps the file as `.gltf.json`. The game recolours them in code.

| File | What it is |
|---|---|
| `public/assets/pets/bee.gltf.json` | Bee companion, rigged and animated. https://poly.pizza/m/42djT5zJnx |
| `public/assets/pets/dragon.gltf.json` | Dragon companion, rigged and animated. https://poly.pizza/m/3rUm1cN3yp |
| `public/assets/pets/spider.gltf.json` | Spider companion, rigged and animated. https://poly.pizza/m/yRYJiAJyiM |
| `public/assets/pets/stag.gltf.json` | Stag companion, rigged and animated. https://poly.pizza/m/tQdzbZ1Cmw |
| `public/assets/pets/wolf.gltf.json` | Wolf companion, rigged and animated. https://poly.pizza/m/P1gU3Qkr9r |

### Realm landmarks (6 files)

- Source: Ours
- Licence: Ours
- How it was made: Built in Blender by a Python script that places simple shapes (`tools/blender/`), exported as GLB and wrapped as `.gltf.json` by `tools/build_realm_assets.py`. No textures. The `.blend` files are in `design/blender/`.

| File | What it is |
|---|---|
| `public/assets/realms/aegis-bastion.gltf.json` | Aegis Hold: bastion watchtower (`tools/blender/aegis_bastion.py`) |
| `public/assets/realms/axiom-library.gltf.json` | Axiom: domed library (`tools/blender/axiom_library.py`) |
| `public/assets/realms/cognara-spire.gltf.json` | Cognara: the Cognitive Citadel spire. Built in Blender by script, but that script was not saved (see "Things to check") |
| `public/assets/realms/forgehaven-foundry.gltf.json` | Forgehaven: foundry (`tools/blender/forgehaven_foundry.py`) |
| `public/assets/realms/honeyvale-hive.gltf.json` | Honeyvale: great hive (`tools/blender/honeyvale_hive.py`) |
| `public/assets/realms/voltreach-relay.gltf.json` | Voltreach: relay tower (`tools/blender/voltreach_relay.py`) |

### Our own textures (17 files)

- Source: Ours
- Licence: Ours
- How it was made: Made by `tools/gen_textures.py` from maths: layered noise, cell patterns and simple drawing. No photos.

| File | What it is |
|---|---|
| `public/assets/env/cobble.jpg` | Cobblestone path, colour |
| `public/assets/env/cobble_n.jpg` | Cobblestone path, normal map |
| `public/assets/env/cracked.jpg` | Cracked dry earth |
| `public/assets/env/dirt.jpg` | Soil, colour |
| `public/assets/env/dirt_n.jpg` | Soil, normal map |
| `public/assets/env/flowers.png` | Small flowers, four in one image |
| `public/assets/env/grass.jpg` | Grass ground, colour |
| `public/assets/env/grass2.jpg` | Lush grass ground, colour |
| `public/assets/env/grass_n.jpg` | Grass ground, normal map |
| `public/assets/env/palm_frond.png` | Palm leaf |
| `public/assets/env/plaster.jpg` | Wall plaster, colour |
| `public/assets/env/plaster_n.jpg` | Wall plaster, normal map |
| `public/assets/env/rock.jpg` | Cliff rock, colour |
| `public/assets/env/rock_n.jpg` | Cliff rock, normal map |
| `public/assets/env/sand.jpg` | Sand |
| `public/assets/env/snow.jpg` | Snow, colour |
| `public/assets/env/snow_n.jpg` | Snow, normal map |

### BabylonJS textures (3 files)

- Source: BabylonJS Assets: https://github.com/BabylonJS/Assets (folder `textures/`)
- Licence: CC BY 4.0 (credit required, shown in the in-game Credits)
- How it was made: Third-party textures.

| File | What it is |
|---|---|
| `public/assets/env/cloud.png` | Cloud. Same file, byte for byte, as `textures/cloud.png` upstream |
| `public/assets/env/roof.jpg` | Roof tiles texture. Upstream name `textures/roof.jpg` (see "Things to check") |
| `public/assets/env/wood.jpg` | Wood texture. Upstream name `textures/wood.jpg` (see "Things to check") |

### three.js example textures (5 files)

- Source: three.js: https://github.com/mrdoob/three.js (folder `examples/textures/`)
- Licence: MIT
- How it was made: Third-party textures.

| File | What it is |
|---|---|
| `public/assets/env/brick.jpg` | Brick wall, colour. Renamed and resized (see "Things to check") |
| `public/assets/env/brick_n.jpg` | Brick wall, normal map. Renamed and converted (see "Things to check") |
| `public/assets/env/planks.jpg` | Wooden floor planks, colour. Renamed and resized (see "Things to check") |
| `public/assets/env/planks_n.jpg` | Wooden floor planks, normal map. Renamed and converted (see "Things to check") |
| `public/assets/env/waternormals.jpg` | Water ripples, normal map. Same file, byte for byte, as `examples/textures/waternormals.jpg` upstream |

### Poly Haven texture (2 files)

- Source: Poly Haven: https://polyhaven.com (texture "bark_willow")
- Licence: CC0 1.0
- How it was made: Third-party texture, resized to 512.

| File | What it is |
|---|---|
| `public/assets/env/bark_willow.jpg` | Willow bark for palm trunks, colour |
| `public/assets/env/bark_willow_n.jpg` | Willow bark for palm trunks, normal map |

### ez-tree demo assets (9 files)

- Source: ez-tree by Daniel Greenheck: https://github.com/dgreenheck/ez-tree
- Licence: MIT (licence file ships next to them)
- How it was made: Third-party models and textures, re-encoded only.

| File | What it is |
|---|---|
| `public/assets/env/EZTREE_LICENSE.txt` | The MIT licence text for these files |
| `public/assets/env/grass.gltf.json` | Grass clump model |
| `public/assets/env/grass_blade.png` | Grass blade texture (see "Things to check") |
| `public/assets/env/rock1.gltf.json` | Boulder model 1 |
| `public/assets/env/rock2.gltf.json` | Boulder model 2 |
| `public/assets/env/rock3.gltf.json` | Boulder model 3 |
| `public/assets/env/rockA_0.jpg` | Boulder texture (see "Things to check") |
| `public/assets/env/rockA_1.jpg` | Boulder texture (see "Things to check") |
| `public/assets/env/rockA_2.jpg` | Boulder texture (see "Things to check") |

### Text files (1 file)

- Source: Ours
- Licence: Ours
- How it was made: Written by us.

| File | What it is |
|---|---|
| `public/assets/CREDITS.md` | Short credits list that ships with the assets |

### Realm emblems (6 files)

- Source: Ours
- Licence: Ours
- How it was made: SVG files: shapes, paths and gradients written as code. No picture is embedded in them.

| File | What it is |
|---|---|
| `src/assets/realms/aegis-emblem.svg` | Aegis emblem. Computed by `tools/build_emblems.py`. |
| `src/assets/realms/axiom-emblem.svg` | Axiom emblem. |
| `src/assets/realms/cognara-emblem.svg` | Cognara emblem. Computed by `tools/build_emblems.py`. |
| `src/assets/realms/forgehaven-emblem.svg` | Forgehaven emblem. |
| `src/assets/realms/honeyvale-emblem.svg` | Honeyvale emblem. |
| `src/assets/realms/voltreach-emblem.svg` | Voltreach emblem. |

### Small realm marks (6 files)

- Source: Ours
- Licence: Ours
- How it was made: SVG files written as code. A simpler version of each emblem for small sizes.

| File | What it is |
|---|---|
| `src/assets/realms/aegis-mark.svg` | Aegis mark |
| `src/assets/realms/axiom-mark.svg` | Axiom mark |
| `src/assets/realms/cognara-mark.svg` | Cognara mark |
| `src/assets/realms/forgehaven-mark.svg` | Forgehaven mark |
| `src/assets/realms/honeyvale-mark.svg` | Honeyvale mark |
| `src/assets/realms/voltreach-mark.svg` | Voltreach mark |

### Pillar icons (24 files)

- Source: Ours
- Licence: Ours
- How it was made: SVG line icons written as code. Four per realm.

| File | What it is |
|---|---|
| `src/assets/realms/pillars/aegis-defense.svg` | Aegis: defense |
| `src/assets/realms/pillars/aegis-detection.svg` | Aegis: detection |
| `src/assets/realms/pillars/aegis-identity.svg` | Aegis: identity |
| `src/assets/realms/pillars/aegis-protection.svg` | Aegis: protection |
| `src/assets/realms/pillars/axiom-algorithm.svg` | Axiom: algorithm |
| `src/assets/realms/pillars/axiom-computation.svg` | Axiom: computation |
| `src/assets/realms/pillars/axiom-data.svg` | Axiom: data |
| `src/assets/realms/pillars/axiom-structure.svg` | Axiom: structure |
| `src/assets/realms/pillars/cognara-autonomy.svg` | Cognara: autonomy |
| `src/assets/realms/pillars/cognara-inference.svg` | Cognara: inference |
| `src/assets/realms/pillars/cognara-learning.svg` | Cognara: learning |
| `src/assets/realms/pillars/cognara-prediction.svg` | Cognara: prediction |
| `src/assets/realms/pillars/forgehaven-build.svg` | Forgehaven: build |
| `src/assets/realms/pillars/forgehaven-design.svg` | Forgehaven: design |
| `src/assets/realms/pillars/forgehaven-develop.svg` | Forgehaven: develop |
| `src/assets/realms/pillars/forgehaven-maintain.svg` | Forgehaven: maintain |
| `src/assets/realms/pillars/honeyvale-analysis.svg` | Honeyvale: analysis |
| `src/assets/realms/pillars/honeyvale-insights.svg` | Honeyvale: insights |
| `src/assets/realms/pillars/honeyvale-modeling.svg` | Honeyvale: modeling |
| `src/assets/realms/pillars/honeyvale-patterns.svg` | Honeyvale: patterns |
| `src/assets/realms/pillars/voltreach-communication.svg` | Voltreach: communication |
| `src/assets/realms/pillars/voltreach-infrastructure.svg` | Voltreach: infrastructure |
| `src/assets/realms/pillars/voltreach-networking.svg` | Voltreach: networking |
| `src/assets/realms/pillars/voltreach-systems.svg` | Voltreach: systems |

### Fonts (20 files)

- Source: Fontsource npm packages `@fontsource/cormorant-garamond`, `@fontsource/alegreya-sans` and `@fontsource/ibm-plex-sans-arabic`: https://fontsource.org
- Licence: SIL Open Font License 1.1
- How it was made: Third-party fonts, not changed. They are imported in `src/main.js` and the build copies them into `dist/assets/`. Each weight ships as a `.woff2` file and a `.woff` file.

| Font | Weights | What it is used for |
|---|---|---|
| Cormorant Garamond (Latin) | 500, 600, 700 | Titles and headings |
| Alegreya Sans (Latin) | 400, 500, 700, 800 | Body text and buttons |
| IBM Plex Sans Arabic (Arabic) | 400, 500, 600 | Arabic text |

## Code libraries

The build also contains code libraries (three.js, Rapier, GSAP). They are code, not art. Their licences are in `docs/THIRD_PARTY.md`.

## How this list was checked

- Every file under `public/assets/` and `src/assets/` was matched to a group. The list has no leftovers.
- Each group was matched to the script that writes those files, by reading the scripts in `tools/`.
- The five landmark scripts were run again in Blender and gave models with the same vertex counts as the shipped files.
- `cloud.png` and `waternormals.jpg` were compared with the upstream repositories and are the same files.
- All 36 SVG files were searched for embedded pictures. There are none.
- `dist/` was searched for the reference boards after a fresh build. They are not there.
