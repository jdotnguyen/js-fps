import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { fixtureMaterial, type Materials } from '../../../../render/materials.ts';
import { at, boxUv, rounded } from '../../geom.ts';
import { resolvePalette } from '../../palettes.ts';
import { fittings, piece } from '../../researchBay.ts';
import { boolParam, numParam, PieceBuilder, type PieceDef } from '../../types.ts';
import { bronze, enamel, half, print } from './fittings.ts';

// A four metre run of stippled primer, scored by tools and chipped in small
// clusters. Substrate normal maps provide the finer grain. The kit's merger
// projects this continuously over every panel in a wall or cabinet bank.
let scuffs: THREE.Texture | undefined;
function primer() {
  if (scuffs) return scuffs;
  if (typeof document === 'undefined' || typeof ImageData === 'undefined') return null;
  const rng = new Rng('R16 oven enamel');
  const canvas = document.createElement('canvas');
  const w = canvas.width = 2048, h = canvas.height = 1024;
  const g = canvas.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#b7b4aa';
  g.fillRect(0, 0, w, h);
  for (const pitch of [97, 37, 9, 3]) {
    const tile = document.createElement('canvas');
    tile.width = Math.ceil(w / pitch);
    tile.height = Math.ceil(h / pitch);
    const t = tile.getContext('2d')!;
    const buffer = t.createImageData(tile.width, tile.height);
    for (let i = 0; i < buffer.data.length; i += 4) {
      const v = rng.range(41, 254);
      buffer.data[i] = buffer.data[i + 1] = buffer.data[i + 2] = v;
      buffer.data[i + 3] = 255;
    }
    t.putImageData(buffer, 0, 0);
    g.globalAlpha = 0.107;
    g.drawImage(tile, 0, 0, w, h);
  }
  for (let j = 0; j < 450; j++) {
    const x = rng.next() * w, y = rng.next() * h;
    const extent = rng.range(2, 25), slope = rng.range(-0.9, 0.9);
    g.fillStyle = j % 4 ? '#563c28' : '#f7eccb';
    g.globalAlpha = rng.range(0.14, 0.57);
    for (let i = 0; i < 9; i++) {
      const u = rng.range(-extent, extent);
      g.fillRect(x + u, y + slope * u + rng.range(-3, 3), rng.range(1, 4), rng.range(0.4, 2));
    }
  }
  scuffs = new THREE.CanvasTexture(canvas);
  scuffs.colorSpace = THREE.SRGBColorSpace;
  scuffs.wrapS = scuffs.wrapT = THREE.RepeatWrapping;
  scuffs.repeat.set(0.25, 0.5);
  scuffs.anisotropy = 4;
  return scuffs;
}

// Cache the coating per substrate. Only the hardware and cast covers take
// this finish, leaving concrete, printed labels and bare metal distinct.
const finishes = new WeakMap<THREE.MeshStandardMaterial, Map<number, THREE.MeshStandardMaterial>>();
export function paint(base: THREE.MeshStandardMaterial, color: number) {
  let colors = finishes.get(base);
  if (!colors) finishes.set(base, colors = new Map());
  let skin = colors.get(color);
  if (!skin) {
    skin = base.clone();
    skin.color.setHex(color);
    skin.metalness = Math.min(0.41, skin.metalness);
    if (base.name === 'servicePaint') {
      skin.map = primer();
      skin.metalnessMap = skin.roughnessMap = skin.aoMap = null;
      skin.roughness = 0.57;
      skin.metalness = 0.227;
      skin.normalScale.multiplyScalar(0.41);
    }
    colors.set(color, skin);
  }
  return skin;
}

export function label(pb: PieceBuilder, text: string, width: number, height: number, x: number, y: number, z: number,
  background = '#393b32', color = '#efd6a8', tilt = 0) {
  const mat = print(width, height, (g, w, h) => {
    g.fillStyle = background;
    g.fillRect(0, 0, w, h);
    g.fillStyle = g.strokeStyle = color;
    g.lineWidth = 1.5;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.font = 'bold ' + h * 0.61 + 'px Arial';
    g.textAlign = 'center';
    g.fillText(text, w / 2, h * 0.72, w * 0.86);
  });
  pb.add(new THREE.PlaneGeometry(width, height), mat, at(x, y, z, 0, Math.PI, tilt));
}

