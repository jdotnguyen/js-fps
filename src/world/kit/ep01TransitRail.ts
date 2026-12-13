import * as THREE from 'three';
import { coach as fairing } from './ep02/arrivals-art/coach.ts';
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
export const ochre = enamel(0xf5a53d, 'rail-ochre');
export const bronze = enamel(0xc18e57, 'rail-bronze');
bronze.metalness = 0.56;
export const ink = enamel(0x102531, 'rail-ink');

export const coach: PieceDef = {
  ...shell, id: 'ep01_coach',
  generate(p, rng, m) {
    const assembly = shell.generate({ material: 'paintTeal', ...p }, rng, m);
    const body = assembly.object.getObjectByName('prop:' + strParam(p, 'id', ''));
    if (!body) return assembly;
    // All three ride stages use the same nine-metre body. Mount the bare
    // fairing here, before registration, so even the first glide frame and a
    // checkpoint restore see a dressed car. Its late docking hook isn't needed.
    const paint = fairing.generate({}, rng, m).object.getObjectByName('ep02-coach-enamel');
    if (!paint) throw new Error('Missing the moving coach fairing');
    paint.name = 'line-01-livery';
    paint.position.y = numParam(p, 'rideHeight', TRAIN_RIDE_HEIGHT);
    for (const part of paint.children) {
      if (!(part instanceof THREE.Mesh)) continue;
      const mat = part.material;
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      if (mat.userData.glow) {
        delete mat.userData.glow;
        assembly.lightSlots[0]!.emissive = mat;
      } else if (p['carId'] === 'r16a_train') {
        // Preserve the worn enamel under the dock lamps, including the
        // reflection of the pendants. It must go dark on the approach.
        const intensity = mat.emissiveIntensity;
        mat.onBeforeRender = () => {
          mat.emissiveIntensity = assembly.lightSlots[0]!.emissive!.emissive.getHex() ? intensity : 0;
        };
      } else {
        // Outside the terminal the car picks up the passing tunnel lights.
        part.material = new THREE.MeshStandardMaterial({
          color: mat.color, roughness: mat.roughness, metalness: mat.metalness,
          emissive: mat.color, emissiveIntensity: 0.09,
        });
        mat.dispose();
      }
    }
    body.add(paint);

    // Frame the forward glass for the first-person ocean crossing.
    const finish = new MergeBuilder();
    const end = numParam(p, 'length', 9) / 2;
    const side = numParam(p, 'width', 3) / 2;
    for (const s of [-1, 1]) {
      finish.add(rounded(0.265, 1.246, 0.035, 0.012, 1), ivory, at(s * (side - 0.16), 1.66, -end + 0.17));
      finish.add(slab(0.037, 1.246, 0.045), bronze, at(s * (side - 0.31), 1.66, -end + 0.17));
      finish.add(slab(side * 2, 0.5, 0.016), teal, at(0, 0.35, s * (end + 0.009)));
      finish.add(slab(side * 2, 0.09, 0.016), ochre, at(0, 0.815, s * (end + 0.009)));
    }
    finish.add(slab(2 * side - 0.31, 0.65, 0.018), teal, at(0, 0.43, -end + 0.153));
    finish.add(slab(2 * side - 0.31, 0.09, 0.018), ochre, at(0, 0.815, -end + 0.153));
    finish.add(rounded(2 * side - 0.34, 0.142, 0.086, 0.02, 1), ivory, at(0, 0.95, -end + 0.17));
    paint.add(finish.build('crossing-windscreen'));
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
