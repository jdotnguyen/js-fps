import { fixtureMaterial } from '../../../../render/materials.ts';
import { at, pipe } from '../../geom.ts';
import type { PieceBuilder } from '../../types.ts';
import { crate, pallet } from './cargo.ts';
import { V, brass, cageLamp, copper, forge, gold, green, iron, stamp, zinc } from './foundry.ts';

// The return at the left of the entrance is a barred receiving bay. All
// parts share the apron origin, alongside the door and out of the chase.
export function bondedBay(pb: PieceBuilder) {
  const { slab, panel, bar, plate } = forge(pb);
  const x = -0.76, front = 10.29;
  slab(green, 3.89, 0.26, 1.4, x, 3.937, front + 0.665);
  panel(iron, 3.91, 0.862, 0.224, x, 3.511, front);
  slab(iron, 3.8, 0.131, 0.149, x, 0.076, front);
  for (const s of [-1, 1]) {
    const side = x + s * 1.788;
    slab(green, 0.211, 3.92, 1.368, side, 1.96, front + 0.671);
    slab(zinc, 0.095, 3.055, 0.124, side - s * 0.11, 1.539, front - 0.063);
    for (const y of [0.16, 0.752, 1.571, 2.63, 3.024]) {
      bar(brass, 0.028, side, y, front + 0.006, side, y, front - 0.067, 6);
    }
    const bx = side - s * 0.086;
    panel(iron, 0.302, 0.045, 0.304, bx, 0.023, front - 0.326);
    bar(gold, 0.103, bx, 0.044, front - 0.326, bx, 1.09, front - 0.326, 16);
    for (const y of [0.083, 0.865, 1.041]) bar(iron, 0.107, bx, y, front - 0.326, bx, y + 0.023, front - 0.326, 16);
    pb.solid(bx - 0.125, 0, front - 0.451, bx + 0.125, 1.09, front - 0.201, 'metal');
    for (const dx of [-0.31, 0.31]) {
      const px = x + s * 0.808 + dx;
      slab(iron, 0.056, 3.096, 0.057, px, 1.554, front);
    }
    pallet(pb, x + s * 0.812, 0, front + 0.687, 1.45, 1.094);
    crate(pb, x + s * 0.812, 0.14, front + 0.687, 1.31, s > 0 ? 0.671 : 1.183, 0.953);
    if (s > 0) crate(pb, x + 0.819, 0.811, front + 0.711, 0.837, 0.625, 0.873);
  }
  pb.solid(x - 1.905, 0, front - 0.084, x + 1.905, 4.067, front + 1.247, 'metal');
  for (let j = -13; j <= 13; j++) {
    slab(iron, 0.015, 2.974, 0.027, x + j * 0.119, 1.604, front + 0.036);
    if (j % 2 === 0) slab(gold, 0.102, 0.004, 0.563, x + j * 0.121, 0.004, front - 0.439, 0, -0.48);
  }
  for (let n = 0; n < 36; n++) {
    slab(n % 5 === 0 ? zinc : iron, 3.391, 0.019, 0.042, x, 0.196 + n * 0.081, front + 0.017);
  }
  plate(stamp('A   /   BONDED STORES', 6.7, '#233e36', '#eed7a7', 0.09),
    2.884, 0.46, x, 3.628, front - 0.116, Math.PI);
  panel(iron, 0.219, 0.352, 0.12, x + 1.809, 1.27, front - 0.051);
  bar(copper, 0.045, x + 1.809, 1.268, front - 0.099, x + 1.809, 1.268, front - 0.164);
  for (let i = 0; i < 4; i++) {
    const px = x + 1.841 + i * 0.071, y = 4.41 + i * 0.078;
    pb.add(pipe([new V(px, 1.366 + i * 0.22, front - 0.049), new V(px, y - 0.43, front - 0.049),
      new V(px - 0.049, y - 0.12, front - 0.049), new V(px - 0.169, y - 0.026, front - 0.049),
      new V(px - 0.34, y, front - 0.049), new V(x - 1.705, y, front - 0.049),
      new V(x - 2.01 - i * 0.072, y + 0.148, front - 0.049),
      new V(x - 2.01 - i * 0.072, 6.81, front - 0.049)], 0.027, 1, 8), i === 1 ? copper : iron);
  }
  for (const dx of [-1.526, -0.52, 0.96]) {
    slab(iron, 0.058, 0.493, 0.071, x + dx, 4.474, front - 0.059);
    bar(iron, 0.024, x + dx, 4.237, front - 0.042, x + dx, 4.011, front + 0.072);
  }
  for (const y of [1.632, 2.24, 2.99, 3.773]) slab(iron, 0.366, 0.045, 0.087, x + 1.931, y, front - 0.062);
  panel(iron, 0.288, 0.953, 0.242, x + 2.015, 1.605, front - 0.012);
  bar(iron, 0.036, x, 3.934, front + 0.361, x, 2.91, front + 0.361);
  const honey = fixtureMaterial(0xffae50, 1.23);
  cageLamp(pb, at(x, 2.813, front + 0.361), honey, 0.146);
  pb.light([x, 2.331, front + 0.649], 'wall', 0, undefined, { embedded: true, emissive: honey });
  const pilot = fixtureMaterial(0xd83a20, 1.2);
  panel(iron, 0.243, 0.211, 0.224, x, 3.23, front - 0.111);
  cageLamp(pb, at(x, 3.104, front - 0.255), pilot, 0.103);
  pb.light([x + 0.28, 2.981, front - 0.604], 'wall', 0, undefined, { embedded: true, emissive: pilot });
}
