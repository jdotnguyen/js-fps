import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { boolParam, numParam, PieceBuilder, WALL_T, type PieceDef } from '../../types.ts';

// The cast liner fits the four-metre bay. Its inner skin faces local +Z.
function lacquer(colour: number, roughness = 0.43, metalness = 0.23) {
  const mat = new THREE.MeshStandardMaterial({ color: colour, roughness, metalness });
  mat.userData.flat = true;
  return mat;
}
const sage = lacquer(0x677463);
const cast = lacquer(0x69645d, 0.49);
const rim = lacquer(0x958773, 0.33, 0.42);
const shoe = lacquer(0x444541);
const tar = lacquer(0x2a2826);
const conduit = lacquer(0x89573c);
const patina = lacquer(0x543426, 0.66, 0.08);

const lining: PieceDef = {
  id: 'wall_spine_cast', family: 'structure', footprint: [1, 1],
  generate(p, rng, m) {
    const h = numParam(p, 'height', 4.5);
    const pb = new PieceBuilder();
    const { box, rod } = fittings(pb, m);
    const z = -2 + WALL_T;
    box(m.steelDark, 4, h, WALL_T - 0.012, 0, h / 2, z - WALL_T / 2);
    // Butt-welded sheets, never a repeating painted scar across a whole bay.
    const seam = rng.range(-0.65, 0.65);
    for (const [a, b] of [[-2, seam], [seam, 2]] as const) {
      const x = (a + b) / 2;
      box(shoe, b - a - 0.006, 0.72, 0.03, x, 0.36, z);
      box(m.steelBrushed, b - a - 0.008, 1.991, 0.03, x, 1.72, z);
      box(shoe, b - a - 0.008, h - 2.73, 0.03, x, (h + 2.73) / 2, z);
      for (const xx of [a + 0.052, b - 0.052]) {
        for (const y of [0.19, 0.64, 0.82, 2.63]) {
          pb.add(new THREE.CylinderGeometry(0.014, 0.017, 0.014, 6), rim, at(xx, y, z + 0.018, Math.PI / 2));
        }
      }
    }
    for (const y of [0.08, 0.7, 2.73]) {
      box(y === 2.73 ? sage : m.steel, 4, y === 0.08 ? 0.16 : 0.061, 0.048, 0, y, z + 0.021);
    }
    for (const y of [2.85, 2.937]) {
      rod(-2, y, z + 0.058, 2, y, z + 0.058, 0.024, y > 2.9 ? conduit : m.steel);
      const u = rng.range(-1.32, 1.32);
      box(rim, 0.048, 0.064, 0.078, u, y, z + 0.054);
    }
    pb.socket('wall_center', [0, 1.4, z], [0, 0, 1], 'wall');
    pb.solid(-2, 0, -2, 2, h, z);
    return pb.build();
  },
};


