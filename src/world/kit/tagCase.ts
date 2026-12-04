import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef, type PieceParams } from './types.ts';

/**
 * The sealed TAG case Josh carried down (level-kit "The TAG case prop", openspec ep02-jay-pass D10): a small hard case,
 * origin on the surface it stands on, its front (latches, seal) toward -Z like every kit prop. Nothing in it says what
 * it held (writing rule 5): the foam's cut-out is a plain cylinder.
 *
 * Params: `open` (lid hinged back about 105°, default false), `empty` (nothing in the cut-out, default true when open),
 * `seal` (`intact`, default: a red tamper strip across the front latch; `cut`: its two ends hanging apart). No prompt;
 * the closed shell collides.
 */

const cache = new Map<string, THREE.MeshStandardMaterial>();
const paint = (key: string, color: number, roughness: number, metalness = 0, emissive = 0): THREE.MeshStandardMaterial => {
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...(emissive ? { emissive, emissiveIntensity: 0.25 } : {}) });
    m.name = `case-${key}`;
    m.userData['flat'] = true;
    cache.set(key, m);
  }
  return m;
};

const SHELL = (): THREE.MeshStandardMaterial => paint('shell', 0x2b3036, 0.55, 0.25);
const RIM = (): THREE.MeshStandardMaterial => paint('rim', 0x9aa3ab, 0.35, 0.8);
const FOAM = (): THREE.MeshStandardMaterial => paint('foam', 0x3a3d40, 0.98);
const HOLE = (): THREE.MeshStandardMaterial => paint('hole', 0x0d0e0f, 1);
const PLATE = (): THREE.MeshStandardMaterial => paint('plate', 0xe9edf0, 0.6);
const MARK = (): THREE.MeshStandardMaterial => paint('mark', 0x1b2a3a, 0.7);
const SEAL = (): THREE.MeshStandardMaterial => paint('seal', 0xc8241c, 0.5, 0, 0x5a0d0a);
const VIAL = (): THREE.MeshStandardMaterial => paint('vial', 0x9fd8e8, 0.15, 0.1, 0x1a4450);

/** Outer size, metres. */
export const CASE_W = 0.46;
export const CASE_H = 0.13;
export const CASE_D = 0.34;

function tagCasePiece(p: PieceParams): PieceBuilder {
  const pb = new PieceBuilder();
  const open = boolParam(p, 'open', false);
  const empty = boolParam(p, 'empty', open);
  const cut = strParam(p, 'seal', 'intact') === 'cut';
  const baseH = CASE_H * 0.62;
  const lidH = CASE_H - baseH;

  // The base: shell, a steel rim at the seam, two latches on the front.
  pb.add(rounded(CASE_W, baseH, CASE_D, 0.02), SHELL(), at(0, baseH / 2, 0));
  pb.add(slab(CASE_W + 0.004, 0.008, CASE_D + 0.004), RIM(), at(0, baseH - 0.004, 0));
  for (const x of [-0.13, 0.13]) pb.add(rounded(0.05, 0.04, 0.014, 0.004), RIM(), at(x, baseH - 0.012, -CASE_D / 2 - 0.006));
  // A carry handle on the front.
  pb.add(rounded(0.14, 0.018, 0.022, 0.008), SHELL(), at(0, baseH * 0.55, -CASE_D / 2 - 0.016));

  if (open) {
    // Grey foam filling the base, one cylindrical cut-out lying lengthwise.
    pb.add(slab(CASE_W - 0.03, 0.006, CASE_D - 0.03), FOAM(), at(0, baseH - 0.006, 0));
    pb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 14).rotateZ(Math.PI / 2), HOLE(), at(0, baseH - 0.022, 0.01));
    if (!empty) pb.add(new THREE.CylinderGeometry(0.026, 0.026, 0.19, 14).rotateZ(Math.PI / 2), VIAL(), at(0, baseH - 0.012, 0.01));
    // The lid, hinged on the back edge and swung up and over about 105°.
    const hinge = new THREE.Matrix4().compose(new THREE.Vector3(0, baseH, CASE_D / 2), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.83, 0, 0)), new THREE.Vector3(1, 1, 1));
    const lid = (m: THREE.Matrix4): THREE.Matrix4 => hinge.clone().multiply(m);
    pb.add(rounded(CASE_W, lidH, CASE_D, 0.02), SHELL(), lid(at(0, lidH / 2, -CASE_D / 2)));
    pb.add(slab(CASE_W - 0.03, 0.01, CASE_D - 0.03), FOAM(), lid(at(0, -0.002, -CASE_D / 2)));
    // The plate is on the lid's outside: now facing back and down, still there for a look round the case.
    pb.add(slab(0.16, 0.003, 0.07), PLATE(), lid(at(0, lidH + 0.001, -CASE_D / 2)));
    pb.add(slab(0.09, 0.002, 0.025), MARK(), lid(at(0, lidH + 0.003, -CASE_D / 2)));
  } else {
    pb.add(rounded(CASE_W, lidH, CASE_D, 0.02), SHELL(), at(0, baseH + lidH / 2, 0));
    pb.add(slab(0.16, 0.003, 0.07), PLATE(), at(0, CASE_H + 0.001, 0));
    pb.add(slab(0.09, 0.002, 0.025), MARK(), at(0, CASE_H + 0.003, 0));
  }

  // The tamper seal over the right-hand latch: whole across it, or cut with both ends hanging.
  const sx = 0.13;
  const front = -CASE_D / 2 - 0.015;
  if (cut) {
    pb.add(slab(0.012, 0.045, 0.002), SEAL(), at(sx - 0.012, baseH - 0.03, front, 0, 0, 0.25));
    pb.add(slab(0.012, 0.035, 0.002), SEAL(), at(sx + 0.014, baseH - 0.034, front, 0, 0, -0.35));
  } else {
    pb.add(slab(0.012, 0.07, 0.002), SEAL(), at(sx, baseH, front));
  }

  pb.solid(-CASE_W / 2, 0, -CASE_D / 2, CASE_W / 2, open ? baseH : CASE_H, CASE_D / 2, 'metal');
  return pb;
}

