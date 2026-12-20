import * as THREE from 'three';
import { veneer } from './coffeeTable.ts';
import { decal } from './deskPrint.ts';
import { at, rounded } from './geom.ts';
import { plate, slab } from './shapes.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { patina } from './wornFinish.ts';

const PI = Math.PI;
const finish = (color: number, roughness: number, metalness = 0) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.userData.flat = true;
  return m;
};
const edge = finish(0x4a281e, 0.52);
const bronze = finish(0xe0b46d, 0.4, 0.64);
const steel = finish(0xa3b0a9, 0.38, 0.61);
const olive = finish(0x7e816e, 0.57, 0.17);
const dark = finish(0x231e19, 0.72);
const leather = finish(0x28443f, 0.81);
const piping = finish(0xc39a64, 0.59);

export const deskHeight = 0.775;

/** The chair and monitor share the origin. A shorter left return clears the office wall. */
export function serviceDesk(b: PieceBuilder, reception: boolean) {
  const left = reception ? -0.70 : -0.90, right = reception ? 1.1 : 0.9;
  const centre = (left + right) / 2, w = right - left;
  const face = reception ? veneer('worn') : patina(olive, 'vinyl');
  const frame = reception ? edge : olive;
  const trim = patina(reception ? bronze : steel, 'trim');
  b.solid(left, 0, -0.4, right, 0.78, 0.4, 'metal');
  const top = plate(w - 0.014, 0.786, 0.034, 0.035, 0.007);
  const uv = top.getAttribute('uv'), p = top.getAttribute('position');
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / w, 0.5 + p.getY(i) / 0.8);
  b.add(top, face, at(centre, deskHeight - 0.017, 0, -PI / 2));
  b.add(plate(w - 0.006, 0.794, 0.008, 0.039, 0.003), trim, at(centre, 0.738, 0, -PI / 2));
  b.add(plate(w - 0.028, 0.772, 0.023, 0.026, 0.006), frame, at(centre, 0.724, 0, -PI / 2));
  b.add(rounded(w - 0.13, 0.094, 0.664, 0.012, 1), frame, at(centre, 0.67, 0));
  // Panelled visitor side and recessed flutes on the outer stiles.
  b.add(rounded(w - 0.12, 0.528, 0.038, 0.009, 1), face, at(centre, 0.436, 0.35));
  for (const y of [0.198, 0.651]) {
    b.add(slab(w - 0.146, 0.009, 0.006), trim, at(centre, y, 0.37));
  }
  for (const s of [-1, 1]) {
    const x = centre + s * (w / 2 - 0.225);
    const width = reception && s < 0 ? 0.31 : 0.39;
    b.add(rounded(width, 0.603, 0.688, 0.014), frame, at(x, 0.412, 0));
    b.add(slab(width - 0.02, 0.57, 0.022), dark, at(x, 0.411, -0.344));
    b.add(rounded(width - 0.02, 0.026, 0.677, 0.007, 1), trim, at(x, 0.12, 0));
    for (let k = 0; k < 7; k++) {
      b.add(rounded(0.013, 0.467, 0.026, 0.006, 1), frame, at(x + (k - 3) * 0.035, 0.425, 0.375));
    }
    for (const z of [-0.289, 0.289]) for (const dx of [-1, 1]) {
      const leg = x + dx * (width / 2 - 0.05);
      b.add(new THREE.CylinderGeometry(0.027, 0.019, 0.113, 12), trim, at(leg, 0.063, z));
      b.add(new THREE.CylinderGeometry(0.021, 0.024, 0.014, 12), dark, at(leg, 0.007, z));
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.598 - i * 0.187;
      b.add(rounded(width - 0.026, 0.179, 0.026, 0.008, 1), face, at(x, y, -0.365));
      b.add(rounded(0.146, 0.044, 0.006, 0.003, 1), trim, at(x, y + 0.019, -0.38));
      decal(b, 'labels', 0.105, 0.032, at(x, y + 0.019, -0.384, 0, PI), 2 * i + (s < 0 ? 1 : 0), 2, 3);
      for (const dx of [-0.064, 0.064]) {
        b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8), dark, at(x + dx, y + 0.019, -0.383, PI / 2));
        b.add(new THREE.CylinderGeometry(0.009, 0.012, 0.024, 10), trim, at(x + dx, y - 0.027, -0.39, PI / 2));
      }
      b.add(rounded(0.159, 0.014, 0.014, 0.006, 1), trim, at(x, y - 0.027, -0.401));
      if (!i) {
        b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.006, 16), trim, at(x + 0.109, y + 0.052, -0.38, PI / 2));
        b.add(slab(0.003, 0.012, 0.002), dark, at(x + 0.109, y + 0.052, -0.384));
      }
    }
  }
  if (reception) {
    // A thin, bound blotter sits under the keyboard and call book.
    for (const [i, material] of [leather, piping, leather].entries()) {
      b.add(plate(0.943 - i * 0.014, 0.359 - i * 0.014, 0.0015, 0.019, 0.0002), material,
        at(0.212, deskHeight + 0.0007 + 0.00145 * i, -0.194, -PI / 2));
    }
  }
}

export function receptionPlate(b: PieceBuilder, x: number, y: number, z: number) {
  const trim = patina(bronze, 'trim');
  b.add(rounded(0.417, 0.013, 0.061, 0.006, 1), edge, at(x, y + 0.0065, z));
  b.add(rounded(0.406, 0.076, 0.022, 0.006), trim, at(x, y + 0.048, z, -0.1));
  decal(b, 'sign', 0.376, 0.061, at(x, y + 0.049, z + 0.012, -0.1));
}

export const receptionDesk: PieceDef = {
  id: 'reception_desk', family: 'prop', footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    serviceDesk(b, p.exec !== false);
    if (p.sign !== false) receptionPlate(b, 0, deskHeight, 0.359);
    return b.build();
  },
};
