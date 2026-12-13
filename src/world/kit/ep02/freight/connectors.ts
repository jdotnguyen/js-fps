import type { Rng } from '../../../../core/rng.ts';
import { fixtureMaterial } from '../../../../render/materials.ts';
import { at, pipe } from '../../geom.ts';
import { PieceBuilder, type PieceDef } from '../../types.ts';
import { crate, pallet } from './cargo.ts';
import { Q, V, brass, cageLamp, copper, forge, gold, graphic, green, iron, ivory, rim, sage, stamp, timber, zinc } from './foundry.ts';
import { terminal } from './instruments.ts';

// Door stampings and rolled strips close over the same 620 mm steel locker carcasses
// as the south run. The tall end cheek and foot continue to the wall.
function bank(pb: PieceBuilder, rng: Rng, center: number, count: number, front: number, names: string[], entry = false) {
  const frame = at(center, 0, front, 0, entry ? 0 : Math.PI);
  const { slab, panel, bar, plate } = forge(pb, frame);
  const w = count * 0.62;
  const depth = entry ? 0.498 : 0.513;
  slab(iron, w, 2.102, depth, 0, 1.053, -depth / 2);
  slab(rim, w, 0.1, 0.15, 0, 0.05, -0.069);
  slab(sage, w + 0.035, 0.046, depth + 0.042, 0, 2.102, -depth / 2);
  for (const sign of [-1, 1]) {
    slab(sage, 0.024, 2.06, depth + 0.024, sign * (w / 2 - 0.009), 1.065, -depth / 2);
  }
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 0.62;
    const paint = i % 4 === 1 ? green : sage;
    slab(paint, 0.602, 1.981, 0.041, x, 1.09, 0.018);
    for (const base of [0.218, 1.758]) for (let j = 0; j < 4; j++) {
      const y = base + 0.056 * j;
      slab(rim, 0.321, 0.025, 0.012, x, y, 0.041);
      slab(paint, 0.338, 0.012, 0.039, x, y + 0.009, 0.05, 0.4);
    }
    for (const y of [0.26, 1.03, 1.83]) bar(zinc, 0.012, x + 0.299, y, 0.037, x + 0.299, y + 0.102, 0.037);
    panel(iron, 0.099, 0.25, 0.015, x - 0.19, 1.061, 0.046);
    bar(zinc, 0.014, x - 0.19, 1.012, 0.081, x - 0.19, 1.136, 0.081);
    for (const y of [1.012, 1.136]) bar(zinc, 0.015, x - 0.19, y, 0.036, x - 0.19, y, 0.08);
    bar(brass, 0.013, x - 0.19, 0.971, 0.058, x - 0.19, 0.971, 0.049);
    // Fine isolated chips, concentrated at latch, hinge and boot height.
    for (let n = 0; n < 19; n++) {
      const y = rng.chance(0.6) ? rng.range(0.102, 0.256) : rng.range(0.12, 2.045);
      const u = n % 3 ? rng.range(-0.292, 0.287) : (rng.chance(0.5) ? 1 : -1) * 0.289;
      slab(n % 5 ? copper : zinc, rng.range(0.004, 0.017), rng.range(0.006, 0.041), 0.002,
        x + u, y, 0.039, 0, 0, rng.range(-0.6, 0.7));
    }
    const name = names[count - 1 - i];
    if (name) plate(stamp(name, 3.4, '#ddcba7', '#272420'), 0.286, 0.085, x, 1.55 + rng.range(-0.016, 0.016), 0.042);
  }
}

