import * as THREE from 'three';
import type { Materials } from '../../../../render/materials.ts';
import { at, pipe, rounded } from '../../geom.ts';
import { display, fittings, piece } from '../../researchBay.ts';
import { lathe } from '../../shapes.ts';
import { boolParam, type PieceBuilder } from '../../types.ts';
import { amber, batch, brass, coat, copper, dark, half, iron, lamp, linen, nickel, paint, parchment, print, wear } from './finishes.ts';

const V = THREE.Vector3;
const shade = paint(0x735135, 0.27, 0.64);
const binder = paint(0x22374b, 0.52);
const mug = paint(0x9f3724, 0.25);
const coffee = paint(0x4c210f, 0.19);
const bulb = lamp(0xffbc69, 1.24);

// Local +Z is the face of the tube. The two window seats share one long
// edge of the desk. The chart bench has seats on opposite edges instead.
function monitorFace(side: number, bay: boolean, spare: boolean) {
  if (spare) return at(-0.05, 1.13, -0.001, 0, Math.PI);
  if (bay) return side > 0 ? at(0.43, 1.13, -0.061, 0, 2.01) : at(-0.342, 1.13, 0.031, 0, -3.23);
  return at(0.158, 1.13, side * 0.389, 0, side > 0 ? -0.246 : -Math.PI + 0.246);
}

