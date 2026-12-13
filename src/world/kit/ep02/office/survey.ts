import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { slab } from '../../shapes.ts';
import { OFFICE_PIECES } from '../../telemetryOffice.ts';
import type { PieceDef } from '../../types.ts';
import { brass, coat, dark, half, iron, lamp, nickel, print, wear } from './finishes.ts';

// Reuse the study's chart and six pinned sonar photographs. The campaign
// keeps the old save route behind the desk, so match their angular size
// from the pane with a larger print run on the deeper chart chest.
const original = OFFICE_PIECES.find(p => p.id === 'telemetry_survey')!;
export const survey: PieceDef = {
  ...original, id: 'office_survey',
  generate(p, rng, m) {
    const out = original.generate(p, rng, m);
    out.object.scale.set(1.24, 1.23, 1);
    out.object.position.y = 2.13 * (1 - 1.23);
    return out;
  },
};

// Full-depth chart drawers close the long east bay. The survey and print
// board hang from its upper rail, leaving a clear turnaround behind the pod.
export const mapChest = piece('office_map_chest', (pb, m, _p, rng) => {
  const { box, rod } = fittings(pb, m);
  const green = coat(m.paintBone, 0x768a7e);
  const cladding = coat(m.concretePainted, 0xd5c4a8);
  box(iron, 1.08, 3.175, 7.32, 0.57, 1.5875, 0);
  for (const z of [-2.72, -0.91, 0.91, 2.72]) {
    pb.add(slab(0.076, 2.044, 1.804), cladding, at(0.015, 2.145, z));
    box(green, 0.07, 1.055, 1.799, 0.012, 0.607, z);
    for (let i = 0; i < 5; i++) {
      const y = 0.224 + 0.184 * i;
      pb.add(rounded(0.053, 0.173, 1.721, 0.012, 1), green, at(-0.037, y, z));
      for (const sign of [-1, 1]) {
        const u = z + sign * 0.54;
        rod(-0.096, y + 0.021, u - 0.084, -0.096, y + 0.021, u + 0.084, 0.009, nickel);
        for (const side of [-1, 1]) rod(-0.096, y + 0.021, u + side * 0.079, -0.057, y + 0.021, u + side * 0.079, 0.008, nickel);
      }
      box(brass, 0.009, 0.045, 0.165, -0.066, y + 0.01, z);
      box(dark, 0.008, 0.024, 0.139, -0.072, y + 0.01, z);
      wear(pb, rng, 1.68, at(-0.065, y - 0.081, z, 0, -half));
    }
  }
  box(m.woodPanel, 0.22, 0.067, 7.31, -0.063, 1.148, 0);
  box(brass, 0.129, 0.019, 7.29, -0.041, 1.092, 0);
  for (const s of [-1, 1]) {
    const z = 3.34 * s;
    rod(-0.152, 1.173, z, -0.152, 3.196, z, 0.026, iron);
    for (const y of [1.23, 2.37, 2.96]) box(nickel, 0.163, 0.038, 0.075, -0.09, y, z);
  }
  pb.solid(-0.1, 0, -3.66, 1.11, 3.175, 3.66, 'metal');
  // Grazing light above the survey, out of the central line of sight.
  const opal = lamp(0xffd6a4, 0.42);
  box(iron, 0.178, 0.115, 3.923, -1.05, 3.117, -0.379);
  box(iron, 0.036, 0.109, 3.918, -1.134, 3.059, -0.379);
  rod(-1.049, 3.058, -2.263, -1.049, 3.058, 1.504, 0.033, opal);
  for (const z of [-2, 1.24]) rod(-1.05, 3.156, z, -1.05, 3.53, z, 0.018, nickel);
  pb.light([-1.02, 2.996, -0.374], 'ceiling', 0, undefined, {
    embedded: true, aim: [1, -0.84, 0], cone: 72, fill: true, optics: { penumbra: 0.91 },
  });
});

export const printFrame = piece('office_print', (pb, m, _p, rng) => {
  const { box } = fittings(pb, m);
  // A two-ink souvenir of the original platform in a walnut frame.
  const art = print(420, 528, g => {
    g.fillStyle = '#e5cda3';
    g.fillRect(0, 0, 420, 528);
    const sky = g.createLinearGradient(0, 44, 0, 336);
    sky.addColorStop(0, '#a8957d');
    sky.addColorStop(1, '#f5dab1');
    g.fillStyle = sky;
    g.fillRect(28, 28, 364, 309);
    g.fillStyle = '#5a5142';
    g.fillRect(28, 337, 364, 139);
    for (let i = 0; i < 520; i++) {
      g.fillStyle = rng.pick(['#e8d7b471', '#251b1278', '#f7d5a945']);
      g.fillRect(rng.range(29, 354), rng.range(339, 472), rng.range(4, 39), rng.range(1, 3));
    }
    g.fillStyle = '#322a20';
    for (const x of [109, 139, 222, 272, 305]) {
      g.fillRect(x, 215, 9, 143);
      g.save();
      g.translate(x, 229);
      g.rotate(0.36);
      g.fillRect(0, 0, 3, 109);
      g.restore();
      g.fillRect(x - 9, 233, 25, 8);
    }
    g.fillRect(84, 201, 246, 24);
    g.fillRect(106, 171, 110, 36);
    g.fillRect(232, 150, 67, 54);
    for (const x of [147, 158, 181, 265]) {
      g.fillRect(x, 94, 7, 85);
      g.fillRect(x - 5, 109, 17, 4);
    }
    g.fillRect(326, 318, 29, 4);
    g.font = 'bold 17px Georgia';
    g.textAlign = 'center';
    g.fillText('T H A L A S S A     /     1 9 8 6', 210, 506);
  });
  box(m.woodPanel, 0.724, 0.898, 0.058, 0, 0, 0);
  box(dark, 0.681, 0.854, 0.01, 0, 0, -0.029);
  pb.add(new THREE.PlaneGeometry(0.649, 0.817), art, at(0, 0, -0.037, 0, Math.PI));
});
