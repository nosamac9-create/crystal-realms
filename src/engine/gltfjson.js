// Models ship as .gltf.json (a served file type). Their binary buffer is embedded
// as base64; we rebuild a GLB in memory so nothing is fetched from a data: URL
// (the artifact's content policy blocks that).
export async function fetchGlb(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('model ' + url + ' ' + res.status);
  const json = await res.json();
  let bin = new Uint8Array(0);
  for (const b of json.buffers || []) {
    if (typeof b.uri === 'string' && b.uri.startsWith('data:')) {
      const raw = atob(b.uri.slice(b.uri.indexOf(',') + 1));
      bin = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
      delete b.uri; break;
    }
  }
  const enc = new TextEncoder().encode(JSON.stringify(json));
  const jl = (enc.length + 3) & ~3, bl = (bin.length + 3) & ~3;
  const total = 12 + 8 + jl + (bl ? 8 + bl : 0);
  const out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true); u8.fill(0x20, 20, 20 + jl); u8.set(enc, 20);
  if (bl) { const o = 20 + jl; dv.setUint32(o, bl, true); dv.setUint32(o + 4, 0x004e4942, true); u8.set(bin, o + 8); }
  return out;
}
