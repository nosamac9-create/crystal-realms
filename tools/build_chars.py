"""Build the character asset set from the CC0 Quaternius packs.
Inputs : CC0 source packs under $CR_SOURCE_PACKS (see docs/THIRD_PARTY.md)
Outputs: public/assets/chars/*.gltf.json (meshopt GLB wrapped as JSON) + tex/*.jpg|png (palette variants)
Original work here: palette design, skin tones, part mixing happens at runtime (src/art/human.js)."""
import json, os, glob, subprocess, base64, struct, colorsys, shutil
import numpy as np
from PIL import Image
import sys
# ---- paths -------------------------------------------------------------
# Source packs live OUTSIDE the project and are never committed.
# Override with CR_SOURCE_PACKS. See docs/THIRD_PARTY.md for pack list + mirrors.
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_ROOT = os.environ.get('CR_SOURCE_PACKS', os.path.expanduser('~/Projects/Crystal Project/source-packs'))
OUT = os.path.join(HERE, 'public/assets/chars'); TEX = OUT + '/tex'
STAGE = os.environ.get('CR_STAGE', '/tmp/cr-stage'); os.makedirs(STAGE, exist_ok=True)
GLTFPACK = ['npx', '-y', 'gltfpack']
os.makedirs(TEX, exist_ok=True)
# Outfit parts (Modular Character Outfits - Fantasy) and base bodies/hair/eyes
# (Universal Base Characters) come from two different packs.
P = SRC_ROOT + '/outfits/models/quaternius/parts/'
B = SRC_ROOT + '/chars-base/public/models/external/quaternius-universal-base/'
for p in (P, B):
    if not os.path.isdir(p): sys.exit(f'missing source pack: {p}\nset CR_SOURCE_PACKS or see docs/THIRD_PARTY.md')

def pick(d, stem):
    """Pack textures are .png; earlier revisions of this script read a pre-downsized
    .jpg staging copy. Accept whichever the pack actually ships."""
    for ext in ('.png', '.jpg'):
        if os.path.exists(d + stem + ext): return d + stem + ext
    raise FileNotFoundError(d + stem)

# Output resolutions. The outfit pack ships colour at 4096 and the base pack at 2048,
# so 2048 is real downsampled detail, not an upscale. Normals at half that; data maps
# (ORM/roughness) and the tiny eye texture stay small — they carry no fine detail.
COLOUR, NORMAL, DATA = 2048, 1024, 1024
def hsv_arr(img):
    a = np.asarray(img.convert('RGB'), dtype=np.float32) / 255
    import matplotlib.colors as mc
    return mc.rgb_to_hsv(a)
def save_hsv(h, path, q=88):
    import matplotlib.colors as mc
    rgb = (np.clip(mc.hsv_to_rgb(np.clip(h, 0, 1)), 0, 1) * 255).astype(np.uint8)
    Image.fromarray(rgb).save(path, quality=q)

def remap(src, out, rules, size=COLOUR):
    im = Image.open(src)
    if im.size != (size, size): im = im.resize((size, size), Image.LANCZOS)
    h = hsv_arr(im)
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

