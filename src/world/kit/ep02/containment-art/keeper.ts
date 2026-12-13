import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { lathe } from '../../shapes.ts';
import { boolParam } from '../../types.ts';
import { bronze, finish, green, stamp } from './structure.ts';

const ochre = finish(0xe1a122, 0, 0.5);
const blue = finish(0x4f707b);
const porcelain = finish(0xdbcbb0, 0, 0.5);

const locker = piece('containment_locker', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  box(m.steelDark, 1.26, 2.15, 0.033, 0, 1.075, -0.025);
  for (const x of [-0.612, 0, 0.612]) {
    box(green, 0.033, 2.15, 0.54, x, 1.075, -0.27);
    for (const y of [0.17, 1.28, 2.02]) bolt(x, y, -0.543);
  }
  for (const y of [0.066, 2.089]) box(m.steel, 1.257, 0.115, 0.55, 0, y, -0.275);
  pb.add(rounded(0.565, 1.897, 0.037, 0.012, 1), green, at(-0.305, 1.075, -0.514));
  for (const start of [0.26, 1.733]) for (let i = 0; i < 4; i++) {
    const y = start + i * 0.054;
    box(m.black, 0.346, 0.03, 0.009, -0.305, y, -0.536);
    box(m.steel, 0.36, 0.014, 0.028, -0.305, y + 0.017, -0.546);
  }
  box(m.steelBrushed, 0.082, 0.202, 0.022, -0.505, 1.066, -0.538);
  rod(-0.503, 1.026, -0.58, -0.503, 1.152, -0.58, 0.013, bronze);
  for (const y of [1.026, 1.152]) rod(-0.503, y, -0.545, -0.503, y, -0.58, 0.012, bronze);
  stamp(pb, 'TAG', 0.236, -0.306, 1.489, -0.541);

  box(m.steel, 0.58, 0.025, 0.48, 0.304, 1.683, -0.263);
  rod(0.033, 1.577, -0.25, 0.59, 1.577, -0.25, 0.016, m.steelBrushed);
  pb.add(lathe([[0, 0], [0.166, 0], [0.166, 0.016], [0.132, 0.026], [0.121, 0.078], [0.083, 0.122], [0, 0.139]]), porcelain, at(0.305, 1.705, -0.333));
  stamp(pb, 'TAG', 0.117, 0.306, 1.763, -0.478);
  for (const x of [0.179, 0.41]) {
    pb.add(rounded(0.156, 0.126, 0.306, 0.046, 2), m.rubber, at(x, 0.196, -0.306));
    pb.add(new THREE.CylinderGeometry(0.086, 0.066, 0.313, 12), m.rubber, at(x, 0.355, -0.228));
    pb.add(new THREE.TorusGeometry(0.082, 0.008, 5, 16), m.steelDark, at(x, 0.514, -0.228, Math.PI / 2));
    rod(x, 1.352, -0.406, 0.303, 1.579, -0.265, 0.013, ochre);
  }
  // The apron flares from its bib and hangs in narrow folds over the boots.
  const cloth = new THREE.PlaneGeometry(1, 1, 32, 12);
  const pos = cloth.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i) + 0.5;
    const fold = Math.sin(u * 29 + v * 1.9);
    pos.setXYZ(i, u * (0.493 - 0.227 * v ** 4), 0.487 + v * 0.88 + 0.015 * fold, v * 0.06 + 0.026 * fold + 0.071 * u);
  }
  cloth.computeVertexNormals();
  pb.add(cloth, ochre, at(0.31, 0, -0.347, 0, Math.PI));
  pb.solid(-0.63, 0, -0.56, 0.63, 2.15, 0, 'metal');
});

const plumbing = piece('containment_plumbing', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  box(green, 3.5, 1.02, 0.058, 0, 0.748, -0.029);
  box(m.steel, 3.5, 0.047, 0.077, 0, 1.269, -0.04);
  for (const y of [0.473, 0.802]) {
    rod(-1.746, y, -0.185, 1.746, y, -0.185, 0.083, m.steel);
    for (const x of [-1.41, -0.57, 0.61, 1.56]) {
      box(m.steelDark, 0.071, 0.117, 0.137, x, y, -0.103);
      rod(x - 0.043, y, -0.185, x + 0.043, y, -0.185, 0.109, m.steelBrushed);
    }
  }
  for (const x of [-0.46, -0.375, -0.26]) {
    rod(x, 0.92, -0.075, x, 3.585, -0.075, 0.021, bronze);
    for (const y of [1.476, 2.56, 3.2]) box(m.steelDark, 0.063, 0.042, 0.092, x, y, -0.07);
  }
  pb.add(rounded(0.442, 0.527, 0.146, 0.021, 1), green, at(-0.358, 1.962, -0.092));
  box(m.steelScratched, 0.399, 0.487, 0.03, -0.358, 1.962, -0.174);
  for (const x of [-0.515, -0.2]) for (const y of [1.755, 2.168]) bolt(x, y, -0.194);
  box(m.steelBrushed, 0.607, 0.486, 0.051, 0.87, 2.52, -0.034);
  box(m.black, 0.555, 0.438, 0.038, 0.87, 2.52, -0.051);
  for (let i = 0; i < 8; i++) box(m.steelDark, 0.543, 0.024, 0.059, 0.87, 2.34 + 0.05 * i, -0.08);
  pb.solidC(0, 0.63, -0.137, 3.49, 1.26, 0.274, 'metal');
});

