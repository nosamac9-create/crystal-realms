import * as THREE from 'three';
import { realmModel } from '../scenes/realm-world.js';
import { MAT } from './buildings.js';

/* The furniture we modelled in Blender: the library props
   (tools/blender/library_interior.py) and the house wardrobe (tools/blender/house_props.py).
   The files only have placeholder materials, so each one gets its real look here,
   with the cloth, glass and lamp shades in the realm's colours. */

const flat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true, ...more });
const glowing = (color, strength) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.3 });
const mix = (a, b, amount) => new THREE.Color(a).lerp(new THREE.Color(b), amount);

const byRealm = new Map();

function materialsFor(realm) {
  if (byRealm.has(realm.key)) return byRealm.get(realm.key);
  const p = realm.palette;
  const materials = {
    Lib_Wood: MAT.planks('#8a6240'),
    Lib_WoodDark: MAT.timber('#4a3424'),
    Lib_Stone: MAT.stone('#b8b0a2'),
    Lib_Brass: new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.9, roughness: 0.32 }),
    Lib_Iron: new THREE.MeshStandardMaterial({ color: '#2a2624', metalness: 0.85, roughness: 0.45 }),
    Lib_Paper: flat('#efe6d0'),
    Lib_Globe: flat(p.soft),
    Lib_Shade: glowing(p.glow, 1.5),
    Lib_Flame: glowing('#ffcf8a', 2.4),
    Lib_Cloth: flat(mix(p.primary, p.deep, 0.4), { roughness: 0.95, side: THREE.DoubleSide }),
    Lib_ClothTrim: flat(p.accent, { roughness: 0.9 }),
    Lib_GlassRealm: glowing(p.primary, 0.9),
    Lib_GlassAccent: glowing(p.accent, 0.8),
    Lib_GlassWarm: glowing('#f0b468', 0.45),
    Lib_Mirror: new THREE.MeshStandardMaterial({ color: '#dfe8ee', metalness: 1, roughness: 0.06 }),
    Lib_BookRed: flat('#6a2420'),
    Lib_BookBlue: flat('#24324a'),
    Lib_BookGreen: flat('#2e4a2c'),
    Lib_BookTan: flat('#8a6a3a'),
    Lib_BookPlum: flat('#4a2440'),
    Lib_BookRealm: flat(mix(p.primary, p.deep, 0.5)),
  };
  byRealm.set(realm.key, materials);
  return materials;
}

const LIGHT_SOURCES = /Shade|Flame|Glass/;

/**
 * Load one props file once and return a function that hands out copies.
 * @returns {Promise<(name: string) => THREE.Object3D>}
 */
async function loadProps(file, realm) {
  const model = await realmModel(file);
  const materials = materialsFor(realm);
  return function prop(name) {
    const copy = model.getObjectByName(name).clone();
    copy.traverse((part) => {
      if (!part.isMesh) return;
      const placeholder = part.material.name;
      part.material = materials[placeholder] || part.material;
      part.castShadow = !LIGHT_SOURCES.test(placeholder);
    });
    return copy;
  };
}

export const loadLibraryProps = (realm) => loadProps('library-props', realm);
export const loadHouseProps = (realm) => loadProps('house-props', realm);
