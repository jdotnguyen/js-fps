import * as THREE from 'three';
import { at, cylinderBetween, pipe, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { decal, onTop } from './deskPrint.ts';

const PI = Math.PI;
const V = THREE.Vector3;
const paint = (color: number, roughness = 0.55, metalness = 0) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.userData.flat = true;
  return m;
};
const graphite = paint(0x243032);
const black = paint(0x121819, 0.43);
const ivory = paint(0xe4d4ae);
const amber = paint(0xc95f33);
const nickel = paint(0xc5bca7, 0.32, 0.63);
const yellow = paint(0xe5b440);
const paper = paint(0xf0dfb9, 0.88);
const card = paint(0x865939);
const teal = paint(0x1f5555, 0.38, 0.24);

export function deskPhone(b: PieceBuilder, handset = true, controls: 'standard' | 'reversed' = 'standard') {
  b.add(rounded(0.176, 0.027, 0.21, 0.011), black, at(0, 0.014, 0));
  b.add(rounded(0.174, 0.044, 0.203, 0.012), ivory, at(0, 0.042, 0));
  b.add(rounded(0.171, 0.013, 0.196, 0.006), graphite, at(0, 0.065, 0));
  const facing = controls === 'standard' ? 1 : -1;
  const legend = facing === 1 ? onTop : (x: number, y: number, z: number) => at(x,y,z,-PI/2);
  b.add(rounded(0.086, 0.009, 0.039, 0.004), black, at(-0.031, 0.073, facing * 0.065));
  decal(b, 'dial', 0.076, 0.027, legend(-0.031, 0.078, facing * 0.065));
  for (let i = 0; i < 12; i++) {
    const x = -0.032 + facing * (1 - i % 3) * 0.026, z = facing * (0.024 - Math.floor(i / 3) * 0.026);
    b.add(rounded(0.022, 0.011, 0.02, 0.003, 1), graphite, at(x, 0.076, z));
    decal(b, 'phone', 0.017, 0.015, legend(x, 0.0818, z), i, 3, 4);
  }
  for (const x of [-0.06, -0.032, -0.004]) {
    b.add(rounded(0.023, 0.009, 0.012, 0.003, 1), x < -0.05 ? amber : ivory, at(x, 0.075, -facing * 0.08));
  }
  // Two flared ends cradle the curved handset. Its cable winds back to the base.
  for (const s of [-1, 1]) {
    b.add(rounded(0.061, 0.018, 0.063, 0.008), black, at(0.048, handset ? 0.077 : 0.068, s * 0.063));
  }
  if (!handset) return;
  deskHandset(b);
  const coil = [new V(0.048, 0.098, -0.084), new V(0.072, 0.073, -0.117), new V(0.099, 0.019, -0.105)];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    coil.push(new V(0.105 + 0.007 * Math.cos(40 * PI * t) + 0.01 * Math.sin(t * PI),
      0.011 + 0.007 * Math.sin(40 * PI * t), -0.093 + 0.158 * t));
  }
  coil.push(new V(0.1, 0.026, 0.084), new V(0.078, 0.03, 0.084));
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 177, 0.0025, 5), black);
}

/** Same local origin as the base, so the receiver can lift off the cradle. */
export function deskHandset(b: PieceBuilder) {
  for (const s of [-1, 1]) {
    b.add(rounded(0.055, 0.037, 0.057, 0.017, 3), ivory, at(0.048, 0.101, s * 0.065));
    b.add(rounded(0.056, 0.004, 0.058, 0.002), graphite, at(0.048, 0.092, s * 0.065));
  }
  const bridge = rounded(0.037, 0.024, 0.147, 0.011, 4);
  const pos = bridge.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + 0.012 * (1 - (pos.getZ(i) / 0.073) ** 2));
  bridge.computeVertexNormals();
  b.add(bridge, ivory, at(0.048, 0.109, 0));
}

