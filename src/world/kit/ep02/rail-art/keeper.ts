import * as THREE from 'three';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import type { PieceDef } from '../../types.ts';
import { coldFeed } from '../containment-art/coldFeed.ts';
import { arch, label, paint } from './castings.ts';
import { bronze, enamel, half, ivory, olive } from './fittings.ts';

// Independent hinged weather cover in front of the existing lift gate.
// Once the seal breaks it sits against the east return, clear of the gate.
const hatch = piece('rail_b47_cover', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  const skin = paint(m.steelScratched, 0xb3a799);
  const machined = paint(m.steelBrushed, 0xf4e4c5);
  const press = new THREE.Shape();
  press.moveTo(-0.75, 0.04);
  press.lineTo(0.75, 0.04);
  press.absarc(0.75, 0.255, 0.215, -half, 0, false);
  press.lineTo(0.965, 2.15);
  press.absarc(0.75, 2.15, 0.215, 0, half, false);
  press.lineTo(-0.75, 2.365);
  press.absarc(-0.75, 2.15, 0.215, half, Math.PI, false);
  press.lineTo(-0.965, 0.255);
  press.absarc(-0.75, 0.255, 0.215, Math.PI, 3 * half, false);
  pb.add(new THREE.ExtrudeGeometry(press, {
    depth: 0.107, bevelSize: 0.026, bevelThickness: 0.024, bevelSegments: 3, curveSegments: 5,
  }), skin, at(0, 0, -0.052));
  for (const y of [0.513, 1.926]) {
    rod(0.997, y - 0.17, 0, 0.997, y + 0.17, 0, 0.078, m.steelDark);
    for (const dy of [-0.121, 0.122]) rod(0.997, y + dy, 0, 0.997, y + dy + 0.056, 0, 0.086, m.steelBrushed);
    pb.add(rounded(0.48, 0.197, 0.113, 0.022, 1), m.steel, at(0.767, y, -0.092));
    for (const x of [0.58, 0.718, 0.85]) bolt(x, y, -0.156);
  }
  for (const y of [0.227, 2.18]) {
    box(m.steel, 1.37, 0.029, 0.023, 0, y, -0.082);
    for (const x of [-0.677, 0.677]) bolt(x, y, -0.101);
  }
  // The locking rod runs from the worm gear into the sealed jamb.
  rod(-0.952, 1.227, -0.118, 0, 1.227, -0.118, 0.038, machined);
  for (const x of [-0.832, -0.517]) {
    box(m.steelScratched, 0.128, 0.229, 0.091, x, 1.227, -0.137);
    for (const y of [1.151, 1.305]) bolt(x, y, -0.192);
  }
  for (const s of [-1, 1]) {
    rod(0, 1.226, 0, 0, 1.226, 0.286 * s, 0.094, m.steel);
    rod(0, 1.226, s * 0.267, 0, 1.226, s * 0.315, 0.049, bronze);
    pb.add(new THREE.TorusGeometry(0.296, 0.031, 8, 36), machined, at(0, 1.226, s * 0.26));
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      rod(0, 1.226, s * 0.235, 0.29 * Math.sin(a), 1.226 + 0.29 * Math.cos(a), 0.26 * s, 0.014, machined);
    }
  }
  // The casting gets raised identification on the hinge side of the seal.
  label(pb, 'B-47', 0.634, 0.326, -0.276, 1.813, -0.08, '#52493e', '#e6cfad');
  const tag = enamel(0xb93121);
  pb.add(rounded(0.192, 0.334, 0.014, 0.007, 1), tag, at(-0.825, 1.047, -0.202, 0, 0, -0.126));
  label(pb, 'SEAL', 0.163, 0.072, -0.825, 1.042, -0.21, '#ad3421', '#2b190f', 0.126);
  bolt(-0.807, 1.18, -0.215);
  pb.solidC(0, 1.19, 0, 1.99, 2.38, 0.163, 'metal');
});

const hatchFrame = piece('rail_b47_jamb', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  arch(pb, m, 1.014, 2.407, -0.158, 0.17, 0.19);
  for (const s of [-1, 1]) {
    box(paint(m.servicePaint, 0xa9b797), 0.51, 1.2, 0.148, 1.467 * s, 0.6, -0.024);
    box(m.concretePainted, 0.51, 1.781, 0.148, 1.467 * s, 2.099, -0.024);
    for (const x of [1.382, 1.502]) {
      rod(x * s, 0, -0.138, x * s, 3.19, -0.138, 0.037);
      for (const y of [0.09, 1.19, 2.353, 2.886]) rod(x * s, y, -0.138, x * s, y + 0.056, -0.138, 0.051, m.steelBrushed);
    }
  }
  for (const y of [0.213, 0.912, 1.267, 2.173]) {
    box(m.steelDark, 0.239, 0.048, 0.058, -1.44, y, -0.192);
  }
  for (let i = 0; i < 3; i++) {
    const y = 2.744 + i * 0.096;
    rod(-1.65, y, -0.147, 1.65, y, -0.147, 0.033, i === 2 ? bronze : m.steel);
  }
  box(m.steelDark, 0.22, 0.411, 0.062, 0.374, 2.822, -0.181);
});

