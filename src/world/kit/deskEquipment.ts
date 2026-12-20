import * as THREE from 'three';
import { at, cylinderBetween, pipe, rounded } from './geom.ts';
import { decal, keyRows, onTop } from './deskPrint.ts';
import { lathe, slab } from './shapes.ts';
import { patina } from './wornFinish.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

const PI = Math.PI;
const V = THREE.Vector3;
function paint(color: number, roughness: number, metalness = 0) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.userData.flat = true;
  return m;
}
const brass = paint(0xc39b60, 0.32, 0.64);
const enamel = paint(0x285052, 0.36, 0.23);
const ivory = paint(0xe2d4b3, 0.61);
const grey = paint(0x998e78, 0.65);
const rubber = paint(0x191c1b, 0.71);
const black = paint(0x2e3736, 0.48);
const amber = paint(0xd5612f, 0.48);
const chrome = paint(0xc9c7b9, 0.33, 0.68);

export function deskKeyboard(b: PieceBuilder, y: number) {
  b.add(rounded(0.417, 0.022, 0.171, 0.01), grey, at(0, y + 0.011, -0.222));
  b.add(rounded(0.404, 0.012, 0.158, 0.005), rubber, at(0, y + 0.021, -0.222));
  // Taper the key skirts without adding a bevel mesh to every key.
  for (const [row, keys] of keyRows.entries()) for (const [col, key] of keys.entries()) {
    const x = (5.5 - col) * 0.032, z = -0.166 - row * 0.031;
    const cap = new THREE.BoxGeometry(0.029, 0.016, 0.028);
    const p = cap.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) {
      p.setXYZ(i, p.getX(i) * 0.84, p.getY(i), p.getZ(i) * 0.83);
    }
    cap.computeVertexNormals();
    b.add(cap, key === 'REL' ? amber : col === 0 || col === 11 ? grey : ivory, at(x, y + 0.034, z));
    decal(b, 'keys', 0.0238, 0.0229, onTop(x, y + 0.0422, z), row * 12 + col, 12, 4);
  }
  for (const x of [-0.155, -0.094, 0, 0.094, 0.155]) {
    b.add(rounded(x ? 0.054 : 0.126, 0.016, 0.022, 0.004, 1), x ? grey : ivory, at(x, y + 0.034, -0.288));
  }
  b.add(pipe([new V(-0.115, y + 0.011, -0.147), new V(-0.099, y + 0.009, -0.091),
    new V(-0.057, y + 0.006, -0.074), new V(-0.052, y + 0.007, 0.02)], 0.004, 1, 6), rubber);
}

/** The owning scene supplies the powered surfaces, including its own live phosphor texture. */
export function deskTerminal(b: PieceBuilder, y: number, glass: THREE.Material, screen: THREE.Material) {
  for (const s of [-1, 1]) {
    b.add(rounded(0.04, 0.022, 0.284, 0.007, 1), rubber, at(0.146 * s, y + 0.011, 0.136));
  }
  b.add(rounded(0.404, 0.332, 0.315, 0.037, 3), ivory, at(0, y + 0.181, 0.166));
  b.add(rounded(0.413, 0.34, 0.015, 0.007), grey, at(0, y + 0.186, 0.06));
  b.add(rounded(0.426, 0.35, 0.097, 0.028), ivory, at(0, y + 0.191, 0.007));
  b.add(rounded(0.378, 0.258, 0.037, 0.018), black, at(0, y + 0.218, -0.04));
  b.dynamic(b.add(rounded(0.347, 0.231, 0.051, 0.025, 3), glass, at(0, y + 0.218, -0.044)));
  const phosphor = new THREE.PlaneGeometry(0.312, 0.195, 20, 14);
  const p = phosphor.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 0.156, v = p.getY(i) / 0.0975;
    p.setXYZ(i, p.getX(i) * (1 - v ** 4 * 0.018), p.getY(i) * (1 - u ** 4 * 0.024),
      0.009 * (1 - u * u) * (1 - v * v));
  }
  phosphor.computeVertexNormals();
  b.dynamic(b.add(phosphor, screen, at(0, y + 0.218, -0.07, 0, PI)));
  // Speaker grille, tuning controls, a serial plate and recessed cooling slots.
  for (let i = 0; i < 9; i++) {
    b.add(slab(0.0045, 0.028, 0.003), black, at(0.104 + i * 0.008, y + 0.058, -0.042));
    for (const s of [-1, 1]) {
      b.add(slab(0.004, 0.079, 0.008), black, at(s * 0.201, y + 0.118, 0.109 + i * 0.018));
    }
  }
  for (let i = -6; i <= 6; i++) {
    b.add(slab(0.007, 0.004, 0.086), grey, at(i * 0.016, y + 0.346, 0.215));
    b.add(slab(0.008, 0.072, 0.004), black, at(i * 0.019, y + 0.248, 0.323));
  }
  decal(b, 'tag', 0.114, 0.057, at(0.055, y + 0.113, 0.325));
  decal(b, 'brand', 0.082, 0.025, at(0.038, y + 0.057, -0.042, 0, PI));
  decal(b, 'vents', 0.14, 0.019, at(-0.097, y + 0.081, -0.042, 0, PI));
  for (const x of [-0.148, -0.098, -0.048]) {
    b.add(new THREE.CylinderGeometry(0.019, 0.019, 0.009, 20), brass, at(x, y + 0.049, -0.044, PI / 2));
    b.add(new THREE.CylinderGeometry(0.014, 0.016, 0.019, 18), black, at(x, y + 0.049, -0.057, PI / 2));
    b.add(slab(0.002, 0.011, 0.002), ivory, at(x, y + 0.056, -0.067, 0, 0, x * 5));
  }
}

