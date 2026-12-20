import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { bladeAxis } from './conservatoryLeaves.ts';
import { COLLAR } from './conservatoryLayout.ts';

type Point = [number, number, number];
type Bough = { radius: number; knots: Point[] };
type Tree = { x: number; z: number; rot: number; scale: number };

// Measured from the foot of each scan at scale one. The first knots sit
// inside the existing forks.
const boughs: Record<string, Bough[]> = {
  island_tree_01: [
    { radius: .245, knots: [
      [-.23, 2.05, .70], [-.39, 2.49, .94], [-.82, 2.85, 1.14], [-1.43, 2.97, 1.02],
      [-2.03, 3.35, 1.18], [-2.68, 3.4, 1.54], [-3.29, 3.78, 1.36], [-4.18, 4.01, 1.71],
    ] },
    { radius: .198, knots: [
      [-.05, 2.39, .97], [-.19, 2.58, 1.32], [-.5, 2.68, 1.71], [-.95, 2.73, 1.94],
      [-1.28, 3.01, 2.23], [-1.92, 3.07, 2.42], [-2.48, 3.45, 2.46], [-2.97, 3.52, 2.9],
    ] },
    { radius: .208, knots: [
      [.03, 2.05, -.76], [-.12, 2.56, -.88], [-.42, 2.86, -1.27], [-1.08, 3.15, -1.47],
      [-1.59, 3.19, -1.78], [-1.93, 3.5, -2.12], [-2.62, 3.74, -2.28], [-3.35, 4.31, -2.18],
    ] },
  ],
  island_tree_02: [
    { radius: .183, knots: [
      [-1.3, 2.23, .99], [-1.45, 2.74, 1.21], [-2.04, 3.17, 1.17], [-2.53, 3.23, 1.43],
      [-3.12, 3.63, 1.48], [-3.64, 3.84, 1.21], [-4.25, 4.44, 1.15], [-5.1, 4.73, 1.46],
    ] },
    { radius: .176, knots: [
      [.34, 2.23, .5], [.51, 2.78, .72], [.55, 3.36, 1.34], [.98, 3.75, 1.91],
      [1.18, 4.19, 2.37], [1.04, 4.49, 3.08], [1.31, 4.56, 3.79], [1.19, 4.97, 4.7],
    ] },
  ],
};

// The second scan already has a broader foot and leans out towards the café.
export const trunkGrowth = (id: string): number => id === 'island_tree_02' ? .11 : .16;

// Widen the lower trunk around the centre line of the scan. Growth depends
// only on position so vertices split at UV seams move together. It tapers to
// zero at the upper branch sockets and stays inside the existing root flare.
export function matureTrunk(source: THREE.BufferGeometry, offset: THREE.Matrix4, roots: number, id: string): THREE.BufferGeometry {
  const g = source.clone().applyMatrix4(offset);
  const pos = g.getAttribute('position');
  const split = id === 'island_tree_02';
  const growth = trunkGrowth(id);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const falloff = 1 - THREE.MathUtils.smoothstep(y, .95, 2.08);
    if (!falloff) continue;
    const foot = 1 - THREE.MathUtils.smoothstep(y, 0, .9);
    const dx = x - (split ? -.08 : -.08 + .19 * foot);
    const dz = z - (split ? .08 : -.08 + .26 * foot);
    const ridge = Math.cos(Math.atan2(dz, dx) * 6 + y * 1.4);
    const width = growth * falloff * (1 + .1 * ridge + foot * (.47 + .26 * ridge));
    const gain = width / Math.max(.34, Math.hypot(dx, dz));
    const grown = new THREE.Vector3(x + dx * gain, 0, z + dz * gain);
    const r = Math.hypot(x, z);
    const limit = roots + THREE.MathUtils.smoothstep(y, .6, 1.5);
    grown.clampLength(0, Math.max(r, limit));
    pos.setXYZ(i, grown.x, y, grown.z);
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  g.userData.scatterOwned = true;
  return g;
}

// One indexed surface per material for the entire walk.
class Surface {
  positions: number[] = [];
  normals: number[] = [];
  uv: number[] = [];
  indices: number[] = [];