// Rolled plate - the knee is an actual curved cut through the material.
// The first and last 2.02 m of the bore remain free for the sliding leaves.
export function arch(pb: PieceBuilder, m: Materials, r: number, h: number, z: number, depth: number, lip: number) {
  function channel(inner: number, top: number, t: number, d: number, face: number, mat: THREE.Material) {
    const path = new THREE.Shape();
    const a = Math.min(inner * 0.25, 0.26);
    const u = inner - a, v = top - a;
    path.moveTo(-inner, 0);
    path.lineTo(-inner, v);
    path.absarc(-u, v, a, Math.PI, half, true);
    path.lineTo(u, top);
    path.absarc(u, v, a, half, 0, true);
    path.lineTo(inner, 0);
    path.lineTo(inner + t, 0);
    path.lineTo(inner + t, v);
    path.absarc(u, v, a + t, 0, half, false);
    path.lineTo(-u, top + t);
    path.absarc(-u, v, a + t, half, Math.PI, false);
    path.lineTo(-inner - t, 0);
    path.closePath();
    pb.add(new THREE.ExtrudeGeometry(path, { depth: d, bevelEnabled: false, curveSegments: 5 }), mat, at(0, 0, face));
  }
  channel(r, h, lip, depth, z, m.steelScratched);
  channel(r + 0.008, h + 0.008, 0.027, 0.039, z - 0.033, m.steelBrushed);
  channel(r + lip - 0.018, h + lip - 0.018, 0.026, 0.027, z - 0.019, m.steelDark);
  const { bolt } = fittings(pb, m);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) bolt((r + lip / 2) * s, 0.105 + i * (h - 0.412) / 7, z - 0.009);
    bolt((r - 0.027) * s, h - 0.009, z - 0.009);
    for (let i = 0; i < 3; i++) bolt(s * (i + 0.5) * (r - 0.19) / 3, h + lip / 2, z - 0.009);
  }
}

const lining: PieceDef = {
  id: 'wall_rail_hull', family: 'structure', footprint: [1, 1],
  generate(p, rng, m) {
    const pb = new PieceBuilder();
    const { box, bolt, rod } = fittings(pb, m);
    const h = numParam(p, 'height', 3.6);
    const seam = 0;
    const lower = paint(m.servicePaint, 0xa0b19a);
    const upper = paint(m.concretePainted, 0xdecfba);
    box(m.steelDark, 4, h + 0.05, 0.14, 0, h / 2, -1.928);
    for (const [start, end] of [[-2, seam], [seam, 2]] as const) {
      const x = (start + end) / 2;
      box(lower, end - start - 0.006, 1.207, 0.108, x, 0.6035, -1.804);
      box(upper, end - start - 0.006, h - 1.213, 0.108, x, (h + 1.213) / 2, -1.804);
      for (const y of [0.133, 1.153, 1.269, 2.87]) {
        for (const u of [start + 0.049, end - 0.049]) bolt(u, y, -1.741);
      }
    }
    box(m.steelDark, 4, 0.098, 0.043, 0, 0.049, -1.736);
    box(m.steelBrushed, 4, 0.015, 0.059, 0, 0.107, -1.736);
    box(m.steel, 4, 0.026, 0.029, 0, 1.209, -1.742);
    // Cove at the hull crown with a recessed pipe chase between the stringers.
    box(m.steelDark, 4, 0.49, 0.121, 0, 3.204, -1.695);
    for (const y of [2.959, 3.45]) box(m.steelScratched, 4, 0.047, 0.241, 0, y, -1.635);
    for (const y of [3.055, 3.17]) rod(-2, y, -1.58, 2, y, -1.58, y > 3.1 ? 0.052 : 0.028, y > 3.1 ? m.steelBrushed : bronze);
    for (const x of [rng.range(-0.76, 0.76), -1.76, 1.76]) box(m.steelDark, 0.046, 0.42, 0.051, x, 3.2, -1.497);
    pb.solid(-2, 0, -2, 2, h, -1.75);
    pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
    return pb.build();
  },
};

