import * as THREE from 'three';
import { commonsFinish } from './commonsHall.ts';
import { at, rounded } from './geom.ts';
import { inspectionStrip, lightTray } from './lightFixtures.ts';
import { lathe, slab } from './shapes.ts';
import { numParam, PieceBuilder, type PieceDef } from './types.ts';

const PI = Math.PI;
const local = (f: THREE.Matrix4, ...args: Parameters<typeof at>) => f.clone().multiply(at(...args));

/** Centred on the wall plate, projecting along +Z. Keep the fixture's own bulb controller. */
export function cageSconce(b: PieceBuilder, f: THREE.Matrix4, metal: THREE.Material,
  dark: THREE.Material, bulb?: THREE.Material) {
  b.add(rounded(0.254, 0.47, 0.05, 0.024, 1), dark, local(f, 0, 0, 0.025));
  b.add(rounded(0.222, 0.432, 0.021, 0.009, 1), metal, local(f, 0, 0, 0.051));
  b.add(rounded(0.209, 0.418, 0.017, 0.007, 1), dark, local(f, 0, 0, 0.058));
  for (const s of [-1, 1]) {
    for (const x of [-0.083, 0.083]) {
      b.add(new THREE.CylinderGeometry(0.009, 0.011, 0.008, 8), metal, local(f, x, s * 0.184, 0.069, PI / 2));
    }
    const cap = local(f, 0, s * 0.132, 0.143, s > 0 ? 0 : PI);
    b.add(lathe([[0, 0], [0.118, 0], [0.12, 0.008], [0.119, 0.017],
      [0.109, 0.024], [0.106, 0.043], [0.09, 0.055], [0.05, 0.062], [0, 0.062]], 20), metal, cap);
    b.add(new THREE.CylinderGeometry(0.113, 0.113, 0.008, 20), dark, local(cap, 0, 0.025, 0));
    b.add(new THREE.TorusGeometry(0.109, 0.006, 5, 20), metal, local(f, 0, s * 0.052, 0.143, PI / 2));
  }
  for (let i = -3; i <= 3; i++) {
    const a = i * PI / 5;
    b.add(new THREE.CylinderGeometry(0.007, 0.007, 0.268, 6), dark, local(f, Math.sin(a) * 0.109, 0, 0.143 + Math.cos(a) * 0.109));
  }
  if (bulb) b.add(new THREE.CylinderGeometry(0.084, 0.084, 0.269, 24), bulb, local(f, 0, 0, 0.143));
  else {
    // The loader supplies a 70 mm radius globe for a normal wall slot.
    b.add(new THREE.CylinderGeometry(0.052, 0.032, 0.082, 16), dark, local(f, 0, 0.096, 0.143));
    b.add(new THREE.CylinderGeometry(0.044, 0.044, 0.012, 16), metal, local(f, 0, 0.076, 0.143));
  }
}

/** Spun rain hood on a short arm. Returns the glass so a powered version can opt out of static batching. */
export function bellSconce(b: PieceBuilder, f: THREE.Matrix4, hood: THREE.Material,
  wire: THREE.Material, trim: THREE.Material, glow: THREE.Material) {
  const plate = local(f, 0, 0.22, 0, PI / 2);
  b.add(lathe([[0.126, 0], [0.126, 0.022], [0.116, 0.036], [0.087, 0.04],
    [0.072, 0.06], [0.051, 0.063], [0.045, 0.083], [0.035, 0.088],
    [0.035, 0.24], [0, 0.24]], 24), hood, plate);
  for (const s of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 8), trim, local(plate, s * 0.099, 0.04, 0));
  }
  const lamp = local(f, 0, 0, 0.24);
  b.add(lathe([[0.09, 0.123], [0.139, 0.112], [0.143, 0.12], [0.14, 0.132], [0.122, 0.143],
    [0.091, 0.178], [0.072, 0.211], [0.057, 0.217], [0.05, 0.25], [0.034, 0.263], [0, 0.263]], 24), hood, lamp);
  b.add(lathe([[0, -0.194], [0.048, -0.194], [0.101, -0.158], [0.11, -0.148], [0.11, -0.134], [0, -0.134]], 20), hood, lamp);
  for (const [r, y] of [[0.053, 0.224], [0.14, 0.122], [0.106, -0.147]] as const) {
    b.add(new THREE.TorusGeometry(r, 0.006, 5, 24), trim, local(lamp, 0, y, 0, PI / 2));
  }
  for (const y of [-0.127, -0.027, 0.098]) {
    b.add(new THREE.TorusGeometry(0.104, 0.006, 5, 20), wire, local(lamp, 0, y, 0, PI / 2));
  }
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    b.add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.27, 6), wire,
      local(lamp, Math.sin(a) * 0.103, -0.01, Math.cos(a) * 0.103));
  }
  return b.add(lathe([[0, -0.143], [0.071, -0.139], [0.086, -0.118],
    [0.089, -0.083], [0.089, 0.089], [0.079, 0.132], [0, 0.132]], 24), glow, lamp);
}

