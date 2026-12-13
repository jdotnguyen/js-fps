import * as THREE from 'three';

import { PieceBuilder, type PieceDef } from './types.ts';
import { dispatch as desk } from './station/arrivals-art/dispatch.ts';
import { panelling, sign } from './station/arrivals-art/fittings.ts';
import { officeFor } from './station/arrivals-art/office.ts';
import { dispatchTrim } from './station/arrivals-art/platform.ts';

import { stationAssembly, wireStation } from './ep01TransitArt.ts';

export const dispatch: PieceDef = {
  id: 'ep01_dispatch', family: 'prop', footprint: [0, 0],
  generate(_p, rng, materials) {
    const pb = new PieceBuilder();
    const { mount } = stationAssembly(pb, rng, materials);

    mount(officeFor(_p['southLine'] === true));
    mount(dispatchTrim);
    mount(panelling, -2, 0, -1.74, Math.PI);
    mount(sign('dispatch', 'DISPATCH', 1.18, 0.268), -3.554, 2.681, -0.772, -Math.PI / 2);
    const instruments = mount(desk, -1.81, 0, 1.65);

    // The east wall or the decontamination doorway is supplied by the visit.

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
