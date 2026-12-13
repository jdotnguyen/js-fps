import * as THREE from 'three';
import { at, pipe, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { lathe } from '../../shapes.ts';
import { boolParam, numParam, strParam } from '../../types.ts';
import { chips, finishes } from './shell.ts';
import { stamp } from './structure.ts';

const V = THREE.Vector3;

// Tapered coaming on the interior side of a sliding door. The leaf travels
// entirely behind this return, leaving the original 2 x 2.4 m bore intact.
const opening = piece('vault_coaming', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const { plate, red, green, nickel, amber } = finishes(m);
  const sign = strParam(p, 'sign', '');
  const lock = sign === 'PERIMETER';
  const tail = numParam(p, 'reveal', 0.53);
  const h = numParam(p, 'height', 3.55);
  const shade = lock ? red : green;
  function folded(w: number, offset: number, depth: number, z: number, mat: THREE.Material) {
    const shape = new THREE.Shape();
    const trace = (d: number, s: number) => {
      const x = 1.026 + d, y = 2.633 + d;
      shape.lineTo(-x * s, 0);
      shape.lineTo(-x * s, y - 0.213);
      shape.lineTo((-x + 0.213) * s, y);
      shape.lineTo((x - 0.213) * s, y);
      shape.lineTo(x * s, y - 0.213);
      shape.lineTo(x * s, 0);
    };
    shape.moveTo(-1.026 - offset, 0);
    trace(offset, 1);
    trace(offset + w, -1);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2,
    });
    pb.add(g, mat, at(0, 0, z));
  }
  folded(0.315, 0, tail, 0, shade);
  folded(0.033, 0.067, 0.054, -0.059, shade);
  folded(0.016, 0.101, 0.02, -0.023, lock ? red : nickel);
  folded(0.032, 0.161, 0.028, -0.03, m.rubber);
  folded(0.086, 0.209, 0.037, -0.041, lock ? red : plate);
  if (!lock) {
    folded(0.024, 0.023, 0.018, tail, nickel);
    folded(0.042, 0.074, 0.031, tail, m.rubber);
    folded(0.178, 0.119, 0.048, tail, green);
  }
  const returnDepth = lock ? 1.335 : sign === 'A-09' ? 1.03 : 0.818;
  for (const s of [-1, 1]) {
    const x = s * 1.28;
    // Fold the outside of the jamb back into the actual slide housing.
    box(plate, 0.077, h, returnDepth, s * 1.743, h / 2, -returnDepth / 2);
    box(shade, 0.024, 0.116, returnDepth, s * 1.695, 0.116, -returnDepth / 2);
    pb.solidC(1.743 * s, h / 2, -returnDepth / 2, 0.077, h, returnDepth, 'metal');
    box(plate, 0.478, h, tail, s * 1.57, h / 2, tail / 2);
    box(shade, 0.52, 0.141, 0.043, s * 1.575, 0.119, -0.024);
    box(shade, 0.52, 0.093, 0.043, s * 1.575, 2.153, -0.024);
    for (let i = 0; i < 7; i++) {
      const y = 0.181 + i * 0.357;
      rod(x, y, -0.099, x, y, -0.043, 0.043, shade);
      pb.add(new THREE.CylinderGeometry(0.025, 0.029, 0.023, 6), lock ? red : nickel,
        at(x, y, -0.098, Math.PI / 2));
    }
    for (const dx of [1.047, 1.134, 1.193]) chips(pb, rng, nickel, s * dx, 0.02, -0.014, 2.34, true, 0.017);
    chips(pb, rng, m.steelScratched, s * 1.249, 0.06, -0.056, 2.4, true, 0.025);
    if (!lock) {
      const u = 1.435 * s;
      for (const y of [0.82, 1.478]) {
        pb.add(rounded(0.137, 0.151, 0.052, 0.017, 1), plate, at(u, y, -0.034));
        for (const dy of [-0.052, 0.052]) rod(u + s * 0.037, y + dy, -0.076, u + s * 0.037, y + dy, -0.052, 0.011, nickel);
      }
      pb.add(pipe([new V(u, 0.82, -0.03), new V(u, 0.82, -0.149), new V(u, 0.85, -0.191),
        new V(u, 0.924, -0.2), new V(u, 1.374, -0.2), new V(u, 1.45, -0.191),
        new V(u, 1.478, -0.149), new V(u, 1.478, -0.03)], 0.027), nickel);
      const label = s * (sign === 'A-09' ? 1.478 : 1.568);
      stamp(pb, sign, sign === 'A-09' ? 0.266 : 0.51, label, 1.89, -0.008);
      stamp(pb, 'TAG', 0.244, label, 2.354, -0.008);
      // Inside the pen, a second pull is bolted through the stiffener.
      const inner = s * 1.211;
      for (const y of [0.696, 1.342, 2.071]) {
        box(plate, 0.154, 0.162, 0.023, inner, y, tail + 0.061);
        for (const dx of [-0.051, 0.051]) for (const dy of [-0.058, 0.058]) {
          rod(inner + dx, y + dy, tail + 0.07, inner + dx, y + dy, tail + 0.084, 0.011, nickel);
        }
      }
      pb.add(pipe([new V(inner, 0.696, tail + 0.063), new V(inner, 0.699, tail + 0.165),
        new V(inner, 0.742, tail + 0.201), new V(inner, 1.29, tail + 0.201),
        new V(inner, 1.34, tail + 0.164), new V(inner, 1.342, tail + 0.064)], 0.025), nickel);
      chips(pb, rng, nickel, inner, 0.04, tail + 0.057, 2.32, true, 0.074, 46, true);
      chips(pb, rng, m.steelScratched, 1.152 * s, 0.021, tail + 0.056, 2.42, true, 0.016, 24, true);
    }
    pb.solidC(1.426 * s, 1.338, tail / 2, 0.814, 2.676, tail, 'metal');
  }
  box(plate, 2.709, h - 2.77, tail, 0, (h + 2.77) / 2, tail / 2 + 0.016);
  box(plate, 3.414, 0.091, returnDepth, 0, h - 0.057, -returnDepth / 2);
  box(amber, 2.054, 0.009, 0.031, 0, 0.004, tail - 0.02);
  if (sign === 'A-09') {
    // Light returned from the back of the slide housing onto the handle.
    pb.light([0, 2.32, -0.91], 'wall', 0, undefined, { embedded: true });
  }
  if (lock) {
    const telltale = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xff170a });
    box(plate, 1.38, 0.117, 0.097, 0, 2.739, -0.59);
    box(telltale, 1.217, 0.026, 0.056, 0, 2.684, -0.592);
    for (const s of [-1, 1]) box(red, 0.071, 0.116, 0.597, s * 0.621, 2.738, -0.294);
    pb.light([0, 2.601, -0.633], 'wall', 0, undefined, {
      embedded: true, emissive: telltale, aim: [0, -1, 0.23], cone: 76, fill: true,
    });
  }
});

