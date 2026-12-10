"""Pack CC0 Quaternius kits (Medieval Village MegaKit, Stylized Nature MegaKit) into two
compressed glTF bundles + texture sets, with our own per-country colour variants.
Output: public/assets/kits/{village,nature}.gltf.json and public/assets/kits/tex/*"""
import json, os, glob, subprocess, base64, struct, shutil, sys
import numpy as np
from PIL import Image
import matplotlib.colors as mc

# ---- paths -------------------------------------------------------------
# Source packs live OUTSIDE the project (they are ~450 MB of CC0 archives and are
# never committed). Override with CR_SOURCE_PACKS if you unpack them elsewhere.
# See docs/THIRD_PARTY.md for the pack list and the mirrors they were cloned from.
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_ROOT = os.environ.get('CR_SOURCE_PACKS', os.path.expanduser('~/Projects/Crystal Project/source-packs'))
OUT = os.path.join(HERE, 'public/assets/kits'); TEX = OUT + '/tex'; os.makedirs(TEX, exist_ok=True)
VIL = SRC_ROOT + '/village/glTF'
NAT = SRC_ROOT + '/nature/Stylized_Nature_MegaKitStandard'
STAGE = os.environ.get('CR_STAGE', '/tmp/cr-stage'); os.makedirs(STAGE, exist_ok=True)
GLTFPACK = ['npx', '-y', 'gltfpack']
for p in (VIL, NAT):
    if not os.path.isdir(p): sys.exit(f'missing source pack: {p}\nset CR_SOURCE_PACKS or see docs/THIRD_PARTY.md')

def merge(files, out):
    M = {'asset': {'version': '2.0'}, 'scenes': [{'nodes': []}], 'scene': 0, 'nodes': [], 'meshes': [], 'accessors': [], 'bufferViews': [], 'materials': [], 'buffers': []}
    blob = bytearray(); matidx = {}
    for name, f in files:
        J = json.load(open(f)); d = os.path.dirname(f)
        bufs = [open(os.path.join(d, b['uri']), 'rb').read() for b in J['buffers']]
        boff = []
        for b in bufs:
            while len(blob) % 4: blob.append(0)
            boff.append(len(blob)); blob += b
        bv0 = len(M['bufferViews'])
        for bv in J['bufferViews']: nb = dict(bv); nb['buffer'] = 0; nb['byteOffset'] = bv.get('byteOffset', 0) + boff[bv['buffer']]; M['bufferViews'].append(nb)
        ac0 = len(M['accessors'])
        for a in J['accessors']: na = dict(a); na['bufferView'] = a['bufferView'] + bv0; M['accessors'].append(na)
        lm = {}
        for i, m in enumerate(J.get('materials', [])):
            if m['name'] not in matidx:
                nm = {k: v for k, v in m.items() if k not in ('normalTexture', 'occlusionTexture', 'emissiveTexture')}
                pbr = dict(nm.get('pbrMetallicRoughness', {})); pbr.pop('baseColorTexture', None); pbr.pop('metallicRoughnessTexture', None); nm['pbrMetallicRoughness'] = pbr
                matidx[m['name']] = len(M['materials']); M['materials'].append(nm)
            lm[i] = matidx[m['name']]
        me0 = len(M['meshes'])
        for m in J['meshes']:
            prims = []
            for p in m['primitives']:
                np_ = {'attributes': {k: v + ac0 for k, v in p['attributes'].items()}}
                if 'indices' in p: np_['indices'] = p['indices'] + ac0
                if 'material' in p: np_['material'] = lm[p['material']]
                prims.append(np_)
            M['meshes'].append({'name': m.get('name', ''), 'primitives': prims})
        nd0 = len(M['nodes'])
        for n in J['nodes']:
            nn = {k: v for k, v in n.items() if k in ('translation', 'rotation', 'scale', 'matrix', 'name')}
            if 'mesh' in n: nn['mesh'] = n['mesh'] + me0
            if 'children' in n: nn['children'] = [c + nd0 for c in n['children']]
            M['nodes'].append(nn)
        root = {'name': name, 'children': [r + nd0 for r in J['scenes'][J.get('scene', 0)]['nodes']]}
        M['scenes'][0]['nodes'].append(len(M['nodes'])); M['nodes'].append(root)
    M['buffers'] = [{'byteLength': len(blob), 'uri': '_merged.bin'}]
    open(STAGE + '/_merged.bin', 'wb').write(blob); json.dump(M, open(STAGE + '/_merged.gltf', 'w'))
    subprocess.run(GLTFPACK + ['-i', STAGE + '/_merged.gltf', '-o', STAGE + '/_merged.glb', '-cc', '-kn', '-km', '-kv', '-vtf'], check=True)
    d = open(STAGE + '/_merged.glb', 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; G = json.loads(d[20:20 + jl]); off = 20 + jl; bl = struct.unpack('<I', d[off:off + 4])[0]; binb = d[off + 8:off + 8 + bl]
    for b in G['buffers']:
        if 'uri' not in b and not b.get('extensions', {}).get('EXT_meshopt_compression', {}).get('fallback'):
            b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binb).decode(); break
    json.dump(G, open(out, 'w'), separators=(',', ':')); print(out, os.path.getsize(out))