function services(pb: PieceBuilder, entry: boolean, roof: number) {
  const { slab, bar } = forge(pb);
  const span = entry ? 5.59 : 3.52;
  // Rolled ribs seat against the sidewall just above the lockers. The lower
  // lip follows the bend, leaving the tube runs below the cross member.
  for (const x of entry ? [-4.63, -1.12, 2.3, 5.14] : [-2.97, -0.48, 2.43]) {
    slab(sage, 0.163, 0.112, 3.44, x, roof - 0.067, 0);
    slab(ivory, 0.181, 0.02, 2.246, x, roof - 0.133, 0);
    for (const s of [-1, 1]) {
      slab(sage, 0.16, 0.79, 0.109, x, roof - 0.395, 1.681 * s);
      slab(iron, 0.232, 0.17, 0.133, x, roof - 0.757, 1.664 * s);
      for (const dx of [-0.072, 0.072]) {
        bar(brass, 0.02, x + dx, roof - 0.771, s * 1.612, x + dx, roof - 0.771, s * 1.574, 6);
      }
      pb.add(pipe([new V(x, roof - 0.716, s * 1.65), new V(x, roof - 0.537, s * 1.634),
        new V(x, roof - 0.342, s * 1.561), new V(x, roof - 0.203, s * 1.424),
        new V(x, roof - 0.127, s * 1.247), new V(x, roof - 0.105, s * 1.076)], 0.071, 1, 10), ivory);
    }
  }
  if (entry) for (const s of [-1, 1]) {
    for (const [offset, radius, drop] of [[1.08, 0.091, 0.37], [1.335, 0.072, 0.32], [0.893, 0.032, 0.317]] as const) {
      const z = s * offset, y = roof - drop;
      const mat = radius < 0.05 ? zinc : copper;
      bar(mat, radius, -span, y, z, span, y, z, 16);
      for (const x of [-5.37, -2.65, 0.72, 3.89, 5.37]) {
        bar(iron, radius + 0.019, x - 0.046, y, z, x + 0.048, y, z, 12);
        for (const dx of [-0.045, 0.045]) bar(brass, radius + 0.023, x + dx - 0.007, y, z, x + dx + 0.007, y, z, 12);
      }
      for (const x of [-span, span]) {
        pb.add(pipe([new V(x, y, z), new V(x, y + 0.016, z), new V(x, y + 0.059, z + 0.102 * s),
          new V(x, y + 0.062, z + 0.165 * s), new V(x, y + 0.062, 1.76 * s)], radius, 1, 12), mat);
      }
    }
    for (const x of [-4.63, -1.12, 2.3, 5.14]) {
      slab(iron, 0.055, 0.044, 0.78, x, roof - 0.49, s * 1.22);
      for (const z of [0.84, 1.54]) bar(zinc, 0.013, x, roof - 0.49, s * z, x, roof, s * z);
    }
  }
  for (let i = 0; i < 4; i++) {
    const z = -1.5 + 0.075 * i, x = entry ? -5.41 : 0.12 + 0.078 * i;
    const y = roof - 0.185;
    const bend = [new V(x, 2.08, -1.665), new V(x, y - 0.49, -1.665),
      new V(x, y - 0.162, z - 0.061), new V(x + 0.124, y - 0.05, z),
      new V(x + 0.294, y, z), new V(x + 0.62, y, z)];
    pb.add(pipe(bend, 0.029, 1, 10), rim);
    bar(rim, 0.029, x + 0.612, y, z, span, y, z);
    if (!entry) bar(zinc, 0.036, x, 2.235, -1.665, x, 2.283, -1.665);
  }
  if (!entry) {
    slab(iron, 0.385, 0.53, 0.12, 0.229, 1.831, -1.67);
    for (let n = 0; n < 8; n++) slab(rim, 0.239, 0.016, 0.022, 0.23, 1.844 + n * 0.025, -1.602);
    bar(brass, 0.041, 0.23, 1.687, -1.6, 0.23, 1.687, -1.558);
    slab(fixtureMaterial(0xff9232, 0.95), 0.038, 0.021, 0.016, 0.23, 1.765, -1.6);
  }
  bar(iron, 0.023, -span, roof - 0.061, 0, span, roof - 0.061, 0);
}

