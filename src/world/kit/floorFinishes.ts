import * as THREE from 'three';
import { at } from './geom.ts';
import { slab } from './shapes.ts';
import { finish, gasket, nickel, SurfaceProfile } from './surfaceProfile.ts';
import type { PieceBuilder } from './types.ts';

const up = at(0, 0, 0, -Math.PI / 2);
const grout = finish(0x393735, 0.95);
const binding = finish(0x68777a, 0.95);

/** Half-metre joints register with the worn finish at every four-metre cell boundary. */
export function insetTiles(pb: PieceBuilder, coat: THREE.Material): void {
  const tiles = new SurfaceProfile();
  pb.add(slab(4, 0.076, 4), grout, at(0, -0.042, 0));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    tiles.panel(i * 0.5 - 1.75, j * 0.5 - 1.75, 0.496, 0.496, -0.004, [[0.004, 0, coat]], coat);
  }
  tiles.build(pb, up);
}

/** Service deck. The field is flush with the sill, the removable perimeter sits
 * slightly below it so even the socket heads clear the walking plane. */
export function deckPlates(pb: PieceBuilder, field: THREE.Material): void {
  const deck = new SurfaceProfile();
  pb.add(slab(4, 0.062, 4), gasket, at(0, -0.049, 0));
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    deck.panel(x, y, 1.988, 1.988, -0.018, [
      [0.008, -0.005, field], [0.092, -0.005, field], [0.096, -0.01, gasket],
      [0.101, -0.01, gasket], [0.112, 0, field],
    ], field);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) deck.fastener(x + 0.944 * sx, y + 0.944 * sy, -0.004, 0.023);
  }
  deck.build(pb, up);
}

export function grateFrame(pb: PieceBuilder, metal: THREE.Material): void {
  const frame = new SurfaceProfile();
  for (const s of [-1, 1]) {
    for (const vertical of [false, true]) {
      const [x, y, w, h]: [number, number, number, number] = vertical ? [1.94 * s, 0, 0.12, 3.76] : [0, 1.94 * s, 4, 0.12];
      frame.panel(x, y, w, h, -0.06, [
        [0, -0.009, gasket], [0.01, -0.009, gasket], [0.018, 0, metal],
        [0.025, 0, nickel], [0.031, -0.005, metal],
      ], metal);
      for (const a of [-1.79, -0.94, 0, 0.94, 1.79]) frame.fastener(vertical ? x : a, vertical ? a : y, -0.004, 0.019);
    }
  }
  frame.build(pb, up);
}

/** Recess the field so the bound seam can be inset flush on all four sides,
 * including along a bare strip. Keep each long border a separate continuous piece. */
export function fittedCarpet(pb: PieceBuilder, x: number, z: number, w: number, d: number, wool: THREE.Material, border: THREE.Material): void {
  pb.add(slab(w - 0.24, 0.08, d - 0.24), wool, at(x, -0.04, z));
  for (const s of [-1, 1]) {
    pb.add(slab(w, 0.077, 0.12), border, at(x, -0.0415, z + s * (d / 2 - 0.06)));
    pb.add(slab(0.12, 0.077, d - 0.24), border, at(x + s * (w / 2 - 0.06), -0.0415, z));
  }
  const welt = new SurfaceProfile();
  welt.panel(0, 0, w, d, -0.003, [
    [0.004, 0, border], [0.06, 0, border], [0.065, 0, binding], [0.082, 0, border],
    [0.095, 0, binding], [0.116, 0, border], [0.12, -0.003, border],
  ]);
  welt.build(pb, at(x, 0, z, -Math.PI / 2));
}

const woven = new WeakMap<THREE.Material, Map<THREE.Material, THREE.MeshStandardMaterial>>();
function weave(wool: THREE.MeshStandardMaterial, dye: THREE.MeshStandardMaterial) {
  let dyes = woven.get(wool);
  if (!dyes) woven.set(wool, dyes = new Map());
  let mat = dyes.get(dye);
  if (!mat) {
    mat = wool.clone();
    // The fitted carpet's albedo is already dyed navy. Carry only its pile
    // normal, occlusion and roughness into the separately dyed rug.
    mat.map = null;
    mat.color.copy(dye.color);
    dyes.set(dye, mat);
  }
  return mat;
}

/** Stepped woven keyline and a turned edge. The crown stays at the rug's acoustic surface. */
export function boundRug(pb: PieceBuilder, w: number, d: number, wool: THREE.MeshStandardMaterial, dye: THREE.MeshStandardMaterial, border: THREE.Material, thread: THREE.Material): void {
  const rug = new SurfaceProfile();
  const scale = Math.min(1, Math.min(w, d) / 0.65);
  const face = weave(wool, dye);
  rug.panel(0, 0, w, d, 0, [
    [0.008 * scale, 0.008, border], [0.018 * scale, 0.011, border], [0.025 * scale, 0.011, thread],
    [0.048 * scale, 0.012, border], [0.056 * scale, 0.012, thread], [0.125 * scale, 0.012, face],
    [0.133 * scale, 0.012, thread], [0.146 * scale, 0.012, border], [0.163 * scale, 0.012, thread],
    [0.173 * scale, 0.014, face],
  ], face);
  rug.build(pb, up);
}
