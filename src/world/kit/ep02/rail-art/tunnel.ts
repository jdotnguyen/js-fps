import * as THREE from 'three';
import { fixtureMaterial } from '../../../../render/materials.ts';
import { at, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { RAIL_HALF_GAUGE, RAIL_TOP } from '../../transitCommon.ts';
import { amber, bronze, half, print, safety } from './fittings.ts';
import { label, paint } from './castings.ts';

// Looking north through the real grille. The mesh infill stops at the
// lintel, leaving the two train lamps visible between the wires.
const gate = piece('rail_gate_frame', (pb, m, _p, rng) => {
  const { box, rod } = fittings(pb, m);
  const post = paint(m.servicePaint, 0xb8a889);
  const edge = paint(m.steelBrushed, 0xf3cf9e);
  for (const s of [-1, 1]) {
    const x = s * 1.598;
    box(m.steelDark, 0.305, 3.03, 0.256, x, 1.515, 0.213);
    box(post, 0.213, 2.87, 0.059, x, 1.435, 0.346);
    box(post, 0.176, 0.659, 0.257, s * 1.399, 2.758, 0.242, s * Math.PI / 4);
    box(edge, 0.025, 2.514, 0.05, s * 1.494, 1.257, 0.348);
    box(post, 0.081, 2.862, 0.094, s * 1.435, 1.431, 0.113);
    for (const y of [0.085, 2.823]) box(post, 1.397, 0.078, 0.077, s * 0.754, y, 0.106);
    for (const y of [0.294, 1.351, 2.533]) {
      rod(s * 1.425, y, 0.166, s * 1.425, y + 0.157, 0.166, 0.027, m.steelBrushed);
    }
    box(post, 0.067, 2.88, 0.083, s * 0.043, 1.44, 0.138);
    box(edge, 0.015, 2.862, 0.02, s * 0.065, 1.431, 0.177);
    for (const y of [0.181, 1.067, 2.679]) {
      box(post, 0.203, 0.078, 0.021, s * 0.14, y, 0.143);
      for (const u of [0.11, 0.208]) rod(s * u, y, 0.151, s * u, y, 0.17, 0.015, bronze);
    }
    for (let i = 0; i < 8; i++) {
      pb.add(new THREE.CylinderGeometry(0.029, 0.031, 0.032, 6), m.steel, at(x, 0.216 + i * 0.361, 0.38, half));
    }
    rod(s * 1.72, 3.29, 0.32, s * 1.72, 3.29, 7.49, 0.069, bronze);
    for (const z of [0.5, 3.67, 5.55, 7.36]) rod(s * 1.72, 3.29, z, s * 1.72, 3.29, z + 0.08, 0.087);
  }
  box(m.steelDark, 3.5, 0.23, 0.239, 0, 3.003, 0.239);
  box(post, 2.44, 0.161, 0.049, 0, 2.97, 0.353);
  box(edge, 2.308, 0.018, 0.047, 0, 2.884, 0.351);
  // The locked grille is readable in silhouette even with Car B's lamps on.
  box(m.steelDark, 0.366, 0.197, 0.034, -1.102, 1.678, 0.125);
  const tag = print(0.35, 0.185, (g, w, h) => {
    g.fillStyle = '#374139';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ecd7ab';
    g.font = 'bold 82px Arial';
    g.fillText('TAG', 44, 101);
  });
  pb.add(new THREE.PlaneGeometry(0.35, 0.185), tag, at(-1.102, 1.678, 0.145));
  box(m.steelDark, 3.5, 2.44, 0.093, 0, 4.34, 0.179);
  for (const z of [0.74, 3.76, 6.77]) {
    box(m.steelScratched, 3.5, 0.099, 0.151, 0, 3.703, z);
    for (const s of [-1, 1]) {
      rod(s * 1.48, 3.721, z, s * 1.48, 5.6, z, 0.029);
      box(m.steelDark, 0.14, 0.696, 0.155, s * 1.488, 3.414, z, -s * 0.805);
    }
  }
  // Low suspended tubes pick up the rail heads. The original slots remain
  // north, south, then the wall lamp, independent of the tall shell above.
  for (const z of [1.663, 5.92]) {
    const light = fixtureMaterial(0xffdeb5, 1.04);
    for (const dz of [-0.609, 0.609]) {
      rod(0, 3.33, z + dz, 0, 5.57, z + dz, 0.017);
      box(m.steelScratched, 0.416, 0.084, 0.066, 0, 3.223, z + dz);
    }
    pb.add(rounded(0.47, 0.112, 1.379, 0.033, 1), m.steelDark, at(0, 3.313, z));
    for (const dx of [-0.11, 0, 0.11]) {
      const tube = pb.dynamic(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 10), light));
      tube.rotation.x = half;
      tube.position.set(dx, 3.222, z);
    }
    pb.light([0, 3.159, z], 'ceiling', 0, undefined, { embedded: true, emissive: light, aim: [0, -1, z < 2 ? -0.32 : 0] });
  }
  // Two leaves of woven wire, rather than the coarse bars of the shared
  // station fence. Keep its exact four metre full-height collision plane.
  for (let i = -14; i <= 14; i++) box(m.steelDark, 0.009, 2.728, 0.011, i * 0.098, 1.451, 0.093);
  for (let i = 1; i < 28; i++) box(m.steelDark, 2.869, 0.009, 0.011, 0, 0.085 + i * 0.098, 0.103);
  pb.solid(-2, 0, 0, 2, 5.6, 0.12, 'metal');
  box(m.steel, 0.235, 0.061, 0.072, 0.013, 1.061, 0.204);
  pb.add(new THREE.TorusGeometry(0.047, 0.011, 5, 16), m.steelBrushed, at(0, 1.061, 0.257, 0, 0.25));
  pb.add(rounded(0.127, 0.148, 0.059, 0.01, 1), bronze, at(0, 0.973, 0.26));
  box(m.black, 0.012, 0.041, 0.008, 0, 0.972, 0.292);
  rod(0, 0.99, 0.289, 0, 0.99, 0.294, 0.014, m.black);

  // Loose ballast in the shoulders. Individual ties have different ends,
  // steel shoes and an uninterrupted polished crown on the running surface.
  const rust = paint(m.steelScratched, 0xc59168);
  const rock = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < 890; i++) {
    const x = (i % 2 ? -1 : 1) * rng.range(0.855, 1.097);
    const r = rng.range(0.011, 0.043);
    pb.add(rock, i % 4 ? m.concrete : m.steelDark, at(x, 0.019, rng.range(0.18, 7.81),
      rng.range(0, 1), rng.range(0, 4)).scale(new THREE.Vector3(r * 1.45, r, r)));
  }
  for (let i = 0; i < 11; i++) {
    const z = 0.35 + i * 0.7;
    box(rust, rng.range(2.043, 2.164), 0.057, rng.range(0.182, 0.216), rng.range(-0.02, 0.02), 0.026, z);
    box(m.steelDark, 1.907, 0.013, 0.017, 0, 0.053, z + 0.081);
  }
  for (const s of [-1, 1]) {
    const x = s * RAIL_HALF_GAUGE;
    box(edge, 0.091, 0.023, 7.95, x, RAIL_TOP - 0.0115, 3.975);
    for (const dx of [-0.046, 0.046]) {
      rod(x + dx, RAIL_TOP - 0.01, 0.027, x + dx, RAIL_TOP - 0.01, 7.941, 0.01, edge);
    }
    box(m.steel, 0.037, 0.049, 7.95, x, 0.078, 3.975);
    box(m.steelDark, 0.178, 0.017, 7.95, x, 0.054, 3.975);
    for (let i = 0; i < 11; i++) {
      const z = 0.35 + i * 0.7;
      for (const dx of [-0.084, 0.084]) {
        box(m.steelScratched, 0.082, 0.028, 0.149, x + dx, 0.064, z);
        pb.add(new THREE.CylinderGeometry(0.023, 0.023, 0.026, 6), m.steelDark, at(x + dx, 0.088, z));
      }
    }
  }
});

