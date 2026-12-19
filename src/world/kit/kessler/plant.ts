import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import { cageLamp, fittings, type KesslerSurfaces } from './fittings.ts';

/** 3x5 stencil font, one octal digit per row. */
const GLYPHS: Record<string, string> = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755',
  I: '72227', K: '55655', L: '44447', N: '65555', O: '25552', P: '65644', R: '65655', S: '34216',
  T: '72222', U: '55557', '0': '75557', '1': '26227', '2': '61247', '3': '61216', '4': '55711',
  '7': '71222', '-': '00700',
};

function rect(x: number, y: number, w: number, h: number) {
  return new THREE.Shape([
    new THREE.Vector2(x, y), new THREE.Vector2(x + w, y),
    new THREE.Vector2(x + w, y + h), new THREE.Vector2(x, y + h),
  ]);
}

/** Centred lettering as a single flat mesh facing +Z. */
function label(parent: THREE.Group, mat: THREE.Material, text: string, x: number, y: number, z: number, p: number) {
  const shapes: THREE.Shape[] = [];
  const left = -((text.length * 4 - 1) * p) / 2;
  [...text].forEach((char, i) => {
    [...(GLYPHS[char] ?? '')].forEach((row, r) => {
      for (let c = 0; c < 3; c++) {
        if (Number(row) & (4 >> c)) shapes.push(rect(left + (i * 4 + c) * p, (1.5 - r) * p, p, p));
      }
    });
  });
  fittings(parent).put(new THREE.ShapeGeometry(shapes), mat, x, y, z);
}

/** Diagonal warning stripes, long axis X, facing +Z. */
function stripes(w: number, h: number) {
  const shapes: THREE.Shape[] = [];
  for (let x = -w / 2; x + h * 2 <= w / 2; x += h * 2) {
    shapes.push(new THREE.Shape([
      new THREE.Vector2(x, -h / 2), new THREE.Vector2(x + h, -h / 2),
      new THREE.Vector2(x + h * 2, h / 2), new THREE.Vector2(x + h, h / 2),
    ]));
  }
  return new THREE.ShapeGeometry(shapes);
}

/**
 * K13/K14 mechanical plant dressing, layered over the 20 x 7 x 20 m shell.
 * Moving groups (slide their position.x, in their wall's frame):
 * freightLeft (-), freightRight (+), lockA (-), lockB (+).
 */