// The filament, brass bell, retaining cage and suspension cable share one
// pooled shadow source. Its lamp slot is driven by the actual return cue.
const bell = piece('vault_bell', (pb, m, p) => {
  const { rod } = fittings(pb, m);
  const { nickel, plate, amber } = finishes(m);
  const roof = numParam(p, 'roof', 4);
  const y = numParam(p, 'y', 2.47);
  const tall = roof > 5;
  const bulb = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffd99b, emissiveIntensity: 1.6 });
  pb.add(pipe([new V(0, roof - 0.055, 0), new V(-0.017, roof - 0.17, 0.04),
    new V(0.102, (roof + y) / 2, 0.023), new V(0, y + 0.39, 0), new V(0, y + 0.19, 0)], 0.016), m.cable);
  rod(0, roof - 0.12, 0, 0, roof, 0, 0.094, plate);
  pb.add(lathe([[0, 0.092], [0.158, 0.081], [0.261, 0.041], [0.291, 0], [0.307, 0],
    [0.3, 0.018], [0.268, 0.069], [0.21, 0.129], [0.089, 0.185], [0.055, 0.219], [0, 0.219]], 36), plate, at(0, y, 0));
  for (const [dy, r] of [[0.013, 0.301], [0.195, 0.087], [0.322, 0.064]] as const) {
    pb.add(new THREE.TorusGeometry(r, 0.009, 6, 36), amber, at(0, y + dy, 0, Math.PI / 2));
  }
  rod(0, y + 0.194, 0, 0, y + 0.341, 0, 0.062, nickel);
  rod(0, y + 0.34, 0, 0, y + 0.396, 0, 0.031, plate);
  const lens = pb.dynamic(new THREE.Mesh(lathe([
    [0, -0.067], [0.036, -0.056], [0.061, -0.031], [0.065, 0.007],
    [0.18, 0.007], [0.16, 0.026], [0, 0.026],
  ], 36), bulb));
  lens.position.y = y;
  // The sealed room clones lit materials after assembly to suppress external
  // fill. Follow the controller across this copy when the lamp starts dying.
  pb.tick(() => {
    if (lens.material === bulb) return;
    lens.material.emissive.copy(bulb.emissive);
    lens.material.emissiveIntensity = bulb.emissiveIntensity;
  });
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4;
    pb.add(new THREE.TorusGeometry(0.106, 0.005, 4, 16, Math.PI), nickel, at(0, y, 0, 0, a, Math.PI));
  }
  pb.add(new THREE.TorusGeometry(0.092, 0.006, 4, 24), nickel, at(0, y - 0.054, 0, Math.PI / 2));
  pb.light([0, y - 0.128, 0], 'pendant', 0, undefined, {
    embedded: true, emissive: bulb, cone: tall ? 62 : 79, fill: true,
    aim: tall ? [0.08, -1, 0.54] : [0, -1, 0],
    optics: { decay: tall ? 1.55 : 1.45, penumbra: tall ? 0.76 : 0.68 },
  });
  if (!tall) {
    // The short drop has an open crown. Light escaping around the socket
    // rakes the underside of the supply rack while the bell shades the walls.
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      pb.add(rounded(0.022, 0.014, 0.01, 0.004, 1), bulb,
        at(0.09 * Math.sin(a), y + 0.181, 0.09 * Math.cos(a), -0.47, a));
    }
    pb.light([0, y + 0.254, 0.126], 'ceiling', 0, undefined, {
      embedded: true, aim: [0, 1, 0], cone: 80, fill: { ahead: 0.14, share: 0.22 },
      optics: { decay: 1.18, penumbra: 0.78 },
    });
  }
});

