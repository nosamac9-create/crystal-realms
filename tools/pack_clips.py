"""Pack the selected Universal Animation Library clips (CC0, Quaternius) into one compact
int16 binary, base64-wrapped in JSON (a served file type). Decoder: src/art/human.js."""
import json, base64, struct, numpy as np, sys
J = json.load(open(sys.argv[1])); OUT = sys.argv[2]; FPS = 24
meta = {'fps': FPS, 'clips': []}; blobs = []; off = 0
for name, c in J.items():
    dur = c['duration']; n = max(2, int(round(dur * FPS)) + 1); T = np.linspace(0, dur, n); tr = []
    for t in c['tracks']:
        times = np.array(t['times'], dtype=np.float64)
        comp = 4 if t['type'] == 'quaternion' else 3
        v = np.array(t['values'], dtype=np.float64).reshape(-1, comp)
        if comp == 4:
            for i in range(1, len(v)):
                if np.dot(v[i], v[i - 1]) < 0: v[i] = -v[i]
        out = np.stack([np.interp(T, times, v[:, k]) if len(times) > 1 else np.full(n, v[0, k]) for k in range(comp)], 1)
        if comp == 4: out /= np.linalg.norm(out, axis=1, keepdims=True)
        if np.allclose(out, out[0], atol=2e-4): out = out[:1]
        if comp == 4: q = np.round(out * 32767).astype('<i2'); kind = 'q'
        else:
            scale = 1000 if np.abs(out).max() * 1000 < 32000 else 100; q = np.round(out * scale).astype('<i2'); kind = 'p%d' % scale
        b = q.tobytes(); tr.append([t['name'], kind, len(q), off]); blobs.append(b); off += len(b)
        if off % 4: pad = 4 - off % 4; blobs.append(b'\0' * pad); off += pad
    meta['clips'].append({'name': name, 'dur': round(dur, 4), 'n': n, 'tracks': tr})
hj = json.dumps(meta, separators=(',', ':')).encode(); hj += b' ' * ((4 - len(hj) % 4) % 4)
raw = struct.pack('<I', len(hj)) + hj + b''.join(blobs)
json.dump({'b64': base64.b64encode(raw).decode()}, open(OUT, 'w'))
print(len(raw), 'bytes raw,', len(meta['clips']), 'clips')
