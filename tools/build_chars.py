"""Build the character asset set from the CC0 Quaternius packs.
Inputs : staged glTF (downsized textures) in /tmp/stage/chars/{parts,base}
Outputs: public/assets/chars/*.gltf.json (meshopt GLB wrapped as JSON) + tex/*.jpg|png (palette variants)
Original work here: palette design, skin tones, part mixing happens at runtime (src/art/human.js)."""
import json, os, glob, subprocess, base64, struct, colorsys, shutil
import numpy as np
from PIL import Image
SRC = '/tmp/stage/chars'; OUT = 'public/assets/chars'; TEX = OUT + '/tex'
GLTFPACK = ['npx', '--prefix', '/tmp/gp', 'gltfpack']
os.makedirs(TEX, exist_ok=True)

def hsv_arr(img):
    a = np.asarray(img.convert('RGB'), dtype=np.float32) / 255
    import matplotlib.colors as mc
    return mc.rgb_to_hsv(a)
def save_hsv(h, path, q=88):
    import matplotlib.colors as mc
    rgb = (np.clip(mc.hsv_to_rgb(np.clip(h, 0, 1)), 0, 1) * 255).astype(np.uint8)
    Image.fromarray(rgb).save(path, quality=q)

def remap(src, out, rules):
    h = hsv_arr(Image.open(src))
    H, S, V = h[..., 0], h[..., 1], h[..., 2]
    res = h.copy()
    for r in rules:
        m = np.ones(H.shape, bool)
        if 'h' in r: lo, hi = r['h']; m &= ((H >= lo) & (H <= hi)) if lo <= hi else ((H >= lo) | (H <= hi))
        if 's' in r: m &= (S >= r['s'][0]) & (S <= r['s'][1])
        if 'v' in r: m &= (V >= r['v'][0]) & (V <= r['v'][1])
        if 'to' in r: res[..., 0][m] = r['to']
        if 'sat' in r: res[..., 1][m] = np.clip(S[m] * r['sat'] + r.get('sadd', 0), 0, 1)
        if 'val' in r: res[..., 2][m] = np.clip(V[m] * r['val'] + r.get('vadd', 0), 0, 1)
    save_hsv(res, out)

P = SRC + '/parts/'; B = SRC + '/base/'
GREEN = (0.17, 0.47); BROWN = (0.02, 0.14); CREAM = dict(s=(0, 0.35), v=(0.55, 1))
palettes = {
  # outfit palettes (original colour designs for Crystal Realms)
  'ranger_wayfarer': (P + 'T_Ranger_BaseColor.jpg', [dict(h=GREEN, to=0.52, sat=1.05, val=0.92)]),            # deep teal-blue vest
  'ranger_moss':     (P + 'T_Ranger_BaseColor.jpg', [dict(h=GREEN, to=0.27, sat=0.75, val=0.9)]),             # muted moss (forest folk)
  'ranger_ember':    (P + 'T_Ranger_BaseColor.jpg', [dict(h=GREEN, to=0.015, sat=0.95, val=0.85)]),           # ember red (highland guards)
  'ranger_frost':    (P + 'T_Ranger_BaseColor.jpg', [dict(h=GREEN, to=0.58, sat=0.55, val=1.05)]),            # frost blue (snow)
  'ranger_sand':     (P + 'T_Ranger_BaseColor.jpg', [dict(h=GREEN, to=0.09, sat=0.7, val=1.15)]),             # sand (desert)
  'ranger_blossom':  (P + 'T_Ranger_BaseColor.jpg', [dict(h=GREEN, to=0.93, sat=0.55, val=1.05)]),            # dusty rose
  'ranger_lagoon':   (P + 'T_Ranger_BaseColor.jpg', [dict(h=GREEN, to=0.46, sat=1.0, val=1.05)]),             # lagoon turquoise
  'peasant_base':    (P + 'T_Peasant_BaseColor.jpg', []),
  'peasant_wayfarer':(P + 'T_Peasant_BaseColor.jpg', [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.52, sat=0.9, sadd=0.18, val=1.0), dict(h=BROWN, s=(0.18, 1), v=(0.62, 1), to=0.1, sat=0.45, val=0.95), dict(**CREAM, to=0.11, sat=0.6)]),  # teal corset + warm linen
  'peasant_wine':    (P + 'T_Peasant_BaseColor.jpg', [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.98, sat=0.9, sadd=0.15)]),
  'peasant_indigo':  (P + 'T_Peasant_BaseColor.jpg', [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.61, sat=0.75, sadd=0.12), dict(h=BROWN, s=(0.18, 1), v=(0.62, 1), to=0.1, sat=0.4), dict(**CREAM, to=0.1, sat=0.35)]),
  'peasant_olive':   (P + 'T_Peasant_BaseColor.jpg', [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.2, sat=0.8, sadd=0.08)]),
  'peasant_rust':    (P + 'T_Peasant_BaseColor.jpg', [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.04, sat=1.2, sadd=0.12, val=1.2)]),
}
for name, (src, rules) in palettes.items(): remap(src, f'{TEX}/{name}.jpg', rules)
# skin tones (applied identically to head and body skin so they match)
skins = {'deep': [], 'warm': [dict(val=1.28, sat=0.9)], 'light': [dict(val=1.55, sat=0.72)], 'olive': [dict(val=1.38, sat=0.95, to=None)]}
for sex, head, body in [('f', B + 'T_Superhero_Female_Dark_BaseColor.jpg', P + 'T_Regular_Female_Dark_BaseColor.jpg'), ('m', B + 'T_Superhero_Male_Dark.jpg', P + 'T_Regular_Male_Dark_BaseColor.jpg')]:
    for k, rules in skins.items():
        rules = [{kk: vv for kk, vv in r.items() if vv is not None} for r in rules]
        remap(head, f'{TEX}/head_{sex}_{k}.jpg', rules); remap(body, f'{TEX}/skin_{sex}_{k}.jpg', rules)
