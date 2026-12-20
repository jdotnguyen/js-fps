import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { archivePrint, indexCard, region } from './archivePrint.ts';
import { veneer } from './coffeeTable.ts';
import { at, MergeBuilder, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { boolParam, numParam, PieceBuilder, type PieceDef } from './types.ts';
import { patina } from './wornFinish.ts';

const PI = Math.PI;
const V = THREE.Vector3;
const metal = new THREE.MeshStandardMaterial({ color: 0xd1ac69, roughness: 0.37, metalness: 0.54 });
const dark = new THREE.MeshStandardMaterial({ color: 0x241c18, roughness: 0.78 });
const edge = new THREE.MeshStandardMaterial({ color: 0x63371e, roughness: 0.59 });
type Parts = Pick<MergeBuilder, 'add'>;

/** Origin at the centre, spine facing -Z. Use the same boards when a volume lands on its side. */
export function archiveVolume(parts: Parts, frame: THREE.Matrix4, title: number, w: number, h: number, d: number) {
  const print = archivePrint();
  const cover = 0.0026;
  const crown = title < 8 ? 0.0015 : 0.004;
  for (const s of [-1, 1]) {
    const board = new THREE.BoxGeometry(cover, h, d).translate(s * (w - cover) / 2, 0, 0);
    parts.add(region(board, title * 64, 448, 64, 128), print, frame);
  }
  const pages = new THREE.BoxGeometry(w - 2 * cover, h - 0.008, d - 0.006).translate(0, 0, -0.002);
  parts.add(region(pages, title * 64, 576, 64, 128), print, frame);
  const spine = new THREE.PlaneGeometry(w, h, 6, 1);
  const p = spine.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2 / w;
    p.setZ(i, d / 2 + crown * (1 - u * u));
  }
  spine.computeVertexNormals();
  spine.rotateY(PI);
  parts.add(region(spine, title * 64, 0, 64, 448), print, frame);
  if (title < 8) {
    const r = w * 0.174, y = -h * 0.248, z = -d / 2 - crown;
    parts.add(new THREE.CircleGeometry(r, 12).rotateY(PI).translate(0, y, z - 0.0004), dark, frame);
    parts.add(new THREE.TorusGeometry(r, 0.0017, 4, 12).translate(0, y, z), metal, frame);
  }
}

// The research wing swaps a complete shelf on a story flag. A second random
// stream moves the same volumes without changing which titles belong to a row.
function stock(parts: Parts, base: THREE.Matrix4, w: number, h: number, rows: number, rng: Rng, spill?: Rng) {
  const pitch = (h - 0.14) / rows;
  const scattered: THREE.Vector3[] = [];
  function volume(x: number, y: number, z: number, turn: number, title: number, bw: number, bh: number, bd: number) {
    if (spill && spill.chance(0.66)) {
      // Keep the loose books away from the wall, the case and the readable files.
      const tip = 0.175 - h;
      for (let attempt = 0; attempt < 6; attempt++) {
        const sx = spill.range(-w / 2 - 0.8, w / 2 + 0.8);
        const sz = spill.range(tip - 0.76, tip * 0.25);
        if (Math.abs(sx) < w / 2 + 0.21 && sz > tip - 0.21) continue;
        const pos = new V(sx, bw / 2 + 0.001, sz);
        if (scattered.some(v => v.distanceToSquared(pos) < 0.36 ** 2)) continue;
        scattered.push(pos);
        archiveVolume(parts, at(sx, pos.y, sz, 0, spill.range(0, PI), PI / 2), title, bw, bh, bd);
        break;
      }
      return;
    }
    const frame = at(x, y, spill ? 0.155 - bd / 2 : z, 0, 0, turn);
    archiveVolume(parts, base.clone().multiply(frame), title, bw, bh, bd);
  }

  for (let row = 0; row < rows; row++) {
    const y = 0.107 + row * pitch;
    let x = -w / 2 + 0.059, end = -x;
    const clearance = pitch - 0.046;
    // Leave a stack of returned volumes at alternating ends, clear of the uprights.
    if (w > 0.85 && row % 3 === 1) {
      const side = row % 2 ? 1 : -1;
      const cx = side * (end - 0.15);
      let top = y;
      for (let i = 0; i < 4; i++) {
        const bw = rng.range(0.033, 0.05);
        volume(cx + rng.range(-0.008, 0.008), top + bw / 2, rng.range(-0.026, 0), -PI / 2,
          rng.int(8, 15), bw, 0.276 - 0.012 * i, 0.208 - 0.006 * i);
        top += bw;
      }
      if (side > 0) end -= 0.315;
      else x += 0.315;
    }
    // Separate the numbered files with runs of reference books. Local +X
    // points left when looking at the shelf, so file numbers count down.
    let binder = rng.chance(0.5);
    let files = rng.int(5, 8), run = 0;
    let title = rng.int(8, 15);
    while (x < end - 0.037) {
      if (!run) {
        binder = !binder && files > 0;
        run = binder ? Math.min(files, rng.int(3, 6)) : rng.int(3, 7);
      }
      if (binder) title = --files;
      else title = 8 + (title + rng.int(1, 7)) % 8;
      const bw = binder ? 0.061 : rng.range(0.032, 0.055);
      const bh = Math.min(clearance, binder ? 0.299 : rng.range(0.215, 0.303));
      const bd = binder ? 0.25 : rng.range(0.18, 0.229);
      const lean = !binder && run === 1 && rng.chance(0.45) ? rng.range(0.12, 0.25) : 0;
      const span = bw * Math.cos(lean) + bh * Math.sin(lean);
      if (x + span > end) break;
      const rise = bh * Math.cos(lean) + bw * Math.sin(lean);
      volume(x + span / 2, y + rise / 2, rng.range(-0.027, 0.008), lean, title, bw, bh, bd);
      x += span + rng.range(0.001, 0.005);
      run--;
    }
  }
}