const collar = piece('rail_bore_collar', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const green = paint(m.servicePaint, 0x93a387);
  for (const s of [-1, 1]) {
    const x = 1.613 * s;
    box(m.concrete, 0.349, 3.216, 0.314, x, 1.608, 0);
    box(green, 0.371, 0.682, 0.358, x, 0.341, 0);
    box(m.steelScratched, 0.397, 0.069, 0.368, x, 0.713, 0);
    box(m.concrete, 0.296, 0.881, 0.312, s * 1.379, 2.979, 0, s * 0.782);
    for (const v of [-1, 1]) {
      const z = v * 0.166;
      box(m.steelScratched, 0.111, 2.743, 0.044, s * 1.484, 1.381, z);
      box(m.steelScratched, 0.107, 0.71, 0.045, s * 1.25, 2.967, z, s * 0.782);
      for (let i = 0; i < 8; i++) rod(s * 1.484, 0.211 + i * 0.332, z, s * 1.484, 0.211 + i * 0.332, z + v * 0.032, 0.024, m.steel);
    }
  }
  box(m.concrete, 3.493, 0.235, 0.314, 0, 3.293, 0);
  for (const z of [-0.17, 0.17]) box(m.steelScratched, 2.086, 0.102, 0.042, 0, 3.221, z);
});