// The open doorway in the food prep partition leads to the store and wraps
// back around the refrigeration bank. Local -Z faces the preparation aisle.
const pantry = piece('rail_prep_partition', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const skin = paint(m.servicePaint, 0x839e87);
  arch(pb, m, 0.782, 2.324, -0.144, 0.285, 0.108);
  for (const s of [-1, 1]) {
    const span = s < 0 ? 1.536 : 1.064;
    const x = s * (0.785 + span / 2);
    box(skin, span, 3.59, 0.179, x, 1.795, 0);
    box(m.steelDark, span, 0.176, 0.211, x, 0.088, 0);
    pb.solidC(x, 1.795, 0, span, 3.59, 0.18, 'metal');
  }
  box(skin, 1.57, 1.263, 0.179, 0, 2.958, 0);
  pb.solidC(0, 2.958, 0, 1.57, 1.263, 0.18, 'metal');
  box(m.steelBrushed, 1.558, 0.011, 0.289, 0, 0.0055, 0);
  box(m.steelScratched, 0.847, 0.112, 0.131, 1.306, 2.105, -0.154);
  for (let i = 0; i < 4; i++) {
    const x = 1.003 + i * 0.204;
    rod(x, 2.084, -0.17, x, 1.96, -0.257, 0.016);
    rod(x, 1.96, -0.257, x, 2.04, -0.267, 0.016);
  }
  // Folded oilskin, gathered towards the hook.
  const cloth = new THREE.PlaneGeometry(1, 1, 24, 20);
  const pos = cloth.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), v = pos.getY(i) + 0.5;
    const fold = Math.sin(27 * u + 3 * v);
    pos.setXYZ(i, 1.211 - u * (0.55 - 0.53 * v ** 3), 0.488 + v * 1.518 + 0.024 * fold, -0.248 - 0.041 * fold - 0.028 * (1 - v));
  }
  cloth.computeVertexNormals();
  pb.add(cloth, paint(m.servicePaint, 0x526552));
});

const freezer = piece('rail_cold_cabinet', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  const porcelain = paint(m.servicePaint, 0xfff9ee);
  const blue = paint(m.servicePaint, 0x6585a0);
  pb.add(rounded(1.396, 2.361, 0.977, 0.066), porcelain, at(0, 1.227, -0.489));
  pb.add(rounded(1.411, 0.309, 0.988, 0.025, 1), blue, at(0, 0.21, -0.496));
  box(m.rubber, 1.329, 1.801, 0.039, 0, 1.282, -0.986);
  pb.add(rounded(1.308, 1.767, 0.134, 0.061), porcelain, at(0, 1.28, -1.038));
  // The cooler's side is the first thing visible from the prep entrance.
  for (const y of [0.382, 2.293]) {
    box(m.steelScratched, 0.033, 0.067, 0.892, -0.696, y, -0.495);
    for (const z of [-0.854, -0.496, -0.164]) rod(-0.71, y, z, -0.724, y, z, 0.012, m.steelBrushed);
  }
  for (const z of [-0.936, -0.093]) box(m.steelBrushed, 0.034, 1.868, 0.037, -0.689, 1.345, z);
  for (let i = 0; i < 6; i++) box(m.steelDark, 0.023, 0.017, 0.443, -0.704, 0.15 + i * 0.028, -0.4);
  for (const y of [0.623, 1.904]) {
    box(m.steel, 0.187, 0.115, 0.071, -0.605, y, -1.105);
    rod(-0.682, y - 0.085, -1.16, -0.682, y + 0.085, -1.16, 0.027);
    for (const x of [-0.642, -0.545]) bolt(x, y, -1.147);
  }
  for (const y of [1.079, 1.367]) rod(0.492, y, -1.097, 0.492, y, -1.231, 0.029, m.steelBrushed);
  rod(0.492, 1.055, -1.231, 0.492, 1.389, -1.231, 0.034, m.steelBrushed);
  for (const y of [0.199, 2.283]) {
    for (let i = 0; i < 6; i++) {
      box(m.steelDark, 0.55, 0.016, 0.023, -0.227, y - 0.071 + i * 0.028, y < 1 ? -0.986 : -0.976);
    }
  }
  label(pb, 'TAG     /    -40 °C', 0.37, 0.107, 0.352, 2.272, -0.982);
  pb.solidC(0, 1.203, -0.56, 1.4, 2.406, 1.12, 'metal');
  pb.soundLoop({ sound: 'freezerHum', pos: [0, 0.95, -0.45], gain: 0.26, maxDist: 9.5, reverb: 0.2 });
});

