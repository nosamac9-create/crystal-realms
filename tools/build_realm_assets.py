"""Convert Blender-authored realm landmarks (.glb) into the project's .gltf.json form.

Blender 5.x can only export GLB or glTF-separate, and the game needs the embedded-JSON
form that fetchGlb() rebuilds in memory (the strict CSP forbids fetching data: URLs, so
the buffer has to arrive inside a .json the server serves normally).

This script does the last mile: split the GLB's JSON and BIN chunks, re-embed the BIN as
a base64 data URI on the buffer, and write <name>.gltf.json.

  Source models:  /tmp/realm-src/*.glb   (or $CR_REALM_SRC)
  Output:         public/assets/realms/*.gltf.json

Every model here is original geometry authored by the team in Blender via script — no AI
model generation was used.
Run: python3 tools/build_realm_assets.py
"""
import base64, glob, json, os, struct, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.environ.get('CR_REALM_SRC', '/tmp/realm-src')
OUT = os.path.join(HERE, 'public/assets/realms')
os.makedirs(OUT, exist_ok=True)


def glb_to_gltf_json(path):
    d = open(path, 'rb').read()
    if d[:4] != b'glTF':
        raise ValueError(f'{path}: not a GLB')
    jlen = struct.unpack('<I', d[12:16])[0]
    gltf = json.loads(d[20:20 + jlen])
    off = 20 + jlen
    blob = b''
    if off + 8 <= len(d):
        blen = struct.unpack('<I', d[off:off + 4])[0]
        if d[off + 4:off + 8] == b'BIN\x00':
            blob = d[off + 8:off + 8 + blen]
    for b in gltf.get('buffers', []):
        if 'uri' not in b:
            b['uri'] = 'data:application/octet-stream;base64,' + base64.b64encode(blob).decode()
            break
    # Images would also need embedding; these landmarks are untextured (vertex-coloured
    # materials only), so flag it loudly rather than shipping a broken reference.
    for im in gltf.get('images', []):
        if 'uri' in im and not im['uri'].startswith('data:'):
            raise ValueError(f'{path}: external image {im["uri"]!r} — embed it or drop the texture')
    return gltf


def main():
    files = sorted(glob.glob(os.path.join(SRC, '*.glb')))
    if not files:
        sys.exit(f'no .glb files in {SRC} (set CR_REALM_SRC)')
    for f in files:
        name = os.path.basename(f)[:-4]
        gltf = glb_to_gltf_json(f)
        dst = os.path.join(OUT, name + '.gltf.json')
        json.dump(gltf, open(dst, 'w'), separators=(',', ':'))
        tris = sum(len(m.get('primitives', [])) for m in gltf.get('meshes', []))
        print(f'{name:28} {os.path.getsize(dst):>8} bytes  '
              f'{len(gltf.get("meshes", []))} mesh / {tris} prim')


if __name__ == '__main__':
    main()