// Local -Z faces Jay. Leave the CRT, switch state and prompt to wall_terminal.
const override = piece('rail_override', (pb, m) => {
  const { box, bolt, rod } = fittings(pb, m);
  const skin = paint(m.servicePaint, 0x91ad86);
  // Cut back the concrete surrounding the service niche. A flared top and
  // shoulders carry the conduits around the sides of the working terminal.
  const lining = paint(m.concretePainted, 0xcab79b);
  for (const s of [-1, 1]) {
    box(lining, 0.209, 2.126, 0.153, s * 0.764, 1.063, -0.07);
    box(lining, 0.216, 0.554, 0.153, s * 0.616, 2.239, -0.07, s * 0.769);
    box(skin, 0.225, 0.41, 0.168, s * 0.764, 0.205, -0.082);
    box(m.steelDark, 0.039, 2.005, 0.038, s * 0.669, 1.017, -0.144);
    for (const y of [0.183, 0.564, 1.174, 1.92]) bolt(s * 0.755, y, -0.153);
  }
  box(lining, 0.986, 0.186, 0.156, 0, 2.422, -0.071);
  pb.add(rounded(0.94, 1.15, 0.221, 0.044), skin, at(0, 1.205, -0.112));
  box(m.rubber, 0.696, 0.796, 0.08, 0, 1.26, -0.221);
  // Recess the live terminal in an instrument case. Keep glass and status
  // lamp proud of all four lips, with an angled selector shelf below.
  for (const s of [-1, 1]) {
    pb.add(rounded(0.142, 0.868, 0.243, 0.024, 1), skin, at(0.387 * s, 1.33, -0.315));
    rod(s * 0.389, 1.149, -0.428, s * 0.389, 1.149, -0.463, 0.061, m.steelBrushed);
    rod(s * 0.389, 1.149, -0.459, s * 0.389, 1.149, -0.52, 0.047, m.rubber);
    bolt(s * 0.386, 1.681, -0.445);
  }
  box(skin, 0.662, 0.139, 0.239, 0, 1.687, -0.328);
  pb.add(rounded(0.914, 0.341, 0.37, 0.022, 1), skin, at(0, 0.793, -0.348, 0.306));
  label(pb, 'TAG', 0.115, 0.075, 0.385, 1.385, -0.439);
  for (const s of [-1, 1]) {
    for (const y of [0.708, 1.712]) bolt(0.393 * s, y, -0.229);
    const x = s * 0.244;
    rod(x, 0.01, -0.13, x, 0.66, -0.13, 0.037, bronze);
    for (const y of [0.12, 0.47, 0.58]) rod(x, y, -0.13, x, y + 0.054, -0.13, 0.052);
    rod(0.57 * s, 0, -0.081, 0.57 * s, 3.29, -0.081, 0.036);
    for (const y of [0.34, 1.78, 2.79]) rod(0.57 * s, y, -0.081, 0.57 * s, y + 0.052, -0.081, 0.047, m.steelDark);
  }
  pb.add(new THREE.SphereGeometry(0.034, 12, 6), amber, at(-0.398, 1.43, -0.448));
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.084;
    box(m.steelBrushed, 0.067, 0.129, 0.047, x, 0.846, -0.531);
    rod(x, 0.85, -0.554, x, 0.799, -0.627, 0.013, bronze);
    rod(x - 0.027, 0.799, -0.627, x + 0.027, 0.799, -0.627, 0.018, m.rubber);
  }
});

const steps = piece('rail_step_edges', (pb, m) => {
  const { box, bolt } = fittings(pb, m);
  const tread = paint(m.concrete, 0xd2bca0);
  for (let i = 0; i < 3; i++) {
    const y = (i + 1) * 0.2, z = -1.1 - i * 0.3;
    box(tread, 2.052, 0.009, 0.294, 0, y + 0.003, z - 0.15);
    box(tread, 2.046, 0.18, 0.015, 0, y - 0.098, z + 0.001);
    box(safety, 1.994, 0.009, 0.054, 0, y + 0.009, z - 0.036);
    for (const x of [-0.916, 0.916]) bolt(x, y - 0.101, z + 0.014);
  }
});

export const tunnel = [gate, override, steps, collar];