GREEN = (0.17, 0.47); BROWN = (0.02, 0.14); CREAM = dict(s=(0, 0.35), v=(0.55, 1))
LEATHER = (0.015, 0.16); CREAM2 = dict(s=(0, 0.3), v=(0.5, 1))
palettes = {
  # outfit palettes (original colour designs for Crystal Realms)
  'ranger_wayfarer': (pick(P, 'T_Ranger_BaseColor'), [dict(h=GREEN, to=0.52, sat=1.05, val=0.92)]),            # deep teal-blue vest
  'ranger_moss':     (pick(P, 'T_Ranger_BaseColor'), [dict(h=GREEN, to=0.27, sat=0.75, val=0.9)]),             # muted moss (forest folk)
  'ranger_ember':    (pick(P, 'T_Ranger_BaseColor'), [dict(h=GREEN, to=0.015, sat=0.95, val=0.85)]),           # ember red (highland guards)
  'ranger_frost':    (pick(P, 'T_Ranger_BaseColor'), [dict(h=GREEN, to=0.58, sat=0.55, val=1.05)]),            # frost blue (snow)
  'ranger_sand':     (pick(P, 'T_Ranger_BaseColor'), [dict(h=GREEN, to=0.09, sat=0.7, val=1.15)]),             # sand (desert)
  'ranger_blossom':  (pick(P, 'T_Ranger_BaseColor'), [dict(h=GREEN, to=0.93, sat=0.55, val=1.05)]),            # dusty rose
  'ranger_lagoon':   (pick(P, 'T_Ranger_BaseColor'), [dict(h=GREEN, to=0.46, sat=1.0, val=1.05)]),             # lagoon turquoise
  'peasant_base':    (pick(P, 'T_Peasant_BaseColor'), []),
  'peasant_wayfarer':(pick(P, 'T_Peasant_BaseColor'), [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.52, sat=0.9, sadd=0.18, val=1.0), dict(h=BROWN, s=(0.18, 1), v=(0.62, 1), to=0.1, sat=0.45, val=0.95), dict(**CREAM, to=0.11, sat=0.6)]),  # teal corset + warm linen
  'peasant_wine':    (pick(P, 'T_Peasant_BaseColor'), [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.98, sat=0.9, sadd=0.15)]),
  'peasant_indigo':  (pick(P, 'T_Peasant_BaseColor'), [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.61, sat=0.75, sadd=0.12), dict(h=BROWN, s=(0.18, 1), v=(0.62, 1), to=0.1, sat=0.4), dict(**CREAM, to=0.1, sat=0.35)]),
  'peasant_olive':   (pick(P, 'T_Peasant_BaseColor'), [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.2, sat=0.8, sadd=0.08)]),
  'peasant_rust':    (pick(P, 'T_Peasant_BaseColor'), [dict(h=BROWN, s=(0.18, 1), v=(0, 0.62), to=0.04, sat=1.2, sadd=0.12, val=1.2)]),
  # --- the academy uniform -------------------------------------------------
  # One coat and one pair of trousers for the whole college: the cut and the cloth are
  # fixed, and the realm shows only in the collar, tie, cuffs, belt, cape and badge,
  # which are our own geometry tinted from data/realms.js. Keeping the cloth neutral
  # here is what lets six realms share one texture instead of six.
  # The outfit parts used are all Ranger, so this map has to carry the whole uniform:
  # the leather band (hue 0.06-0.11, the pack's single biggest region) is most of the
  # boots and straps and has to come over to navy too, or the suit still reads brown.
  'academy_coat':    (pick(P, 'T_Ranger_BaseColor'),  [dict(h=GREEN,   to=0.615, sat=0.72, sadd=0.10, val=1.25),
                                                       dict(h=LEATHER, to=0.60,  sat=0.30, val=0.60),
                                                       dict(**CREAM2,  to=0.60,  sat=0.09, val=1.05)]),
  'academy_trouser': (pick(P, 'T_Peasant_BaseColor'), [dict(h=LEATHER, s=(0.1, 1), to=0.625, sat=0.34, val=1.1),
                                                       dict(**CREAM2,  to=0.62,  sat=0.10, val=1.0)]),
  'academy_shirt':   (pick(P, 'T_Peasant_BaseColor'), [dict(h=BROWN, s=(0.1, 1), to=0.1, sat=0.08, val=1.45),
                                                       dict(**CREAM, to=0.1, sat=0.05, val=1.35)]),
}
for name, (src, rules) in palettes.items(): remap(src, f'{TEX}/{name}.jpg', rules)
# skin tones (applied identically to head and body skin so they match)
skins = {'deep': [], 'warm': [dict(val=1.28, sat=0.9)], 'light': [dict(val=1.55, sat=0.72)], 'olive': [dict(val=1.38, sat=0.95, to=None)]}
for sex, head, body in [('f', pick(B, 'T_Superhero_Female_Dark_BaseColor'), pick(P, 'T_Regular_Female_Dark_BaseColor')), ('m', pick(B, 'T_Superhero_Male_Dark'), pick(P, 'T_Regular_Male_Dark_BaseColor'))]:
    for k, rules in skins.items():
        rules = [{kk: vv for kk, vv in r.items() if vv is not None} for r in rules]
        remap(head, f'{TEX}/head_{sex}_{k}.jpg', rules); remap(body, f'{TEX}/skin_{sex}_{k}.jpg', rules)
