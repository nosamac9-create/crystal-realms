import * as THREE from 'three';

// Faceted animated water (lagoon, lakes). Frozen variant for ice.
export function makeWater({ size = 400, y = 0, deep = '#1b8fb0', shallow = '#5fe0d6', foam = '#ffffff', frozen = false, seg = 90 }) {
  let geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  geo = geo.toNonIndexed();
  const base = geo.attributes.position.array.slice();
  const mat = new THREE.MeshStandardMaterial({
    color: frozen ? '#cfeeff' : deep, roughness: frozen ? 0.35 : 0.55, metalness: 0.0,
    flatShading: true, transparent: true, opacity: frozen ? 0.92 : 0.88,
    emissive: new THREE.Color(shallow), emissiveIntensity: frozen ? 0.08 : 0.18,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  mesh.userData.tick = (t) => {
    if (frozen) return;
    const a = geo.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) {
      const x = base[i], z = base[i + 2];
      a[i + 1] = Math.sin(x * 0.18 + t * 1.2) * 0.18 + Math.cos(z * 0.22 + t * 0.9) * 0.16;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return mesh;
}
