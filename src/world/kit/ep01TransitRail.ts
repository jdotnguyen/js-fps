import * as THREE from 'three';
import { at, MergeBuilder } from './geom.ts';
import { slab } from './shapes.ts';
import { TRANSIT_PROPS } from './transit.ts';
import { numParam, type PieceDef } from './types.ts';

const rig = TRANSIT_PROPS.find(p => p.id === 'transit_sea_tunnel_rig')!;
const shroud = TRANSIT_PROPS.find(p => p.id === 'transit_tunnel_shroud')!;

function enamel(color: number, name: string) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.16 });
  mat.name = name;
  mat.userData.flat = true;
  return mat;
}

export const ivory = enamel(0xe3d7ae, 'rail-ivory');
export const teal = enamel(0x176875, 'rail-teal');
export const ochre = enamel(0xf5a53d, 'rail-ochre');
export const bronze = enamel(0xc18e57, 'rail-bronze');
bronze.metalness = 0.56;
export const ink = enamel(0x102531, 'rail-ink');

// A three-metre structural bay is common to both fixed approach tunnels and
// both halves of each six-metre scrolling section. The crosshead clears the
// car roof at 3.30 m. The ribs sit just inside the 4.20 m bore.
function ribPaint() {
  const detail = new MergeBuilder();
  detail.add(slab(3.86, 0.255, 0.192), ink, at(0, 3.72, 0));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      detail.add(slab(0.215, 0.314, 0.204), ochre, at(s * (0.23 + i * 0.43), 3.72, 0, 0, 0, s * 0.62));
    }
    detail.add(slab(0.165, 0.53, 0.186), ink, at(s * 1.77, 3.55, 0, 0, 0, s * 0.77));
    detail.add(slab(0.04, 0.21, 0.23), ochre, at(s * 1.91, 2.51, 0));
    detail.add(slab(0.093, 0.099, 2.8), ink, at(s * 2.02, 2.58, 0));
    detail.add(slab(0.095, 0.055, 2.8), ochre, at(s * 2.02, 1.27, 0));
  }
  return detail.build('rail-crosshead');
}

export const tunnel: PieceDef = {
  ...rig, id: 'ep01_crossing',
  generate(p, rng, m) {
    const assembly = rig.generate(p, rng, m);
    const paint = ribPaint();
    const root = assembly.object.getObjectByName('sea_tunnel_rig_root')!;
    for (const ring of root.children) {
      if (!ring.name.startsWith('sea_tunnel_ring_')) continue;
      for (const z of [-1.5, 1.5]) {
        const frame = paint.clone();
        frame.position.z = z;
        ring.add(frame);
      }
    }
    return assembly;
  },
};

export const approach: PieceDef = {
  ...shroud, id: 'ep01_approach',
  generate(p, rng, m) {
    const assembly = shroud.generate(p, rng, m);
    const half = numParam(p, 'length', 18) / 2;
    const paint = ribPaint();
    for (let z = 1.5 - half; z < half; z += 3) {
      const frame = paint.clone();
      frame.position.z = z;
      assembly.object.add(frame);
    }
    return assembly;
  },
};