V = ['Wall_Plaster_Straight', 'Wall_Plaster_Window_Wide_Round', 'Wall_Plaster_Window_Thin_Round', 'Wall_Plaster_Window_Wide_Flat', 'Wall_Plaster_Door_Round', 'Wall_Plaster_Door_Flat', 'Wall_Plaster_WoodGrid',
     'Wall_UnevenBrick_Straight', 'Wall_UnevenBrick_Window_Wide_Round', 'Wall_UnevenBrick_Window_Thin_Round', 'Wall_UnevenBrick_Door_Round', 'Wall_UnevenBrick_Door_Flat', 'Wall_Arch',
     'Corner_Exterior_Wood', 'Corner_Exterior_Brick', 'Wall_BottomCover', 'Door_1_Round', 'Door_2_Round', 'Door_1_Flat', 'Door_4_Flat',
     'Window_Wide_Round1', 'Window_Thin_Round1', 'Window_Wide_Flat1', 'WindowShutters_Wide_Round_Open', 'WindowShutters_Thin_Round_Open', 'WindowShutters_Wide_Flat_Open', 'WindowShutters_Wide_Round_Closed',
     'Roof_RoundTiles_4x4', 'Roof_RoundTiles_4x6', 'Roof_RoundTiles_4x8', 'Roof_RoundTiles_6x6', 'Roof_RoundTiles_6x8', 'Roof_RoundTiles_6x10', 'Roof_RoundTiles_8x8', 'Roof_RoundTiles_8x10', 'Roof_Tower_RoundTiles',
     'Roof_Front_Brick4', 'Roof_Front_Brick6', 'Roof_Front_Brick8', 'Roof_Dormer_RoundTile', 'Prop_Chimney', 'Prop_Chimney2', 'Balcony_Simple_Straight', 'Balcony_Cross_Straight',
     'Overhang_Plaster_Long', 'Overhang_Roof_Plaster', 'Roof_Wooden_2x1', 'Stairs_Exterior_Straight', 'Stairs_Exterior_Platform', 'Floor_WoodDark', 'Floor_Brick', 'Floor_UnevenBrick', 'Floor_RedBrick',
     'Prop_Crate', 'Prop_Wagon', 'Prop_Brick1', 'Prop_Brick2', 'Prop_Vine1', 'Prop_Vine2', 'Prop_Vine4', 'Prop_Vine5', 'Prop_WoodenFence_Single', 'Prop_WoodenFence_Extension1', 'Prop_MetalFence_Ornament', 'Prop_MetalFence_Simple', 'Prop_Support', 'Prop_ExteriorBorder_Straight1', 'Prop_ExteriorBorder_Corner']
N = [os.path.basename(f)[:-5] for f in sorted(glob.glob(NAT + '/glTF/*.gltf'))]
if 'tex' not in sys.argv and 'leaf' not in sys.argv:
    merge([(n, f'{VIL}/{n}.gltf') for n in V], OUT + '/village.gltf.json')
    merge([(n, f'{NAT}/glTF/{n}.gltf') for n in N], OUT + '/nature.gltf.json')

# ---------------- textures ----------------
def fit(src, dst, size, fmt='jpg', q=86):
    im = Image.open(src); im = im.convert('RGBA' if fmt == 'png' and im.mode in ('RGBA', 'LA', 'P') else 'RGB'); im = im.resize((size, size), Image.LANCZOS)
    if fmt == 'png': im.save(dst, optimize=True)
    # Normal maps go out as 4:4:4 JPEG (no chroma subsampling): measured mean angular
    # error ~1 deg, invisible in shading, for a third of the PNG bytes.
    elif '_Normal' in dst: im.save(dst, quality=95, subsampling=0, optimize=True)
    else: im.save(dst, quality=q)
VT = os.path.dirname(VIL) + '/glTF/'
# Sizes: 2048 colour / 1024 normal for anything the player walks up to (walls, roofs,
# bark), 1024 for small props. Every size is capped at the pack's own native resolution —
# upscaling past it would quadruple the download for invented detail. The packs ship
# building and bark maps at 2048, but several leaf atlases only at 1024 (noted below).
for n, s in [('T_WoodTrim_BaseColor', 2048), ('T_RockTrim_BaseColor', 2048), ('T_Brick_BaseColor', 2048), ('T_RedBrick_BaseColor', 2048), ('T_UnevenBrick_BaseColor', 2048), ('T_MetalOrnaments_BaseColor', 1024)]:
    fit(VT + n + '.png', f'{TEX}/{n}.jpg', s)
