import * as THREE from 'three';
import { at } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { lathe } from '../../shapes.ts';
import { numParam } from '../../types.ts';
import { brass, copper, dark, iron } from './finishes.ts';

const greens = [0x678b24, 0xa5bf32, 0x42601c, 0x809d26].map(color =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.58, side: THREE.DoubleSide,
    emissive: color, emissiveIntensity: 0.37 }));

// A basket of sword ferns. Each frond has its own rise, fall and twist. The
// two rows of pinnae share one mesh per leaf colour, including the midribs.
export const fern = piece('office_basket', (pb, m, p, rng) => {
  const { rod } = fittings(pb, m);
  const scale = numParam(p, 'scale', 1);
  const chain = numParam(p, 'drop', 0.86);
  const pot = lathe([[0, -0.24], [0.106, -0.24], [0.138, -0.212], [0.183, -0.046],
    [0.193, -0.041], [0.193, -0.011], [0.18, 0], [0.167, 0], [0.16, -0.04]], 24);
  pb.add(pot.scale(scale, scale, scale), copper);
  rod(0, -0.045 * scale, 0, 0, -0.02 * scale, 0, 0.166 * scale, dark);
  rod(0, chain, 0, 0, chain + 0.025, 0, 0.063, iron);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    rod(0.18 * scale * Math.cos(a), -0.038 * scale, 0.18 * scale * Math.sin(a), 0, chain, 0, 0.004, brass);
  }
  for (const y of [-0.043, -0.208]) pb.add(new THREE.TorusGeometry((y < -0.1 ? 0.14 : 0.184) * scale, 0.007, 5, 24), brass, at(0, y * scale, 0, Math.PI / 2));
  const V = THREE.Vector3;
  for (const [i, mat] of greens.entries()) {
    const data: number[] = [];
    for (let n = 0; n < 6; n++) {
      const a = (n * 4 + i) * 2.4 + rng.range(-0.17, 0.17);
      const axis = new V(Math.cos(a), 0, Math.sin(a));
      const side = new V(-axis.z, 0, axis.x);
      const bend = n < 4 ? rng.range(0.84, 1.23) : rng.range(0.18, 0.54);
      const height = rng.range(0.54, 0.87);
      const reach = n < 4 ? rng.range(0.4, 0.69) : rng.range(0.23, 0.38);
      const path = (t: number) => axis.clone().multiplyScalar(0.044 + reach * Math.sin(t * 1.44))
        .addScaledVector(side, 0.073 * t * t).setY(height * t - bend * t * t - 0.048).multiplyScalar(scale);
      for (let j = 0; j < 19; j++) {
        const t = j / 19;
        const base = path(t);
        const end = path(t + 1 / 19);
        const lean = end.clone().sub(base);
        const left = base.clone().addScaledVector(side, -0.003 * scale);
        const right = base.clone().addScaledVector(side, 0.003 * scale);
        const tip = end.clone().addScaledVector(lean, 0.95);
        data.push(...left.toArray(), ...right.toArray(), ...tip.toArray());
        if (j < 2) continue;
        for (const s of [-1, 1]) {
          const length = (0.019 + 0.065 * Math.sin(t * Math.PI)) * scale;
          const centre = base.clone().addScaledVector(lean, s === 1 ? 0.23 : 0);
          const point = centre.clone().addScaledVector(side, s * length).addScaledVector(lean, 0.86);
          point.y -= length * (0.28 + 0.26 * Math.sin(t * 8 + n));
          const ridge = centre.clone().lerp(point, 0.54);
          ridge.y += 0.009 * scale;
          const bottom = ridge.clone().addScaledVector(lean, -0.39);
          const top = ridge.clone().addScaledVector(lean, 0.39);
          data.push(...centre.toArray(), ...bottom.toArray(), ...point.toArray(),
            ...centre.toArray(), ...point.toArray(), ...top.toArray());
        }
      }
    }
    const leaves = new THREE.BufferGeometry();
    leaves.setAttribute('position', new THREE.Float32BufferAttribute(data, 3));
    leaves.computeVertexNormals();
    pb.add(leaves, mat);
  }
});
