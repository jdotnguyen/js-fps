import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { PieceBuilder, type PieceDef } from '../../types.ts';
import { at } from '../../geom.ts';
import { AoMergeBuilder } from '../../merge.ts';
import { route } from './dressing.ts';
import { cupboards, switchgearBounds } from './cupboards.ts';
import { finishes } from './finish.ts';
import { plant } from './plant.ts';
import { serviceFacings } from './portals.ts';
import { fireReveal } from './fireReveal.ts';
import { reflector } from './reflector.ts';
import { serviceShell } from './shell.ts';

// A soft pool projected through the sliding leaves. Station backup turns W7 red,
// so the cool floor spill must disappear even if the door stays open.
function commsSpill(pb: PieceBuilder) {
  const size = 256;
  const grit = new Rng('Comms threshold');
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const edge = Math.abs(v - 0.5 + 0.096 * u) / (0.253 + 0.142 * u);
      const penumbra = 1 - THREE.MathUtils.smoothstep(edge, 0.86 - u * 0.58, 1);
      const threshold = THREE.MathUtils.smoothstep(u, 0, 0.05);
      const alpha = threshold * penumbra * (1 - THREE.MathUtils.smoothstep(u, 0.11, 1)) * (0.45 + grit.next() * 0.55);
      data.set([255, 255, 255, Math.round(255 * alpha)], (y * size + x) * 4);
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({
    color: 0xb4d0db, map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const spill = pb.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(3.08, 3.89), material));
  spill.name = 'comms-threshold';
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(-0.33, 0.017, -4);
  spill.visible = false;
  // The cool light returning off the inside jambs and sill belongs to the
  // Comms side. It recedes with the opening and cuts out on station backup.
  const rim = new THREE.MeshStandardMaterial({
    color: 0x9baaa8, emissive: 0xb8dae7, emissiveIntensity: 0, metalness: 0.62, roughness: 0.36,
  });
  const lining = new AoMergeBuilder();
  for (const side of [-1, 1]) {
    lining.add(new THREE.BoxGeometry(0.075, 2.38, 0.016), rim, at(-1.716, 1.2, -4 + side * 1.003));
    lining.add(new THREE.BoxGeometry(0.021, 0.006, 1.973), rim, at(-1.678 + side * 0.073, 0.012, -4));
  }
  lining.add(new THREE.BoxGeometry(0.099, 0.015, 1.985), rim, at(-1.69, 2.4, -4));
  const polished = pb.dynamic(lining.build('W6-comms-lining', null));
  polished.visible = false;
  let open = false;
  let mains = true;
  let fraction = 0;
  pb.on('door:state', payload => {
    const door = payload as { id: string; state: string } | undefined;
    if (door?.id === 'D_W6_W7') open = door.state === 'open';
  });
  pb.on('power:changed', payload => {
    mains = (payload as { state: string } | undefined)?.state === 'mains';
  });
  pb.on('level:reset', () => {
    open = spill.visible = polished.visible = false;
    mains = true;
    fraction = 0;
  });
  pb.tick((_t, dt) => {
    fraction = THREE.MathUtils.clamp(fraction + (open ? dt : -dt) / 0.9, 0, 1);
    spill.visible = polished.visible = mains && fraction > 0;
    spill.scale.y = fraction;
    material.opacity = 0.205 * fraction;
    rim.emissiveIntensity = 0.29 * fraction;
  });
}

export const pieces: PieceDef[] = [{
  id: 'service_switchgear', family: 'prop', footprint: [0, 0],
  generate(_params, _rng, m) {
    const pb = new PieceBuilder();
    const f = finishes(m);
    const run = plant(f);
    const cabinets = cupboards(m);
    reflector(pb, cabinets, f);
    run.add(cabinets, route(), fireReveal(pb, f));
    // The fixed pieces share the original study's coordinates. The moving parts
    // use this tile's local origin on the middle W6 cell.
    run.position.set(-72, 0, -56);
    pb.object.add(run);
    const { min, max } = switchgearBounds;
    pb.solid(min[0] - 72, 0, min[2] - 56, max[0] - 72, max[1], max[2] - 56);
    pb.solid(1.51, 0, 4.99, 1.75, 3.29, 5.26);
    pb.solid(-1.75, 0, -2, -1.57, 2.4, 5.66);
    pb.light([0, 2.78, -5.12], 'wall', 0, undefined, { embedded: true });
    serviceFacings(pb, f);
    commsSpill(pb);
    return pb.build();
  },
}, ...serviceShell];