// Enamel ice chest with two insulated lids, rubber gaskets and recessed clasps.
const chest = piece('rail_ice_chest', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  const shell = paint(m.servicePaint, 0xfffbf2);
  const blue = paint(m.servicePaint, 0x657f97);
  const rail = paint(m.steelBrushed, 0xd3d1c7);
  pb.add(rounded(1.97, 0.856, 0.945, 0.048, 2), shell, at(0, 0.502, -0.473));
  pb.add(rounded(1.984, 0.202, 0.957, 0.026, 1), blue, at(0, 0.166, -0.476));
  box(m.rubber, 1.942, 0.036, 0.929, 0, 0.932, -0.482);
  for (const s of [-1, 1]) {
    const x = 0.496 * s;
    pb.add(rounded(0.974, 0.126, 0.983, 0.033, 2), shell, at(x, 1.014, -0.482));
    box(rail, 0.933, 0.023, 0.019, x, 0.984, -0.971);
    for (const offset of [-0.292, 0.292]) {
      const u = x + offset;
      box(rail, 0.083, 0.184, 0.034, u, 0.921, -0.961);
      rod(u - 0.045, 0.945, -0.99, u + 0.045, 0.945, -0.99, 0.025, m.steel);
      box(m.steelScratched, 0.052, 0.094, 0.027, u, 0.891, -0.997);
      bolt(u, 0.992, -0.982);
      rod(u, 0.003, -0.144, u, 0.099, -0.144, 0.048, m.rubber);
      rod(u, 0.003, -0.82, u, 0.099, -0.82, 0.048, m.rubber);
    }
    box(rail, 0.048, 0.634, 0.049, s * 0.969, 0.595, -0.927);
    for (const u of [-0.155, 0.155]) rod(x + u, 1.011, -0.968, x + u, 1.011, -1.037, 0.015, rail);
    rod(x - 0.155, 1.011, -1.037, x + 0.155, 1.011, -1.037, 0.021, rail);
    for (let i = 0; i < 5; i++) box(m.steelDark, 0.434, 0.013, 0.012, x, 0.112 + 0.024 * i, -0.952);
  }
  label(pb, 'HOLD    /    -18 °C', 0.339, 0.102, 0.483, 0.717, -0.948, '#3d5261', '#e8dbc4');
  pb.solidC(0, 0.54, -0.495, 1.983, 1.08, 0.99, 'metal');
});

const towel = piece('rail_sink_towel', (pb, m) => {
  const { box } = fittings(pb, m);
  const cloth = new THREE.PlaneGeometry(1, 1, 32, 22);
  const v = cloth.getAttribute('position');
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i), t = 0.5 - v.getY(i);
    const fold = Math.sin(31 * u - t + Math.sin(18 * u));
    v.setXYZ(i, -u * 0.317 + 0.024 * t, 0.919 + 0.008 * fold - Math.max(0, t - 0.21) * 0.473,
      -0.672 - Math.min(0.218, t) * 0.525 - fold * 0.012);
  }
  cloth.computeVertexNormals();
  const cotton = paint(m.concretePainted, 0xffebce);
  pb.add(cloth, cotton);
  for (const y of [0.596, 0.615]) box(olive, 0.317, 0.009, 0.009, 0.022, y, -0.802);
});

const divider = piece('rail_cold_return', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const skin = paint(m.servicePaint, 0x879583);
  box(skin, 5.344, 3.59, 0.197, 0, 1.795, 0);
  box(m.steelDark, 5.344, 0.188, 0.227, 0, 0.094, 0);
  for (const x of [-2.58, -1.154, 0.04, 1.679, 2.57]) {
    box(m.steel, 0.044, 3.576, 0.228, x, 1.788, 0);
  }
  for (const y of [1.416, 1.58]) rod(-2.654, y, 0.191, 2.652, y, 0.191, 0.054, m.steel);
  pb.solidC(0, 1.795, 0, 5.344, 3.59, 0.197, 'metal');
  for (const x of [-2.35, -1.77, -1.19, -0.61]) {
    box(olive, 0.559, 0.739, 0.346, x, 1.98, -0.294);
    box(m.steelScratched, 0.55, 0.694, 0.02, x, 1.98, -0.47);
    box(ivory, 0.15, 0.048, 0.012, x, 2.174, -0.486);
    rod(x, 1.846, -0.468, x, 1.846, -0.522, 0.022);
  }
});