function pencil(b: PieceBuilder, start: THREE.Vector3, end: THREE.Vector3, finish: THREE.Material) {
  const point = (t: number) => start.clone().lerp(end, t);
  b.add(cylinderBetween(point(0.05), point(0.91), 0.0045, 6), finish);
  b.add(cylinderBetween(start, point(0.05), 0.0046, 8), amber);
  b.add(cylinderBetween(point(0.05), point(0.11), 0.0049, 8), nickel);
  const cone = new THREE.ConeGeometry(0.0046, start.distanceTo(end) * 0.09, 8);
  cone.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), end.clone().sub(start).normalize()));
  b.add(cone, paper, at(...point(0.955).toArray()));
  b.add(cylinderBetween(point(0.976), end, 0.0012, 5), black);
}

function pencilCup(b: PieceBuilder) {
  b.add(lathe([[0, 0], [0.035, 0], [0.04, 0.005], [0.043, 0.095], [0.042, 0.099],
    [0.039, 0.099], [0.037, 0.01], [0, 0.01]], 28), teal);
  for (const y of [0.008, 0.095]) {
    b.add(new THREE.TorusGeometry(y < 0.01 ? 0.04 : 0.043, 0.002, 5, 28), nickel, at(0, y, 0, PI / 2));
  }
  for (let i = 0; i < 7; i++) {
    const a = 2 * PI * i / 7;
    pencil(b, new V(0.013 * Math.cos(a), 0.01, 0.013 * Math.sin(a)),
      new V(0.046 * Math.cos(a), 0.164 + 0.025 * Math.sin(i * 13), 0.046 * Math.sin(a)),
      [yellow, amber, graphite, ivory][i % 4]!);
  }
}

export function callPad(b: PieceBuilder, printed = true) {
  b.add(rounded(0.222, 0.005, 0.303, 0.002, 1), card, at(0, 0.0025, 0));
  for (let i = 0; i < 5; i++) b.add(slab(0.218, 0.002, 0.296), i % 2 ? ivory : paper, at(0, 0.006 + i * 0.002, 0, 0, 0.003 * i));
  if (printed) decal(b, 'pad', 0.217, 0.295, onTop(0, 0.0155, 0));
  for (let i = -8; i <= 8; i++) {
    b.add(new THREE.TorusGeometry(0.009, 0.0012, 5, 12), nickel, at(i * 0.012, 0.011, 0.145, 0, PI / 2));
  }
  pencil(b, new V(-0.084, 0.0203, -0.102), new V(0.069, 0.0203, -0.071), yellow);
}

function reminders(b: PieceBuilder) {
  for (let i = 0; i < 3; i++) {
    b.add(rounded(0.078, 0.007, 0.078, 0.001, 1), i === 1 ? amber : yellow, at(0, 0.0035 + i * 0.007, 0, 0, 0.025 * i));
  }
  decal(b, 'note', 0.078, 0.078, onTop(0, 0.0214, 0));
  // Wire clip resting over the glued edge.
  b.add(pipe([new V(-0.021, 0.022, 0.041), new V(-0.019, 0.022, 0.021), new V(-0.014, 0.022, 0.022),
    new V(-0.013, 0.022, 0.039), new V(-0.016, 0.019, 0.043), new V(-0.018, 0.018, 0.031)], 0.0008, 1, 5), nickel);
}

// Keep the rounded catalogue collision proxies used by the original tabletop props.
function supply(id: string, draw: (b: PieceBuilder) => void, w: number, h: number, d: number): PieceDef {
  return {
    id, family: 'prop', footprint: [0, 0],
    generate(p) {
      const b = new PieceBuilder();
      draw(b);
      if (p.solid !== false) b.solid(-w / 2, 0, -d / 2, w / 2, h, d / 2, 'metal');
      return b.build();
    },
  };
}

export const officeSupplies = [
  supply('desk_telephone', deskPhone, 0.15, 0.1, 0.2),
  supply('desk_call_pad', callPad, 0.2, 0.05, 0.3),
  supply('desk_reminders', reminders, 0.05, 0.05, 0.05),
  supply('desk_pencils', pencilCup, 0.1, 0.1, 0.1),
];
