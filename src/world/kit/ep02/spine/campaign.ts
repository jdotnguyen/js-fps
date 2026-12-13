import * as THREE from 'three';
import { fittings, piece } from '../../researchBay.ts';
import { doorSign } from '../../signage.ts';
import { boolParam } from '../../types.ts';
import { spineArchitecture } from './architecture.ts';
import { freightRelease } from './freightRelease.ts';
import { pouredDeck } from './pouredDeck.ts';

const copper = new THREE.MeshStandardMaterial({ color: 0xa36b42, roughness: 0.34, metalness: 0.68 });

// Opposed returns inset into the cast lining, as in researchStudy.
// The screens themselves stay individual so the B-47 fault remains live.
const enamel = new THREE.MeshStandardMaterial({ color: 0x45625a, roughness: 0.28, metalness: 0.18 });
const panel = piece('vault_instrument_panel', (pb, m, p, rng) => {
  const { box, rod, bolt } = fittings(pb, m);
  const side = boolParam(p, 'east', false) ? 1 : -1;
  box(m.steelDark, 1.78, 3.49, 0.09, 0, 1.745, 0.042);
  box(m.steelBrushed, 1.78, 0.44, 0.23, 0, 0.22, -0.029);
  box(enamel, 1.78, 0.32, 0.042, 0, 0.245, -0.152);
  box(m.steelScratched, 1.78, 0.76, 0.23, 0, 3.22, -0.029);
  box(m.steel, 1.71, 0.18, 0.135, 0, 1.46, -0.06);
  box(m.steel, 1.06, 0.24, 0.155, 0, 2.095, -0.073);
  const sign = doorSign({ title: side === 1 ? 'B-47' : 'A-09', width: 1.04, height: 0.33, y: 2.095 }, rng, m);
  sign.object.position.z = -0.194;
  pb.dynamic(sign.object);
  for (const s of [-1, 1]) {
    box(m.steel, 0.046, 2.4, 0.114, s * 0.862, 1.64, -0.043);
    for (const y of [0.12, 0.37]) bolt(s * 0.805, y, -0.173);
  }
  for (let i = 0; i < 4; i++) {
    const x = (0.39 + i * 0.113) * side;
    const r = i === 3 ? 0.056 : 0.037;
    rod(x, 0.44, -0.064, x, 2.84, -0.064, r, i % 2 ? copper : m.steel);
    for (const y of [0.65, rng.range(1.07, 1.21), 2.43, 2.71]) {
      rod(x, y, -0.064, x, y + 0.058, -0.064, r + 0.012, m.steelDark);
    }
  }
  pb.solid(-0.89, 0, -0.193, 0.89, 3.6, 0.087, 'metal');
});

// Torn tray and hanging looms. Geometry above head height and flat fragments
// stay out of the motor and navigation mesh on either side of a checkpoint.
const damaged = piece('spine_torn_services', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const short = boolParam(p, 'short', false);
  const drop = short ? 0.44 : 0.78;
  const y = 3.03 - drop;
  for (const z of [-0.18, 0.18]) {
    rod(-1.48, 3.03, z, 0.08, y, z, 0.035, m.steelScratched);
  }
  for (let i = 0; i < 11; i++) {
    const t = i / 11;
    box(m.steelBrushed, 0.058, 0.025, 0.41, -1.48 + 1.56 * t, 3.03 - drop * t, 0, -0.42);
  }
  for (let i = 0; i < 5; i++) {
    const z = rng.range(-0.39, 0.39);
    const len = rng.range(0.17, 0.59);
    const wire = i === 2 ? copper : m.cable;
    const sag = y - rng.range(0.01, 0.18);
    for (let j = 0; j < 9; j++) {
      const u = j / 9, v = (j + 1) / 9;
      rod(-1.4 + 1.96 * u, sag + (3.04 - sag) * (1 - 2 * u) ** 2, z + len * u,
          -1.4 + 1.96 * v, sag + (3.04 - sag) * (1 - 2 * v) ** 2, z + len * v, 0.013, wire);
    }
  }
  for (let i = 0; i < (short ? 24 : 42); i++) {
    const size = rng.range(0.016, 0.14);
    const g = new THREE.DodecahedronGeometry(size, 0).scale(1, 0.18, rng.range(0.22, 0.86));
    g.rotateY(rng.range(0, Math.PI));
    pb.add(g, i % 4 === 0 ? m.steelScratched : m.paintBone, new THREE.Matrix4().makeTranslation(rng.range(-1.51, 1.42), 0.09 * size, rng.range(-1.6, 1.8)));
  }
});

export const pieces = [panel, damaged, pouredDeck, freightRelease, ...spineArchitecture];