  vertex(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number): void {
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.uv.push(u, v);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    g.userData.scatterOwned = true;
    return g;
  }
}

// Rings follow the bend of the branch. Vary the section along its length,
// swelling at the unions and curling a few ridges around the axis. The UV
// strip follows the long grain on the Island Tree 01 bark atlas.
function limb(wood: Surface, curve: THREE.CatmullRomCurve3, radius: number, rings: number, sides: number, root = false): void {
  const frames = curve.computeFrenetFrames(rings, false);
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const axis = curve.getPointAt(t);
    const collar = .08 + .92 * THREE.MathUtils.smoothstep(t, 0, .098);
    const taper = root
      ? radius * (1 - t * t * .92) * (.91 + .089 * Math.sin(23 * t) + .06 * Math.cos(37 * t)) * collar
      : radius * (1 - .975 * t) * (.97 + .092 * Math.sin(28 * t)) * collar;
    for (let j = 0; j <= sides; j++) {
      const a = 2 * Math.PI * j / sides;
      const n = frames.normals[i]!.clone().multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i]!, Math.sin(a));
      const flutes = .09 * Math.sin(3 * a + 5 * t) + .045 * Math.cos(5 * a - 7 * t);
      const r = taper * (1 + (root ? 1.85 : 1) * flutes);
      const v = wood.positions.length / 3;
      wood.vertex(axis.clone().addScaledVector(n, r), n, .604 + .181 * j / sides, .41 - .274 * t);
      if (i && j) {
        const k = v - sides - 1;
        wood.indices.push(k - 1, k, v, k - 1, v, v - 1);
      }
    }
  }
}

// Roots in bed coordinates. The big tree above the basin has raised soil.
// Only the sides facing the planting beds can spill over that steel rim.
const rootAngles = [
  { angle: .12 }, { angle: .87, spill: true }, { angle: 1.71 }, { angle: 2.17 },
  { angle: 2.96 }, { angle: 3.64, spill: true }, { angle: 4.81 }, { angle: 5.58, spill: true },
];
const rootRings = 20, rootSides = 12, feederRings = 12, feederSides = 7;
const moundRings = 12, moundSides = 64;
const clumps = 36;
const inCollar = (tree: Tree) => tree.x === COLLAR.x && tree.z === COLLAR.z;
export function rootTriangles(tree: Tree): number {
  return rootAngles.length * (2 * rootRings * rootSides + 4 * feederRings * feederSides) +
    (inCollar(tree) ? 2 * moundRings * moundSides + clumps * leavesPerRosette * bladeTris : 0);
}

// Uneven moss banks between the roots, disappearing into the soil at the lip.
function mossBank(wood: Surface, leaves: Surface, soil: number): void {
  for (let i = 0; i <= moundRings; i++) {
    const t = i / moundRings;
    const r = .32 + t * (COLLAR.r - .5);
    for (let j = 0; j <= moundSides; j++) {
      const a = 2 * Math.PI * j / moundSides;
      const x = r * Math.cos(a), z = r * Math.sin(a);
      const lumps = .067 * Math.sin(x * 8 + z * 3) * Math.cos(z * 7) + .021 * Math.sin(17 * z - x * 13);
      const h = soil - .012 + (.29 + lumps + .07 * Math.sin(5 * a)) * (1 - t * t) + lumps * .48;
      const v = wood.positions.length / 3;
      wood.vertex(new THREE.Vector3(COLLAR.x + x, h, COLLAR.z + z), new THREE.Vector3(0, 1, 0),
        .695 + .054 * x, .27 + .077 * z);
      if (i && j) {
        const k = v - moundSides - 1;
        wood.indices.push(k - 1, k, v, k - 1, v, v - 1);
      }
    }
  }
  // Low clusters tucked into the soil between the roots. Let a few sprays
  // trail over the metal on the forest side, away from the clearing.
  const rng = new Rng('collar');
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < clumps; i++) {
    const a = Math.PI * 2 * i / clumps + rng.range(-.13, .13);
    const inner = a > 1.65 && a < 3.46;
    const r = inner ? rng.range(1.34, 1.48) : rng.range(1.39, 1.71);
    const base = soil - .01 + Math.max(0, 1.58 - r) * .29;
    const p = new THREE.Vector3(COLLAR.x + r * Math.cos(a), base, COLLAR.z + r * Math.sin(a));
    const span = rng.range(.19, inner ? .37 : .52);
    for (let j = 0; j < leavesPerRosette; j++) {
      const angle = a + j * 2.4;
      const dir = new THREE.Vector3(Math.cos(angle), rng.range(.12, 1.8), Math.sin(angle));
      if (inner) dir.addScaledVector(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), -.85);
      dir.normalize();
      const side = new THREE.Vector3().crossVectors(dir, up).normalize().applyAxisAngle(dir, rng.range(-.7, .7));
      blade(leaves, p, dir, side, span * rng.range(.62, 1.15), rng.int(0, 7));
    }
  }
}

