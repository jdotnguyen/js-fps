import * as THREE from 'three';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, boolParam, strParam, type PieceDef, type PieceParams } from './types.ts';

/**
 * Readable papers (spec readable-documents, openspec ep02-vault-checkpoint D4): `document` is a clipboard, a sheet or a
 * spread of papers lying flat, origin at the surface it lies on, reading toward -Z like every kit prop. `[E]` on it
 * emits `document:open {id}` with its `doc` param; the session opens the page. The piece never reads the documents
 * themselves (pieces build before the episode data is merged), so its prompt is its own `prompt` param.
 *
 * Params: `doc` (document id, required), `look` (`clipboard` | `sheet` | `papers` | `badge` | `vial` | `folder` | `screen`, default
 * `sheet`; `folder` is a buff TAG archive dossier lying open with a red band and sheets slid out; `screen` draws nothing, for a page shown on another prop's screen; `vial` takes `broken`, default true), `prompt`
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
const CARD = (): THREE.MeshStandardMaterial => paint('card', 0xf2f4f5, 0.55);
const PHOTO_BOX = (): THREE.MeshStandardMaterial => paint('photoBox', 0xd5dadd, 0.8);
const LANYARD = (): THREE.MeshStandardMaterial => paint('lanyard', 0x1f3a5c, 0.85);
const LANYARD_TAB = (): THREE.MeshStandardMaterial => paint('lanyardTab', 0x2c5a8a, 0.6);
const CAP = (): THREE.MeshStandardMaterial => paint('cap', 0x2a2f35, 0.5);
const LABEL = (): THREE.MeshStandardMaterial => paint('label', 0xf0ece0, 0.85);
const BUFF = (): THREE.MeshStandardMaterial => paint('buff', 0xc9ae7c, 0.85);
const BUFF_DARK = (): THREE.MeshStandardMaterial => paint('buffDark', 0xb09562, 0.88);
const BAND_RED = (): THREE.MeshStandardMaterial => paint('bandRed', 0x9c2a22, 0.7);
const STAIN = (): THREE.MeshStandardMaterial => paint('stain', 0x3c5a52, 0.95);
let glass: THREE.MeshStandardMaterial | null = null;
const GLASS = (): THREE.MeshStandardMaterial => {
  if (!glass) {
    glass = new THREE.MeshStandardMaterial({ color: 0xbfe6ef, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false });
    glass.name = 'doc-vialGlass';
  }
  return glass;
};
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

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
  } else if (look === 'badge') {
    // An ID card on a lanyard pulled loose (readable-documents "Badges, vials and screens", openspec ep02-jay-pass D9).
    pb.add(rounded(0.054, 0.003, 0.086, 0.004), CARD(), at(0, 0.0015, 0, 0, 0.3, 0));
    pb.add(slab(0.03, 0.0008, 0.034), PHOTO_BOX(), at(-0.004, 0.0034, -0.014, 0, 0.3, 0));
    pb.add(slab(0.042, 0.0008, 0.006), INK(), at(0.0, 0.0034, 0.018, 0, 0.3, 0));
    pb.add(slab(0.03, 0.0008, 0.005), INK(), at(0.002, 0.0034, 0.028, 0, 0.3, 0));
    pb.add(slab(0.054, 0.0008, 0.012), LANYARD_TAB(), at(0.0, 0.0034, -0.038, 0, 0.3, 0));
    // The strap: a loose loop lying on the floor beside it.
    const strap = new THREE.CatmullRomCurve3([V(-0.012, 0.002, -0.05), V(-0.05, 0.002, -0.16), V(0.04, 0.002, -0.3), V(0.16, 0.002, -0.2), V(0.12, 0.002, -0.05), V(0.012, 0.002, -0.048)]);
    pb.add(new THREE.TubeGeometry(strap, 24, 0.006, 4, false).scale(1, 0.25, 1), LANYARD(), at(0, 0.001, 0));
    top = 0.01;
  } else if (look === 'vial') {
    // A small glass vial lying on its side; `broken` (default) cracks it through, the cap and a shard off to one side
    // and a dried stain under it.
    const broken = boolParam(p, 'broken', true);
    const r = 0.013;
    const len = 0.085;
    if (broken) {
      pb.add(new THREE.CylinderGeometry(r, r, len * 0.6, 12).rotateZ(Math.PI / 2), GLASS(), at(-0.012, r, 0, 0, 0.4, 0));
      pb.add(new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.016, 12).rotateZ(Math.PI / 2), CAP(), at(0.06, r, 0.03, 0, -0.5, 0));
      pb.add(new THREE.CylinderGeometry(r, r * 0.6, len * 0.22, 8, 1, true).rotateZ(Math.PI / 2), GLASS(), at(0.035, r * 0.8, -0.03, 0, 1.1, 0));
      pb.add(new THREE.CircleGeometry(0.06, 14).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8), STAIN(), at(0.01, 0.0012, 0.004, 0, 0.4, 0));
    } else {
      pb.add(new THREE.CylinderGeometry(r, r, len, 12).rotateZ(Math.PI / 2), GLASS(), at(0, r, 0, 0, 0.4, 0));
      pb.add(new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.016, 12).rotateZ(Math.PI / 2), CAP(), at(len * 0.46 * Math.cos(0.4), r, -len * 0.46 * Math.sin(0.4), 0, 0.4, 0));
    }
    // The label, a white band round the glass.
    pb.add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.026, 12, 1, true).rotateZ(Math.PI / 2), LABEL(), at(-0.012, r, 0, 0, 0.4, 0));
    top = 0.03;
  } else if (look === 'folder') {
    // An archive dossier (readable-documents "Archive folders are readable too", openspec ep02-w4-story-archives D3):
    // a buff card cover lying open, a red classification band across the top third of the front cover with a white
    // label patch, and printed sheets slid out beside it. Its own `rot` tells the folders apart.
    const cw = 0.24;
    const cd = 0.31;
    pb.add(slab(cw, 0.003, cd), BUFF_DARK(), at(-0.012, 0.0015, 0.01, 0, -0.08, 0)); // back cover, a little askew
    pb.add(slab(cw, 0.003, cd), BUFF(), at(0.015, 0.0036, 0, 0, 0.05, 0)); // the open front cover
    pb.add(slab(cw - 0.004, 0.0008, cd / 3), BAND_RED(), at(0.015, 0.0054, -cd / 3, 0, 0.05, 0));
    pb.add(slab(0.09, 0.0008, 0.036), LABEL(), at(0.045, 0.0063, -cd / 3 + 0.002, 0, 0.05, 0));
    pb.add(slab(0.07, 0.0008, 0.005), INK(), at(0.045, 0.0072, -cd / 3 + 0.002, 0, 0.05, 0));
    // Sheets fanned out from under the cover.
    const sheets: Array<[number, number, number]> = [
      [-0.11, 0.07, 0.42],
      [-0.09, 0.03, 0.2],
      [-0.07, 0.1, 0.62],
    ];
    sheets.forEach(([x, z, ry], i) => {
      const y = 0.0022 + i * 0.0007;
      pb.add(slab(SHEET_W, 0.0008, SHEET_D), i === 1 ? PAPER_BLUE() : PAPER(), at(x, y, z, 0, ry, 0));
      inkLines(pb, x, y + 0.0007, z, ry, 9, i + 2);
    });
    top = 0.012;
  } else if (look === 'screen') {
    // Nothing drawn: the page is on another prop's screen. The box stands upright over it.
    if (!doc) return;
    pb.interact({ id: `document:${doc}`, prompt, box: { min: [-0.3, 0, -0.08], max: [0.3, 0.5, 0.08] }, use: (emit) => emit('document:open', { id: doc }) });
    return;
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
