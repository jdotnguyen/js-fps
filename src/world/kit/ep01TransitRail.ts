import * as THREE from 'three';
import { at, MergeBuilder, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { TRANSIT_PROPS } from './transit.ts';
import { TRAIN_RIDE_HEIGHT } from './transitCommon.ts';
import { numParam, strParam, type PieceDef } from './types.ts';

// Keep the shared train's doors, bogies, lights, event hooks and collision. Fit the
// paint to the moving body itself so there is no second animation to synchronise.
const shell = TRANSIT_PROPS.find(p => p.id === 'transit_train_shell')!;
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
export const ochre = enamel(0xf29822, 'rail-ochre');
export const bronze = enamel(0xd29143, 'rail-bronze');
bronze.metalness = 0.56;
export const ink = enamel(0x102531, 'rail-ink');

export const coach: PieceDef = {
  ...shell, id: 'ep01_coach',
  generate(p, rng, m) {
    const assembly = shell.generate(p, rng, m);
    const body = assembly.object.getObjectByName('prop:' + strParam(p, 'id', ''));
    if (!body) return assembly;
    const finish = new MergeBuilder();
    const end = numParam(p, 'length', 10) / 2;
    const side = numParam(p, 'width', 3) / 2;
    const lift = numParam(p, 'rideHeight', TRAIN_RIDE_HEIGHT);
    // Leave both sides of the opening clear, even with the leaf in its pocket.
    for (const s of [-1, 1]) {
      const spans = s === 1 ? [[-end, -1.07], [1.07, end]] as const : [[-end, end]] as const;
      for (const [a, b] of spans) {
        const z = (a + b) * 0.5;
        for (const [y, h, paint] of [[0.43, 0.66, teal], [0.815, 0.09, ochre], [0.94, 0.14, ivory], [2.53, 0.32, ivory]] as const) {
          finish.add(slab(0.017, h, b - a), paint, at(s * (side + 0.009), y, z));
        }
        for (let i = a + 0.12; i < b - 0.03; i += 0.44) {
          finish.add(new THREE.CylinderGeometry(0.014, 0.014, 0.009, 6), bronze, at(s * (side + 0.021), 0.2, i, 0, 0, Math.PI / 2));
        }
      }
      finish.add(rounded(0.085, 0.12, end * 2, 0.032, 1), teal, at(s * side, 2.79, 0));
      // Around the windscreen, local -Z is forward. The interior trim faces +Z.
      finish.add(rounded(0.265, 1.246, 0.035, 0.012, 1), ivory, at(s * (side - 0.16), 1.66, -end + 0.17));
      finish.add(slab(0.037, 1.246, 0.045), bronze, at(s * (side - 0.31), 1.66, -end + 0.17));
      finish.add(slab(side * 2, 0.5, 0.016), teal, at(0, 0.35, s * (end + 0.009)));
      finish.add(slab(side * 2, 0.09, 0.016), ochre, at(0, 0.815, s * (end + 0.009)));
    }
    finish.add(slab(2 * side - 0.31, 0.65, 0.018), teal, at(0, 0.43, -end + 0.153));
    finish.add(slab(2 * side - 0.31, 0.09, 0.018), ochre, at(0, 0.815, -end + 0.153));
    finish.add(rounded(2 * side - 0.34, 0.142, 0.086, 0.02, 1), ivory, at(0, 0.95, -end + 0.17));
    const paint = finish.build('line-01-livery');
    paint.position.y = lift;
    body.add(paint);
    return assembly;
  },
};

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
