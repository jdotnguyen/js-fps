import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import type { Materials } from '../../render/materials.ts';
import { at, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import { morningSurface } from './commonsDaylight.ts';
import { PieceBuilder, boolParam, numParam, type PieceOutput, type PieceParams } from './types.ts';

// Ep01 station overhaul D4. A metre of polished aggregate. Irregular chips and fine
// sand share a mip chain so the floor resolves to warm buff at grazing angles.
function terrazzo(): THREE.DataTexture {
  const rng = new Rng('commons-floor');
  const n = 512;
  const pixels = new Uint8Array(n * n * 4);
  const set = (i: number, v: number) => {
    pixels[i] = v;
    pixels[i + 1] = v * 0.91;
    pixels[i + 2] = v * 0.78;
    pixels[i + 3] = 255;
  };
  for (let i = 0; i < pixels.length; i += 4) set(i, rng.range(166, 195));
  for (let k = 0; k < 5800; k++) {
    const u = rng.int(0, n - 1);
    const v = rng.int(0, n - 1);
    const tone = rng.pick([60, 94, 132, 152, 208, 223, 239]);
    const radius = rng.range(0.6, 2.7);
    const lean = rng.range(-0.65, 0.65);
    for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) {
      if ((x + y * lean) ** 2 + 2 * y * y < radius * radius) {
        set(4 * (((v + y + n) % n) * n + (u + x + n) % n), tone);
      }
    }
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return trackAnisotropy(map);
}

function finishes(m: Materials) {
  const enamel = (name: string, color: number, roughness: number) => {
    const mat = m.cleanWall.clone();
    mat.name = 'commons-' + name;
    mat.color.setHex(color);
    mat.roughness = roughness;
    mat.metalness = 0.08;
    mat.metalnessMap = null;
    return mat;
  };
  const deck = new THREE.MeshStandardMaterial({
    name: 'commons-terrazzo', map: terrazzo(), roughness: 0.53, roughnessMap: m.rubber.roughnessMap,
    normalMap: m.concreteFloor.normalMap, normalScale: new THREE.Vector2(0.09, 0.09),
  });
  const felt = m.carpet.clone();
  felt.name = 'commons-felt';
  felt.emissive.setHex(0x483629);
  felt.color.setHex(0xe1bf96);
  const amber = enamel('amber', 0xd88925, 0.34);
  amber.emissive.setHex(0x512407);
  const glow = new THREE.MeshStandardMaterial({ name: 'commons-opal', color: 0x51402a, emissive: 0xffbc67, emissiveIntensity: 1.35 });
  return {
    cream: enamel('enamel', 0xd9c7aa, 0.74), ceiling: enamel('ceiling', 0xb6a38c, 0.92),
    green: enamel('green', 0x385746, 0.58), felt, amber, glow, deck: morningSurface(deck),
  };
}

const paints = new WeakMap<Materials, ReturnType<typeof finishes>>();
export function commonsFinish(m: Materials) {
  let set = paints.get(m);
  if (!set) paints.set(m, set = finishes(m));
  return set;
}

export function commonsFloor(m: Materials, cafe = false): PieceOutput {
  const pb = new PieceBuilder();
  const deck = commonsFinish(m).deck;
  pb.add(slab(4, 0.1, 4), cafe ? morningSurface(deck, true) : deck, at(0, -0.05, 0));
  pb.solid(-2, -0.2, -2, 2, 0, 2, 'metal');
  pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
  pb.nav(0, 0, 0);
  return pb.build();
}

/** A room-side skin on portals. The shared frame keeps both its jamb controls and its clear bore. */
export function commonsWall(m: Materials, h: number, portal: boolean): PieceOutput {
  const pb = new PieceBuilder();
  const { cream, green } = commonsFinish(m);
  const screw = new THREE.CylinderGeometry(0.016, 0.018, 0.008, 6);
  if (!portal) {
    pb.add(slab(4, h + 0.1, 0.22), m.steelDark, at(0, h / 2, -1.89));
    pb.solid(-2, 0, -2, 2, h, -1.75);
    pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
  } else {
    pb.add(slab(2.64, h - 2.76, 0.018), cream, at(0, (h + 2.76) / 2, -1.744));
    const arch = new THREE.Shape();
    arch.moveTo(-1.42, 0);
    arch.lineTo(-1.42, 2.44);
    arch.quadraticCurveTo(-1.42, 2.88, -0.98, 2.88);
    arch.lineTo(0.98, 2.88);
    arch.quadraticCurveTo(1.42, 2.88, 1.42, 2.44);
    arch.lineTo(1.42, 0);
    arch.lineTo(1.28, 0);
    arch.lineTo(1.28, 2.44);
    arch.quadraticCurveTo(1.28, 2.74, 0.98, 2.74);
    arch.lineTo(-0.98, 2.74);
    arch.quadraticCurveTo(-1.28, 2.74, -1.28, 2.44);
    arch.lineTo(-1.28, 0);
    arch.closePath();
    pb.add(new THREE.ExtrudeGeometry(arch, { depth: 0.084, bevelSize: 0.009, bevelThickness: 0.008, bevelSegments: 1 }), green, at(0, 0, -1.744));
  }
  for (const s of [-1, 1]) {
    const x = s * (portal ? 1.66 : 1);
    const w = portal ? 0.677 : 1.992;
    const face = portal ? -1.735 : -1.75;
    for (const [lo, hi] of [[0, 2.396], [2.404, h]] as const) {
      pb.add(rounded(w, hi - lo, 0.036, 0.009, 1), cream, at(x, (hi + lo) / 2, face - 0.018));
    }
    pb.add(slab(w, 0.55, 0.02), green, at(x, 0.28, face + 0.009));
    pb.add(slab(w, 0.11, 0.028), m.steelDark, at(x, 0.055, face + 0.012));
    pb.add(slab(w, 0.018, 0.027), m.steelBrushed, at(x, 0.556, face + 0.012));
    for (const edge of [-1, 1]) for (const y of [0.617, 1.48, 2.34, 2.46, h - 0.11]) {
      pb.add(screw, m.steelDark, at(x + edge * (w / 2 - 0.056), y, face + 0.004, Math.PI / 2));
    }
    if (portal) for (const y of [0.15, 0.7, 1.25, 1.8, 2.35]) {
      pb.add(screw, m.steelBrushed, at(s * 1.35, y, -1.648, Math.PI / 2));
    }
  }
  pb.add(slab(4, 0.085, 0.074), m.woodPanel, at(0, h - 0.043, -1.715));
  return pb.build();
}

/** Finish the display bays over the existing window frame, with a removable head panel. */
export function commonsScreenTrim(pb: PieceBuilder, m: Materials, h: number): void {
  const { cream, green, felt } = commonsFinish(m);
  const bolt = new THREE.CylinderGeometry(0.015, 0.015, 0.009, 6);
  for (const s of [-1, 1]) {
    pb.add(slab(1.993, h - 2.41, 0.044), cream, at(s, (h + 2.41) / 2, -1.727));
    pb.add(slab(1.993, 0.37, 0.04), cream, at(s, 0.715, -1.664));
    pb.add(slab(1.993, 0.55, 0.04), green, at(s, 0.28, -1.664));
    pb.add(slab(1.993, 0.11, 0.018), m.steelDark, at(s, 0.055, -1.637));
    for (const u of [-0.91, 0, 0.91]) {
      pb.add(bolt, m.steelDark, at(s + u, 2.6, -1.704, Math.PI / 2));
      pb.add(bolt, m.steelDark, at(s + u, 0.68, -1.643, Math.PI / 2));
    }
    pb.add(rounded(0.095, 1.535, 0.04, 0.017, 1), m.steelBrushed, at(1.93 * s, 1.65, -1.602));
    for (const y of [1.04, 1.65, 2.26]) pb.add(bolt, m.steelDark, at(1.93 * s, y, -1.58, Math.PI / 2));
  }
  const panelY = Math.min(h - 0.26, 2.99);
  pb.add(rounded(3.86, 0.48, 0.072, 0.03, 1), m.woodPanel, at(0, panelY, -1.675));
  pb.add(slab(3.8, 0.43, 0.022), felt, at(0, panelY, -1.632));
  pb.add(rounded(0.097, 1.54, 0.041, 0.016, 1), m.steelBrushed, at(0, 1.65, -1.601));
  pb.add(rounded(3.99, 0.07, 0.215, 0.02, 1), m.woodPanel, at(0, 0.934, -1.598));
}

export function commonsCeiling(p: PieceParams, m: Materials, h: number): PieceOutput {
  const pb = new PieceBuilder();
  const { ceiling, felt } = commonsFinish(m);
  pb.add(slab(4, 0.1, 4), m.steelDark, at(0, h + 0.07, 0));
  for (const x of [-1, 1]) for (const z of [-1.5, -0.5, 0.5, 1.5]) {
    pb.add(slab(1.991, 0.03, 0.991), ceiling, at(x, h + 0.015, z));
  }
  pb.solid(-2, h, -2, 2, h + 0.12, 2);
  if (boolParam(p, 'fixture', true)) {
    const x = numParam(p, 'x', 0);
    const z = numParam(p, 'z', 0);
    pb.add(rounded(1.39, 0.065, 0.45, 0.016, 1), m.steelBrushed, at(x, h - 0.03, z));
    pb.add(slab(1.29, 0.025, 0.34), m.steelDark, at(x, h - 0.067, z));
    pb.light([x, h - 0.083, z], 'ceiling', 0);
  }
  // Suspended felt blades in oak frames. Keep the entrance, signs and serving line clear.
  if (!boolParam(p, 'quiet', false)) for (const z of [-1.52, 1.52]) {
    pb.add(rounded(2.78, 0.505, 0.086, 0.018, 1), m.woodPanel, at(0, h - 0.54, z));
    pb.add(slab(2.74, 0.465, 0.098), felt, at(0, h - 0.54, z));
    for (const x of [-1.04, 1.04]) {
      pb.add(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 6), m.steelDark, at(x, h - 0.15, z));
      pb.add(new THREE.CylinderGeometry(0.047, 0.038, 0.034, 10), m.steelDark, at(x, h - 0.017, z));
    }
  }
  return pb.build();
}

