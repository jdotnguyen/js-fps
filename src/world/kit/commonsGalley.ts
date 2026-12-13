import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { commonsFinish } from './commonsHall.ts';
import { at, cylinderBetween, pipe, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const ceramic = new THREE.MeshStandardMaterial({ color: 0xeee3cc, roughness: 0.35 });
ceramic.userData.flat = true;

/** Ep01 station overhaul D4. The lower worktop stays at the height of Bram's tray and radio. */
export function galleyCounter(pb: PieceBuilder, m: Materials, w: number): void {
  const { cream, green } = commonsFinish(m);
  pb.add(slab(w - 0.04, 0.11, 0.53), m.steelDark, at(0, 0.055, 0));
  pb.add(slab(w, 0.76, 0.57), m.steelDark, at(0, 0.49, 0.015));
  pb.add(rounded(w + 0.024, 0.06, 0.638, 0.014, 1), m.steelBrushed, at(0, 0.89, -0.006));
  pb.add(slab(w, 1.47, 0.024), m.steelBrushed, at(0, 1.65, 0.284));
  pb.add(slab(w, 0.078, 0.058), m.steelDark, at(0, 0.96, 0.253));
  const n = Math.round(w / 0.6);
  const bay = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * bay;
    pb.add(rounded(bay - 0.009, 0.742, 0.036, 0.009, 1), green, at(x, 0.49, -0.286));
    pb.add(slab(0.19, 0.02, 0.03), m.steelBrushed, at(x, 0.775, -0.319));
    if (Math.abs(x) < 1.32) continue;
    pb.add(slab(bay - 0.005, 0.51, 0.31), m.steelDark, at(x, 2.1, 0.114));
    pb.add(rounded(bay - 0.011, 0.5, 0.035, 0.01, 1), cream, at(x, 2.1, -0.052));
    pb.add(slab(0.023, 0.147, 0.032), m.steelBrushed, at(x + (i % 2 ? -1 : 1) * (bay / 2 - 0.06), 1.985, -0.085));
    pb.solid(x - bay / 2, 1.845, -0.1, x + bay / 2, 2.355, 0.27);
  }
  // The prep rail sits between the cupboards. Keep the sink clear of the tray at local x = 0.2.
  pb.add(rounded(2.91, 0.143, 0.44, 0.015, 1), m.steelBrushed, at(0, 2.285, 0.04));
  pb.add(cylinderBetween(V(-1.46, 2.145, 0.115), V(1.46, 2.145, 0.115), 0.016), m.steelDark);
  for (const x of [-1.1, -0.71, -0.33, 0.45, 0.86, 1.22]) {
    const r = Math.abs(x) < 0.5 ? 0.113 : 0.151;
    pb.add(rounded(0.035, 0.29, 0.03, 0.01, 1), m.steelDark, at(x, 2.02, 0.094));
    pb.add(new THREE.TorusGeometry(0.03, 0.006, 5, 10), m.steelBrushed, at(x, 2.145, 0.114, 0, PI / 2));
    pb.add(lathe([[0, 0], [r * 0.78, 0], [r, 0.048], [r * 0.94, 0.052], [r * 0.76, 0.01], [0, 0.01]], 16),
      x < 0 ? m.steelDark : m.steelBrushed, at(x, 1.82, 0.09, PI / 2));
  }
  pb.add(rounded(0.72, 0.025, 0.437, 0.012, 1), m.steelBrushed, at(-0.77, 0.93, -0.052));
  pb.add(rounded(0.641, 0.009, 0.358, 0.004, 1), m.steelDark, at(-0.77, 0.945, -0.052));
  pb.add(pipe([V(-0.77, 0.92, 0.19), V(-0.77, 1.32, 0.19), V(-0.77, 1.34, -0.045), V(-0.77, 1.22, -0.05)], 0.021), m.steelBrushed);
  pb.solid(-w / 2, 0, -0.325, w / 2, 0.92, 0.31, 'metal');
  pb.nav(0, 0, -0.92);
}

function dishes(pb: PieceBuilder, x: number, z: number, count: number, r: number): void {
  const plate = lathe([[0, 0], [r * 0.62, 0], [r, 0.023], [r, 0.029], [r * 0.6, 0.012], [0, 0.012]], 16);
  for (let i = 0; i < count; i++) pb.add(plate, ceramic, at(x, 0.9 + i * 0.017, z));
}

function urn(pb: PieceBuilder, m: Materials, x: number): void {
  const base = at(x, 0.9, 0.075);
  pb.add(lathe([[0, 0], [0.162, 0], [0.159, 0.035], [0.118, 0.055], [0.118, 0.13], [0.154, 0.139], [0.154, 0.173]], 24), m.black, base);
  pb.add(lathe([[0.145, 0.16], [0.15, 0.182], [0.15, 0.586], [0.156, 0.59], [0.156, 0.605]], 24), m.steelBrushed, base);
  pb.add(lathe([[0.158, 0.602], [0.158, 0.621], [0.101, 0.646], [0.035, 0.65], [0.035, 0.684], [0, 0.684]], 24), m.black, base);
  for (const s of [-1, 1]) {
    pb.add(pipe([V(0.14 * s, 0.518, 0), V(0.198 * s, 0.518, 0), V(0.198 * s, 0.4, 0), V(0.14 * s, 0.4, 0)], 0.015, 1, 7), m.black, base);
  }
  pb.add(cylinderBetween(V(0, 0.212, -0.136), V(0, 0.212, -0.247), 0.016), m.steelBrushed, base);
  pb.add(cylinderBetween(V(0, 0.17, -0.235), V(0, 0.293, -0.235), 0.012), m.black, base);
  pb.add(rounded(0.071, 0.024, 0.025, 0.008, 1), m.black, base.clone().multiply(at(0, 0.293, -0.235)));
}