export function taskShade(b: PieceBuilder, frame: THREE.Matrix4, shell: THREE.Material, trim: THREE.Material, emitter: THREE.Material) {
  const turn = (geo: THREE.BufferGeometry, mat: THREE.Material) => b.add(geo, mat, frame);
  turn(lathe([[0.135, 0], [0.141, 0.006], [0.141, 0.014], [0.134, 0.02], [0.131, 0.031],
    [0.116, 0.056], [0.097, 0.078], [0.074, 0.096], [0.053, 0.104], [0.048, 0.115], [0, 0.115]], 40), shell);
  // Spun rim, pinstripe and ventilated crown. The shoulder conceals the neck joint.
  for (const [r, y, thickness] of [[0.14, 0.006, 0.0055], [0.132, 0.028, 0.0017], [0.055, 0.104, 0.0035]] as const) {
    turn(new THREE.TorusGeometry(r, thickness, 6, 40).rotateX(PI / 2).translate(0, y, 0), trim);
  }
  turn(new THREE.CylinderGeometry(0.043, 0.046, 0.027, 24).translate(0, 0.124, 0), rubber);
  for (let i = 0; i < 14; i++) {
    const a = i * PI / 7;
    turn(slab(0.006, 0.021, 0.005).translate(0, 0.124, 0.045).rotateY(a), trim);
  }
  turn(lathe([[0.05, 0.131], [0.048, 0.14], [0.034, 0.146], [0.023, 0.146]], 28), trim);
  turn(lathe([[0.105, 0.031], [0.116, 0.012], [0.136, 0]], 32), ivory);
  turn(new THREE.TorusGeometry(0.115, 0.003, 6, 32).rotateX(PI / 2).translate(0, 0.014, 0), trim);
  const glass = new THREE.SphereGeometry(0.116, 32, 8, 0, PI * 2, PI / 2, PI / 2);
  b.dynamic(b.add(glass.scale(1, 0.245, 1).translate(0, 0.023, 0), emitter, frame));
}