export const readingLamp: PieceDef = {
  id: 'commons_reading_lamp', family: 'prop', footprint: [0, 0],
  generate(_p, _rng, m) {
    const b = new PieceBuilder();
    const { amber, glow } = commonsFinish(m);
    b.add(lathe([[0, 0], [0.132, 0], [0.132, 0.014], [0.128, 0.021], [0.105, 0.025],
      [0.09, 0.04], [0.04, 0.048], [0.028, 0.086], [0.033, 0.094], [0.033, 0.104],
      [0.014, 0.111], [0.014, 0.433], [0.026, 0.448], [0.026, 0.481], [0.046, 0.527],
      [0.014, 0.6], [0.01, 0.755], [0, 0.762]], 24), amber);
    for (const y of [0.021, 0.091, 0.116, 0.43]) {
      const r = y < 0.03 ? 0.116 : y < 0.1 ? 0.029 : 0.017;
      b.add(new THREE.CylinderGeometry(r, r, 0.006, 24), m.steelDark, at(0, y, 0));
    }
    // Alternating folds shade even under a static, untextured glow.
    const shade = new THREE.CylinderGeometry(0.13, 0.217, 0.275, 80, 1, true);
    const pos = shade.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const k = i % 81 % 2 ? 0.946 : 1;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i), pos.getZ(i) * k);
    }
    shade.computeVertexNormals();
    const linen = glow.clone();
    linen.color.setHex(0xc3a67a);
    linen.emissiveIntensity *= 0.55;
    linen.userData.glow = false;
    linen.side = THREE.DoubleSide;
    b.add(shade, linen, at(0, 0.6, 0));
    for (const [r, y] of [[0.13, 0.736], [0.217, 0.463]] as const) {
      b.add(new THREE.TorusGeometry(r, 0.006, 6, 40), amber, at(0, y, 0, PI / 2));
    }
    b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.004, 36), glow, at(0, 0.73, 0));
    b.add(new THREE.SphereGeometry(0.017, 12, 8), amber, at(0, 0.756, 0));
    b.add(slab(0.0025, 0.24, 0.0025), amber, at(0.04, 0.423, 0));
    b.add(new THREE.SphereGeometry(0.009, 10, 6), amber, at(0.04, 0.303, 0));
    return b.build();
  },
};

export const lampPieces: readonly PieceDef[] = [
  readingLamp,
  {
    id: 'wall_sconce', family: 'prop', footprint: [0, 0],
    generate(p, _rng, m) {
      const b = new PieceBuilder();
      const y = numParam(p, 'y', 2.2);
      const lens = new THREE.MeshStandardMaterial({ color: 0x473e34, emissive: 0xffd39a, emissiveIntensity: 0 });
      b.dynamic(bellSconce(b, at(0, y, 0, 0, PI), m.steelBrushed, m.steelDark, m.steel, lens));
      b.light([0, y - 0.13, -0.276], 'wall', 0, undefined, { embedded: true, emissive: lens });
      return b.build();
    },
  },
  {
    id: 'ceiling_light', family: 'prop', footprint: [0, 0],
    generate(p, _rng, m) {
      const b = new PieceBuilder();
      const y = numParam(p, 'height', 3.6) - 0.1;
      lightTray(b, at(0, y, 0), 1.2, 0.24, m.steel, m.steelBrushed, m.steelDark);
      b.light([0, y, 0], 'ceiling');
      return b.build();
    },
  },
  {
    id: 'inspection_light', family: 'prop', footprint: [0, 0],
    generate(p, _rng, m) {
      const b = new PieceBuilder();
      const y = numParam(p, 'y', 2.16);
      const lens = new THREE.MeshStandardMaterial({ color: 0x473e34, emissive: 0xffcf8c, emissiveIntensity: 0 });
      inspectionStrip(b, at(0, y, 0), m.steel, m.steelBrushed, m.steelDark, lens);
      b.light([0, y - 0.06, 0], 'wall', 0, undefined, { embedded: true, emissive: lens });
      return b.build();
    },
  },
];