/** An open run of hot wells. Only the urn rises above the plates at the end of the pass. */
export function breakfastPass(pb: PieceBuilder, m: Materials, rng: Rng, w: number, pans: number): void {
  const { green, cream } = commonsFinish(m);
  pb.add(slab(w - 0.08, 0.105, 0.62), m.steelDark, at(0, 0.053, 0));
  pb.add(slab(w - 0.04, 0.75, 0.72), m.steelDark, at(0, 0.48, 0));
  pb.add(rounded(w, 0.105, 0.79, 0.017, 1), m.steelBrushed, at(0, 0.8475, 0));
  for (const s of [-1, 1]) {
    pb.add(slab(0.02, 0.69, 0.73), green, at(s * (w / 2 - 0.01), 0.45, 0));
    const bays = Math.round(w / 0.75);
    const width = (w - 0.06) / bays;
    for (let i = 0; i < bays; i++) {
      const x = (i - (bays - 1) / 2) * width;
      pb.add(rounded(width - 0.01, 0.68, 0.03, 0.008, 1), s < 0 ? cream : m.steelBrushed, at(x, 0.45, 0.37 * s));
      pb.add(slab(width - 0.074, 0.055, 0.01), m.steelDark, at(x, 0.708, 0.389 * s));
      for (let j = 0; j < 2; j++) {
        pb.add(slab(width - 0.074, 0.009, 0.01), m.steelBrushed, at(x, 0.7 + j * 0.017, 0.395 * s));
      }
    }
  }
  for (const z of [-0.47, -0.549, -0.63]) {
    pb.add(cylinderBetween(V(-w / 2 + 0.04, 0.815, z), V(w / 2 - 0.04, 0.815, z), 0.016), m.steelBrushed);
  }
  for (const x of [-1, -0.333, 0.333, 1]) {
    pb.add(slab(0.034, 0.043, 0.27), m.steelBrushed, at(x * (w / 2 - 0.08), 0.782, -0.515));
  }
  // One folded tea towel over the near rail with woven end stripes.
  pb.add(rounded(0.31, 0.436, 0.05, 0.024, 1), ceramic, at(w / 2 - 0.4, 0.624, -0.631));
  for (const y of [0.445, 0.465]) pb.add(slab(0.308, 0.008, 0.006), green, at(w / 2 - 0.4, y, -0.657));
  const colours = [0xd88536, 0xf0bd46, 0x893923, 0xe7c68b, 0x748234];
  const bay = (w - 1.07) / pans;
  const morsel = new THREE.IcosahedronGeometry(1, 0);
  for (let i = 0; i < pans; i++) {
    const x = w / 2 - 0.067 - (i + 0.5) * bay;
    const food = new THREE.MeshStandardMaterial({ color: colours[i % colours.length]!, roughness: 0.5 });
    food.userData.flat = true;
    pb.add(rounded(bay - 0.01, 0.06, 0.602, 0.017, 1), m.steelBrushed, at(x, 0.928, 0.012));
    pb.add(rounded(bay - 0.043, 0.023, 0.56, 0.01, 1), m.steelDark, at(x, 0.951, 0.012));
    pb.add(rounded(bay - 0.075, 0.026, 0.527, 0.01, 1), food, at(x, 0.957, 0.012));
    for (let k = 0; k < 37; k++) {
      const width = rng.range(0.028, 0.049);
      const place = at(x + rng.range(0.09 - bay / 2, bay / 2 - 0.09), 0.978, rng.range(-0.196, 0.219), 0, rng.range(-0.5, 0.5));
      pb.add(morsel, food, place.scale(V(width, 0.027, i === 2 ? 0.092 : width)));
    }
    pb.add(cylinderBetween(V(x, 0.996, 0.073), V(x + 0.101, 1.147, 0.306), 0.011, 6), m.steelBrushed);
    pb.add(new THREE.SphereGeometry(0.055, 8, 6).scale(1, 0.35, 1.45), m.steelBrushed, at(x, 1.005, 0.071));
  }
  const end = -w / 2;
  urn(pb, m, end + 0.348);
  dishes(pb, end + 0.759, 0.135, 12, 0.14);
  dishes(pb, end + 0.735, -0.177, 7, 0.125);
  dishes(pb, end + 0.192, -0.239, 5, 0.107);
  pb.solid(end, 0, -0.66, -end, 0.98, 0.395, 'metal');
  pb.solid(end + 0.185, 0.98, -0.086, end + 0.51, 1.54, 0.235);
  for (const s of [-1, 1]) pb.spot('lean_counter', s * Math.min(0.8, w * 0.22), 0, -1.05, PI);
  pb.nav(0, 0, -1.29);
}
