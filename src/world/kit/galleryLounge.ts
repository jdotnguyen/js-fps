import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { lathe, plate, slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;

function paint(color: number, roughness = 0.63) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness });
  mat.userData.flat = true;
  return mat;
}

function finishes(m: Materials) {
  function stain(source: THREE.MeshStandardMaterial, color: number, roughness: number) {
    const mat = source.clone();
    mat.color.setHex(color);
    mat.roughness = roughness;
    mat.metalness = 0;
    mat.metalnessMap = null;
    return mat;
  }
  return {
    walnut: stain(m.woodPanel, 0xffc28d, 0.62),
    wool: stain(m.cleanWall, 0xa9a165, 0.93),
    rug: stain(m.carpet, 0xffca96, 0.98),
    brass: new THREE.MeshStandardMaterial({ color: 0xe5aa52, roughness: 0.23, metalness: 0.79 }),
    piping: paint(0x625729, 0.92), binding: paint(0x735138, 0.95), pages: paint(0xf4e4c5),
    navy: paint(0x213544), leather: paint(0x80392a), sage: paint(0x62755a),
  };
}

const cache = new WeakMap<Materials, ReturnType<typeof finishes>>();
function finish(m: Materials) {
  let set = cache.get(m);
  if (!set) cache.set(m, set = finishes(m));
  return set;
}

/** A storm study in a linen mount, repeated on the jacket of the book on the table. */
let print: THREE.MeshStandardMaterial | undefined;
function seascape() {
  if (print) return print;
  if (typeof document === 'undefined') return paint(0x344652);
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 416;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rng = new Rng('north atlantic');
    const sky = ctx.createLinearGradient(0, 0, 0, 204);
    sky.addColorStop(0, '#334052');
    sky.addColorStop(0.68, '#89929c');
    sky.addColorStop(1, '#fff1ce');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 416);
    // Torn banks of cloud, with a break above the horizon.
    for (let i = 0; i < 300; i++) {
      const x = rng.range(0, 640);
      const y = rng.range(-30, 137) + x * 0.05;
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, 48);
      cloud.addColorStop(0, rng.pick(['#20283775', '#e6e5d331', '#21273762']));
      cloud.addColorStop(1, '#52637400');
      ctx.fillStyle = cloud;
      ctx.fillRect(x - 48, y - 48, 96, 96);
    }
    // Each successive swell covers the trough behind it. Break up the crests with spray.
    for (let i = 0; i < 16; i++) {
      const y = 199 + 4 * i + i * i;
      const phase = rng.range(0, 2 * PI);
      const sea = ctx.createLinearGradient(0, y - i * 2, 0, y + i * 3);
      sea.addColorStop(0, '#769099');
      sea.addColorStop(0.46, '#253944');
      sea.addColorStop(1, '#0e1c29');
      ctx.fillStyle = sea;
      ctx.beginPath();
      ctx.moveTo(0, 416);
      const crest = [];
      for (let x = 0; x <= 640; x += 2) {
        const t = x / (6 + i * 2.5) + phase;
        const h = Math.sin(t) + Math.cos(t * 2.1) * 0.6 + Math.sin(t * 5.1) * 0.22;
        const top = y - h * i * 1.8 + rng.range(-1.5, 1.5);
        ctx.lineTo(x, top);
        if (h > 0.25) crest.push({ x, top });
      }
      ctx.lineTo(640, 416);
      ctx.fill();
      ctx.fillStyle = '#fffcf0bc';
      for (const { x, top } of crest) {
        ctx.fillRect(x, top, 3, rng.range(0.5, 3));
        ctx.fillRect(x - rng.range(0, 12), top - rng.range(0, i), 1, 1);
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(map);
  print = new THREE.MeshStandardMaterial({ map, roughness: 0.77 });
  return print;
}

/** Seats share the tube bends and upholstery. Keep the sofa's three original hip marks. */
function seats(pb: PieceBuilder, m: Materials, single: boolean) {
  const { walnut, wool, piping } = finish(m);
  const width = single ? 0.69 : 1.98;
  const pad = single ? 0.565 : 0.53;
  const base = rounded(pad, 0.194, 0.635, 0.075);
  const back = rounded(pad, 0.493, 0.183, 0.075);
  const seam = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    V(-pad / 2, 0, 0.2), V(-pad / 2, 0, -0.225), V(-pad / 2 + 0.024, 0, -0.292),
    V(-pad / 2 + 0.094, 0, -0.318), V(pad / 2 - 0.094, 0, -0.318),
    V(pad / 2 - 0.024, 0, -0.292), V(pad / 2, 0, -0.225), V(pad / 2, 0, 0.2),
  ]), 26, 0.005, 5);
  pb.add(rounded(width - 0.07, 0.076, 0.715, 0.027), walnut, at(0, 0.289, -0.023));
  for (const x of single ? [0] : [-1.6 / 3, 0, 1.6 / 3]) {
    pb.add(base, wool, at(x, 0.413, -0.065));
    pb.add(seam, piping, at(x, 0.443, -0.065));
    pb.add(back, wool, at(x, 0.688, 0.277, 0.196));
    if (!single) pb.spot('sit_sofa', x, 0, -0.04, 0, 0.51);
  }
  for (const sign of [-1, 1]) {
    const x = sign * (width / 2 - 0.039);
    const bend = new THREE.CatmullRomCurve3([
      V(x, 0.014, -0.361), V(x, 0.271, -0.328), V(x, 0.587, -0.315),
      V(x, 0.638, -0.299), V(x, 0.653, -0.25), V(x, 0.653, 0.236),
      V(x, 0.636, 0.292), V(x, 0.578, 0.306), V(x, 0.27, 0.299), V(x, 0.014, 0.356),
    ]);
    pb.add(new THREE.TubeGeometry(bend, 36, 0.019, 8), m.steelBrushed);
    pb.add(rounded(0.074, 0.045, 0.414, 0.018), walnut, at(x, 0.666, -0.01));
    for (const z of [-0.361, 0.356]) pb.add(new THREE.CylinderGeometry(0.023, 0.024, 0.035, 8), m.black, at(x, 0.018, z));
    const post = sign * (width / 2 - 0.241);
    pb.add(cylinderBetween(V(post, 0.282, 0.285), V(post, 0.818, 0.399), 0.017), m.steelBrushed);
  }
  pb.add(rounded(width - 0.25, 0.081, 0.039, 0.016), walnut, at(0, 0.805, 0.393, 0.196));
  pb.solid(-width / 2, 0, -0.395, width / 2, 0.946, 0.426, 'rubber');
}

