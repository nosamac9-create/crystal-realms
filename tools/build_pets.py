"""Convert the companion animals (.glb) into the project's trimmed .gltf.json form.

Five models are by Quaternius, CC0 1.0. The owl is "Flying Owl" by Google Data Arts
Team, CC-BY 3.0, so it must stay credited. All six were downloaded from Poly Pizza and
every model page was checked: licence, "Animated: true", creator, and no mention of AI
generation anywhere on the page. See docs/THIRD_PARTY.md for the per-model links.

Three jobs:

0. **Name the owl's parts.** The owl is one mesh painted with vertex colours. Each
   colour becomes its own named material, so the game can tell body, markings, claws,
   beak and eyes apart the same way it does for the other five.

1. **Trim.** The packs ship a full combat/idle set (the stag has 26 clips, half of them
   duplicated with and without the `AnimalArmature|` prefix). A companion needs three:
   idle, move and a happy reaction. Dropping the rest and garbage-collecting the
   accessors/bufferViews it leaves behind takes the stag from 1.0 MB to a fraction of it,
   which matters because step 2 embeds the buffer as base64 (+33%).

2. **Embed.** The game needs the embedded-JSON form that fetchGlb() rebuilds in memory —
   the strict CSP forbids fetching data: URLs, so the buffer has to arrive inside a .json
   the server serves normally.

  Source models:  /tmp/pets/glb/*.glb   (or $CR_PET_SRC)
  One pet only:   python3 tools/build_pets.py owl
  Output:         public/assets/pets/*.gltf.json

Run: python3 tools/build_pets.py
"""
import base64, json, os, struct, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.environ.get('CR_PET_SRC', '/tmp/pets/glb')
OUT = os.path.join(HERE, 'public/assets/pets')

# name -> (source glb, {our clip role: clip name in the pack})
PETS = {
    'wolf': ('wolf.glb', {'idle': 'Idle', 'move': 'Walk', 'run': 'Gallop', 'happy': 'Gallop_Jump'}),
    'stag': ('stag.glb', {'idle': 'Idle', 'move': 'Walk', 'run': 'Gallop', 'happy': 'Gallop_Jump'}),
    'spider': ('spider.glb', {'idle': 'Spider_Idle', 'move': 'Spider_Walk', 'happy': 'Spider_Jump'}),
    'dragon': ('dragon.glb', {'idle': 'Flying_Idle', 'move': 'Fast_Flying', 'happy': 'Yes'}),
    'bee': ('bee.glb', {'idle': 'Flying_Idle', 'move': 'Fast_Flying', 'happy': 'Yes'}),
    'owl': ('owl.glb', {'idle': 'owl_flyA'}),
}

# who made each model; anything not listed here is by Quaternius
QUATERNIUS = 'Quaternius (CC0 1.0) via Poly Pizza'
CREDIT = {
    'owl': '"Flying Owl" by Google Data Arts Team (CC-BY 3.0) via Poly Pizza, '
           'https://poly.pizza/m/LxDvGVarJ2. Changed by G13: split into named parts.',
}

# the owl's vertex colours (rounded to 2 places) and the part each one paints
OWL_PARTS = {
    (0.66, 0.60, 0.54): 'Owl_Body',
    (0.05, 0.04, 0.03): 'Owl_Markings',
    (0.03, 0.03, 0.02): 'Owl_Claws',
    (0.62, 0.42, 0.05): 'Owl_Beak',
    (0.01, 0.01, 0.01): 'Owl_Eye_Glow',
}


def read_glb(path):
    d = open(path, 'rb').read()
    if d[:4] != b'glTF':
        raise ValueError(f'{path}: not a GLB')
    off, gltf, blob = 12, None, b''
    while off + 8 <= len(d):
        ln, ty = struct.unpack_from('<II', d, off)
        chunk = d[off + 8:off + 8 + ln]
        if ty == 0x4E4F534A:
            gltf = json.loads(chunk)
        elif ty == 0x004E4942:
            blob = chunk
        off += 8 + ln
    return gltf, blob


def read_accessor(gltf, blob, index, fmt, size):
    """Unpack one tightly packed accessor into a list of tuples."""
    a = gltf['accessors'][index]
    view = gltf['bufferViews'][a['bufferView']]
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    step = struct.calcsize(fmt) * size
    return [struct.unpack_from('<' + fmt * size, blob, start + i * step) for i in range(a['count'])]


def split_by_colour(gltf, blob, parts):
    """Turn one vertex-coloured primitive into one primitive per colour."""
    mesh = gltf['meshes'][0]
    prim = mesh['primitives'][0]
    colours = read_accessor(gltf, blob, prim['attributes'].pop('COLOR_0'), 'f', 3)
    index = [i[0] for i in read_accessor(gltf, blob, prim['indices'], 'H', 1)]
    triangles = {}
    for t in range(0, len(index), 3):
        colour = tuple(round(c, 2) for c in colours[index[t]])
        triangles.setdefault(colour, []).extend(index[t:t + 3])
    out = bytearray(blob)
    gltf['materials'], mesh['primitives'] = [], []
    for colour, tris in triangles.items():
        while len(out) % 4:
            out.append(0)
        gltf['bufferViews'].append({'buffer': 0, 'byteOffset': len(out),
                                    'byteLength': len(tris) * 2, 'target': 34963})
        gltf['accessors'].append({'bufferView': len(gltf['bufferViews']) - 1,
                                  'componentType': 5123, 'count': len(tris), 'type': 'SCALAR'})
        out += struct.pack(f'<{len(tris)}H', *tris)
        gltf['materials'].append({'name': parts[colour], 'pbrMetallicRoughness': {
            'baseColorFactor': [*colour, 1], 'metallicFactor': 0, 'roughnessFactor': 0.8}})
        mesh['primitives'].append({**prim, 'indices': len(gltf['accessors']) - 1,
                                   'material': len(gltf['materials']) - 1})
    return gltf, bytes(out)