export const work = piece('office_telemetry', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const sideDesk = boolParam(p, 'side', false);
  const bay = boolParam(p, 'bay', false);
  const wrecked = boolParam(p, 'breach', false);
  const panels = coat(m.paintBone, 0x665e54);
  function monitor(side: number, face = monitorFace(side, bay, sideDesk)) {
    const y = 1.13;
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, dx: number, dy: number, dz: number) => {
      pb.add(geo, mat, face.clone().multiply(at(dx, dy, dz)));
    };
    put(rounded(0.627, 0.398, 0.243, 0.032), panels, 0, 0, -0.153);
    for (let i = 0; i < 7; i++) put(new THREE.BoxGeometry(0.376, 0.008, 0.004), dark, 0, 0.047 + 0.016 * i, -0.275);
    put(new THREE.BoxGeometry(0.137, 0.074, 0.005), iron, 0.155, -0.091, -0.275);
    put(new THREE.BoxGeometry(0.08, 0.031, 0.004), nickel, 0.138, -0.091, -0.278);
    put(rounded(0.631, 0.404, 0.066, 0.026), dark, 0, 0, -0.028);
    put(rounded(0.576, 0.341, 0.021, 0.01, 1), iron, 0, 0.008, 0.003);
    if (wrecked || side < 0) put(new THREE.PlaneGeometry(0.547, 0.315), wrecked ? dark : display(0), 0, 0.008, 0.015);
    for (let j = 0; j < 12; j++) {
      put(new THREE.BoxGeometry(0.008, 0.137, 0.06), dark, 0.297 * side, 0.027, -0.104 - 0.01 * j);
      put(new THREE.BoxGeometry(0.005, 0.006, 0.138), iron, 0.314 * side, 0.153 - j * 0.017, -0.152);
    }
    for (let j = 0; j < 5; j++) put(new THREE.BoxGeometry(0.018, 0.009, 0.008), nickel, -0.251 + 0.024 * j, -0.179, 0.006);
    put(new THREE.BoxGeometry(0.065, 0.01, 0.005), brass, 0.012, -0.179, 0.006);
    put(rounded(0.31, 0.026, 0.195, 0.009, 1), iron, 0, 0.789 - y, -0.139);
    put(new THREE.CylinderGeometry(0.045, 0.06, 0.155, 10), nickel, 0, 0.866 - y, -0.139);
    if (wrecked) return;
    for (const u of [-0.164, 0.013]) {
      put(pipe([new V(u, -0.047, -0.252), new V(u, -0.09, -0.335), new V(u, -0.249, -0.352),
        new V(u + 0.032, 0.785 - y, -0.315), new V(0, 0.78 - y, -0.128)], 0.006, 1, 5), m.cable, 0, 0, 0);
    }
  }
  function keyboard(x: number, z: number, rot: number) {
    const key = at(x, wrecked ? 0.014 : 0.787, z, 0, rot);
    pb.add(rounded(0.427, 0.024, 0.153, 0.009, 1), dark, key);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 14; j++) {
      if (i === 0 && j > 3 && j < 10) continue;
      const space = i === 0 && j === 3;
      pb.add(new THREE.BoxGeometry(space ? 0.19 : 0.024, 0.009, 0.02), j > 10 ? panels : iron,
        key.clone().multiply(at(space ? -0.014 : -0.182 + j * 0.028, 0.015, -0.052 + i * 0.026)));
    }
  }
  function logbook(x: number, y: number, z: number, yaw: number, mat: THREE.Material) {
    const cover = at(x, y, z, 0, yaw);
    for (const d of [-1, 1]) pb.add(new THREE.BoxGeometry(0.292, 0.005, 0.211), mat, cover.clone().multiply(at(0, d * 0.021, 0)));
    pb.add(new THREE.BoxGeometry(0.277, 0.04, 0.203), linen, cover);
    pb.add(rounded(0.291, 0.047, 0.018, 0.008, 1), mat, cover.clone().multiply(at(0, 0, -0.096)));
    pb.add(new THREE.BoxGeometry(0.074, 0.002, 0.102), nickel, cover.clone().multiply(at(-0.049, 0.024, 0.008)));
  }
  if (wrecked) {
    // The three tubes land on different faces, with their stands still
    // attached. These offsets are local to the original desk centres.
    if (sideDesk) {
      monitor(1, at(-0.68, 0.317, -2.43, 0, -2.55, half));
      keyboard(0.39, -3.09, -0.91);
      logbook(-1.15, 0.025, -1.63, -0.87, binder);
      logbook(0.63, 0.025, -2.75, 0.32, iron);
      logbook(-0.38, 0.025, -3.23, 0.83, binder);
    } else {
      monitor(-1, at(-1.35, 0.28, -1.2, -half, -0.59));
      monitor(1, at(2.35, 0.317, -0.51, 0, -1.17, -half));
      keyboard(-1.19, 1.21, 1.12);
      keyboard(1.47, -1.22, 0.72);
      for (const [x, z, yaw] of [[-1.72, -0.4, 1.6], [1.55, 0.44, -0.51], [0.15, -1.18, -0.7],
        [2.05, 1.92, 0.59], [3.02, -1.42, 0.07], [0.48, -2.22, 1.34], [1.24, -0.47, -0.36],
        [-0.29, 0.61, 0.9]] as const) logbook(x, 0.025, z, yaw, x < 0 ? iron : binder);
    }
    batch(pb, 'office-equipment-spill');
    return;
  }
  if (bay) {
    monitor(1);
    monitor(-1);
    keyboard(0.59, -0.234, -0.46);
    keyboard(-0.443, -0.223, 0.13);
    for (let i = 0; i < 3; i++) {
      pb.add(new THREE.BoxGeometry(0.211, 0.003, 0.222), linen, at(0.018, 0.777 + i * 0.003, -0.212, 0, i * 0.087));
    }
    rod(-0.055, 0.792, -0.238, 0.076, 0.792, -0.194, 0.006, copper);
    return;
  }
  if (sideDesk) {
    monitor(1);
    keyboard(-0.055, -0.214, 0.04);
    for (let j = 0; j < 3; j++) logbook(-0.58, 0.799 + j * 0.048, -0.19, j * 0.14, j === 1 ? binder : iron);
    rod(0.458, 0.776, -0.21, 0.458, 0.9, -0.21, 0.047, linen);
    rod(0.458, 0.899, -0.21, 0.458, 0.901, -0.21, 0.042, coffee);
    pb.add(new THREE.TorusGeometry(0.032, 0.007, 6, 16), linen, at(0.518, 0.845, -0.21));
    batch(pb, 'office-side-equipment');
    return;
  }
  for (const s of [-1, 1]) {
    monitor(s);
    keyboard(-0.136, s * 0.714, s < 0 ? 0.064 : Math.PI - 0.034);
    for (let i = 0; i < 2; i++) logbook(0.732, 0.799 + 0.048 * i, s * 0.49, i * s * 0.13, i ? iron : binder);
  }
  for (let i = 0; i < 3; i++) logbook(-0.771, 0.799 + 0.048 * i, -0.117, i * 0.145, i === 1 ? binder : iron);
  logbook(-0.589, 0.799, 0.643, -0.086, binder);
  // Transit case with separate lid, hinge strip, clasps and carrying handle.
  const cx = -0.809, cz = 0.386;
  pb.add(rounded(0.203, 0.084, 0.247, 0.018, 1), m.steelScratched, at(cx, 0.817, cz));
  pb.add(rounded(0.211, 0.043, 0.252, 0.013, 1), m.steelScratched, at(cx, 0.868, cz));
  box(dark, 0.082, 0.004, 0.122, cx, 0.89, cz);
  box(brass, 0.04, 0.003, 0.081, cx, 0.893, cz);
  for (const d of [-1, 1]) {
    box(brass, 0.009, 0.043, 0.029, cx - 0.107, 0.846, cz + d * 0.08);
    rod(cx - 0.121, 0.832, cz + d * 0.043, cx - 0.094, 0.832, cz + d * 0.043, 0.005, iron);
  }
  rod(cx - 0.121, 0.832, cz - 0.046, cx - 0.121, 0.832, cz + 0.046, 0.006, iron);
  pb.add(rounded(0.206, 0.142, 0.221, 0.013, 1), nickel, at(-0.238, 0.846, 0));
  for (let i = 0; i < 3; i++) {
    const z = -0.065 + 0.064 * i;
    box(iron, 0.012, 0.044, 0.049, -0.345, 0.871, z);
    box(i ? amber : parchment, 0.015, 0.027, 0.034, -0.35, 0.871, z);
    rod(-0.364, 0.82, z, -0.329, 0.82, z, 0.015, dark);
  }
  wear(pb, rng, 0.21, at(-0.342, 0.901, 0, 0, -half));
  rod(-0.457, 0.775, 0.185, -0.457, 0.907, 0.185, 0.049, iron);
  rod(-0.457, 0.896, 0.185, -0.457, 0.909, 0.185, 0.051, brass);
  for (let i = 0; i < 10; i++) {
    const u = rng.range(-0.058, 0.058);
    rod(-0.457, 0.833, 0.185, -0.457 + u, rng.range(0.949, 1.019), 0.185 + rng.range(-0.062, 0.062), 0.004, i % 2 ? copper : dark);
  }
  for (let i = 0; i < 5; i++) {
    pb.add(new THREE.BoxGeometry(0.209, 0.003, 0.305), linen, at(-0.552, 0.778 + i * 0.003, -0.622, 0, rng.range(-0.14, 0.12)));
  }
  batch(pb, 'office-paired-equipment');
});