# Pass-through maps, resized to the target resolution. Output names must stay exactly
# as they are — src/art/human.js loads them by name, and the pack ships .png where the
# runtime wants .jpg, so the extension is part of the conversion.
def conv(src, out, size, q=90):
    im = Image.open(src)
    want = 'RGBA' if out.endswith('.png') and im.mode in ('RGBA', 'LA', 'P') else 'RGB'
    im = im.convert(want)
    if im.size != (size, size): im = im.resize((size, size), Image.LANCZOS)
    if out.endswith('.png'): im.save(out, optimize=True)
    # Normal maps go out as 4:4:4 JPEG (no chroma subsampling): measured mean angular
    # error 0.5-1.2 deg, which is invisible in shading, for a third of the PNG bytes.
    elif '_Normal' in out: im.save(out, quality=95, subsampling=0, optimize=True)
    else: im.save(out, quality=q)

for d, stem, out, size in [
    (P, 'T_Ranger_Normal',          'T_Ranger_Normal.jpg',          NORMAL),
    (P, 'T_Peasant_Normal',         'T_Peasant_Normal.jpg',         NORMAL),
    (P, 'T_Regular_Female_Normal',  'T_Regular_Female_Normal.jpg',  NORMAL),
    (P, 'T_Regular_Male_Normal',    'T_Regular_Male_Normal.jpg',    NORMAL),
    (B, 'T_Superhero_Female_Normal','T_Superhero_Female_Normal.jpg',NORMAL),
    (B, 'T_Superhero_Male_Normal',  'T_Superhero_Male_Normal.jpg',  NORMAL),
    (B, 'T_Hair_1_Normal',          'T_Hair_1_Normal.jpg',          NORMAL),
    (B, 'T_Hair_2_Normal',          'T_Hair_2_Normal.jpg',          NORMAL),
    (P, 'T_Ranger_ORM',             'T_Ranger_ORM.jpg',             DATA),
    (P, 'T_Peasant_ORM',            'T_Peasant_ORM.jpg',            DATA),
    (B, 'T_Hair_1_BaseColor',       'T_Hair_1_BaseColor.jpg',       COLOUR),
    (B, 'T_Hair_2_BaseColor',       'T_Hair_2_BaseColor.jpg',       COLOUR),
    (B, 'T_Eye_Brown',              'T_Eye_Brown.jpg',              256),  # native 256
]:
    conv(pick(d, stem), f'{TEX}/{out}', size)

# geometry: strip images, pack with meshopt, wrap as JSON (served file type)
def strip_and_pack(src, dst_name):
    J = json.load(open(src))
    for m in J.get('materials', []):
        pbr = m.get('pbrMetallicRoughness', {}); pbr.pop('baseColorTexture', None); pbr.pop('metallicRoughnessTexture', None)
        m.pop('normalTexture', None); m.pop('occlusionTexture', None)
    for k in ['textures', 'images', 'samplers']: J.pop(k, None)
    tmp = STAGE + '/_tmp.gltf'; json.dump(J, open(tmp, 'w'))
    for b in J['buffers']: shutil.copy(os.path.join(os.path.dirname(src), b['uri']), STAGE)
    glb = STAGE + '/_tmp.glb'
    subprocess.run(GLTFPACK + ['-i', tmp, '-o', glb, '-cc', '-kn', '-km', '-kv', '-vtf'], check=True, capture_output=True)
    d = open(glb, 'rb').read(); jl = struct.unpack('<I', d[12:16])[0]; G = json.loads(d[20:20 + jl]); off = 20 + jl; bl = struct.unpack('<I', d[off:off + 4])[0]; binb = d[off + 8:off + 8 + bl]
    for b in G['buffers']:
        if 'uri' not in b and not b.get('extensions', {}).get('EXT_meshopt_compression', {}).get('fallback'):
            b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(binb).decode(); break
    json.dump(G, open(f'{OUT}/{dst_name}.gltf.json', 'w'), separators=(',', ':'))
    return os.path.getsize(f'{OUT}/{dst_name}.gltf.json')
if 'texonly' in sys.argv: sys.exit(0)
total = 0
for g in sorted(glob.glob(P + '*.gltf')): total += strip_and_pack(g, os.path.basename(g)[:-5])
for g in sorted(glob.glob(B + '*.gltf')): total += strip_and_pack(g, os.path.basename(g)[:-5])
print('geometry bytes', total)