function table(pb: PieceBuilder, m: Materials) {
  const { walnut, binding, rug, pages, navy } = finish(m);
  pb.add(slab(3.19, 0.012, 2.51), binding, at(-0.56, 0.006, -0.51));
  pb.add(slab(3.14, 0.015, 2.46), rug, at(-0.56, 0.008, -0.51));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 100; i++) {
      pb.add(slab(0.074 + 0.014 * Math.sin(i * 14), 0.009, 0.014), binding, at(-0.56 + s * 1.62, 0.005, -1.738 + i * 0.0247));
    }
    pb.add(lathe([[0.174, 0.015], [0.171, 0.025], [0.04, 0.05], [0.037, 0.34], [0.137, 0.39]], 16), m.steelBrushed, at(s * 0.312, 0, 0));
  }
  pb.add(plate(1.18, 0.58, 0.055, 0.29, 0.009), walnut, at(0, 0.4125, 0, -PI / 2));
  const book = at(-0.172, 0.461, 0.039, 0, -0.2);
  pb.add(slab(0.216, 0.032, 0.278), pages, book);
  for (const s of [-1, 1]) pb.add(slab(0.229, 0.005, 0.286), navy, book.clone().multiply(at(0, s * 0.018, 0)));
  pb.add(slab(0.014, 0.042, 0.286), navy, book.clone().multiply(at(-0.109, 0, 0)));
  pb.add(new THREE.PlaneGeometry(0.196, 0.128), seascape(), book.clone().multiply(at(0, 0.023, -0.04, -PI / 2)));
  pb.solid(-0.6, 0, -0.3, 0.6, 0.44, 0.3, 'metal');
}

function flowers(pb: PieceBuilder, m: Materials, rng: Rng) {
  const { sage, pages } = finish(m);
  const yellow = paint(0xffc356);
  const vase = at(0.747, 0.9, -0.035);
  pb.add(lathe([[0, 0], [0.102, 0], [0.107, 0.034], [0.107, 0.212], [0.066, 0.249],
    [0.063, 0.277], [0.07, 0.286], [0.061, 0.286]], 18), m.glass, vase);
  pb.add(new THREE.CylinderGeometry(0.104, 0.104, 0.137, 18), m.glass, vase.clone().multiply(at(0, 0.07, 0)));
  const blossom = new THREE.IcosahedronGeometry(0.015);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const r = rng.range(0.04, 0.27);
    const neck = V(0.028 * Math.cos(a), 0.263, 0.028 * Math.sin(a));
    const tip = V(r * Math.cos(a), 0.786 - 0.78 * r + rng.range(-0.06, 0.06), 0.64 * r * Math.sin(a));
    pb.add(cylinderBetween(V(-neck.x * 2, 0.015, -neck.z), neck, 0.005, 5), sage, vase);
    pb.add(cylinderBetween(neck, tip, 0.004, 5), sage, vase);
    for (let k = 0; k < 4; k++) {
      const fork = tip.clone().add(V(rng.range(-0.067, 0.067), rng.range(-0.05, 0.064), rng.range(-0.046, 0.046)));
      pb.add(cylinderBetween(neck.clone().lerp(tip, 0.69), fork, 0.002, 4), sage, vase);
      pb.add(blossom, k ? yellow : pages, vase.clone().multiply(at(fork.x, fork.y, fork.z)));
    }
  }
}