function entrance(pb: PieceBuilder, rng: Rng) {
  const { slab, plate, bar } = forge(pb);
  bank(pb, rng, -0.61, 7, -1.21, [], true);
  pb.solid(-2.78, 0, -1.72, 1.56, 2.13, -1.147, 'metal');
  for (const s of [-1, 1]) {
    const z = s * 1.527;
    slab(ivory, 0.061, 2.192, 0.476, -5.702, 2.277, z);
    slab(sage, 0.061, 1.19, 0.476, -5.702, 0.595, z);
    slab(iron, 0.126, 2.6, 0.067, -5.643, 1.301, 1.286 * s);
    for (const y of [0.25, 1.054, 1.74, 2.44]) bar(zinc, 0.018, -5.59, y, 1.283 * s, -5.55, y, 1.283 * s, 6);
    slab(gold, 11.27, 0.004, 0.076, 0, 0.003, 0.866 * s);
    for (let i = 0; i < 67; i++) slab(iron, rng.range(0.012, 0.095), 0.001, rng.range(0.003, 0.014),
      rng.range(-5.6, 5.6), 0.005, 0.866 * s + rng.range(-0.035, 0.035), 0, rng.range(-0.36, 0.36));
  }
  slab(ivory, 0.063, 0.599, 2.55, -5.7, 3.075, 0);
  slab(iron, 0.161, 0.419, 2.315, -5.635, 2.826, 0);
  const sign = stamp('FREIGHT STORAGE', 6.28, '#6bc696', '#102720', 0.49);
  sign.roughness = 0.92;
  plate(sign, 2.2, 0.346, -5.55, 2.826, 0, Q);
  for (const y of [2.626, 3.026]) slab(brass, 0.066, 0.022, 2.284, -5.555, y, 0);
  // Rubber dragged off the pallets into the traffic lane.
  const rubber = graphic(1024, 384, c => {
    for (let n = 0; n < 76; n++) {
      const r = 731 + 197 * (n % 2) + Math.sin(23 * n) * 12;
      c.beginPath();
      c.arc(711, -660, r, 1.31 + Math.abs(Math.cos(n)) * 0.24, 2.22 + Math.sin(n * 5) * 0.41);
      c.strokeStyle = n % 4 === 1 ? '#eacc9732' : '#201c1657';
      c.lineWidth = 1 + n % 3;
      c.stroke();
    }
  });
  rubber.transparent = true;
  rubber.alphaTest = 0;
  rubber.depthWrite = false;
  rubber.opacity = 0.39;
  plate(rubber, 4.23, 1.59, 0.46, 0.006, 0, 0, -Q);
  for (let i = 0; i < 11; i++) slab(gold, 0.312, 0.004, 0.076, -5.432, 0.003, (i - 5) * 0.167, 0, -0.565);
}

// A shallow fenced transformer recess on the blind end. The moving gate
// to dispatch stays opposite it, on the other side of the W6 door.
function transformer(pb: PieceBuilder) {
  const { slab, bar } = forge(pb);
  for (const s of [-1, 1]) {
    const z = s * 0.83;
    bar(copper, 0.157, 3.485, 0.15, z, 3.485, 3.18, z, 16);
    for (const y of [0.26, 0.97, 1.91, 2.79]) bar(zinc, 0.18, 3.485, y, z, 3.485, y + 0.076, z, 16);
    slab(green, 0.181, 3.4, 0.137, 2.675, 1.7, s * 1.052);
    slab(iron, 0.918, 3.34, 0.044, 3.161, 1.67, s * 1.086);
    slab(zinc, 0.025, 3.31, 0.025, 2.582, 1.658, s * 0.999);
    for (const y of [0.14, 0.88, 1.92, 2.78, 3.148]) {
      bar(brass, 0.028, 2.594, y, s * 1.05, 2.552, y, s * 1.05, 6);
    }
  }
  slab(iron, 0.196, 0.41, 2.24, 2.675, 3.073, 0);
  slab(iron, 0.193, 0.068, 2.21, 2.675, 0.034, 0);
  for (let i = -8; i < 9; i++) slab(rim, 0.049, 2.84, i % 4 ? 0.024 : 0.049, 2.645, 1.446, i * 0.122);
  for (let n = 0; n < 19; n++) slab(iron, 0.041, 0.028, 2.04, 2.652, 0.148 * n + 0.168, 0);
  for (let j = -4; j <= 4; j++) slab(gold, 1.051, 0.006, 0.13, 2.07, 0.005, j * 0.257, 0, -0.482);
  pb.solid(2.584, 0, -1.12, 3.75, 3.52, 1.12, 'metal');
}