// The plate above B spans both lights of the observation window. Deep tapered
// returns carry the load around the glass, with a folded edge at each joint.
const head = piece('vault_b_head', (pb, m, _p, rng) => {
  const { box, rod } = fittings(pb, m);
  const { plate, nickel, green } = finishes(m);
  box(m.steelDark, 7.975, 5.31, 0.157, 0, 5.345, 0.093);
  for (const x of [-3, -1, 1, 3]) {
    for (const [lo, hi] of [[2.68, 3.12], [3.12, 5.11], [5.11, 7.12], [7.12, 8]] as const) {
      box(plate, 1.989, hi - lo - 0.012, 0.062, x, (lo + hi) / 2, -0.009);
      for (const dx of [-0.941, 0.941]) for (const y of [lo + 0.06, hi - 0.06]) {
        rod(x + dx, y, -0.055, x + dx, y, -0.026, 0.022, nickel);
      }
    }
  }
  box(green, 7.975, 0.163, 0.43, 0, 2.644, 0.139);
  chips(pb, rng, nickel, -3.97, 2.582, -0.081, 7.94, false, 0.017, 51);
  stamp(pb, 'B-47', 4.34, 0, 4.092, -0.057);
  // Office spill scattered by the fractured laminate on Jay's route.
  // With the glass intact only the pendant lights the occupied chamber.
  const gate = { on: false };
  pb.light([1.36, 1.82, -0.064], 'wall', 0, undefined, {
    embedded: true, gate, aim: [0, -1, -0.95], cone: 73, fill: true, optics: { decay: 1.25 },
  });
  pb.light([0.72, 3.14, -3.58], 'wall', 0, undefined, {
    embedded: true, gate, aim: [0, 0.14, 1], cone: 69, fill: { ahead: 0.24, share: 0.38 },
    optics: { decay: 1.28, penumbra: 0.84 },
  });
  pb.on('glass:set', value => {
    const e = value as { id?: string; state?: string } | undefined;
    if (e?.id === 'w5b_glass') gate.on = e.state === 'cracked';
  });
  pb.on('level:reset', () => { gate.on = false; });
});

function ring(w: number, h: number, r: number, band: number, depth: number) {
  const outline = (path: THREE.Path, t: number) => {
    const x = w / 2 + t, y = h / 2 + t, d = r + t;
    path.moveTo(-x + d, -y);
    path.lineTo(x - d, -y);
    path.quadraticCurveTo(x, -y, x, -y + d);
    path.lineTo(x, y - d);
    path.quadraticCurveTo(x, y, x - d, y);
    path.lineTo(-x + d, y);
    path.quadraticCurveTo(-x, y, -x, y - d);
    path.lineTo(-x, -y + d);
    path.quadraticCurveTo(-x, -y, -x + d, -y);
  };
  const shape = new THREE.Shape(), hole = new THREE.Path();
  outline(shape, band);
  outline(hole, 0);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 6,
  });
}

