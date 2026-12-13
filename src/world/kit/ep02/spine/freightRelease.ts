import * as THREE from 'three';
import { fittings, piece } from '../../researchBay.ts';
import { doorSignLayout, doorSignMaterial } from '../../signage.ts';
import { strParam } from '../../types.ts';

const red = new THREE.MeshStandardMaterial({ color: 0x8e2a1f, roughness: 0.42, metalness: 0.28 });
const lens = new THREE.MeshStandardMaterial({ color: 0x1d261f, roughness: 0.2, metalness: 0.1 });
const lit = new THREE.MeshStandardMaterial({ color: 0x7dffae, emissive: 0x39ff88, emissiveIntensity: 1.1, roughness: 0.3 });

/**
 * The emergency Freight release by the Security Lobby door (ep02-breach-and-hide-overhaul 2.3). Back on the wall
 * (local +Z), facing -Z. One prop per `part`, so the room's flags pick the state and a restore shows it:
 * `housing` (always), `ready` (lever up), `armed` (lit lamp and the [E] prompt), `thrown` (lever down).
 */
export const freightRelease = piece('ep02_freight_release', (pb, m, p) => {
  const { box, rod, bolt } = fittings(pb, m);
  const part = strParam(p, 'part', 'housing');
  const lever = (y: number) => {
    rod(0, 1.3, -0.11, 0, y, -0.22, 0.022, m.steelBrushed);
    rod(-0.09, y, -0.22, 0.09, y, -0.22, 0.028, m.steelDark);
  };

  if (part === 'ready') lever(1.48);
  else if (part === 'thrown') lever(1.12);
  else if (part === 'armed') {
    box(lit, 0.076, 0.056, 0.012, 0, 1.6, -0.112);
    // Pressing emits the event only: the sequence's flags retire the prompt.
    pb.interact({
      id: 'wing:freight_release',
      prompt: 'Pull emergency Freight release',
      box: { min: [-0.3, 0.95, -0.3], max: [0.3, 2.15, 0] },
      use: (emit) => emit('wing:lobby_approach'),
    });
  } else {
    box(m.steelDark, 0.56, 0.8, 0.06, 0, 1.36, 0.02);
    box(red, 0.42, 0.62, 0.11, 0, 1.36, -0.045);
    box(m.steelDark, 0.1, 0.5, 0.012, 0, 1.3, -0.104);
    box(lens, 0.09, 0.07, 0.012, 0, 1.6, -0.104);
    for (const x of [-0.24, 0.24]) for (const y of [1.01, 1.71]) bolt(x, y, -0.015);
    // Guard hoops either side of the handle.
    for (const x of [-0.16, 0.16]) {
      rod(x, 1.08, -0.1, x, 1.08, -0.2, 0.012);
      rod(x, 1.08, -0.2, x, 1.52, -0.2, 0.012);
      rod(x, 1.52, -0.2, x, 1.52, -0.1, 0.012);
    }
    rod(0, 1.76, 0, 0, 2.86, 0, 0.022);
    // A printed equipment label between the top screws. Keep the station lettering
    // at its natural aspect ratio and leave the status lamp as the only bright cue.
    const title = 'FREIGHT RELEASE';
    const layout = doorSignLayout(title, '', 3.6, 0.54);
    const mat = doorSignMaterial(title, '', 'light', layout, 0.54).clone();
    mat.color.setHex(0xd4cfc1);
    mat.roughness = 0.9;
    mat.emissiveIntensity = 0.045;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.41, 0.41 * 0.54 / layout.width), mat);
    label.position.set(0, 1.713, -0.012);
    label.rotation.y = Math.PI;
    pb.dynamic(label);
  }
});