const decks = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
const tractionDecks = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
const deck: PieceDef = {
  id: 'floor_rail_resin', family: 'structure', footprint: [1, 1],
  generate(p, rng, m) {
    const pb = new PieceBuilder();
    const { floor, floorSurface } = resolvePalette(p, m);
    // A grit finish at the station breaks up the grazing reflection of the
    // tall platform floodlight. The keeper and comms retain polished floors.
    const station = p['area'] === 'transit';
    const cache = station ? tractionDecks : decks;
    let sealed = cache.get(floor);
    if (!sealed) {
      sealed = floor.clone();
      if (station) {
        sealed.roughnessMap = null;
        sealed.roughness = 0.72;
      } else sealed.roughness *= 0.684;
      sealed.normalScale.multiplyScalar(0.97);
      sealed.color.multiply(new THREE.Color(0xffedda)).multiplyScalar(1.63);
      cache.set(floor, sealed);
    }
    pb.add(boxUv(4, 0.18, 4), m.steelDark, at(0, -0.11, 0));
    // Offset joints in long strips of poured resin over steel.
    const q = rng.range(-0.85, 0.85);
    for (const [a, b] of [[-2, q], [q, 2]] as const) {
      pb.add(boxUv(3.996, 0.028, b - a - 0.006), sealed, at(0, -0.014, (a + b) / 2));
    }
    pb.solid(-2, -0.2, -2, 2, 0, 2, floorSurface);
    pb.colliders[0]!.friction = 0.45;
    pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    pb.nav(0, 0, 0);
    return pb.build();
  },
};

const portal = piece('rail_cast_portal', (pb, m, p) => {
  const { box, rod } = fittings(pb, m);
  const h = numParam(p, 'head', 2.39);
  arch(pb, m, 1.018, h, -0.138, 0.153, 0.138);
  for (const s of [-1, 1]) {
    const x = 1.53 * s;
    for (const dx of [0, 0.102]) {
      rod(x + dx, 0, -0.078, x + dx, 3.23, -0.078, 0.034, dx ? bronze : m.steel);
      for (const y of [0.3, 1.239, 2.388, 2.915]) rod(x + dx, y, -0.078, x + dx, y + 0.046, -0.078, 0.046, m.steelBrushed);
    }
    box(m.steelScratched, 0.204, 0.594, 0.175, x + 0.05, 0.297, -0.081);
  }
  box(m.steelDark, 2.36, 0.05, 0.183, 0, h + 0.155, -0.069);
});

// Enclosed tungsten bulb behind a rolled wire guard.
const cage = piece('rail_cage', (pb, m, p) => {
  const { rod } = fittings(pb, m);
  const color = boolParam(p, 'red', false) ? 0xe21b07 : 0xffb462;
  const bulb = fixtureMaterial(color, 1.07);
  const glass = pb.dynamic(new THREE.Mesh(new THREE.CapsuleGeometry(0.077, 0.09, 4, 14), bulb));
  glass.position.set(0, 0, -0.16);
  rod(0, 0.134, 0, 0, 0.134, -0.16, 0.034, m.steelDark);
  rod(0, 0.096, -0.16, 0, 0.15, -0.16, 0.111, bronze);
  for (const y of [-0.084, 0.014, 0.086]) pb.add(new THREE.TorusGeometry(0.099, 0.007, 5, 16), m.steelDark, at(0, y, -0.16, half));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const x = Math.cos(a) * 0.094, z = Math.sin(a) * 0.094 - 0.16;
    rod(x, 0.099, z, x, -0.085, z, 0.006, m.steelDark);
    rod(x, -0.085, z, 0, -0.143, -0.16, 0.006, m.steelDark);
  }
  pb.light([0, -0.04, -0.346], 'wall', 0, undefined, { embedded: true, emissive: bulb });
});

const tubes = piece('rail_tubes', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const glow = fixtureMaterial(0xffedda, 1.35);
  pb.add(rounded(0.433, 0.107, 1.375, 0.033, 1), paint(m.servicePaint, 0xacb09c), at(0, 0.072, 0));
  box(enamel(0xb9ab95), 0.389, 0.02, 1.326, 0, 0.01, 0);
  for (const z of [-0.606, 0.606]) {
    rod(0, 0.09, z, 0, 0.59, z, 0.017);
    box(m.steelScratched, 0.385, 0.084, 0.069, 0, -0.017, z);
  }
  for (const dx of [-0.108, 0, 0.108]) {
    const lamp = pb.dynamic(new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 1.166, 12), glow));
    lamp.rotation.x = half;
    lamp.position.set(dx, -0.027, 0);
  }
  pb.light([0, -0.082, 0], 'ceiling', 0, undefined, { embedded: true, emissive: glow });
});

export const castings = [lining, deck, portal, cage, tubes];