const window = piece('vault_reveal', (pb, m, p, rng) => {
  const { box, rod } = fittings(pb, m);
  const office = boolParam(p, 'office', false);
  const paint = finishes(m);
  const { green, plate, nickel } = office ? paint.office : paint;
  const { amber } = paint;
  const y = office ? 1.767 : 1.472;
  const h = office ? 1.484 : 2.074;
  const sill = y - h / 2;
  const inner = 3.536;
  for (const [t, w, depth, mat] of [
    [0, 0.028, 0.107, m.rubber], [0.029, 0.014, 0.131, nickel],
    [0.047, 0.037, 0.124, plate], [0.084, 0.124, 0.167, green], [0.206, 0.017, 0.134, nickel],
  ] as const) {
    pb.add(ring(inner + 2 * t, h + 2 * t, 0.136 + t, w, depth), mat, at(0, y, -depth));
  }
  for (const s of [-1, 1]) {
    const x = s * 1.922;
    for (let i = -2; i <= 2; i++) {
      const v = y + i * (h / 4 - 0.011);
      rod(x, v, -0.179, x, v, -0.158, 0.035, plate);
      pb.add(new THREE.CylinderGeometry(0.021, 0.024, 0.018, 6), nickel, at(x, v, -0.183, Math.PI / 2));
    }
    for (let i = -4; i <= 4; i++) {
      const u = i * 0.434;
      rod(u, y + s * (h / 2 + 0.147), -0.185, u, y + s * (h / 2 + 0.147), -0.162, 0.021, nickel);
    }
    chips(pb, rng, amber, s * 1.86, sill + 0.019, -0.176, h - 0.038, true, 0.017, 23);
    chips(pb, rng, nickel, -1.69, y + s * (h / 2 + 0.093), -0.176, 3.38, false, 0.02, 26);
  }
  box(plate, 3.985, sill - 0.119, 0.097, 0, (sill - 0.119) / 2, -0.038);
  if (office) {
    box(green, 3.987, 0.806, 0.112, 0, 3.057, -0.042);
    box(nickel, 3.948, 0.023, 0.156, 0, 0.816, -0.103);
    // Fold the casting over the apron, enclosing the insulated feed for
    // the recorder just above the writing surface.
    box(green, 3.973, 0.062, 0.088, 0, 0.931, -0.191);
    rod(-1.963, 0.953, -0.231, 1.963, 0.953, -0.231, 0.014, nickel);
    for (const dy of [0, 0.059]) {
      rod(-1.988, 3.145 + dy, -0.151, 1.988, 3.145 + dy, -0.151, 0.021, dy ? nickel : amber);
      for (const x of [-1.743, -1.232, 1.232, 1.743]) {
        rod(x - 0.031, 3.145 + dy, -0.151, x + 0.031, 3.145 + dy, -0.151, 0.029, plate);
      }
    }
    for (const x of [-1.523, 1.523]) {
      box(plate, 0.112, 0.186, 0.047, x, 3.174, -0.116);
      rod(x, 3.086, -0.179, x, 3.262, -0.179, 0.015, nickel);
      for (const y of [3.092, 3.256]) rod(x, y, -0.121, x, y, -0.205, 0.017, plate);
    }
  } else {
    box(m.rubber, 0.85, 0.164, 0.044, 0, 0.128, -0.09);
    for (let i = 0; i < 6; i++) box(plate, 0.8, 0.012, 0.019, 0, 0.07 + 0.023 * i, -0.112);
  }
});

// Sparse stress lines run out from the paired impact cores embedded in
// the laminate. The two sides of the glass see the same fracture.
const crazing = piece('vault_crazing', (pb, _m, p, rng) => {
  const id = strParam(p, 'id', '');
  const segments: number[] = [];
  for (let i = 0; i < 17; i++) {
    const a = (i + rng.range(-0.28, 0.28)) * Math.PI * 2 / 17;
    const dx = Math.cos(a), dy = Math.sin(a);
    const d = rng.range(0.64, 1) * Math.min(1.35, (dy < 0 ? 0.54 : 0.71) / Math.abs(dy));
    let x = dx * 0.044, y = dy * 0.044;
    for (let k = 1; k <= 10; k++) {
      const r = 0.044 + (d - 0.044) * k / 10;
      const u = r * dx + rng.range(-0.018, 0.018), v = r * dy + rng.range(-0.016, 0.016);
      segments.push(x, y, 0, u, v, 0);
      if (k === 5 && i % 2) segments.push(x, y, 0, u + 0.089 * dy, v - 0.089 * dx, 0);
      x = u;
      y = v;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
  const lines = pb.dynamic(new THREE.LineSegments(g, new THREE.LineBasicMaterial({
    color: 0xbcd0c9, transparent: true, opacity: 0.3, depthWrite: false,
  })));
  lines.renderOrder = 4;
  lines.visible = false;
  pb.on('glass:set', value => {
    const e = value as { id?: string; state?: string } | undefined;
    if (e?.id === id) lines.visible = e.state === 'cracked';
  });
  pb.on('level:reset', () => { lines.visible = false; });
});

export const pressure = [opening, bell, head, window, crazing];