for n in ['T_WoodTrim_Normal', 'T_RockTrim_Normal', 'T_Brick_Normal', 'T_UnevenBrick_Normal', 'T_Plaster_Normal', 'T_RoundTiles_Normal']: fit(VT + n + '.png', f'{TEX}/{n}.jpg', 1024)
fit(VT + 'T_VineLeaf_png.png', f'{TEX}/T_VineLeaf.png', 512, 'png')  # native 512
def hsvmap(src, dst, fn, size=2048):
    im = Image.open(src).convert('RGB').resize((size, size), Image.LANCZOS); h = mc.rgb_to_hsv(np.asarray(im, dtype=np.float32) / 255); h = fn(h)
    Image.fromarray((np.clip(mc.hsv_to_rgb(np.clip(h, 0, 1)), 0, 1) * 255).astype(np.uint8)).save(dst, quality=86)
def recol(hue, sat=1.0, val=1.0, sadd=0.0):
    def f(h):
        h = h.copy(); h[..., 0] = np.where(h[..., 1] > 0.12, hue, h[..., 0]) if hue is not None else h[..., 0]; h[..., 1] = h[..., 1] * sat + sadd; h[..., 2] = h[..., 2] * val; return h
    return f
# roof tile palettes — one per country (our colour design)
for name, fn in {'terracotta': recol(None), 'slate': recol(0.6, 0.45, 0.62), 'moss': recol(0.3, 0.55, 0.62), 'coral': recol(0.97, 0.62, 1.08), 'sand': recol(0.07, 0.6, 1.1), 'teal': recol(0.5, 0.6, 0.72), 'wine': recol(0.99, 0.75, 0.62)}.items():
    hsvmap(VT + 'T_RoundTiles_BaseColor.png', f'{TEX}/roof_{name}.jpg', fn)
for name, fn in {'cream': recol(None), 'white': recol(None, 0.35, 1.08), 'ochre': recol(0.09, 1.6, 1.0, 0.08), 'sky': recol(0.56, 0.9, 1.04, 0.05), 'rose': recol(0.98, 1.1, 1.04, 0.04), 'stone': recol(0.1, 0.4, 0.86)}.items():
    hsvmap(VT + 'T_Plaster_BaseColor.png', f'{TEX}/plaster_{name}.jpg', fn)
NT = NAT + '/Textures/'
for n, s, f in [('Bark_NormalTree', 2048, 'jpg'), ('Bark_DeadTree', 2048, 'jpg'), ('Bark_TwistedTree', 2048, 'jpg'), ('Mushrooms', 1024, 'jpg'), ('PathRocks_Diffuse', 1024, 'jpg'), ('Rocks_Diffuse', 2048, 'jpg'), ('Rocks_Desert_Diffuse', 2048, 'jpg'),
                ('Bark_NormalTree_Normal', 1024, 'jpg'), ('Bark_DeadTree_Normal', 1024, 'jpg'), ('Bark_TwistedTree_Normal', 1024, 'jpg'),
                # These four leaf atlases ship at 1024 in the pack, so 1024 IS native here.
                ('Leaves_NormalTree_C', 1024, 'png'), ('Leaves_TwistedTree_C', 1024, 'png'), ('Leaf_Pine_C', 2048, 'png'), ('Leaves', 2048, 'png'), ('Flowers', 1024, 'png'), ('Grass', 512, 'png')]:
    fit(NT + n + '.png', f'{TEX}/{n}.{f}', s, f)
print('textures', len(os.listdir(TEX)))
# foliage colour variants (our palettes per country)
def leafvar(src, dst, hue, sat=1.0, val=1.0):
    im = Image.open(src).convert('RGBA').resize((1024, 1024), Image.LANCZOS); a = np.asarray(im, dtype=np.float32) / 255
    h = mc.rgb_to_hsv(a[..., :3]); h[..., 0] = hue; h[..., 1] = np.clip(h[..., 1] * sat, 0, 1); h[..., 2] = np.clip(h[..., 2] * val, 0, 1)
    out = np.concatenate([mc.hsv_to_rgb(h), a[..., 3:]], -1); Image.fromarray((out * 255).astype(np.uint8)).save(dst, optimize=True)
leafvar(NT + 'Leaves_NormalTree_C.png', f'{TEX}/Leaves_NormalTree_autumn.png', 0.075, 1.15, 1.25)
leafvar(NT + 'Leaves_NormalTree_C.png', f'{TEX}/Leaves_NormalTree_gold.png', 0.13, 1.0, 1.3)
leafvar(NT + 'Leaves_TwistedTree_C.png', f'{TEX}/Leaves_TwistedTree_blossom.png', 0.94, 0.45, 1.55)
leafvar(NT + 'Leaves_NormalTree_C.png', f'{TEX}/Leaves_NormalTree_blossom.png', 0.95, 0.42, 1.6)
leafvar(NT + 'Leaves_NormalTree_C.png', f'{TEX}/Leaves_NormalTree_dry.png', 0.16, 0.6, 1.15)
print('leaf variants done')
leafvar(NT + 'Leaves_TwistedTree_C.png', f'{TEX}/Leaves_TwistedTree_deep.png', 0.42, 0.75, 0.85)