export const transfer: PieceDef = {
  id: 'ep02_freight_transfer', family: 'prop', footprint: [0, 0],
  generate(p, rng) {
    const pb = new PieceBuilder();
    const entry = p.entry === true;
    const roof = entry ? 3.4 : 3.6;
    services(pb, entry, roof);
    const { slab, bar } = forge(pb);
    if (entry) {
      entrance(pb, rng);
    } else {
      bank(pb, rng, -1.9, 5, 1.143, ['PORT', 'DIVE', 'LOGS', 'A-04', 'A-05']);
      bank(pb, rng, 1.09, 3, 1.143, ['B-01', 'B-02', 'B-03']);
      bank(pb, rng, 3.08, 2, 1.143, ['C-01', 'C-02']);
      terminal(pb, at(1.31, 0, -1.255));
      pb.solid(0.5, 0, -1.65, 2.12, 1.75, -0.65, 'metal');
      pb.solid(1.19, 0, -0.86, 1.64, 0.95, -0.3, 'metal');
      transformer(pb);
      for (let i = -3; i <= 3; i++) slab(gold, 1.18, 0.004, 0.175, -3.39, 0.004, i * 0.34, 0, -0.52);
    }
    const sources = entry ? [[-4.47, 3.1], [-1.36, 3.1], [1.89, 3.1], [4.86, 3.1]] as const
      : [[-3.37, 2.97], [0.39, 3.24], [3.21, 2.25]] as const;
    for (const [x, y] of sources) {
      const bulb = fixtureMaterial(0xffcd8a, 0.9);
      bar(iron, 0.035, x, roof - 0.035, 0, x, y + 0.08, 0);
      cageLamp(pb, at(x, y, 0), bulb, 0.134);
      // Keep the unshadowed bounce clear of the wire cage and the mint lintel.
      const bounce = entry ? x < -4 : x < 1;
      pb.light([x, y - (bounce ? 0.54 : 0.227), bounce ? -0.27 : 0], 'wall', 0, undefined, { embedded: true, emissive: bulb });
    }
    return pb.build();
  },
};

// Individual band irons, nail heads and skewed dockets on the cases closest to the player.
export const consignment: PieceDef = {
  id: 'ep02_freight_consignment', family: 'prop', footprint: [0, 0],
  generate(p, rng) {
    const pb = new PieceBuilder();
    const tall = p.tall === true;
    const { slab, bar, plate } = forge(pb);
    pallet(pb, 0, 0, 0, 1.56, 0.77);
    const packing = (x: number, y: number, w: number, h: number, d: number, id: string) => {
      crate(pb, x, y, 0, w, h, d);
      const z = -d / 2;
      for (const s of [-1, 1]) {
        const end = x + (w / 2 - 0.039) * s;
        slab(iron, 0.079, h, 0.014, end, y + h / 2, z - 0.005);
        slab(iron, 0.013, h, 0.079, x + s * w / 2, y + h / 2, z + 0.033);
        for (const v of [0.047, h * 0.5, h - 0.051]) bar(zinc, 0.012, end, y + v, z, end, y + v, z - 0.023, 6);
      }
      for (let i = 0; i < 9; i++) {
        const yy = rng.range(y + 0.1, y + h - 0.11);
        slab(timber, w - 0.16, 0.005, 0.002, x, yy, z + 0.021, 0, 0, rng.range(-0.016, 0.016));
      }
      plate(stamp(id, 3.2, '#c6b89a', '#28221b'), 0.264, 0.083, x - w * 0.18, y + h * 0.63, z - 0.003, Math.PI);
      plate(stamp('↑↑', 1.43, '', '#201a15'), 0.14, 0.11, x + w / 2 + 0.002, y + h * 0.63, 0, Q);
      pb.solidC(x, y + h / 2, 0, w, h, d, 'metal');
    };
    if (tall) {
      packing(-0.29, 0.14, 0.892, 1.32, 0.742, 'FC 29');
      packing(-0.315, 1.46, 0.668, 0.534, 0.655, 'TAG');
      packing(0.437, 0.14, 0.496, 0.764, 0.729, '08');
    } else {
      packing(0, 0.14, 1.472, 0.75, 0.721, 'C-24');
      packing(0.183, 0.89, 0.852, 0.767, 0.636, 'T 19');
    }
    pb.solid(-0.78, 0, -0.385, 0.78, 0.14, 0.385, 'metal');
    return pb.build();
  },
};