export function buildPlant(s: KesslerSurfaces): THREE.Group {
  const root = new THREE.Group();
  root.name = 'kesslerPlant';
  const rng = new Rng('k14-plant');
  const top = fittings(root);

  const water = new THREE.MeshStandardMaterial({ color: 0x061821, roughness: 0.08, metalness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x8fb8b4, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.2, depthWrite: false,
  });
  const grime = new THREE.MeshBasicMaterial({ color: 0x140c05, transparent: true, opacity: 0.38, depthWrite: false });
  const steam = new THREE.MeshBasicMaterial({
    color: 0xaebfc4, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide,
  });

  // Wall frames: local X runs along the wall, local +Z points into the room.
  function frame(x: number, z: number, turn: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    root.add(g);
    return g;
  }
  const west = frame(-9.75, 0, Math.PI / 2);
  const east = frame(9.75, 0, -Math.PI / 2);
  const north = frame(0, -9.75, 0);
  const south = frame(0, 9.75, Math.PI);

  function rail(g: THREE.Group, from: number, to: number, z: number) {
    const { box, pipe } = fittings(g);
    const length = to - from;
    const mid = (from + to) / 2;
    for (const y of [5.05, 5.55]) pipe(s.ochre, mid, y, z, 0.032, length, 'x', 8);
    box(s.dark, mid, 4.65, z, length, 0.14, 0.035);
    const count = Math.max(1, Math.ceil(length / 2));
    for (let i = 0; i <= count; i++) pipe(s.ochre, from + (length * i) / count, 5.06, z, 0.03, 1, 'y', 8);
  }

  function deck(g: THREE.Group, length: number, depth: number) {
    const { box } = fittings(g);
    for (const z of [0.08, depth]) box(s.dark, 0, 4.45, z, length, 0.2, 0.12);
    for (let u = -length / 2 + 0.3; u < length / 2; u += 1.1) box(s.steel, u, 4.52, depth / 2, 0.7, 0.045, depth);
    for (const u of [-6.6, -2.2, 2.2, 6.6]) box(s.tube, u, 4.34, depth - 0.14, 0.9, 0.035, 0.07);
  }

  function module(g: THREE.Group, u: number, code: string) {
    const { box, pipe, put } = fittings(g);
    box(s.paint, u, 1.3, 0.09, 1.35, 1.7, 0.16);
    for (let i = 0; i < 4; i++) box(s.gasket, u - 0.2, 0.68 + i * 0.13, 0.18, 0.72, 0.055, 0.025);
    for (const dx of [-0.36, 0.08]) pipe(s.bone, u + dx, 1.62, 0.19, 0.13, 0.04, 'z', 20);
    box(s.amber, u + 0.48, 1.65, 0.18, 0.08, 0.08, 0.025);
    for (const dx of [-0.48, 0.48]) pipe(s.trim, u + dx, 2.88, 0.12, 0.065, 1.5, 'y', 10);
    pipe(s.steel, u + 0.4, 0.9, 0.25, 0.03, 0.18, 'z', 8);
    put(new THREE.TorusGeometry(0.17, 0.024, 6, 18), s.ochre, u + 0.4, 0.9, 0.34);
    label(g, s.bone, code, u - 0.14, 1.98, 0.175, 0.045);
  }

  const walls = [
    { g: west, ribs: [-8.6, -5.2, -2.1, 2.1, 5.2, 8.6], bays: [-6.9, -3.65, 3.65, 6.9], lamps: [-3.65, 6.9], codes: ['C-04', 'P-17', 'C-07', 'P-12'] },
    { g: east, ribs: [-8, -4, 0, 4, 8], bays: [-6, -2, 2, 6], lamps: [-6, 2], codes: ['P-03', 'P-04', 'C-13', 'C-14'] },
    { g: north, ribs: [-8.7, -2.2, 2.2, 5.5, 8.7], bays: [7.1], lamps: [-2.55, 7.1], codes: ['P-21'] },
    { g: south, ribs: [-8.7, -5.2, -2.1, 2.1, 5.2, 8.7], bays: [-6.95, -3.65, 3.65, 6.95], lamps: [-6.95, 3.65], codes: ['C-31', 'P-32', 'P-33', 'C-34'] },
  ];

  for (const wall of walls) {
    const { box, pipe, put } = fittings(wall.g);
    for (const u of wall.ribs) {
      box(s.dark, u, 3.5, 0.11, 0.2, 7, 0.22);
      box(s.paint, u, 3.5, 0.25, 0.36, 7, 0.06);
      box(s.trim, u, 0.13, 0.2, 0.52, 0.26, 0.4);
      for (const y of [0.55, 2.3, 3.3]) pipe(s.steel, u + 0.11, y, 0.29, 0.035, 0.03, 'z', 6);
      // Gallery bracket, wholly above head height.
      box(s.dark, u, 3.95, 0.52, 0.1, 0.1, 1.31).rotation.x = -Math.atan2(0.9, 0.95);
    }
    wall.bays.forEach((u, i) => {
      box(s.paint, u, 0.66, 0.02, 2.5, 1.22, 0.03);
      box(s.trim, u, 2.3, 0.025, 2.5, 0.07, 0.04);
      module(wall.g, u, wall.codes[i] ?? 'K14');
    });
    for (const u of wall.lamps) {
      const lamp = cageLamp(s);
      lamp.position.set(u, 2.7, 0);
      wall.g.add(lamp);
    }
    pipe(s.trim, 0, 4.05, 0.27, 0.12, 19.1, 'x');
    pipe(s.paint, 0, 5.85, 0.24, 0.09, 19.1, 'x');
    pipe(s.steel, 0, 6.25, 0.16, 0.05, 19.1, 'x', 8);
    for (const y of [3.62, 3.79]) pipe(s.gasket, 0, y, 0.3, 0.035, 19.1, 'x', 8);
    for (const u of [-7, -1.2, 3.1, 7.6]) pipe(s.dark, u, 4.05, 0.26, 0.155, 0.1, 'x');
    // Rust runs and damp, one mesh per wall.
    const runs: THREE.Shape[] = [];
    for (let i = 0; i < 70; i++) {
      const u = -9.5 + rng.next() * 19;
      if (Math.abs(u) < 1.6) continue;
      const h = 0.15 + rng.next() * 0.8;
      const y = i % 2 ? 2.26 : 3.95;
      runs.push(rect(u, y - h, 0.012 + rng.next() * 0.055, h));
    }
    put(new THREE.ShapeGeometry(runs), grime, 0, 0, 0.042);
  }

  // Perimeter galleries. Side walls own the corners.
  deck(west, 19.5, 1.2);
  deck(east, 19.5, 1.2);
  deck(north, 17.1, 1.05);
  deck(south, 17.1, 1.05);
  for (const [from, to] of [[-8.55, -5.2], [-3.8, 3.2], [7.2, 8.55]] as const) rail(west, from, to, 1.18);
  rail(east, -8.55, 3.8, 1.18);
  rail(east, 5.2, 8.55, 1.18);
  rail(north, -8.55, 8.55, 1.03);
  rail(south, -8.55, 8.55, 1.03);

  // Cross gallery, hung from the roof.
  const cross = frame(0, 4.5, 0);
  const bridge = fittings(cross);
  for (const z of [-0.65, 0.65]) {
    bridge.box(s.dark, 0, 4.45, z, 17.1, 0.2, 0.12);
    rail(cross, -8.55, 8.55, z);
    for (const x of [-5.5, 0, 5.5]) bridge.pipe(s.steel, x, 5.75, z, 0.025, 2.5, 'y', 6);
  }
  for (let x = -8.2; x < 8.5; x += 0.82) bridge.box(s.steel, x, 4.52, 0, 0.5, 0.045, 1.3);
  for (const x of [-4, 4]) bridge.box(s.tube, x, 4.34, 0, 1.2, 0.035, 0.08);

  // Glazed booth on the west gallery, overlooking the cradle.
  const booth = fittings(west);
  for (const y of [4.55, 6.5]) booth.box(s.paint, 5.2, y, 0.86, 3.9, 0.2, 1.72);
  booth.box(s.bone, 5.2, 5.55, 0.36, 3.7, 1.8, 0.04);
  booth.box(s.paint, 5.2, 4.9, 1.65, 3.8, 0.55, 0.08);
  for (const u of [3.32, 4.26, 5.2, 6.14, 7.08]) booth.box(s.dark, u, 5.8, 1.66, 0.09, 1.3, 0.11);
  for (const y of [5.2, 6.36]) booth.box(s.dark, 5.2, y, 1.66, 3.85, 0.09, 0.13);
  booth.box(glass, 5.2, 5.78, 1.64, 3.76, 1.14, 0.015);
  for (const u of [3.32, 7.08]) {
    booth.box(glass, u, 5.78, 0.98, 0.015, 1.14, 1.3);
    booth.box(s.dark, u, 4.9, 0.98, 0.08, 0.55, 1.32);
    booth.box(s.dark, u, 3.95, 0.72, 0.13, 0.13, 1.7).rotation.x = -Math.atan2(0.95, 1.4);
  }
  booth.box(s.dark, 5.2, 5.05, 1.2, 2.9, 0.12, 0.55);
  for (const u of [4.3, 5.2, 6.1]) {
    booth.box(s.gasket, u, 5.34, 1.12, 0.55, 0.38, 0.08);
    booth.box(s.amber, u, 5.14, 1.4, 0.14, 0.035, 0.08);
    booth.box(s.tube, u, 6.37, 1, 0.5, 0.035, 0.12);
  }
  label(west, s.bone, 'CONTROL', 5.2, 4.9, 1.7, 0.055);

  // Freight shaft facade, north wall left half.
  const lift = fittings(north);
  lift.box(s.gasket, -5.5, 1.7, 0.035, 4.5, 3.4, 0.05);
  for (const x of [-7.99, -3.01]) {
    lift.box(s.dark, x, 1.78, 0.19, 0.48, 3.56, 0.38);
    lift.box(s.paint, x, 1.78, 0.39, 0.28, 3.4, 0.025);
    for (const y of [0.3, 1.1, 1.9, 2.7]) lift.pipe(s.steel, x, y, 0.405, 0.045, 0.02, 'z', 6);
  }
  lift.box(s.dark, -5.5, 3.7, 0.19, 5.46, 0.56, 0.38);
  label(north, s.bone, 'FREIGHT 02', -5.5, 3.7, 0.385, 0.065);
  lift.put(stripes(4.5, 0.14), s.ochre, -5.5, 3.45, 0.385);
  lift.box(s.amber, -3.02, 3.72, 0.4, 0.14, 0.24, 0.03);
  for (const [name, x, side] of [['freightLeft', -6.6, -1], ['freightRight', -4.4, 1]] as const) {
    const leaf = new THREE.Group();
    leaf.name = name;
    leaf.position.x = x;
    north.add(leaf);
    const door = fittings(leaf);
    door.box(s.paint, 0, 1.69, 0.17, 2.19, 3.34, 0.1);
    for (const y of [0.12, 0.8, 1.6, 2.45, 3.24]) door.box(s.trim, 0, y, 0.25, 2.12, 0.1, 0.07);
    for (const dx of [-0.97, 0, 0.97]) door.box(s.dark, dx, 1.69, 0.24, 0.09, 3.3, 0.05);
    door.box(s.dark, 0, 1.19, 0.265, 2.1, 0.3, 0.025);
    door.put(stripes(2.1, 0.26), s.ochre, 0, 1.19, 0.282);
    door.pipe(s.steel, -side * 0.82, 1.95, 0.34, 0.035, 0.55, 'y', 8);
    // The two leaves read K14 across the closed seam.
    label(leaf, s.bone, side < 0 ? 'K1' : '4', -side * 0.48, 2.05, 0.23, 0.11);
  }

  // Transfer lock, west wall behind the cradle.
  const lock = fittings(west);
  lock.box(s.dark, 0, 1.73, 0.04, 3.55, 3.4, 0.08);
  lock.put(new THREE.CircleGeometry(1.34, 40), water, 0, 1.75, 0.09);
  for (const r of [0.55, 0.95]) lock.put(new THREE.TorusGeometry(r, 0.025, 5, 36), s.dark, 0, 1.75, 0.1);
  lock.put(new THREE.TorusGeometry(1.45, 0.15, 10, 48), s.paint, 0, 1.75, 0.23);
  lock.put(new THREE.TorusGeometry(1.62, 0.05, 6, 48), s.trim, 0, 1.75, 0.14);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    lock.pipe(s.steel, Math.cos(a) * 1.45, 1.75 + Math.sin(a) * 1.45, 0.39, 0.048, 0.04, 'z', 6);
  }
  for (const [name, side] of [['lockA', -1], ['lockB', 1]] as const) {
    const half = new THREE.Group();
    half.name = name;
    west.add(half);
    const shutter = fittings(half);
    shutter.put(new THREE.CircleGeometry(1.33, 24, side < 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), s.steel, 0, 1.75, 0.15);
    for (const dy of [-0.72, 0, 0.72]) shutter.box(s.trim, side * 0.52, 1.75 + dy, 0.18, 0.96, 0.11, 0.05);
    shutter.box(s.ochre, side * 0.055, 1.75, 0.19, 0.09, 2.6, 0.06);
  }
  for (const u of [-1.55, 1.55]) for (const y of [0.45, 3.05]) {
    const tilt = -Math.sign(u) * Math.sign(y - 1.75) * Math.PI / 4;
    lock.pipe(s.dark, u, y, 0.24, 0.09, 0.55, 'y').rotation.z = tilt;
    lock.pipe(s.steel, u * 0.9, y + (y < 1.75 ? 0.14 : -0.14), 0.24, 0.045, 0.65, 'y', 8).rotation.z = tilt;
  }
  lock.box(s.dark, 0, 3.55, 0.36, 2.9, 0.26, 0.06);
  label(west, s.bone, 'TRANSFER LOCK', 0, 3.55, 0.395, 0.038);

  // Stencils and warnings.
  label(north, s.bone, 'K14', 3.85, 2.2, 0.05, 0.19);
  label(north, s.ochre, 'DANGER', 3.85, 0.95, 0.05, 0.075);
  label(east, s.ochre, 'COOLANT', -2, 2.55, 0.05, 0.028);
  label(south, s.bone, 'K13', -4, 5.1, 0.05, 0.13);
  for (const [g, u] of [[north, 3.85], [east, -2], [west, -3.65], [south, 3.65]] as const) {
    const sign = fittings(g);
    sign.box(s.dark, u, 0.32, 0.19, 1.5, 0.24, 0.03);
    sign.put(stripes(1.45, 0.2), s.ochre, u, 0.32, 0.21);
  }

  // Heavy corner risers with flanged joints.
  for (const x of [-9.54, 9.54]) for (const z of [-9.54, 9.54]) {
    top.pipe(s.paint, x, 3.5, z, 0.17, 7, 'y', 16);
    for (const y of [0.45, 2.5, 5.9]) top.pipe(s.trim, x, y, z, 0.205, 0.14, 'y', 16);
  }

  // Floor: flooded service trenches under open grating, hazard edges.
  function floorStripes(x: number, z: number, length: number, alongZ: boolean) {
    const g = stripes(length, 0.14);
    if (alongZ) g.rotateZ(Math.PI / 2);
    g.rotateX(-Math.PI / 2);
    top.put(g, s.ochre, x, 0.014, z);
  }
  const bars: THREE.Shape[] = [];
  for (let z = -9.2; z <= 9.15; z += 0.18) bars.push(rect(-0.45, z, 0.9, 0.035));
  const grating = new THREE.ShapeGeometry(bars).rotateX(-Math.PI / 2);
  for (const side of [-1, 1]) {
    top.box(water, side * 2.05, 0.004, 0, 0.9, 0.004, 18.4);
    for (const dx of [-0.45, 0.45]) top.box(s.steel, side * 2.05 + dx, 0.011, 0, 0.045, 0.006, 18.4);
    top.put(grating, s.steel, side * 2.05, 0.014, 0);
    floorStripes(side * 1.38, 0, 18.4, true);
  }
  for (const x of [-7.55, -3.65]) floorStripes(x, 0, 6.4, true);
  for (const z of [-3.2, 3.2]) floorStripes(-5.6, z, 3.9, false);

  // Roof trusses.
  for (const z of [-8.4, 1.6, 8]) {
    for (const y of [6.52, 6.92]) top.box(s.dark, 0, y, z, 19.5, 0.1, 0.14);
    for (let i = 0; i < 12; i++) {
      top.box(s.dark, -8.8 + i * 1.6, 6.72, z, 0.06, 1.65, 0.07).rotation.z = i % 2 ? 1.326 : -1.326;
    }
  }
  // Extraction fan.
  top.put(new THREE.TorusGeometry(1.7, 0.14, 8, 48), s.paint, 1.5, 6.75, -3.6).rotation.x = Math.PI / 2;
  top.put(new THREE.CircleGeometry(1.65, 40), s.gasket, 1.5, 6.96, -3.6).rotation.x = Math.PI / 2;
  top.pipe(s.steel, 1.5, 6.75, -3.6, 0.32, 0.24, 'y', 20);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const blade = top.box(s.dark, 1.5 + Math.cos(a) * 0.9, 6.8, -3.6 - Math.sin(a) * 0.9, 1.3, 0.035, 0.42);
    blade.rotation.set(0.3, a, 0, 'YXZ');
  }
  for (const x of [-4.8, 4.8]) for (const z of [-6.5, -1, 6.5]) {
    top.box(s.dark, x, 6.95, z, 0.95, 0.08, 0.4);
    top.box(s.tube, x, 6.9, z, 0.8, 0.025, 0.26);
  }

  // Travelling gantry and winch, parked over the cradle.
  for (const x of [-7.7, 7.7]) {
    top.box(s.dark, x, 6.5, 0, 0.2, 0.26, 18.4);
    top.box(s.trim, x, 6.22, 0, 0.45, 0.3, 0.7);
  }
  for (const z of [-0.27, 0.27]) top.box(s.ochre, 0, 6.24, z, 15.4, 0.24, 0.12);
  top.box(s.paint, -5.6, 5.99, 0, 1.2, 0.34, 0.9);
  top.pipe(s.steel, -5.6, 5.72, 0, 0.21, 0.8, 'x', 20);
  for (const x of [-6.04, -5.16]) top.pipe(s.dark, x, 5.72, 0, 0.28, 0.08, 'x', 20);
  const link = new THREE.TorusGeometry(0.075, 0.022, 5, 10).scale(0.75, 1.15, 1);
  for (const x of [-5.86, -5.34]) {
    for (let i = 0; i < 11; i++) top.put(link, s.steel, x, 5.5 - i * 0.125, 0).rotation.y = i % 2 ? Math.PI / 2 : 0;
  }
  top.box(s.ochre, -5.6, 4.1, 0, 0.75, 0.3, 0.26);
  for (const x of [-5.86, -5.34]) top.pipe(s.dark, x, 4.1, 0, 0.09, 0.32, 'z');
  top.pipe(s.steel, -5.6, 3.87, 0, 0.06, 0.24, 'y');
  top.put(new THREE.TorusGeometry(0.14, 0.045, 8, 20, Math.PI * 1.5), s.dark, -5.6, 3.62, 0).rotation.z = Math.PI;

  // Leaking steam joints: faint widening plumes above head height.
  for (const [x, y, z, lean] of [[-9.2, 4.25, -2, -1], [9.2, 4.25, 3.1, 1], [3.1, 4.25, -9.2, -0.5]] as const) {
    top.pipe(s.trim, x + Math.sign(lean) * -0.2, y - 0.18, z, 0.05, 0.3, 'x', 8);
    for (let i = 0; i < 3; i++) {
      const plume = top.put(
        new THREE.ConeGeometry(0.12 + i * 0.12, 0.6 + i * 0.3, 10, 1, true), steam,
        x - lean * i * 0.12, y + 0.25 + i * 0.22, z + (rng.next() - 0.5) * 0.2,
      );
      plume.rotation.z = Math.PI + lean * 0.4;
    }
  }

  return root;
}