/**
 * A TAG tamper seal taped across a door or hatch seam (level-kit "Tamper seal strip", openspec
 * ep02-keeper-and-track-escape D1): a red strip with white TAG blocks, its back on the wall at z = 0 and its face toward
 * -Z like every wall prop. `seal: intact` (default) runs whole across the seam; `seal: cut` leaves its two ends hanging
 * from where they were stuck, the gap between them where the seam was. Params `width` (strip length, default 0.56 m)
 * and `y` (height of the strip, default 1.25 m). No collider and no prompt.
 */
function tamperSealPiece(p: PieceParams): PieceBuilder {
  const pb = new PieceBuilder();
  const cut = strParam(p, 'seal', 'intact') === 'cut';
  const w = numParam(p, 'width', 0.56);
  const y = numParam(p, 'y', 1.25);
  const tapeH = 0.05;
  const z = -0.003;
  // A run of tape from `x0` of length `len`, swung down by `angle` about `x0` (positive angle hangs it to the right of
  // its pivot, negative to the left), with a white TAG block every 0.14 m along it.
  const strip = (x0: number, len: number, dir: 1 | -1, angle: number): void => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const rz = -dir * angle;
    const along = (d: number): [number, number] => [x0 + dir * c * d, y - s * d];
    const [cx, cy] = along(len / 2);
    pb.add(slab(len, tapeH, 0.002), SEAL(), at(cx, cy, z, 0, 0, rz));
    for (let d = 0.07; d < len - 0.04; d += 0.14) {
      const [bx, by] = along(d);
      pb.add(slab(0.045, tapeH * 0.45, 0.001), PLATE(), at(bx, by, z - 0.0015, 0, 0, rz));
    }
  };
  if (cut) {
    // Each end stays stuck by its first few centimetres and hangs from there; the left piece is the longer.
    const left = w * 0.55;
    const right = w * 0.4;
    pb.add(slab(0.04, tapeH, 0.002), SEAL(), at(-w / 2 + 0.02, y, z));
    pb.add(slab(0.04, tapeH, 0.002), SEAL(), at(w / 2 - 0.02, y, z));
    strip(-w / 2 + 0.04, left - 0.04, 1, 1.25);
    strip(w / 2 - 0.04, right - 0.04, -1, 1.05);
  } else {
    strip(-w / 2, w, 1, 0);
  }
  return pb;
}

/** Where the carry handle's bar sits on a closed case, in the case's own frame: the point a hand holds it by. */
export const CASE_HANDLE = new THREE.Vector3(0, CASE_H * 0.62 * 0.55, -CASE_D / 2 - 0.016);

/** A closed, sealed case as a loose object (no collider): the one Hale carries off (npcOffer, openspec ep02-josh-arrival). */
export function makeTagCaseObject(): THREE.Group {
  const object = tagCasePiece({}).build().object;
  object.name = 'carried_tag_case';
  return object;
}

export const TAG_CASE_PIECES: PieceDef[] = [
  {
    id: 'tag_case',
    family: 'prop',
    footprint: [0, 0],
    generate(params) {
      return tagCasePiece(params).build();
    },
  },
  {
    id: 'tamper_seal',
    family: 'prop',
    footprint: [0, 0],
    generate(params) {
      return tamperSealPiece(params).build();
    },
  },
];
