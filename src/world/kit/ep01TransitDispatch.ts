import * as THREE from 'three';
import { at } from './geom.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { dispatch as desk } from './ep02/arrivals-art/dispatch.ts';
import { fittings, panelling, sign } from './ep02/arrivals-art/fittings.ts';
import { office } from './ep02/arrivals-art/office.ts';
import { dispatchTrim } from './ep02/arrivals-art/platform.ts';
import { dampFloor } from './ep02/arrivals-art/patina.ts';
import { stationAssembly, wireStation } from './ep01TransitArt.ts';

export const dispatch: PieceDef = {
  id: 'ep01_dispatch', family: 'prop', footprint: [0, 0],
  generate(_p, rng, materials) {
    const pb = new PieceBuilder();
    const { m, mount } = stationAssembly(pb, rng, materials);
    const { box, bronze, brass, iron, ivory, enamel, yellow } = fittings(pb, m);
    mount(office);
    mount(dispatchTrim);
    mount(panelling, -2, 0, -1.74, Math.PI);
    mount(sign('dispatch', 'DISPATCH', 1.18, 0.268), -3.554, 2.681, -0.772, -Math.PI / 2);
    const instruments = mount(desk, -1.81, 0, 1.65);

    // The earlier visit includes another full cell to the east. Continue the
    // cable runs into a closed relay bank, without adding a decon doorway.
    box(dampFloor(), 5.766, 0.0004, 0, 3.953, 0.004, 3.592);
    box(iron, 5.766, 3.469, 0, 3.953, 0.123, 3.641);
    for (const z of [-1.18, 1.18]) {
      for (const dz of [-0.13, 0, 0.13]) {
        pb.add(new THREE.CylinderGeometry(dz ? 0.045 : 0.069, dz ? 0.045 : 0.069, 4, 10),
          dz > 0 ? bronze : iron, at(5.74, 3.19, z + dz, 0, 0, Math.PI / 2));
      }
      for (const x of [4, 5, 6, 7]) box(bronze, x, 3.23, 0, 0.07, 0.34, 3.49);
    }
    for (const s of [-1, 1]) {
      const x = s > 0 ? 4.77 : 5.71;
      const width = s > 0 ? 5.91 : 4.03;
      box(ivory, x, 2.395, s * 1.718, width, 2.01, 0.074);
      box(enamel, x, 0.692, s * 1.692, width, 1.374, 0.096);
      box(yellow, x, 1.382, s * 1.684, width, 0.059, 0.11);
    }
    for (const z of [-1.2, -0.4, 0.4, 1.2]) {
      box(iron, 7.54, 1.44, z, 0.36, 2.87, 0.79, 0.033);
      box(enamel, 7.343, 1.48, z, 0.05, 2.56, 0.727, 0.024);
      box(brass, 7.28, 1.27, z - 0.24, 0.082, 0.26, 0.045);
      for (let i = 0; i < 6; i++) box(iron, 7.31, 2.33 + 0.047 * i, z, 0.041, 0.021, 0.48);
    }
    pb.solid(7.25, 0, -1.61, 7.74, 2.88, 1.61, 'metal');

    const bulb = instruments.children.find(c => c instanceof THREE.Mesh && c.material.name === 'ep02_dispatch_bulb');
    if (!(bulb instanceof THREE.Mesh) || !(bulb.material instanceof THREE.MeshStandardMaterial)) {
      throw new Error('Arrival Dispatch needs the task lamp for its embedded light');
    }
    const lamp = bulb.material;
    lamp.emissiveIntensity = 1.69;
    pb.light([-0.66, 1.165, 1.07], 'ceiling', 0, undefined, { embedded: true, emissive: lamp });
    wireStation(pb, lamp);
    return pb.build();
  },
};