export function taskLamp(b: PieceBuilder, x: number, y: number, z: number, emitter: THREE.Material) {
  const trim = patina(brass, 'trim');
  b.add(lathe([[0, 0], [0.106, 0], [0.107, 0.013], [0.1, 0.026], [0.069, 0.035],
    [0.036, 0.04], [0.03, 0.083], [0, 0.085]], 28), enamel, at(x, y, z));
  b.add(new THREE.TorusGeometry(0.105, 0.004, 6, 28), trim, at(x, y + 0.014, z, PI / 2));
  b.add(new THREE.CylinderGeometry(0.012, 0.015, 0.019, 12), black, at(x, y + 0.036, z - 0.065));
  b.add(new THREE.CylinderGeometry(0.009, 0.009, 0.009, 12), trim, at(x, y + 0.048, z - 0.065));
  b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.019, 8), chrome, at(x, y + 0.058, z - 0.068, -0.36));
  b.add(new THREE.SphereGeometry(0.006, 10, 6), black, at(x, y + 0.067, z - 0.071));
  b.add(lathe([[0.044, 0.038], [0.044, 0.046], [0.036, 0.049], [0.033, 0.063], [0.031, 0.065]], 24), trim, at(x, y, z));
  b.add(new THREE.TorusGeometry(0.088, 0.002, 5, 32), trim, at(x, y + 0.03, z, PI / 2));
  b.add(pipe([new V(x, y + 0.016, z + 0.093), new V(x + 0.031, y + 0.005, z + 0.151),
    new V(x + 0.117, y + 0.005, z + 0.169), new V(x + 0.174, y + 0.007, z + 0.15)], 0.004, 1, 6), rubber);
  b.add(new THREE.CylinderGeometry(0.023, 0.025, 0.006, 16), black, at(x + 0.174, y + 0.003, z + 0.15));
  const arm = [new V(x, y + 0.085, z), new V(x - 0.049, y + 0.45, z), new V(x + 0.13, y + 0.654, z)];
  for (const [i, joint] of arm.entries()) {
    const pin = (radius: number, depth: number, mat: THREE.Material) =>
      b.add(new THREE.CylinderGeometry(radius, radius, depth, 18), mat, at(joint.x, joint.y, z, PI / 2));
    pin(0.027, 0.037, black);
    pin(0.021, 0.043, trim);
    pin(0.009, 0.048, chrome);
    for (const s of [-1, 1]) {
      b.add(slab(0.012, 0.002, 0.001), rubber, at(joint.x, joint.y, z + s * 0.024, 0, 0, i * 1.2 + 0.6));
      b.add(new THREE.TorusGeometry(0.017, 0.0015, 5, 16), black, at(joint.x, joint.y, z + s * 0.0215));
    }
    const next = arm[i + 1];
    if (!next) continue;
    for (const s of [-1, 1]) {
      const offset = new V(i ? -0.012 : 0.016, i ? 0.011 : 0, 0).multiplyScalar(s);
      b.add(cylinderBetween(joint.clone().add(offset), next.clone().add(offset), 0.007, 9), enamel);
    }
    const axis = next.clone().sub(joint).normalize();
    const side = new V(-axis.y, axis.x, 0);
    const spring = Array.from({ length: 81 }, (_, k) => joint.clone().lerp(next, 0.14 + k * 0.005)
      .addScaledVector(side, Math.cos(k * PI / 4) * 0.007).add(new V(0, 0, 0.007 * Math.sin(k * PI / 4))));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spring), 80, 0.0018, 5), chrome);
    b.add(cylinderBetween(joint, next, 0.0028, 6), brass);
  }
  const cx = x + 0.188, cy = y + 0.495;
  b.add(cylinderBetween(arm[2]!, new V(cx, cy + 0.09, z), 0.026, 16), trim);
  const frame = at(cx, cy, z, 0.21, 0, 0.13);
  taskShade(b, frame, enamel, trim, emitter);
  b.light([cx + 0.01, cy - 0.042, z - 0.055], 'wall', 0, undefined,
    { embedded: true, aim: [0.31, -0.86, -0.36], cone: 65, fill: true });
}

// Surface pieces for rooms without a live queue. Keep the CRT and keyboard on
// the same centre line so they can be paired at one tabletop anchor.
export const deskEquipment: readonly PieceDef[] = [
  {
    id: 'desk_keyboard', family: 'prop', footprint: [0, 0],
    generate() {
      const b = new PieceBuilder();
      deskKeyboard(b, 0);
      return b.build();
    },
  },
  {
    id: 'desk_crt', family: 'prop', footprint: [0, 0],
    generate() {
      const b = new PieceBuilder();
      deskTerminal(b, 0, black, paint(0x091816, 0.29));
      return b.build();
    },
  },
  {
    id: 'desk_task_lamp', family: 'prop', footprint: [0, 0],
    generate() {
      const b = new PieceBuilder();
      const diffuser = new THREE.MeshStandardMaterial({ emissive: 0xffc375, emissiveIntensity: 1.6 });
      taskLamp(b, 0, 0, 0, diffuser);
      return b.build();
    },
  },
];