function exposedRoots(wood: Surface, leaves: Surface, trees: readonly Tree[]): void {
  for (const tree of trees) {
    const rng = new Rng(`roots:${tree.x}:${tree.z}`);
    const raised = inCollar(tree);
    const soil = raised ? COLLAR.height - .06 : 0;
    if (raised) mossBank(wood, leaves, soil);
    for (const root of rootAngles) {
      const angle = root.angle;
      const a = raised ? angle : angle - tree.rot + rng.range(-.15, .15);
      const spill = raised && root.spill;
      const size = tree.scale;
      const bend = rng.range(-.19, .19);
      const width = size * rng.range(.12, .205);
      const rise = size * rng.range(.73, 1.15);
      const point = (r: number, h: number, turn: number) =>
        new THREE.Vector3(tree.x + r * Math.cos(a + turn), soil + h, tree.z + r * Math.sin(a + turn));
      // Leave the cross path on the north side of the beds clear, including the forks.
      const end = raised ? COLLAR.r - .22 : rng.range(1.27, Math.sin(a) < -.45 ? 1.38 : 1.75);
      const path = new THREE.CatmullRomCurve3([
        point(.17 * size, rise, bend), point(.35 * size, rise * .62, -bend),
        point(.49 * size, rise * .32, -.45 * bend),
        ...(spill ? [
          point(COLLAR.r - .35, .24, .03), point(COLLAR.r, .25, -.04),
          point(COLLAR.r + .2, .08, .02), point(COLLAR.r + .22, -.26, .065),
          point(COLLAR.r + .29, -.44, .012), point(COLLAR.r + .45, -soil - .08, -.1),
        ] : [
          point(.75 * end, width * .65, bend), point(.9 * end, width * .36, bend * .52),
          point(end, -.075, bend * 1.6),
        ]),
      ]);
      limb(wood, path, width, rootRings, rootSides, true);
      for (const side of [-1, 1]) {
        const start = path.getPointAt(side < 0 ? .38 : .52);
        const turn = side * rng.range(.27, .57);
        // A thinner root follows the rim, peeling away as it reaches the ground.
        const fork = new THREE.CatmullRomCurve3(spill && side > 0 ? [
          start, point(COLLAR.r - .11, .18, -.11), point(COLLAR.r + .08, .14, -.16),
          point(COLLAR.r + .15, -.09, -.12), point(COLLAR.r + .16, -.35, -.16),
          point(COLLAR.r + .28, -.46, -.21), point(COLLAR.r + .48, -soil - .04, -.25),
        ] : [
          start, point(.71 * end, width * .8, turn * .38),
          point(.85 * end, width * .5, turn), point(.93 * end, .055, turn * 1.24),
          point(end, -.05, turn * 1.1),
        ]);
        limb(wood, fork, width * rng.range(.33, .54), feederRings, feederSides, true);
      }
    }
  }
}

const shoots = 6;
const twigs = 5;
const sprays = 32;
const bladeSegments = 4;
const bladeTris = bladeSegments * 4;
const rosettes = 8;
const leavesPerRosette = 9;
export const TRUNK_LEAF_TRIS = rosettes * leavesPerRosette * bladeTris;
const mainRings = 32, mainSides = 12, forkRings = 12, forkSides = 7, tipRings = 5, tipSides = 4;
export function spreadTriangles(id: string): number {
  return (boughs[id]?.length ?? 0) * (2 * mainRings * mainSides +
    shoots * (2 * forkRings * forkSides + twigs * (2 * tipRings * tipSides + sprays + 2 * bladeTris)));
}

