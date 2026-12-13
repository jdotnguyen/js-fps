import * as THREE from 'three';
import { fixtureMaterial } from '../../render/materials.ts';
import { at, pipe, rounded } from './geom.ts';
import { fittings, piece } from './researchBay.ts';
import { slab } from './shapes.ts';
import { departmentFace } from './signage.ts';
import { boolParam, numParam, PieceBuilder, ROOM_H, type PieceDef } from './types.ts';

const half = Math.PI / 2;

function enamel(color: number) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.37 });
  material.userData.flat = true;
  return material;
}

const green = enamel(0x234841);
const bone = enamel(0xcabfa9);
const ochre = enamel(0xb77e39);
const amber = fixtureMaterial(0xffb254, 1.15);
const mint = fixtureMaterial(0x85dace, 0.95);
amber.userData.glow = mint.userData.glow = true;

// Rubber runners on a recessed metal grid. Leave the continuous walking plane intact.
const floor: PieceDef = {
  id: 'floor_security', family: 'structure', footprint: [1, 1],
  generate(_p, _rng, m) {
    const pb = new PieceBuilder();
    pb.add(slab(4, 0.13, 4), m.steelDark, at(0, -0.145, 0));
    for (const x of [-1, 1]) {
      for (const z of [-1.5, -0.5, 0.5, 1.5]) {
        pb.add(slab(1.975, 0.08, 0.994), m.rubber, at(x, -0.04, z));
      }
      pb.add(slab(0.011, 0.077, 4), m.steelBrushed, at(x * 1.9945, -0.0415, 0));
    }
    pb.add(slab(0.021, 0.077, 4), m.steelBrushed, at(0, -0.0415, 0));
    pb.solid(-2, -0.2, -2, 2, 0, 2, 'rubber');
    pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    pb.nav(0, 0, 0);
    return pb.build();
  },
};

const ceiling: PieceDef = {
  id: 'ceiling_security', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const h = numParam(p, 'height', ROOM_H);
    const { box } = fittings(pb, m);
    pb.add(slab(4, 0.12, 4), m.officeCeiling, at(0, h + 0.06, 0));
    pb.solid(-2, h, -2, 2, h + 0.12, 2);
    for (const x of [-1, 1]) {
      box(m.steelDark, 0.093, 0.059, 4, x, h - 0.029, 0);
      box(m.steelBrushed, 0.058, 0.014, 4, x, h - 0.065, 0);
      for (const z of [-1, 1]) {
        box(m.steel, 0.955, 0.024, 0.022, x * 1.5225, h - 0.012, z);
        box(m.steel, 0.955, 0.024, 0.022, x * 0.4775, h - 0.012, z);
      }
    }
    // A return register off the light axis, with angled vanes inside the lip.
    box(m.steelBrushed, 0.42, 0.027, 1.05, 1.34, h - 0.014, 0);
    box(m.black, 0.36, 0.012, 0.99, 1.34, h - 0.032, 0);
    for (let i = -4; i <= 4; i++) box(m.steel, 0.018, 0.027, 0.97, 1.34 + i * 0.039, h - 0.046, 0, 0.47);
    if (boolParam(p, 'fixture', true)) {
      pb.add(rounded(0.62, 0.075, 1.84, 0.023, 1), m.steelBrushed, at(0, h - 0.038, 0));
      box(m.steelDark, 0.555, 0.018, 1.77, 0, h - 0.084, 0);
      for (const z of [-0.58, -0.29, 0, 0.29, 0.58]) box(m.steel, 0.55, 0.029, 0.012, 0, h - 0.115, z);
      const emissive = fixtureMaterial(0xe6f0ff, 1.4);
      const face = pb.dynamic(new THREE.Mesh(slab(0.51, 0.012, 1.72), emissive));
      face.position.y = h - 0.098;
      pb.light([0, h - 0.14, 0], 'ceiling', half, undefined, { embedded: true, emissive });
    }
    return pb.build();
  },
};

const wall: PieceDef = {
  id: 'wall_security', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const h = numParam(p, 'height', ROOM_H);
    const { box, bolt } = fittings(pb, m);
    pb.add(slab(4, h + 0.1, 0.216), m.steelDark, at(0, h / 2, -1.89));
    for (const x of [-1, 1]) {
      pb.add(slab(1.992, 1.53, 0.032), m.cleanSlate, at(x, 1.635, -1.766));
      pb.add(slab(1.992, h - 2.41, 0.032), m.cleanWall, at(x, (h + 2.41) / 2, -1.766));
      pb.add(rounded(1.985, 0.72, 0.041, 0.012, 1), green, at(x, 0.501, -1.761));
      for (const dx of [-0.91, 0.91]) for (const y of [0.21, 0.795]) bolt(x + dx, y, -1.737);
    }
    box(m.steelBrushed, 4, 0.148, 0.064, 0, 0.074, -1.75);
    box(m.steelDark, 4, 0.052, 0.057, 0, 0.87, -1.744);
    box(m.steelBrushed, 4, 0.022, 0.029, 0, 0.87, -1.704);
    box(m.steel, 4, 0.08, 0.072, 0, h - 0.066, -1.736);
    pb.keepout({ min: [-2, 0.844, -1.75], max: [2, 0.896, -1.689] });
    pb.keepout({ min: [-2, h - 0.106, -1.75], max: [2, h - 0.026, -1.7] });
    pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
    pb.solid(-2, 0, -2, 2, h, -1.75);
    return pb.build();
  },
};