// Dressing shares the existing prep_cart deck heights. No replacement cart.
const supplies = piece('containment_supplies', (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  const prep = boolParam(p, 'prep', false);
  const y = prep ? 0.9 : 0.3;
  pb.add(rounded(0.581, 0.321, 0.422, 0.024, 1), blue, at(0, y + 0.16, 0));
  for (const dy of [0.30, 0.332]) box(m.steelBrushed, 0.614, 0.019, 0.451, 0, y + dy, 0);
  for (const x of [-0.228, 0, 0.228]) box(blue, 0.025, 0.298, 0.436, x, y + 0.152, 0);
  rod(-0.434, 1.046, -0.215, -0.434, 1.046, 0.215, 0.013, m.steelBrushed);
  for (const z of [-0.215, 0.215]) rod(-0.434, 0.866, z, -0.434, 1.046, z, 0.013, m.steelBrushed);
  const other = prep ? 0.3 : 0.9;
  pb.add(lathe([[0, 0], [0.123, 0], [0.135, 0.177], [0.143, 0.18], [0.128, 0.186], [0.111, 0.018], [0, 0.018]]), m.steelBrushed, at(0.186, other, 0));
  pb.add(lathe([[0, 0], [0.061, 0], [0.061, 0.194], [0.027, 0.24], [0.027, 0.29], [0, 0.29]]), porcelain, at(-0.167, other, 0));
  box(blue, 0.114, 0.041, 0.05, -0.191, other + 0.296, 0);
  box(ochre, 0.195, 0.019, 0.086, -0.136, other + 0.039, -0.146);
  for (let i = 0; i < 9; i++) box(bronze, 0.013, 0.03, 0.068, -0.217 + i * 0.02, other + 0.016, -0.146);
});

// Replace the short wall freezers with a low chest opposite the sink.
// The tall ultra-cold units still supply their original room loops.
const chest = piece('containment_chest', (pb, m, _p, rng) => {
  const { box, rod, bolt } = fittings(pb, m);
  box(m.rubber, 1.93, 0.12, 0.801, 0, 0.06, -0.42);
  pb.add(rounded(2.021, 0.832, 0.868, 0.039, 2), m.steelBrushed, at(0, 0.523, -0.434));
  box(blue, 2.024, 0.16, 0.875, 0, 0.214, -0.435);
  box(m.rubber, 1.989, 0.027, 0.835, 0, 0.944, -0.438);
  for (const side of [-1, 1]) {
    const x = side * 0.506;
    pb.add(rounded(1.007, 0.109, 0.91, 0.027, 2), m.steelScratched, at(x, 1.012, -0.459));
    box(m.steel, 0.106, 0.217, 0.043, x, 0.909, -0.911);
    bolt(x, 0.841, -0.937);
    for (const dx of [-0.109, 0.109]) rod(x + dx, 1.042, -0.89, x + dx, 1.042, -0.973, 0.015);
    rod(x - 0.124, 1.042, -0.973, x + 0.124, 1.042, -0.973, 0.016, m.steelBrushed);
    for (let i = 0; i < 35; i++) {
      const dx = rng.range(-0.48, 0.48);
      if (Math.abs(dx) < 0.07) continue;
      const r = rng.range(0.012, 0.03);
      pb.add(new THREE.DodecahedronGeometry(r), porcelain, at(x + dx, 0.961, -0.898));
    }
  }
  box(m.steelDark, 0.436, 0.182, 0.02, 0.674, 0.206, -0.876);
  for (let i = 0; i < 6; i++) box(m.steel, 0.41, 0.012, 0.024, 0.674, 0.145 + i * 0.025, -0.879);
  pb.solidC(0, 0.533, -0.46, 2.024, 1.066, 0.92, 'metal');
});

// Seal plate fixed to the keeper face of the jamb, outside the moving leaf.
const clasp = piece('containment_clasp', (pb, m) => {
  const { box, bolt } = fittings(pb, m);
  box(m.steelDark, 0.364, 0.363, 0.163, 0, 1.394, -0.004);
  for (const s of [-1, 1]) {
    box(m.steelBrushed, 0.164, 0.332, 0.025, 0.091 * s, 1.394, -0.085);
    for (const y of [1.265, 1.524]) bolt(s * 0.13, y, -0.101);
  }
});

export const keeper = [locker, plumbing, supplies, chest, clasp];