// Two curved halves meet at the midrib. Lift and twist diminish towards
// the petiole so the leaf stays attached as it bends under its own weight.
function blade(leaves: Surface, root: THREE.Vector3, dir: THREE.Vector3, side: THREE.Vector3, len: number, cell: number): void {
  const axis = bladeAxis(cell);
  const width = len * (.305 + .041 * (cell % 4));
  const bend = new THREE.Vector3().crossVectors(side, dir);
  for (let i = 0; i <= bladeSegments; i++) {
    const t = i / bladeSegments;
    const p = root.clone().addScaledVector(dir, t * len).addScaledVector(bend, .11 * len * Math.sin(Math.PI * t));
    p.y -= .34 * len * t * t;
    const across = side.clone().applyAxisAngle(dir, t * (cell % 2 ? .49 : -.43));
    for (const k of [-1, 0, 1]) {
      const u = k === 0 ? axis : k === 1 ? 1 : 0;
      const v = leaves.positions.length / 3;
      const point = p.clone().addScaledVector(across, (u - axis) * width)
        .addScaledVector(bend, Math.abs(k) * len * .043 * Math.sin(Math.PI * t));
      leaves.vertex(point, bend, (cell + u) / 8, .5 * t);
      if (i && k !== -1) leaves.indices.push(v - 4, v - 3, v, v - 4, v, v - 1);
    }
  }
}

/** Rosettes grow from the actual bark, including the widened lower forks. */
export function trunkLeaves(trunk: THREE.BufferGeometry, offset: THREE.Matrix4, id: string, mature: boolean): THREE.BufferGeometry {
  const rng = new Rng(id);
  const leaves = new Surface();
  const pos = trunk.getAttribute('position');
  const normals = trunk.getAttribute('normal');
  const up = new THREE.Vector3(0, 1, 0);
  const roots: THREE.Vector3[] = [];
  // Start at the ledges facing the path on the older split trunk. Snap to
  // the scan rather than relying on vertex order surviving a reimport.
  const anchors = mature && id === 'island_tree_01' ? [
    new THREE.Vector3(-.4, 1.47, .28), new THREE.Vector3(-.45, .89, -.04),
  ] : [];
  const ledges = anchors.map(anchor => {
    const p = new THREE.Vector3();
    let closest = 0;
    let distance = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const d = p.fromBufferAttribute(pos, i).applyMatrix4(offset).distanceToSquared(anchor);
      if (d < distance) {
        distance = d;
        closest = i;
      }
    }
    return closest;
  });
  for (let attempt = 0; attempt < 240 && roots.length < rosettes; attempt++) {
    const i = ledges[attempt] ?? rng.int(0, pos.count - 1);
    const base = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(offset);
    const n = new THREE.Vector3().fromBufferAttribute(normals, i).transformDirection(offset);
    if (base.y < .52 || base.y > 2.75 || n.y < -.08 || n.y > .92) continue;
    if (roots.some(p => p.distanceToSquared(base) < .23)) continue;
    roots.push(base);
    base.addScaledVector(n, -.009);
    const span = attempt < ledges.length ? .31 : rng.range(.2, .34);
    for (let j = 0; j < leavesPerRosette; j++) {
      const angle = (j % 3 - 1) * .93 + rng.range(-.37, .37);
      const dir = n.clone().setY(0).normalize().applyAxisAngle(up, angle);
      const side = new THREE.Vector3().crossVectors(dir, up);
      dir.y = .55 * n.y + (j < 3 ? -.54 : j < 6 ? .12 : 1.08) + rng.range(-.26, .26);
      dir.normalize();
      side.applyAxisAngle(dir, rng.range(-.6, .6));
      blade(leaves, base, dir, side, span * rng.range(.79, 1.32), rng.int(0, 7));
    }
  }
  const g = leaves.geometry();
  g.computeVertexNormals();
  return g;
}