// The jamb owns its live status display. Keep the shoulders outside it, with a
// cutout on the entry's left return for the existing PA speaker and grille.
const portal = piece('security_portal', (pb, m, p) => {
  const { box, bolt } = fittings(pb, m);
  const h = numParam(p, 'ceiling', ROOM_H);
  const speaker = boolParam(p, 'speaker', false);
  for (const s of [-1, 1]) {
    const x = s * 1.66;
    box(m.steelBrushed, 0.68, 0.148, 0.039, x, 0.074, -0.019);
    box(green, 0.661, 0.7, 0.022, x, 0.502, -0.011);
    box(m.steelBrushed, 0.68, 0.039, 0.052, x, 0.87, -0.026);
    const top = speaker && s > 0 ? 2.05 : 2.76;
    box(m.steelDark, 0.079, top, 0.08, s * 1.372, top / 2, -0.04);
    box(m.steelBrushed, 0.033, top, 0.019, s * 1.372, top / 2, -0.089);
    for (const y of [0.24, 0.79, 1.89]) bolt(s * 1.372, y, -0.1);
    if (!speaker || s < 0) box(m.cleanWall, 0.659, 0.349, 0.023, x, 2.577, -0.012);
  }
  box(m.cleanWall, 3.994, h - 2.77, 0.03, 0, (h + 2.77) / 2, -0.015);
  box(m.steel, 4, 0.08, 0.072, 0, h - 0.066, -0.036);
  pb.add(rounded(2.85, 0.148, 0.154, 0.031, 1), m.steelDark, at(0, 2.79, -0.076));
  box(m.steelBrushed, 2.75, 0.025, 0.022, 0, 2.808, -0.154);
  for (let i = -9; i <= 9; i++) box(m.black, 0.035, 0.038, 0.008, i * 0.064, 2.755, -0.156);
});