// Stainless worktops see little environment light inside this aisle. Restore
// the diffuse finish of wet brushed metal while retaining the original bowl,
// plumbing, pan, chilled catch, collision and operating surfaces.
const preparation: PieceDef = {
  id: 'rail_prep_worktop', family: 'prop', footprint: [0, 0],
  generate(p, rng, m) {
    const satin = m.steelBrushed.clone();
    satin.color.setHex(0xfff7ee);
    satin.metalness = 0.29;
    satin.roughness = 0.61;
    satin.emissive.setHex(0x191716);
    const kitchen = Object.create(m) as typeof m;
    kitchen.steelBrushed = satin;
    kitchen.steelScratched = paint(m.steelScratched, 0xf4edd9);
    const bench = coldFeed.generate(p, rng, kitchen);
    // Bring the existing caged swan-neck lamp into this room's light pool.
    bench.lightSlots.push({ kind: 'wall', pos: [2.16, 2.312, -0.36], ry: 0, aim: [-0.36, -1, -0.2], embedded: true });
    return bench;
  },
};

const tins = piece('rail_feed_store', (pb, m) => {
  const { box, rod, bolt } = fittings(pb, m);
  const slate = paint(m.servicePaint, 0x717e8e);
  const lid = paint(m.steelScratched, 0xcfc5a9);
  const fibre = paint(m.woodPanel, 0xcdb597);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const x = s * 0.867, z = t * 0.284;
    box(m.steel, 0.041, 2.211, 0.034, x, 1.106, z);
    for (const y of [0.121, 1.041, 1.601, 2.081]) if (z < 0) bolt(x, y, z - 0.023);
  }
  for (const y of [0.121, 1.041, 1.601, 2.081]) {
    box(m.steelScratched, 1.765, 0.052, 0.603, 0, y, 0);
    box(m.steelDark, 1.773, 0.034, 0.019, 0, y - 0.015, -0.313);
  }
  for (const x of [-0.443, 0.34]) {
    rod(x, 0.146, 0, x, 0.954, 0, 0.279, x > 0 ? fibre : slate);
    for (const y of [0.15, 0.316, 0.769, 0.947]) rod(x, y, 0, x, y + 0.028, 0, 0.296, lid);
    label(pb, x < 0 ? 'C-03' : 'B-47', 0.215, 0.105, x, 0.555, -0.281);
  }
  for (const x of [-0.554, 0.012, 0.582]) {
    box(fibre, 0.528, 0.423, 0.469, x, 1.281, 0);
    for (const y of [1.11, 1.451]) box(m.steelDark, 0.541, 0.036, 0.478, x, y, 0);
    for (const dx of [-0.209, 0.209]) box(m.steel, 0.031, 0.416, 0.036, x + dx, 1.275, -0.228);
    box(m.black, 0.154, 0.038, 0.017, x, 1.332, -0.238);
  }
  for (let i = 0; i < 6; i++) {
    const x = i * 0.272 - 0.671;
    rod(x, 1.632, 0, x, 1.947, 0, 0.116, i % 3 ? slate : lid);
    for (const y of [1.63, 1.943]) rod(x, y, 0, x, y + 0.016, 0, 0.12, m.steelBrushed);
    box(ivory, 0.132, 0.079, 0.014, x, 1.803, -0.116);
  }
  pb.solidC(0, 1.105, 0, 1.773, 2.21, 0.638, 'metal');
});

// The wash trays share the supplies kit's existing shelf heights. The
// folded rims, push bar and castors terminate inside the service wall lane.
const trolley = piece('rail_wash_cart', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const inox = paint(m.steelScratched, 0xf1dfc7);
  for (const y of [0.3, 0.9]) {
    box(inox, 0.913, 0.036, 0.519, 0, y - 0.018, 0);
    for (const s of [-1, 1]) {
      box(inox, 0.91, 0.064, 0.016, 0, y - 0.004, 0.254 * s);
      box(inox, 0.014, 0.066, 0.501, s * 0.454, y, 0);
    }
  }
  for (const s of [-1, 1]) {
    const x = s * 0.451;
    rod(x, 1.014, -0.249, x, 1.014, 0.249, 0.02, inox);
    for (const t of [-1, 1]) {
      const z = t * 0.245;
      rod(x, 0.124, z, x, 1.013, z, 0.017, inox);
      box(m.steel, 0.066, 0.091, 0.06, x, 0.123, z);
      rod(x, 0.068, z - 0.027, x, 0.068, z + 0.027, 0.068, m.rubber);
      rod(x, 0.068, z - 0.032, x, 0.068, z + 0.032, 0.039, inox);
    }
  }
  pb.solidC(0, 0.47, 0, 0.919, 0.94, 0.529, 'metal');
});

export const coldStores = [hatch, hatchFrame, pantry, freezer, chest, towel, divider, preparation, tins, trolley];