// Short stems fan out from a shoot. The base of each leaf spray actually
// touches its stem, so the edge of the crown holds up against the glass.
function fan(wood: Surface, leaves: Surface, shoot: THREE.CatmullRomCurve3, rng: Rng): void {
  for (let j = 0; j < twigs; j++) {
    const root = shoot.getPointAt(.31 + .165 * j);
    const dir = shoot.getTangentAt(.31 + .165 * j);
    const a = Math.atan2(dir.z, dir.x) + (j % 2 ? 1 : -1) * rng.range(.4, 1.42);
    const step = new THREE.Vector3(Math.cos(a), rng.range(-.69, .61), Math.sin(a)).multiplyScalar(rng.range(.61, 1.28));
    const mid = root.clone().addScaledVector(step, .49);
    mid.y += .12;
    const twig = new THREE.CatmullRomCurve3([root, mid, root.clone().add(step)]);
    limb(wood, twig, .021, tipRings, tipSides);
    for (let k = 0; k < sprays; k++) {
      const base = twig.getPoint(.05 + .95 * k / sprays);
      const angle = a + (k % 2 ? 1 : -1) * rng.range(.27, 2.45);
      const forward = new THREE.Vector3(Math.cos(angle), rng.range(-1.16, .82), Math.sin(angle)).normalize();
      const side = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).applyAxisAngle(forward, rng.range(-1.2, 1.2));
      const n = new THREE.Vector3().crossVectors(side, forward);
      const len = rng.range(.21, .52);
      const v = leaves.positions.length / 3;
      const u = (k % 4) / 4;
      leaves.vertex(base.clone().addScaledVector(side, -len * .55), n, u, .5);
      leaves.vertex(base.clone().addScaledVector(side, len * .55), n, u + .25, .5);
      leaves.vertex(base.clone().addScaledVector(forward, len), n, u + .125, 1);
      leaves.indices.push(v, v + 1, v + 2);
      if (k === 12 || k === 26) blade(leaves, base, forward, side, len * .48, (k + j) % 8);
    }
  }
}

function spreadingCanopy(wood: Surface, leaves: Surface, trees: readonly (Tree & { id: string })[]): void {
  const up = new THREE.Vector3(0, 1, 0);
  for (const tree of trees) {
    const rng = new Rng(`crown:${tree.x}:${tree.z}`);
    const foot = new THREE.Vector3(tree.x, 0, tree.z);
    for (const { radius, knots } of boughs[tree.id]!) {
      const path = new THREE.CatmullRomCurve3(knots.map(p => new THREE.Vector3(...p)
        .multiplyScalar(tree.scale).applyAxisAngle(up, tree.rot).add(foot)));
      limb(wood, path, radius * tree.scale, mainRings, mainSides);
      for (let j = 0; j < shoots; j++) {
        const t = .24 + .145 * j;
        const root = path.getPointAt(t);
        const dir = path.getTangentAt(t);
        const side = new THREE.Vector3().crossVectors(dir, up).normalize().multiplyScalar(j % 2 ? 1 : -1);
        const reach = tree.scale * rng.range(1.1, 1.78) * (1.3 - .55 * t);
        const pt = (along: number, across: number, rise: number) => root.clone()
          .addScaledVector(dir, along * reach).addScaledVector(side, across * reach).addScaledVector(up, rise * reach);
        const lift = rng.range(-.19, .48);
        const fork = new THREE.CatmullRomCurve3([root, pt(.14, .21, .16), pt(.35, .49, .19),
          pt(.38, .76, .23 + lift), pt(.61, 1, .33 + lift)]);
        limb(wood, fork, radius * tree.scale * .55 * (1.2 - t), forkRings, forkSides);
        fan(wood, leaves, fork, rng);
      }
    }
  }
}

// Share the two existing draw calls. The separate builds let clearance
// checks measure each end of the tree independently.
export function matureTrees(trees: readonly (Tree & { id: string })[], part: 'roots' | 'boughs' | 'all' = 'all'): THREE.BufferGeometry[] {
  const wood = new Surface();
  const leaves = new Surface();
  if (part !== 'boughs') exposedRoots(wood, leaves, trees);
  if (part !== 'roots') spreadingCanopy(wood, leaves, trees);
  const bark = wood.geometry();
  const foliage = leaves.geometry();
  bark.computeVertexNormals();
  foliage.computeVertexNormals();
  return [bark, foliage];
}