function readingLamp(pb: PieceBuilder, m: Materials) {
  const { brass } = finish(m);
  pb.add(lathe([[0.172, 0], [0.172, 0.024], [0.156, 0.033], [0.031, 0.039], [0.024, 0.066], [0, 0.066]]),
    brass, at(-0.136, 0.9, 0));
  const neck = new THREE.CatmullRomCurve3([
    V(-0.136, 0.948, 0), V(-0.136, 1.361, 0), V(-0.146, 1.423, 0),
    V(-0.183, 1.439, 0), V(-0.267, 1.439, 0),
  ]);
  pb.add(new THREE.TubeGeometry(neck, 17, 0.011, 8), brass);
  pb.add(lathe([[0.211, 0], [0.222, 0], [0.221, 0.043], [0.21, 0.084], [0.187, 0.109],
    [0.151, 0.123], [0.09, 0.129], [0, 0.131]], 32), brass, at(-0.443, 1.39, 0));
  // A real slot drives the luminous underside through the disturbance and blackout.
  const diffuser = new THREE.MeshStandardMaterial({ color: 0x25180e, emissive: 0xffcf99 });
  const disc = pb.dynamic(new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.009, 32), diffuser));
  disc.position.set(-0.443, 1.39, 0);
  pb.light([-0.443, 1.38, 0], 'pendant', 0, undefined, { embedded: true, emissive: diffuser, cone: 77, fill: true });
}

function sideboard(pb: PieceBuilder, m: Materials, rng: Rng) {
  const { walnut, brass, pages, leather, navy, sage } = finish(m);
  pb.add(slab(2.36, 0.684, 0.48), walnut, at(0, 0.518, 0.018));
  pb.add(rounded(2.42, 0.051, 0.556, 0.013), walnut, at(0, 0.8745, 0));
  pb.add(slab(2.352, 0.648, 0.022), m.black, at(0, 0.52, -0.224));
  pb.add(slab(2.39, 0.039, 0.534), walnut, at(0, 0.178, 0));
  for (const s of [-1, 1]) {
    for (const z of [-0.2, 0.2]) pb.add(new THREE.CylinderGeometry(0.023, 0.017, 0.169, 10), brass, at(s * 1.1, 0.084, z));
    pb.add(slab(0.027, 0.657, 0.522), walnut, at(s * 1.182, 0.522, 0));
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.583;
    const handle = x + (i % 2 ? -0.239 : 0.239);
    pb.add(rounded(0.577, 0.641, 0.032, 0.006, 1), walnut, at(x, 0.521, -0.249));
    pb.add(rounded(0.029, 0.128, 0.01, 0.004, 1), brass, at(handle, 0.533, -0.269));
    pb.add(slab(0.02, 0.111, 0.004), m.black, at(handle, 0.533, -0.275));
  }
  pb.solid(-1.21, 0, -0.278, 1.21, 0.9, 0.278, 'metal');
  // Linen mount, narrow shadow gap and a solid timber frame against the panelling.
  pb.add(slab(1.496, 1.087, 0.112), walnut, at(0.111, 2.084, 0.286));
  pb.add(slab(1.456, 1.047, 0.012), m.black, at(0.111, 2.084, 0.228));
  pb.add(slab(1.436, 1.027, 0.014), pages, at(0.111, 2.084, 0.22));
  pb.add(new THREE.PlaneGeometry(1.226, 0.797), seascape(), at(0.111, 2.084, 0.208, 0, PI));
  flowers(pb, m, rng);
  readingLamp(pb, m);
  pb.add(lathe([[0.081, 0], [0.12, 0.021], [0.162, 0.066], [0.152, 0.067], [0.117, 0.035], [0, 0.012]]),
    walnut, at(0.298, 0.9, -0.056));
  for (const [i, cover] of [navy, navy, sage, pages, pages, leather].entries()) {
    const x = -1.063 + i * 0.058;
    const h = i < 3 ? 0.317 : 0.293;
    pb.add(slab(0.054, h, 0.211), cover, at(x, 0.9 + h / 2, 0.055));
    pb.add(slab(0.044, 0.003, 0.186), pages, at(x, 0.901 + h, 0.06));
    pb.add(slab(0.036, 0.057, 0.005), brass, at(x, 0.834 + h, -0.053));
    pb.add(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 8), m.black, at(x, 0.943, -0.053, PI / 2));
  }
}

function prop(id: string, build: (pb: PieceBuilder, m: Materials, rng: Rng) => void): PieceDef {
  return {
    id, family: 'prop', footprint: [0, 0],
    generate(_p, rng, m) {
      const pb = new PieceBuilder();
      build(pb, m, rng);
      return pb.build();
    },
  };
}

export const GALLERY_LOUNGE_PROPS: readonly PieceDef[] = [
  prop('gallery_sideboard', sideboard),
  prop('gallery_table', table),
  prop('gallery_armchair', (pb, m) => seats(pb, m, true)),
  prop('gallery_sofa', (pb, m) => seats(pb, m, false)),
];
