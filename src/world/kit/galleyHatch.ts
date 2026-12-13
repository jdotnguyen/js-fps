import * as THREE from 'three';
import { breakfastFinish } from './commonsBreakfast.ts';
import { commonsFinish } from './commonsHall.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

/** The service opening faces the tables (+Z). Keep both ends open behind
 * the pass so Bram can serve the squad and Jay can reach the radio. */
export const galleyHatch: PieceDef = {
  id: 'galley_hatch', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const pb = new PieceBuilder();
    const { green, cream, glow } = commonsFinish(m);
    const { milk, leather, blue } = breakfastFinish(m);
    for (const side of [-1, 1]) {
      const x = side * 2.05;
      pb.add(rounded(0.3, 3.2, 0.86, 0.03), cream, at(x, 1.6, 0));
      pb.add(slab(0.22, 2.34, 0.88), m.steelBrushed, at(x, 1.17, 0));
      pb.solid(x - 0.15, 0, -0.43, x + 0.15, 3.2, 0.43, 'metal');
    }
    pb.add(slab(3.8, 0.89, 0.8), cream, at(0, 2.755, 0));
    pb.add(rounded(4.46, 0.24, 1.08, 0.03), green, at(0, 2.31, 0));
    pb.add(slab(3.56, 0.025, 0.14), glow, at(0, 2.18, 0.02));
    // Riveted extractor fascia, with a pair of louvred intakes.
    for (const x of [-0.92, 0.92]) {
      pb.add(rounded(1.72, 0.43, 0.05, 0.02), m.steelBrushed, at(x, 2.8, 0.41));
      for (let i = 0; i < 6; i++) {
        pb.add(slab(1.55, 0.027, 0.01), m.steelDark, at(x, 2.67 + i * 0.052, 0.437));
      }
      for (const dx of [-0.81, 0.81]) for (const y of [2.64, 2.96]) {
        pb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.009, 8), m.steel, at(x + dx, y, 0.437, Math.PI / 2));
      }
    }
    pb.solid(-1.9, 2.17, -0.54, 1.9, 3.2, 0.54, 'metal');
    // Short perpendicular return beside the hot wells.
    pb.add(slab(0.69, 0.86, 1.36), green, at(-1.82, 0.43, 1.11));
    pb.add(rounded(0.78, 0.065, 1.4, 0.022), m.steelBrushed, at(-1.82, 0.888, 1.12));
    pb.solid(-2.21, 0, 0.43, -1.43, 0.92, 1.82, 'metal');
    pb.add(slab(0.68, 0.09, 1.37), m.steelDark, at(-1.82, 0.045, 1.11));
    pb.add(rounded(0.61, 0.64, 0.024, 0.011), cream, at(-1.82, 0.48, 1.796));
    pb.add(cylinderBetween(new THREE.Vector3(-2.1, 0.75, 1.868), new THREE.Vector3(-1.54, 0.75, 1.868), 0.015, 10), m.steelBrushed);
    for (const x of [-2.07, -1.57]) pb.add(slab(0.027, 0.035, 0.08), m.steelBrushed, at(x, 0.75, 1.833));
    pb.add(rounded(0.265, 0.39, 0.049, 0.022), milk, at(-1.88, 0.58, 1.87));
    for (const y of [0.417, 0.433]) pb.add(slab(0.253, 0.007, 0.003), leather, at(-1.88, y, 1.895));
    for (let i = 0; i < 9; i++) {
      const y = 0.921 + i * 0.017;
      pb.add(lathe([[0, 0], [0.091, 0], [0.138, 0.024], [0.138, 0.031], [0.09, 0.011], [0, 0.011]], 24), milk, at(-1.85, y, 1.55));
    }
    for (const x of [-2.07, -1.62]) {
      pb.add(new THREE.CylinderGeometry(0.046, 0.04, 0.14, 14), blue, at(x, 0.99, 1.46));
    }
    return pb.build();
  },
};

/** Brass reading light with a pleated linen shade on the lounge table. */
export const readingLamp: PieceDef = {
  id: 'commons_reading_lamp', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const pb = new PieceBuilder();
    const { amber, glow } = commonsFinish(m);
    pb.add(lathe([[0.132, 0], [0.132, 0.025], [0.057, 0.054], [0.028, 0.09], [0.014, 0.11],
      [0.014, 0.5], [0.053, 0.55], [0.053, 0.61]], 20), amber, at(0, 0, 0));
    pb.add(new THREE.CylinderGeometry(0.13, 0.221, 0.275, 24), glow, at(0, 0.6, 0));
    for (const [r, y] of [[0.131, 0.736], [0.221, 0.463]] as const) {
      pb.add(new THREE.TorusGeometry(r, 0.006, 6, 24), amber, at(0, y, 0, Math.PI / 2));
    }
    return pb.build();
  },
};

/** Cork board with pinned mess photographs and shift slips. Faces local -Z. */
export const crewBoard: PieceDef = {
  id: 'commons_pinboard', family: 'prop', footprint: [0, 0],
  generate(_p, rng, m) {
    const pb = new PieceBuilder();
    const { milk, olive, leather, blue, mustard, timber } = breakfastFinish(m);
    pb.add(rounded(2.68, 1.19, 0.058, 0.017), timber, at(0, 1.67, 0));
    pb.add(slab(2.59, 1.1, 0.015), leather, at(0, 1.67, -0.034));
    for (let i = 0; i < 12; i++) {
      const card = at((i % 6 - 2.5) * 0.41, (i < 6 ? 1.9 : 1.43) + rng.range(-0.036, 0.036),
        -0.047, 0, 0, rng.range(-0.12, 0.12));
      const onCard = (x: number, y: number, d: number) => card.clone().multiply(at(x, y, -d));
      pb.add(slab(0.35, 0.39, 0.007), milk, card);
      pb.add(slab(0.3, 0.235, 0.004), rng.pick([blue, olive, mustard]), onCard(0, 0.045, 0.005));
      for (let j = -1; j <= 1; j++) {
        const y = rng.range(0, 0.038);
        pb.add(new THREE.CircleGeometry(0.032, 10), m.steelDark, onCard(j * 0.086, 0.044 + y, 0.01).multiply(at(0, 0, 0, 0, Math.PI)));
        pb.add(rounded(0.081, 0.089 + y, 0.005, 0.002), m.steelDark, onCard(j * 0.086, -0.027 + y / 2, 0.01));
      }
      for (const dy of [-0.113, -0.144]) pb.add(slab(rng.range(0.12, 0.28), 0.009, 0.004), m.steelDark, onCard(0, dy, 0.006));
      pb.add(new THREE.IcosahedronGeometry(0.014), mustard, onCard(0, 0.172, 0.013));
    }
    return pb.build();
  },
};
