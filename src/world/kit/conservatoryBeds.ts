import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { at, type MergeBuilder } from './geom.ts';
import { gardenSection } from './conservatoryGarden.ts';
import { borderMaterial, cell } from './conservatoryBotany.ts';

// Distance from the throat, height, and half width along a recurved tepal.
const lilyProfile = [
  [.024, 0, .07], [.12, .37, .15], [.31, .67, .24], [.59, .88, .31],
  [.84, .91, .29], [1.01, .74, .22], [1.05, .38, .1],
] as const;

/** One indexed mesh for the flowering plants and their understorey. Keep
 * the layout stream independent of the detail on each individual plant. */
export function floweringBorders(floor: number, mb: MergeBuilder, fern: THREE.Material,
  onPath: (x: number, z: number) => boolean): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const rng = new Rng('cons:daylilies');
  const detail = new Rng('cons:growth');
  const xyz: number[] = [], rgb: number[] = [], uv: number[] = [], indices: number[] = [];
  const tau = Math.PI * 2;
  const green = [0x588023, 0x9aa535, 0x1f6043, 0x55853b, 0x397332];
  const petal = [0xff781e, 0xf95318, 0xffac21];
  const color = new THREE.Color();
  const point = (x: number, y: number, z: number, tint: number, value: number,
    tile: number = cell.leaf, u = .5, v = .5) => {
    xyz.push(x, y, z);
    // Canvas tiles run top to bottom, growth runs from the base to the tip.
    uv.push((tile % 2 + .02 + u * .96) * .5, (1 - Math.floor(tile / 2) + .02 + v * .96) * .5);
    color.setHex(tint).multiplyScalar(value);
    rgb.push(color.r, color.g, color.b);
  };

  function stem(x: number, z: number, dx: number, dz: number, height: number, width: number): void {
    for (let j = 0; j <= 3; j++) {
      const a = j * tau / 3;
      const u = Math.cos(a) * width, v = Math.sin(a) * width;
      const i = xyz.length / 3;
      point(x + u, 0, z + v, 0x496020, .39);
      point(x + dx + u, height, z + dz + v, 0x91ae34, .84);
      if (j) indices.push(i - 2, i, i + 1, i - 2, i + 1, i - 1);
    }
  }

  // Folded leaves, with alternating rolls, a drooping tip and a bright rib.
  function blade(x: number, y: number, z: number, a: number, length: number,
    rise: number, bend: number, width: number, tint: number): void {
    const dx = Math.cos(a), dz = Math.sin(a);
    const twist = detail.range(-.78, .78), sway = detail.range(-.33, .33) * length;
    for (let j = 0; j <= 3; j++) {
      const t = j / 3;
      const span = Math.sin(t * Math.PI);
      const reach = length * t * (.52 + .48 * t);
      const w = width * (.16 + span);
      const h = y + rise * t + span * bend;
      for (let side = -1; side <= 1; side++) {
        const i = xyz.length / 3;
        const across = side * w + t * t * sway;
        const roll = side * twist * t + (side === 0 ? .25 : 0);
        point(x + dx * reach - dz * across, h + roll * w, z + dz * reach + dx * across,
          tint, (.11 + .99 * t) * (side === 0 ? 1.55 : 1.09), cell.leaf, .5 + side * .5, t);
        if (j && side > -1) indices.push(i - 4, i - 3, i, i - 4, i, i - 1);
      }
    }
  }

  // Orient a floret tangentially to its flower head. Each has four rounded
  // sepals and a pollen centre. Overlap at the shoulders hides the stem.
  function floret(x: number, y: number, z: number, a: number, rise: number, size: number, tint: number): void {
    const start = xyz.length / 3;
    const span = Math.sqrt(1 - rise * rise);
    const dx = Math.cos(a), dz = Math.sin(a);
    const twist = detail.range(0, tau);
    const brightness = detail.range(.51, .85) * (.77 + .39 * rise);
    for (const u of [-1, 1]) for (const v of [-1, 1]) {
      const along = size * (u * Math.cos(twist) - v * Math.sin(twist));
      const across = size * (u * Math.sin(twist) + v * Math.cos(twist));
      point(x + dx * rise * along - dz * across, y - span * along, z + dz * rise * along + dx * across,
        tint, brightness * (1 - .21 * along / size), cell.floret, .5 + .5 * u, .5 + .5 * v);
    }
    indices.push(start, start + 1, start + 2, start + 1, start + 3, start + 2);
  }

  function bloom(x: number, z: number, height: number, white: boolean): void {
    const tint = white ? 0xfff4dd : rng.pick(petal);
    const phase = rng.range(0, tau);
    const dx = detail.range(-.095, .095), dz = detail.range(-.095, .095);
    stem(x, z, dx, dz, height, .005);
    x += dx;
    z += dz;
    if (white) {
      for (let j = 0; j < 15; j++) {
        const a = phase + j * 2.4, r = Math.sqrt(j) * .021;
        floret(x + r * Math.cos(a), height + .034 - .003 * j, z + r * Math.sin(a), a, 1 - j / 19, .032, tint);
      }
      return;
    }
    const size = detail.range(.116, .159);
    const tilt = detail.range(.22, .73);
    for (let j = 0; j < 6; j++) {
      const a = phase + j * tau / 6;
      const u = Math.cos(a), v = Math.sin(a);
      const spread = size * detail.range(.87, 1.13);
      const roll = detail.range(-.44, .44);
      const curl = .14 * Math.cos(a * 3 + phase);
      // Narrow gold throat, flaring shoulders and swept-back tips.
      for (const [k, [reach, rise, half]] of lilyProfile.entries()) {
        const t = k / (lilyProfile.length - 1);
        const along = spread * reach;
        const h = spread * (rise + t * tilt * v + t * t * curl);
        const width = spread * half * (j % 2 ? .84 : 1.12);
        for (let side = -1; side <= 1; side++) {
          const i = xyz.length / 3;
          const fold = (side === 0 ? -.17 : .18) + side * roll * t;
          const across = side * width + spread * roll * t * t * .54;
          point(x + u * along - v * across, height + h + width * fold, z + v * along + u * across,
            k < 2 ? 0xffcd32 : tint, .69 + .53 * t, cell.petal, .5 + side * .5, t);
          if (k && side > -1) indices.push(i - 4, i - 3, i, i - 4, i, i - 1);
        }
      }
      const i = xyz.length / 3;
      const tip = height + spread * (1.31 + .2 * v);
      for (const s of [-1, 1]) {
        point(x + v * s * .002, height, z - u * s * .002, 0xffef94, 1.2);
        point(x + u * spread * .27 + s * .0015 * v, tip, z + v * spread * .27 - s * .0015 * u, 0xffda5d, 1.35);
      }
      indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      for (const s of [-1, 1]) point(x + u * spread * .27 + s * .009 * v, tip + .008,
        z + v * spread * .27 - s * .009 * u, 0x9e3812, .92);
      indices.push(i + 1, i + 4, i + 5);
    }
  }
  // Fold the fronds down their midrib, fanning each rosette out differently.
  // The base stays in the soil even when the tips hang over a stone.
  const fernRng = new Rng('cons:fronds');
  function rosette(x: number, z: number, size: number): void {
    if (onPath(x, z)) return;
    const phase = fernRng.range(0, tau);
    for (let f = 0; f < 9; f++) {
      const reach = size * fernRng.range(0.39, 0.83);
      const lift = size * fernRng.range(0.53, 0.92);
      const fall = f < 3 ? 0.15 : fernRng.range(0.44, 0.78);
      const curl = fernRng.range(-0.32, 0.32);
      const g = new THREE.PlaneGeometry(1, 1, 2, 6);
      const pos = g.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const t = pos.getY(i) + 0.5, side = pos.getX(i);
        pos.setXYZ(i, reach * t * (0.36 + 0.64 * t),
          lift * (Math.sin(t * 1.65) - t * t * fall) - Math.abs(side) * .075 + side * curl * t * .49,
          size * (curl * t * t + side * 0.28));
      }
      g.computeVertexNormals();
      mb.add(g, fern, at(x, floor, z, 0, phase + f * 2.4));
    }
  }

  function hydrangea(x: number, z: number, h: number, tint: number): void {
    if (onPath(x, z)) return;
    cluster(x, z, h * 1.32, 0);
    for (let head = 0; head < 4; head++) {
      const a = head * 2.4;
      const dx = Math.sin(a) * .19, dz = Math.cos(a) * .19;
      const y = h * (1 - head * .092), r = .154 - head * .007;
      stem(x, z, dx, dz, y, .009);
      for (const s of [-1, 1]) {
        blade(x + dx * .71, y * .71, z + dz * .71, a + s * 1.44, .3, .07, .11, .095, 0x367238);
      }
      for (let j = 0; j < 61; j++) {
        const angle = j * 2.4 + a, rise = 1 - j / 41;
        const span = Math.sqrt(1 - rise * rise);
        const reach = r * detail.range(.93, 1.05);
        floret(x + dx + reach * span * Math.cos(angle), y + reach * rise,
          z + dz + reach * span * Math.sin(angle), angle, rise, r * detail.range(.31, .38), tint);
      }
    }
  }

  // Fans of low branching sprigs break up the mulch beside the irrigation
  // header. Each bends away from its base with lighter new growth at the top.
  const ground = new Rng('cons:bed-edge');
  function carpet(x: number, z: number, size: number): void {
    if (onPath(x, z)) return;
    const phase = ground.range(0, tau);
    for (let j = 0; j < 6; j++) {
      const a = phase + j * 2.4;
      const dx = Math.cos(a), dz = Math.sin(a);
      const reach = size * ground.range(.48, 1.2);
      const lift = size * ground.range(.56, 1.22);
      const tint = ground.pick([0x829931, 0x426b34, 0x466321, 0x54834b]);
      for (let k = 0; k <= 2; k++) {
        const t = k * .5;
        for (const side of [-1, 1]) {
          const i = xyz.length / 3, w = size * .69 * side;
          point(x + dx * reach * t - dz * w, lift * t * (1.78 - .78 * t) - .016,
            z + dz * reach * t + dx * w, tint, .16 + t * 1.32, cell.cover, .5 + side * .5, t);
          if (k && side === 1) indices.push(i - 3, i - 2, i, i - 3, i, i - 1);
        }
      }
    }
  }

  function cluster(x: number, z: number, size: number, flowers: number): void {
    if (onPath(x, z)) return;
    const phase = rng.range(0, tau);
    const strap = flowers === 3 || detail.chance(.32);
    for (let j = 0; j < 12; j++) {
      const reach = rng.range(.25, .65) * size;
      const width = rng.range(.035, .098) * size;
      const tint = rng.pick(green);
      // Retain the original twelve planting samples so thinning the leaves
      // does not move any of the established clusters further down the path.
      if (j < 9) blade(x, -.028, z, phase + j * 2.4, reach,
        size * (strap ? .82 : .68) - reach * .82, size * detail.range(.17, .34),
        width * (strap ? .49 : 1.16), tint);
    }
    for (let i = 0; i < flowers; i++) {
      bloom(x + Math.cos(phase + i * 2.4) * .14, z + Math.sin(phase + i * 2.4) * .14,
        size * rng.range(.65, .98), flowers > 4);
    }
    carpet(x + ground.range(-.27, .27), z + ground.range(-.27, .27), ground.range(.22, .43));
  }
  for (const side of [-1, 1]) {
    for (let z = 5.7; z < 22.2; z += 0.32) {
      if (Math.abs(z - 9.65) < 1.6) continue;
      const p = gardenSection(z);
      cluster(p.x + side * (p.half + rng.range(0.51, 0.91)), z, rng.range(0.53, 1.13), rng.chance(0.24) ? 3 : 0);
    }
    for (let x = -6.6; x < 7.4; x += 0.3) {
      if (Math.abs(x) < 2.1 || Math.abs(x + 4.7) < 1.22) continue;
      const z = 9.65 + side * rng.range(1.64, 2.16);
      cluster(x, z, rng.range(0.57, 1.12), rng.chance(0.32) ? 5 : 0);
    }
    for (let x = -18; x < -7; x += 0.35) {
      const dz = Math.sqrt(Math.max(0, 6.5 ** 2 - (x + 12.5) ** 2));
      cluster(x, 9 + side * dz, rng.range(0.8, 1.38), rng.chance(0.32) ? 4 : 0);
    }
  }
  // The two pockets either side of the terrace entrance stay low and open.
  for (const side of [-1, 1]) {
    for (let n = 0; n < 12; n++) {
      const z = 9.65 + side * (1.79 + n * 0.22);
      const edge = -12.5 + Math.sqrt(6.55 ** 2 - (z - 9) ** 2);
      cluster(edge + rng.range(0.06, 0.64), z, rng.range(0.64, 1.13), n % 3 === 0 ? 6 : 3);
    }
  }
  for (let z = 2.5; z < 7.5; z += 0.28) cluster(9.45, z, rng.range(0.54, 1.03), rng.chance(0.5) ? 3 : 0);
  for (const side of [-1, 1]) {
    for (const z of [6.1, 7.5, 11.84, 13.35, 15.86, 17.5, 19.4, 20.9]) {
      const p = gardenSection(z);
      // Give the labels at 7, 14 and 20 metres room in front of the fronds.
      const setback = z === 7.5 || z === 13.35 || z === 20.9 ? 1.14 : .77;
      rosette(p.x + side * (p.half + setback), z, fernRng.range(.81, 1.15));
    }
    for (const x of [-5.84, -3.32, 3.2, 4.8, 6.53]) rosette(x, 9.65 + side * 1.94, 1.05);
  }
  for (const z of [3.7, 5.16, 6.6]) rosette(9.35, z, 1.12);
  for (const [x, z, h] of [[-5.8, 7.3, 0.93], [-3.85, 12.32, 0.7], [-3.55, 13.8, 0.85],
    [3.25, 7.43, 0.85], [6.53, 6.87, 1.04], [8.8, 5.81, 0.71], [2.8, 15.35, 0.88],
    [-3.85, 17.16, 1.13], [1.77, 18.21, 0.95], [-2.93, 20.03, 0.92]] as const) {
    hydrangea(x, z, h, h > 1 ? 0xae8fc7 : 0xffebca);
  }
  // Thread low planting between the flowers and the kerb, leaving breaks
  // at the crossing, the ramp and the stairhead.
  for (const side of [-1, 1]) {
    for (let z = 5.9; z < 22; z += .34) {
      if (Math.abs(z - 9.65) < 1.48) continue;
      const p = gardenSection(z);
      carpet(p.x + side * (p.half + .24), z, ground.range(.15, .26));
      carpet(p.x + side * (p.half + ground.range(1.12, 1.76)), z, ground.range(.32, .56));
    }
    for (let x = -6.5; x < 7.3; x += .35) {
      for (const offset of [1.56, 2.38]) {
        carpet(x, 9.65 + side * offset, ground.range(.17, offset < 2 ? .29 : .49));
      }
    }
  }
  // A staggered bank steps down towards the bench, clear of the stair rail.
  for (let row = 0; row < 4; row++) {
    for (let x = 4.4; x < 9.35; x += .43) {
      const z = 6.88 - row * .51 + ground.range(-.19, .19);
      carpet(x, z, ground.range(.28, .54));
      if (ground.chance(.22)) rosette(x, z, ground.range(.64, 1.04));
    }
  }
  for (const [x, z, h] of [[5.83, 6.49, .86], [7.51, 6.96, .97], [3.02, 12.37, .86],
    [-2.72, 14.26, .88], [3.68, -4.72, .7], [4.22, -4.42, .89]] as const) {
    hydrangea(x, z, h, 0xfff3de);
    rosette(x - .21, z + .15, .81);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, borderMaterial());
  mesh.position.y = floor;
  mesh.name = 'cons_flowering_borders';
  mesh.receiveShadow = true;
  return mesh;
}
