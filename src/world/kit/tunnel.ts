import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { ceilingHousing } from './detail.ts';
import { resolvePalette } from './palettes.ts';
import { ROOM_H, PieceBuilder, boolParam, numParam, strParam, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';

/**
 * The research wing's padded tunnel (ep02-research-wing D11): a ceiling kit for a hall two cells wide whose walls are
 * one round tube of white pads. Each cell builds the quarter of the tube on its own side (`side`, the room's outer
 * side of that cell) from the floor to the crown on the hall's centre line, so the two cells of a row meet at the crown.
 *
 * Profile, across the hall from the wall (d = 0, the cell edge) to the crown (d = 4): pads stand straight up from the
 * floor at `TUNNEL_INSET` to the spring line, then turn on a circle centred on the crown line at the spring height, so
 * the crown is at the room's `height`. Doors and windows stay where the grid puts them, on the cell edge; the tube has
 * a padded opening in front of each (`opening`: `door` from the floor, `glass` above a padded sill) with reveals back
 * to the edge. The flat walls behind the tube still collide; the tube has no collider of its own.
 */

/** How far the tube's straight part stands in from the cell edge: clear of door frames and wall faces (0.3 m). */
export const TUNNEL_INSET = 0.35;
/** Half the hall's width: two cells, wall to crown. */
const SPAN = 4;
/** Pads puff into the hall by this much at their middle; the seams between them stay at the base. */
const PUFF = 0.06;
/** Below 1 the pads go flat-topped with sharp seams, as a quilted cushion. */
const QUILT = 0.45;
/** The openings: from u = -OPEN_HALF to +OPEN_HALF along the wall, up to OPEN_TOP; a window's sill pads end at SILL. */
export const OPEN_HALF = 1.5;
export const OPEN_TOP = 3.0;
const SILL = 0.75;
/** Pads along the wall are half a metre wide, so cell edges and the openings' sides fall on seams. */
const PAD_W = 0.5;
const U_EDGES = Array.from({ length: 4 / PAD_W + 1 }, (_, i) => -2 + i * PAD_W);
const SUB = 4;
/** Straight rows below the spring, arc rows below and above the openings' top. */
const ROWS_LOW_ARC = 2;
const ROWS_HIGH_ARC = 6;

const SIDE_ROT: Record<string, number> = { n: 0, w: 90, s: 180, e: 270 };

/** One row of pads up the profile: point and inward normal (in d, y) at t in [0, 1]. */
interface Row {
  at(t: number): { d: number; y: number; nd: number; ny: number };
}

/** The profile's rows, floor to crown, and the index of the first row above the openings. */
export function tunnelRows(h: number): { rows: Row[]; spring: number; radius: number; openRows: number } {
  const radius = SPAN - TUNNEL_INSET;
  const spring = Math.max(SILL + 0.1, h - radius);
  const straight = (y0: number, y1: number): Row => ({ at: (t) => ({ d: TUNNEL_INSET, y: y0 + (y1 - y0) * t, nd: 1, ny: 0 }) });
  const arc = (a0: number, a1: number): Row => ({
    at: (t) => {
      const a = a0 + (a1 - a0) * t;
      return { d: SPAN - radius * Math.cos(a), y: spring + radius * Math.sin(a), nd: Math.cos(a), ny: -Math.sin(a) };
    },
  });
  const aTop = Math.asin(Math.min(1, Math.max(0, (OPEN_TOP - spring) / radius)));
  const split = (a0: number, a1: number, n: number): Row[] => Array.from({ length: n }, (_, i) => arc(a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n));
  const rows = [straight(0, SILL), straight(SILL, spring), ...split(0, aTop, ROWS_LOW_ARC), ...split(aTop, Math.PI / 2, ROWS_HIGH_ARC)];
  return { rows, spring, radius, openRows: 2 + ROWS_LOW_ARC };
}

/** A quilted pad's rise across it (t in [0, 1]): zero on its seams, flat-topped between. */
const quilt = (t: number): number => Math.pow(Math.max(0, Math.sin(Math.PI * t)), QUILT);
/** The pads' rise along the wall: zero on every seam, half a metre apart. */
const puffU = (u: number): number => quilt((((u / PAD_W) % 1) + 1) % 1);

function tunnelPiece(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const pal = resolvePalette(p, m);
  const h = numParam(p, 'height', ROOM_H);
  const rotDeg = SIDE_ROT[strParam(p, 'side', 'n')] ?? 0;
  const opening = strParam(p, 'opening', 'none');
  const { rows, openRows } = tunnelRows(h);
  // Canonical frame: the wall on the cell's -Z edge, u along +X, d from the edge toward the crown at +Z.
  const toCell = new THREE.Matrix4().makeRotationY((rotDeg * Math.PI) / 180);
  const pos: number[] = [];
  const idx: number[] = [];
  const vert = (u: number, y: number, d: number): number => {
    pos.push(u, y, d - 2);
    return pos.length / 3 - 1;
  };
  /** A quad a-b-c-d (in order around it) facing `n`. */
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3): void => {
    const i = [a, b, c, d].map((v) => vert(v.x, v.y, v.z + 2));
    const face = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
    if (face.dot(n) >= 0) idx.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!);
    else idx.push(i[0]!, i[2]!, i[1]!, i[0]!, i[3]!, i[2]!);
  };

  const holeRow = (r: number): boolean => (opening === 'door' && r < openRows) || (opening === 'glass' && r >= 1 && r < openRows);
  rows.forEach((row, r) => {
    for (let k = 0; k < U_EDGES.length - 1; k++) {
      const u0 = U_EDGES[k]!;
      const u1 = U_EDGES[k + 1]!;
      if (holeRow(r) && u0 >= -OPEN_HALF && u1 <= OPEN_HALF) continue;
      const base = pos.length / 3;
      for (let j = 0; j <= SUB; j++) {
        const s = row.at(j / SUB);
        const pv = quilt(j / SUB);
        for (let i = 0; i <= SUB; i++) {
          const u = u0 + ((u1 - u0) * i) / SUB;
          const out = PUFF * puffU(u) * pv;
          vert(u, s.y + s.ny * out, s.d + s.nd * out);
        }
      }
      // du x dv points into the hall (+d at the straight part), so a, a+1, a+row is counter-clockwise from inside.
      for (let j = 0; j < SUB; j++) {
        for (let i = 0; i < SUB; i++) {
          const a = base + j * (SUB + 1) + i;
          idx.push(a, a + 1, a + SUB + 1, a + 1, a + SUB + 2, a + SUB + 1);
        }
      }
    }
  });
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shell.setIndex(idx);
  shell.computeVertexNormals();
  shell.applyMatrix4(toCell);
  pb.add(shell, pal.wallMain);

  if (opening === 'door' || opening === 'glass') {
    // Reveals from the cell edge to the tube, round the opening: two jambs, the head and (a window's) sill.
    pos.length = 0;
    idx.length = 0;
    const V = (u: number, y: number, d: number): THREE.Vector3 => new THREE.Vector3(u, y, d - 2);
    const first = opening === 'door' ? 0 : 1;
    for (let r = first; r < openRows; r++) {
      for (let j = 0; j < SUB; j++) {
        const s0 = rows[r]!.at(j / SUB);
        const s1 = rows[r]!.at((j + 1) / SUB);
        for (const [u, nx] of [[-OPEN_HALF, 1], [OPEN_HALF, -1]] as const) {
          quad(V(u, s0.y, 0), V(u, s0.y, s0.d), V(u, s1.y, s1.d), V(u, s1.y, 0), new THREE.Vector3(nx, 0, 0));
        }
      }
    }
    const top = rows[openRows - 1]!.at(1);
    quad(V(-OPEN_HALF, top.y, 0), V(OPEN_HALF, top.y, 0), V(OPEN_HALF, top.y, top.d), V(-OPEN_HALF, top.y, top.d), new THREE.Vector3(0, -1, 0));
    if (opening === 'glass') {
      quad(V(-OPEN_HALF, SILL, 0), V(OPEN_HALF, SILL, 0), V(OPEN_HALF, SILL, TUNNEL_INSET), V(-OPEN_HALF, SILL, TUNNEL_INSET), new THREE.Vector3(0, 1, 0));
    }
    const reveal = new THREE.BufferGeometry();
    reveal.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    reveal.setIndex(idx);
    reveal.computeVertexNormals();
    reveal.applyMatrix4(toCell);
    pb.add(reveal, pal.trim);
  }

  if (boolParam(p, 'fixture', true)) {
    // A strip light on the crown, along the hall.
    const crown = new THREE.Vector3(0, h - 0.1, SPAN - 2).applyMatrix4(toCell);
    const ry = (rotDeg * Math.PI) / 180;
    ceilingHousing(pb, m, crown.x, crown.y, crown.z, ry, pal.trim);
    pb.light([crown.x, crown.y, crown.z], 'ceiling', ry);
  }
  return pb.build();
}

export const TUNNEL_PIECES: PieceDef[] = [{ id: 'ceiling_tunnel_padded', family: 'structure', footprint: [1, 1], generate: tunnelPiece }];