// The front of the sill lies inside W2. The sealed panes, their acoustic
// material and room visibility are all owned by the lab/office behind them.
const counter = piece('spine_window_bank', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const n = numParam(p, 'bays', 1);
  const depth = numParam(p, 'depth', 0.7);
  const w = 4 * n - 0.018;
  const face = -depth;
  const h = 0.73;
  const top = 2.54;
  box(shoe, w, h, depth, 0, h / 2, face / 2);
  box(m.steelDark, w, 0.26, depth, 0, top + 0.13, face / 2);
  box(cast, w, 0.85, 0.11, 0, 3.225, -0.057);
  box(m.steelBrushed, w, 0.043, depth + 0.04, 0, h + 0.006, face / 2);
  for (const y of [h - 0.067, top + 0.092]) {
    box(sage, w, 0.176, 0.106, 0, y, face);
    box(rim, w, 0.012, 0.119, 0, y + 0.084, face);
  }
  // The sealed room partitions already carry the internal glazing bars.
  for (const x of [-(w - 0.102) / 2, (w - 0.102) / 2]) {
    box(tar, 0.105, top - h, 0.1, x, (top + h) / 2, face + 0.024);
    box(rim, 0.062, top - h, 0.022, x, (top + h) / 2, face - 0.034);
    box(cast, 0.09, top - h, depth, x, (top + h) / 2, face / 2);
  }
  for (let i = 0; i < n * 2; i++) {
    const x = 1 + 2 * i - n * 2;
    box(cast, 1.98, 0.499, 0.017, x, 0.32, face - 0.01);
    if (i % 2 === 0) {
      const u = x + rng.range(-0.5, 0.5);
      box(rim, 0.68, 0.27, 0.04, u, 0.31, face - 0.025);
      box(tar, 0.644, 0.234, 0.021, u, 0.31, face - 0.047);
      for (let k = 0; k < 6; k++) box(shoe, 0.625, 0.016, 0.03, u, 0.215 + k * 0.038, face - 0.064);
    }
    for (let j = 0; j < 7; j++) {
      const u = x + rng.range(-0.94, 0.94);
      box(j % 3 === 0 ? patina : rim, rng.range(0.005, 0.047), rng.range(0.003, 0.013), 0.002, u, top + 0.013, face - 0.054);
    }
  }
  for (const y of [2.87, 2.98, 3.05]) {
    rod(-w / 2, y, face + 0.09, w / 2, y, face + 0.09, 0.028, y < 2.9 ? conduit : m.steel);
  }
  pb.solid(-w / 2, 0, face - 0.063, w / 2, h + 0.03, 0, 'metal');
  if (boolParam(p, 'light', false)) {
    // Recess the diffuser under the lintel. Only the cast light should
    // show at grazing angles, not a bright board across the glazing.
    const strip = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffe0b2 });
    box(strip, 1.72, 0.018, 0.075, 0, top - 0.008, face / 2);
    pb.light([0, top - 0.046, face / 2], 'ceiling', 0, undefined, { embedded: true, emissive: strip });
  }
});


// A sealed service manifold at the end of the pressure hull. Its two
// access covers are bolted shut, distinct from the working door leaves.
const manifold = piece('spine_manifold', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  pb.add(rounded(2.83, 2.92, 0.31, 0.145, 3), sage, at(0, 1.46, -0.15));
  pb.add(rounded(2.43, 2.55, 0.17, 0.08, 3), tar, at(0, 1.34, -0.277));
  for (const s of [-1, 1]) {
    const x = s * 0.595;
    pb.add(rounded(1.165, 2.43, 0.14, 0.06, 2), cast, at(x, 1.34, -0.332));
    for (const y of [0.36, 0.93, 1.72, 2.34]) {
      box(shoe, 0.27, 0.116, 0.08, s * 1.136, y, -0.424);
      rod(s * 1.195, y - 0.108, -0.478, s * 1.195, y + 0.108, -0.478, 0.039, rim);
      bolt(s * 1.05, y, -0.464);
      bolt(s * 0.085, y, -0.404);
    }
    box(shoe, 0.11, 0.49, 0.029, s * 0.23, 1.27, -0.409);
    rod(s * 0.23, 1.09, -0.503, s * 0.23, 1.45, -0.503, 0.028, m.steelBrushed);
    for (const y of [1.11, 1.43]) rod(s * 0.23, y, -0.411, s * 0.23, y, -0.502, 0.029, rim);
    for (const j of [0, 1]) {
      const u = s * (1.486 + j * 0.17);
      rod(u, 0, -0.14, u, 3.58, -0.14, 0.053, j ? conduit : m.steel);
      for (const y of [0.19, 0.95, 2.29, 3.15]) rod(u, y, -0.14, u, y + 0.084, -0.14, 0.068, m.steelBrushed);
    }
  }
  pb.solidC(0, 1.45, -0.218, 2.83, 2.9, 0.44, 'metal');
});

export const spineArchitecture = [lining, counter, manifold];