// Shares the console_bank pivot. That piece keeps ownership of the working
// lockdown display and the solid desk. The CCTV bank fits between the two racks.
const dispatch = piece('security_dispatch', (pb, m) => {
  const { box, bolt, rod } = fittings(pb, m);
  for (const s of [-1, 1]) {
    const x = s * 1.137;
    pb.add(rounded(0.648, 0.94, 0.15, 0.026, 1), m.steelBrushed, at(x, 2.137, 0.372));
    box(m.steelDark, 0.61, 0.881, 0.023, x, 2.134, 0.291);
    for (const dx of [-0.29, 0.29]) for (const y of [1.717, 2.55]) bolt(x + dx, y, 0.277);
    rod(x, 0.9, 0.31, x, 1.13, 0.31, 0.031, m.steelBrushed);
    // Pairs of latching doors with inset cooling louvres under the worktop.
    for (const u of [0.48, 1.13]) {
      const cx = s * u;
      pb.add(rounded(0.636, 0.688, 0.045, 0.014, 1), green, at(cx, 0.477, -0.397));
      box(m.black, 0.21, 0.063, 0.016, cx, 0.724, -0.424);
      box(m.steelBrushed, 0.184, 0.024, 0.033, cx, 0.737, -0.435);
      for (let i = 0; i < 4; i++) box(m.steelDark, 0.427, 0.016, 0.012, cx, 0.222 + 0.035 * i, -0.422);
    }
    // Armoured end caps and top rails framing the slanted instrument bank.
    pb.add(rounded(0.072, 0.772, 0.46, 0.027, 1), green, at(s * 1.487, 1.246, 0.14, 0.2));
    box(m.steelBrushed, 0.045, 0.734, 0.035, s * 1.488, 0.468, -0.392);
  }
  box(m.steelBrushed, 2.935, 0.029, 0.072, 0, 1.698, 0.332);
  box(m.steelDark, 2.981, 0.077, 0.184, 0, 2.614, 0.352);
  pb.add(rounded(3.074, 0.337, 0.46, 0.046, 2), green, at(0, 2.789, 0.212));
  pb.add(new THREE.PlaneGeometry(2.27, 0.261), departmentFace('SECURITY', '#163934', 2.27, 0.261), at(0, 2.79, -0.023, 0, Math.PI));
  for (const x of [-1.326, 1.326]) {
    for (let i = 0; i < 6; i++) box(m.steelDark, 0.204, 0.013, 0.012, x, 2.711 + i * 0.03, -0.018);
  }
  box(m.steelBrushed, 3, 0.03, 0.052, 0, 2.62, -0.009);
  box(mint, 2.78, 0.009, 0.019, 0, 2.601, 0.027);

  // Channel selectors, tally lamps, two analogue signal meters and the handset.
  for (let row = 0; row < 5; row++) {
    const y = 1.818 + row * 0.127;
    box(m.cleanSlate, 0.547, 0.116, 0.019, 1.137, y, 0.271);
    for (let i = 0; i < 7; i++) {
      const x = 0.92 + i * 0.048;
      box(i === row ? amber : i + row < 6 ? mint : m.black, 0.033, 0.016, 0.012, x, y + 0.019, 0.256);
      box(m.rubber, 0.034, 0.03, 0.033, x, y - 0.026, 0.247);
    }
    pb.add(new THREE.CylinderGeometry(0.035, 0.035, 0.049, 12), m.steelBrushed, at(1.33, y, 0.238, half));
    box(m.black, 0.008, 0.024, 0.005, 1.33, y + 0.014, 0.212);
  }
  for (const x of [-1.273, -1.002]) {
    box(m.black, 0.244, 0.176, 0.027, x, 2.405, 0.267);
    box(bone, 0.216, 0.138, 0.012, x, 2.407, 0.25);
    for (let i = -4; i <= 4; i++) box(m.black, 0.005, 0.02, 0.006, x + i * 0.022, 2.449 - i * i * 0.001, 0.243, -i * 0.107);
    box(m.black, 0.006, 0.098, 0.008, x + 0.015, 2.395, 0.238, -0.36);
  }
  pb.add(rounded(0.106, 0.42, 0.073, 0.032), m.rubber, at(-1.244, 2.046, 0.168));
  for (const y of [1.879, 2.212]) pb.add(rounded(0.153, 0.118, 0.158, 0.045), m.rubber, at(-1.244, y, 0.204));
  for (let i = 0; i < 7; i++) box(m.steel, 0.168, 0.012, 0.016, -0.996, 2.11 + i * 0.024, 0.274);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  pb.add(pipe([V(-1.244, 1.85, 0.17), V(-1.245, 1.727, 0.146), V(-1.056, 1.747, 0.165), V(-0.992, 1.9, 0.28)], 0.013), m.cable);
  // Full-size key field, oversized function keys and palm rest.
  for (let j = 0; j < 4; j++) for (let i = -7; i <= 7; i++) {
    const face = i === 7 ? ochre : j === 3 || i === -7 ? m.steel : bone;
    box(face, 0.029, 0.017, 0.028, i * 0.036 + j * 0.003, 0.948, -0.233 + j * 0.036);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = s * (0.396 + 0.086 * i);
    box(m.steel, 0.063, 0.025, 0.071, x, 0.951, -0.19);
    box(i === 0 ? amber : mint, 0.041, 0.008, 0.016, x, 0.964, -0.169);
  }
  pb.add(rounded(2.84, 0.031, 0.094, 0.015), m.rubber, at(0, 0.912, -0.431));
});

// Shallow records cubbies over the wand desk, above the pickup and actor marks.
const files = piece('security_files', (pb, m) => {
  const { box } = fittings(pb, m);
  box(m.steelDark, 1.56, 0.854, 0.058, 0, 1.912, -0.029);
  for (const x of [-0.76, 0, 0.76]) box(green, 0.045, 0.86, 0.34, x, 1.916, -0.17);
  for (const y of [1.49, 1.905, 2.32]) {
    box(m.steelBrushed, 1.584, 0.03, 0.365, 0, y, -0.1825);
    box(green, 1.596, 0.043, 0.029, 0, y, -0.367);
  }
  for (const [start, y, count] of [[-0.685, 1.505, 6], [0.082, 1.92, 8], [0.237, 1.505, 5]] as const) {
    for (let i = 0; i < count; i++) {
      const x = start + i * 0.083, z = -0.174 - (i % 3) * 0.008;
      const h = i % 3 === 2 ? 0.312 : 0.342;
      box(i % 4 === 1 ? ochre : i % 3 ? m.cleanSlate : green, 0.078, h, 0.215, x, y + h / 2, z);
      box(bone, 0.056, 0.118, 0.006, x, y + 0.216, z - 0.11);
      box(m.steel, 0.041, 0.016, 0.008, x, y + 0.255, z - 0.114);
    }
  }
  for (const y of [1.986, 2.129]) {
    pb.add(rounded(0.588, 0.131, 0.264, 0.014, 1), m.cleanWall, at(-0.374, y, -0.19));
    box(m.steelDark, 0.145, 0.03, 0.017, -0.374, y, -0.327);
  }
});

export const SECURITY_OFFICE_PROPS: readonly PieceDef[] = [floor, ceiling, wall, portal, dispatch, files];
