import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, strParam, type PieceDef, type PieceParams } from './types.ts';

/**
 * Readable papers (spec readable-documents, openspec ep02-vault-checkpoint D4): `document` is a clipboard, a sheet or a
 * spread of papers lying flat, origin at the surface it lies on, reading toward -Z like every kit prop. `[E]` on it
 * emits `document:open {id}` with its `doc` param; the session opens the page. The piece never reads the documents
 * themselves (pieces build before the episode data is merged), so its prompt is its own `prompt` param.
 *
 * Params: `doc` (document id, required), `look` (`clipboard` | `sheet` | `papers`, default `sheet`), `prompt`
 * (default "Read").
 */

const cache = new Map<string, THREE.MeshStandardMaterial>();
const paint = (key: string, color: number, roughness: number, metalness = 0): THREE.MeshStandardMaterial => {
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    m.name = `doc-${key}`;
    m.userData['flat'] = true;
    cache.set(key, m);
  }
  return m;
};

const PAPER = (): THREE.MeshStandardMaterial => paint('paper', 0xebe5d2, 0.92);
const PAPER_BLUE = (): THREE.MeshStandardMaterial => paint('paperBlue', 0xc9d8e4, 0.92);
const INK = (): THREE.MeshStandardMaterial => paint('ink', 0x55595e, 0.9);
const BOARD = (): THREE.MeshStandardMaterial => paint('board', 0x34404a, 0.7);
const CLIP = (): THREE.MeshStandardMaterial => paint('clip', 0xb5bcc2, 0.3, 0.85);

/** A4, metres. */
const SHEET_W = 0.21;
const SHEET_D = 0.297;

/** Printed lines on a sheet lying at height `y`, centred at (x, z), turned `ry`: thin grey bars so the page reads as text. */
function inkLines(pb: PieceBuilder, x: number, y: number, z: number, ry: number, rows: number, seed: number): void {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  for (let i = 0; i < rows; i++) {
    const w = SHEET_W * (0.55 + 0.3 * (((seed + i * 7) % 5) / 4));
    const lz = -SHEET_D / 2 + 0.035 + i * ((SHEET_D - 0.07) / Math.max(1, rows - 1));
    const lx = -SHEET_W / 2 + 0.02 + w / 2;
    pb.add(slab(w, 0.0008, 0.006), INK(), at(x + lx * c + lz * s, y, z - lx * s + lz * c, 0, ry, 0));
  }
}

function documentPiece(p: PieceParams, pb: PieceBuilder): void {
  const doc = strParam(p, 'doc', '');
  const look = strParam(p, 'look', 'sheet');
  const prompt = strParam(p, 'prompt', 'Read');
  let top = 0.01;
  if (look === 'clipboard') {
    pb.add(rounded(0.23, 0.006, 0.32, 0.004), BOARD(), at(0, 0.003, 0));
    pb.add(slab(SHEET_W - 0.01, 0.002, SHEET_D - 0.02), PAPER(), at(0, 0.007, 0.006));
    inkLines(pb, 0, 0.0085, 0.02, 0, 11, 3);
    pb.add(rounded(0.1, 0.014, 0.035, 0.004), CLIP(), at(0, 0.012, -0.142));
    top = 0.02;
  } else if (look === 'papers') {
    // Three sheets fanned out, the top one printed; a blue form under them.
    const sheets: Array<[number, number, number, THREE.MeshStandardMaterial]> = [
      [-0.07, -0.02, 0.35, PAPER_BLUE()],
      [0.09, 0.03, -0.28, PAPER()],
      [0, 0, 0.06, PAPER()],
    ];
    sheets.forEach(([x, z, ry, mat], i) => {
      const y = 0.001 + i * 0.0012;
      pb.add(slab(SHEET_W, 0.0008, SHEET_D), mat, at(x, y, z, 0, ry, 0));
      inkLines(pb, x, y + 0.0007, z, ry, i === 2 ? 13 : 8, i);
    });
    top = 0.012;
  } else {
    pb.add(slab(SHEET_W, 0.0008, SHEET_D), PAPER(), at(0, 0.001, 0));
    inkLines(pb, 0, 0.0016, 0, 0, 12, 1);
  }
  if (!doc) return;
  pb.interact({
    id: `document:${doc}`,
    prompt,
    box: { min: [-0.26, 0, -0.26], max: [0.26, top + 0.25, 0.26] },
    use: (emit) => emit('document:open', { id: doc }),
  });
}

export const DOCUMENT_PIECES: PieceDef[] = [
  {
    id: 'document',
    family: 'prop',
    footprint: [0, 0],
    generate(params) {
      const pb = new PieceBuilder();
      documentPiece(params, pb);
      return pb.build();
    },
  },
];