export const bookshelf: PieceDef = {
  id: 'bookshelf', family: 'prop', footprint: [0, 0],
  generate(p, rng) {
    const w = numParam(p, 'width', 1.2), h = numParam(p, 'height', 2), d = 0.35;
    const fallen = boolParam(p, 'fallen', false);
    const seed = Math.round(numParam(p, 'seed', 1));
    const rows = Math.max(2, Math.round(h / 0.4));
    const b = new PieceBuilder();
    const batch = boolParam(p, 'batch', false) ? new MergeBuilder() : null;
    const parts = batch ?? b;
    const base = fallen ? new THREE.Matrix4().makeBasis(new V(-1, 0, 0), new V(0, 0, -1), new V(0, -1, 0))
      .setPosition(0, d / 2, d / 2) : new THREE.Matrix4();
    const put = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0) =>
      parts.add(g, mat, base.clone().multiply(at(x, y, z, 0, ry)));
    const wood = veneer('walnut'), trim = patina(edge, 'wood');
    put(slab(w - 0.04, h - 0.04, 0.02), edge, 0, h / 2, 0.165);
    for (const s of [-1, 1]) {
      const x = s * (w / 2 - 0.028);
      put(rounded(0.043, h - 0.063, 0.334, 0.005, 1), wood, x, h / 2, 0.008);
      put(rounded(0.048, h - 0.067, 0.021, 0.005, 1), trim, x, h / 2, -0.161);
      put(slab(0.003, h - 0.077, 0.003), metal, x, h / 2, -0.172);
    }
    put(rounded(w, 0.052, 0.35, 0.009), wood, 0, h - 0.026, 0);
    put(rounded(w, 0.049, 0.35, 0.007), wood, 0, 0.057, 0);
    put(slab(w - 0.047, 0.035, 0.31), dark, 0, 0.0175, 0.008);
    for (let row = 0; row < rows; row++) {
      const y = 0.09 + row * (h - 0.14) / rows;
      put(rounded(w - 0.094, 0.034, 0.309, 0.003, 1), wood, 0, y, 0);
      put(rounded(w - 0.096, 0.033, 0.016, 0.004, 1), trim, 0, y, -0.16);
      put(slab(w - 0.104, 0.003, 0.002), metal, 0, y - 0.008, -0.169);
      put(rounded(0.167, 0.032, 0.006, 0.002, 1), metal, 0, y, -0.171);
      put(indexCard(0.139, 0.024, 12 + ((rows - 1 - row) % 6)), archivePrint(), 0, y, -0.1745, PI);
    }
    stock(parts, base, w, h, rows, p.seed === undefined ? rng : new Rng(seed), fallen ? new Rng(seed + 7919) : undefined);
    if (batch) b.object.add(batch.build('bookshelf'));
    if (fallen) b.solid(-w / 2, 0, d / 2 - h, w / 2, 0.4, d / 2, 'metal');
    else b.solid(-w / 2, 0, -d / 2, w / 2, h, d / 2, 'metal');
    return b.build();
  },
};