// Common pivot for the three articulated task lights. The arm joints,
// adjustment knobs, cable, inner bowl and rolled lip are separate parts.
function lampHead(pb: PieceBuilder, m: Materials,
  x: number, z: number, s: number, fallen: boolean) {
  const { rod } = fittings(pb, m);
  const pivot = new V(x, 0.833, z);
  const elbow = fallen ? new V(x - 0.198, 1.073, z - 0.048) : new V(x + 0.026, 1.31, z + s * 0.042);
  const head = fallen ? new V(x - 0.417, 0.922, z - 0.249) : new V(x - 0.081, 1.533, z + s * 0.389);
  rod(x, 0.775, z, x, 0.799, z, 0.093, shade);
  rod(x, 0.799, z, x, 0.81, z, 0.082, brass);
  for (const pt of [pivot, elbow, head]) {
    rod(pt.x - 0.043, pt.y, pt.z, pt.x + 0.043, pt.y, pt.z, 0.033, shade);
    rod(pt.x - 0.052, pt.y, pt.z, pt.x + 0.052, pt.y, pt.z, 0.018, brass);
  }
  for (const d of [-1, 1]) {
    const dx = d * 0.028;
    rod(x + dx, pivot.y, z, elbow.x + dx, elbow.y, elbow.z, 0.011, brass);
    rod(elbow.x + dx, elbow.y, elbow.z, head.x + dx, head.y, head.z, 0.01, brass);
  }
  pb.add(pipe([pivot, elbow.clone().add(new V(-0.039, -0.026, 0)), head], 0.005, 1, 6), dark);
  const mount = at(head.x, head.y, head.z, -s * 0.145, 0, fallen ? -1.24 : -0.136);
  pb.add(lathe([[0.126, -0.145], [0.138, -0.142], [0.139, -0.131], [0.131, -0.13],
    [0.123, -0.098], [0.107, -0.072], [0.084, -0.051], [0.049, -0.038], [0.038, -0.013], [0.031, 0.006], [0, 0.01]]), shade, mount);
  pb.add(new THREE.TorusGeometry(0.134, 0.006, 6, 24), brass, mount.clone().multiply(at(0, -0.14, 0, half)));
  pb.add(new THREE.CylinderGeometry(0.129, 0.129, 0.009, 24), fallen ? dark : bulb, mount.clone().multiply(at(0, -0.142, 0)));
  pb.add(new THREE.SphereGeometry(0.035, 12, 7), fallen ? nickel : bulb, mount.clone().multiply(at(0, -0.128, 0)));
}