# straight copies (normals, ORM, roughness, hair, eyes)
for f in ['T_Ranger_Normal.png', 'T_Ranger_ORM.jpg', 'T_Peasant_Normal.png', 'T_Peasant_ORM.jpg', 'T_Regular_Female_Normal.png', 'T_Regular_Male_Normal.png']:
    shutil.copy(P + f, TEX)
for f in ['T_Hair_1_BaseColor.jpg', 'T_Hair_1_Normal.png', 'T_Hair_2_BaseColor.jpg', 'T_Hair_2_Normal.png', 'T_Eye_Brown.jpg', 'T_Superhero_Female_Normal.png', 'T_Superhero_Male_Normal.png']:
    shutil.copy(B + f, TEX)
# shrink normals to 512 to save bandwidth
for f in glob.glob(TEX + '/*_Normal.png'):
    im = Image.open(f); im.resize((512, 512), Image.LANCZOS).save(f, optimize=True)

# geometry: strip images, pack with meshopt, wrap as JSON (served file type)
def strip_and_pack(src, dst_name):
    J = json.load(open(src))
    for m in J.get('materials', []):
        pbr = m.get('pbrMetallicRoughness', {}); pbr.pop('baseColorTexture', None); pbr.pop('metallicRoughnessTexture', None)
        m.pop('normalTexture', None); m.pop('occlusionTexture', None)
    for k in ['textures', 'images', 'samplers']: J.pop(k, None)
    tmp = '/tmp/stage/_tmp.gltf'; json.dump(J, open(tmp, 'w'))
    for b in J['buffers']: shutil.copy(os.path.join(os.path.dirname(src), b['uri']), '/tmp/stage/')
    glb = '/tmp/stage/_tmp.glb'
    subprocess.run(GLTFPACK + ['-i', tmp, '-o', glb, '-cc', '-kn', '-km', '-kv', '-vtf'], check=True, capture_output=True)
    d = open(glb, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; G = json.loads(d[20:20 + jl]); off = 20 + jl; bl = struct.unpack('<I', d[off:off + 4])[0]; binb = d[off + 8:off + 8 + bl]
    for b in G['buffers']:
        if 'uri' not in b and not b.get('extensions', {}).get('EXT_meshopt_compression', {}).get('fallback'):
            b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binb).decode(); break
    json.dump(G, open(f'{OUT}/{dst_name}.gltf.json', 'w'), separators=(',', ':'))
    return os.path.getsize(f'{OUT}/{dst_name}.gltf.json')
import sys
if 'texonly' in sys.argv: sys.exit(0)
total = 0
for g in sorted(glob.glob(P + '*.gltf')): total += strip_and_pack(g, os.path.basename(g)[:-5])
for g in sorted(glob.glob(B + '*.gltf')): total += strip_and_pack(g, os.path.basename(g)[:-5])
print('geometry bytes', total)