def pick_clips(gltf, wanted):
    """Resolve our clip roles against the pack's names, ignoring the `Armature|` prefix."""
    by_name = {}
    for i, a in enumerate(gltf.get('animations', [])):
        base = a.get('name', '').split('|')[-1]
        by_name.setdefault(base, i)          # first wins; the dupes are identical
    keep, roles = [], {}
    for role, name in wanted.items():
        if name not in by_name:
            raise ValueError(f'clip {name!r} not in {sorted(by_name)}')
        idx = by_name[name]
        if idx not in keep:
            keep.append(idx)
        roles[role] = name
    return keep, roles


def trim(gltf, blob, keep_anims):
    """Keep only the listed animations, then rebuild the buffer from what is still used."""
    anims = [gltf['animations'][i] for i in keep_anims]
    for a in anims:
        a['name'] = a.get('name', '').split('|')[-1]   # drop the armature prefix
    gltf['animations'] = anims

    # --- collect every accessor still referenced -----------------------------------
    used = []

    def mark(i):
        if i is not None and i not in used:
            used.append(i)

    for m in gltf.get('meshes', []):
        for p in m.get('primitives', []):
            mark(p.get('indices'))
            for v in p.get('attributes', {}).values():
                mark(v)
            for t in p.get('targets', []) or []:
                for v in t.values():
                    mark(v)
    for s in gltf.get('skins', []):
        mark(s.get('inverseBindMatrices'))
    for a in anims:
        for s in a.get('samplers', []):
            mark(s['input'])
            mark(s['output'])

    # --- rewrite accessors + bufferViews into one fresh buffer ----------------------
    acc_map, views, out = {}, [], bytearray()
    new_acc = []
    for old in used:
        a = dict(gltf['accessors'][old])
        if 'sparse' in a:
            raise ValueError('sparse accessors are not handled')
        bv = gltf['bufferViews'][a['bufferView']]
        start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        stride = bv.get('byteStride')
        size = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        width = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}[a['componentType']]
        elem = size * width
        if stride and stride != elem:
            raise ValueError('interleaved bufferView — de-interleaving is not handled')
        length = elem * a['count']
        while len(out) % 4:                              # accessors must stay 4-aligned
            out.append(0)
        a['byteOffset'] = 0
        a['bufferView'] = len(views)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': length,
                      **({'target': bv['target']} if 'target' in bv else {})})
        out += blob[start:start + length]
        acc_map[old] = len(new_acc)
        new_acc.append(a)

    gltf['accessors'] = new_acc
    gltf['bufferViews'] = views
    gltf['buffers'] = [{'byteLength': len(out)}]

    # --- remap every accessor reference --------------------------------------------
    for m in gltf.get('meshes', []):
        for p in m.get('primitives', []):
            if 'indices' in p:
                p['indices'] = acc_map[p['indices']]
            p['attributes'] = {k: acc_map[v] for k, v in p['attributes'].items()}
            if p.get('targets'):
                p['targets'] = [{k: acc_map[v] for k, v in t.items()} for t in p['targets']]
    for s in gltf.get('skins', []):
        if 'inverseBindMatrices' in s:
            s['inverseBindMatrices'] = acc_map[s['inverseBindMatrices']]
    for a in anims:
        for s in a['samplers']:
            s['input'] = acc_map[s['input']]
            s['output'] = acc_map[s['output']]
    return gltf, bytes(out)


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = {}
    only = sys.argv[1:]
    for name, (src, wanted) in PETS.items():
        if only and name not in only:
            continue
        path = os.path.join(SRC, src)
        if not os.path.exists(path):
            sys.exit(f'missing {path} (set CR_PET_SRC)')
        gltf, blob = read_glb(path)
        for im in gltf.get('images', []):
            if 'uri' in im and not im['uri'].startswith('data:'):
                raise ValueError(f'{src}: external image {im["uri"]!r}')
        before = len(blob)
        if name == 'owl':
            gltf, blob = split_by_colour(gltf, blob, OWL_PARTS)
        keep, roles = pick_clips(gltf, wanted)
        gltf, blob = trim(gltf, blob, keep)
        gltf['buffers'][0]['uri'] = ('data:application/octet-stream;base64,'
                                     + base64.b64encode(blob).decode())
        gltf['asset']['extras'] = {'source': CREDIT.get(name, QUATERNIUS), 'clips': roles}
        dst = os.path.join(OUT, name + '.gltf.json')
        json.dump(gltf, open(dst, 'w'), separators=(',', ':'))
        manifest[name] = roles
        tris = sum(gltf['accessors'][p['indices']]['count'] // 3
                   for m in gltf['meshes'] for p in m['primitives'] if 'indices' in p)
        print(f'{name:8} {before:>8} -> {len(blob):>7} bin  {os.path.getsize(dst):>8} json  '
              f'{tris:>5} tris  {len(gltf["animations"])} clips')
    print('\nclip roles:', json.dumps(manifest, indent=2))


if __name__ == '__main__':
    main()