/** Pressed enamel bell, rolled lip, lit reflector and separate spun cap. */
export function amberPendant(pb: PieceBuilder, m: Materials, x: number, y: number, ceiling: number): void {
  const { amber, glow } = commonsFinish(m);
  const wire = ceiling - y - 0.352;
  pb.add(new THREE.CylinderGeometry(0.082, 0.064, 0.046, 14), m.steelDark, at(x, ceiling - 0.023, 0));
  pb.add(new THREE.CylinderGeometry(0.007, 0.007, wire, 6), m.cable, at(x, ceiling - wire / 2, 0));
  pb.add(lathe([[0.06, 0.24], [0.052, 0.34], [0.036, 0.36], [0, 0.36]], 16), m.steelDark, at(x, y, 0));
  pb.add(lathe([[0.255, 0], [0.271, 0.004], [0.271, 0.014], [0.26, 0.018], [0.246, 0.09], [0.214, 0.15],
    [0.162, 0.19], [0.093, 0.215], [0.076, 0.23], [0.075, 0.26], [0.048, 0.265]], 28), amber, at(x, y, 0));
  pb.add(lathe([[0, 0.165], [0.13, 0.154], [0.205, 0.102], [0.252, 0]], 24), glow, at(x, y, 0));
  pb.add(new THREE.SphereGeometry(0.079, 12, 8), glow, at(x, y + 0.068, 0));
}