export const shift = piece('office_shift', (pb, m, p, rng) => {
  const after = boolParam(p, 'breach', false);
  const spare = boolParam(p, 'side', false);
  const bay = boolParam(p, 'bay', false);
  if (!after || bay) pb.add(new THREE.PlaneGeometry(0.547, 0.315), after ? dark : display(spare ? 2 : 1),
    monitorFace(1, bay, spare).multiply(at(0, 0.008, 0.015)));
  if (spare && !after) return;
  if (bay) {
    const cup = at(after ? -0.151 : -0.755, after ? 0.835 : 0.837, -0.215, 0, 0, after ? half : 0);
    pb.add(lathe([[0, -0.06], [0.043, -0.06], [0.049, 0.061], [0.041, 0.06], [0.038, -0.043], [0, -0.043]]), mug, cup);
    pb.add(new THREE.TorusGeometry(0.033, 0.007, 6, 16), mug, cup.clone().multiply(at(0, 0, -0.058, 0, half)));
    if (after) {
      pb.add(new THREE.CircleGeometry(0.067, 16), coffee, at(-0.051, 0.787, -0.249, -half));
      for (let i = 0; i < 5; i++) {
        pb.add(new THREE.BoxGeometry(0.202, 0.002, 0.24), linen,
          at(rng.range(-0.57, 0.51), 0.008 + i * 0.001, rng.range(-0.87, -0.5), 0, rng.range(0, 3)));
      }
    } else pb.add(new THREE.CircleGeometry(0.043, 16), coffee, cup.clone().multiply(at(0, 0.044, 0, -half)));
    batch(pb, 'office-window');
    return;
  }
  if (after) {
    const { rod } = fittings(pb, m);
    lampHead(pb, m, 0, 0, -1, true);
    const fall = spare ? at(0.13, -0.773, -1.9, 0, 0.46) : at(2.17, -0.773, 1.18, 0, -0.63);
    for (const part of pb.object.children) part.applyMatrix4(fall);
    // A fan of loose feed sheets and pencils marks the path out of each desk.
    for (let i = 0; i < 18; i++) {
      const x = spare ? rng.range(-1.27, 0.61) : rng.range(1.23, 3.95);
      const z = spare ? rng.range(-4.63, -1.68) : rng.range(-1.68, 1.84);
      const sheet = at(x, 0.006 + i * 0.0006, z, 0, rng.range(-Math.PI, Math.PI));
      pb.add(new THREE.BoxGeometry(0.209, 0.002, 0.294), linen, sheet);
      for (let j = 0; j < 5; j++) pb.add(new THREE.BoxGeometry(j ? 0.142 : 0.081, 0.001, 0.004),
        j ? iron : copper, sheet.clone().multiply(at(0, 0.0014, j * 0.023 - 0.102)));
    }
    for (let i = 0; i < 8; i++) {
      const x = rng.range(-1.48, -0.84), z = rng.range(-1.77, -1.52);
      rod(x, 0.009, z, x + 0.15, 0.009, z + rng.range(-0.08, 0.08), 0.005, i % 2 ? copper : dark);
    }
    if (spare) {
      batch(pb, 'office-side-spill');
      return;
    }
  } else lampHead(pb, m, -0.27, -0.222, -1, false);
  const cup = after ? at(-1.53, 0.051, 0.035, 0, -0.38, half) : at(-0.793, 0.844, -0.414);
  pb.add(lathe([[0, -0.06], [0.042, -0.06], [0.05, 0.053], [0.047, 0.061], [0.043, 0.061], [0.037, -0.047], [0, -0.047]]), mug, cup);
  pb.add(new THREE.TorusGeometry(0.034, 0.008, 6, 18), mug, cup.clone().multiply(at(0, 0, 0.058, 0, half)));
  if (!after) pb.add(new THREE.CircleGeometry(0.043, 16), coffee, cup.clone().multiply(at(0, 0.045, 0, -half)));
  else {
    for (let i = 0; i < 14; i++) {
      const r = i < 3 ? 0.052 : rng.range(0.003, 0.012);
      pb.add(new THREE.CircleGeometry(r, 12), coffee, at(rng.range(-1.78, -1.58), 0.003 + i * 0.0001, rng.range(-0.16, 0.016), -half));
    }
    pb.add(pipe([new V(-0.463, 3.48, -0.612), new V(-0.493, 2.95, -0.513), new V(-0.405, 2.781, -0.421),
      new V(-0.359, 3.092, -0.314), new V(-0.337, 2.981, -0.216)], 0.008, 1, 6), m.cable);
    pb.add(new THREE.BoxGeometry(0.029, 0.052, 0.033), brass, at(-0.337, 2.97, -0.216));
    for (let i = 0; i < 10; i++) {
      const x = rng.range(-1.95, -1.18), z = rng.range(0.162, 1.29);
      pb.add(new THREE.BoxGeometry(0.204, 0.003, 0.273), linen, at(x, 0.007 + i * 0.0004, z, 0, rng.range(0, Math.PI)));
    }
    pb.add(rounded(0.326, 0.056, 0.247, 0.009, 1), binder, at(-1.427, 0.042, 0.92, 0, -0.3));
  }
  // A continuous feed bends across the worn desktop edge onto the front.
  const trace = print(320, 576, g => {
    g.fillStyle = '#e6c999';
    g.fillRect(0, 0, 320, 576);
    for (let i = 0; i < 576; i += 12) {
      g.fillStyle = '#88572f39';
      g.fillRect(21, i, 278, 1);
      if (i < 320) g.fillRect(i, 0, 1, 576);
      g.fillStyle = '#524737';
      for (const x of [6, 308]) g.fillRect(x, i, 6, 6);
    }
    for (const y of [36, 152, 273, 362, 465, 539]) {
      g.strokeStyle = '#303e38';
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 21; i < 299; i++) g.lineTo(i, y + rng.range(-6, 6) + Math.sin(i / 3) * Math.pow(Math.sin(i / 33), 22) * 36);
      g.stroke();
    }
    g.fillStyle = '#8f351c';
    g.font = 'bold 13px monospace';
    g.fillText('04    MAINTAIN HOLD', 111, 411);
    if (after) {
      g.fillStyle = '#6e2b0b94';
      for (const [x, w, length] of [[158, 62, 105], [165, 10, 248], [118, 6, 182]] as const) {
        g.beginPath();
        g.ellipse(x, 165, w, length, 0.024, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  if (after) {
    pb.add(new THREE.PlaneGeometry(0.337, 0.64), trace, at(-1.46, 0.006, 0.43, -half, -0.49));
  } else {
    const wrap = new THREE.PlaneGeometry(0.337, 0.64, 1, 32);
    const pos = wrap.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const t = 0.32 - pos.getY(i), bend = Math.max(0, t - 0.24);
      const angle = Math.min(half, bend / 0.041);
      pos.setXYZ(i, -0.703 - Math.min(0.24, t) - 0.041 * Math.sin(angle) - bend * 0.079,
        0.781 - 0.041 * (1 - Math.cos(angle)) - Math.max(0, bend - half * 0.041), pos.getX(i) - 0.414);
    }
    wrap.computeVertexNormals();
    pb.add(wrap, trace);
  }
  batch(pb, 'office-shift');
});

export const task = piece('office_task', (pb, m, p) => {
  const side = boolParam(p, 'side', false);
  if (boolParam(p, 'bay', false)) {
    lampHead(pb, m, -0.773, 0.218, -1, false);
    pb.light([-0.851, 1.308, -0.171], 'pendant', 0, undefined, {
      embedded: true, cone: 62, aim: [0.48, -1, -0.14], fill: true,
    });
    return;
  }
  lampHead(pb, m, side ? 0.591 : -0.27, side ? 0.171 : 0.222, side ? -1 : 1, false);
  batch(pb, 'office-task-lamp');
  pb.light(side ? [0.506, 1.308, -0.218] : [-0.35, 1.31, 0.611], 'pendant', 0, undefined, {
    embedded: true, cone: 64, aim: [-0.5, -1, side ? 0.18 : -0.4], fill: true,
  });
});
