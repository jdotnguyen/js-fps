import * as THREE from 'three';
import { at, cylinderBetween, rounded } from '../../geom.ts';
import type { PieceBuilder } from '../../types.ts';
import { surface } from './surfaces.ts';

const PI = Math.PI;
const V = THREE.Vector3;

function flat(color: number, roughness: number, metalness: number) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.userData.flat = true;
  return m;
}

function roundedPath(path: THREE.Path, halfWidth: number, top: number, bottom: number, radius: number) {
  const x = halfWidth, y = top, r = radius, z = bottom;
  path.moveTo(-x + r, z);
  path.lineTo(x - r, z);
  path.quadraticCurveTo(x, z, x, z + r);
  path.lineTo(x, y - r);
  path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y);
  path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, z + r);
  path.quadraticCurveTo(-x, z, -x + r, z);
}

// Continuous radiused sight-glass moulding on the chamber side of the berth.
function bezel(half: number, height: number, thickness: number, radius: number, depth: number) {
  const shape = new THREE.Shape();
  roundedPath(shape, half, height, -height, radius);
  const inside = new THREE.Path();
  roundedPath(inside, half - thickness, height - thickness, thickness - height, radius - thickness);
  shape.holes.push(inside);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelSegments: 2, bevelThickness: .005, bevelSize: .004, curveSegments: 7 });
}

export function architecture(b: PieceBuilder, dock: boolean) {
  const roof = dock ? 3.47 : 3.19;
  const enamel = surface('enamel', dock ? 0x7c8b80 : 0x6e8579, dock ? .34 : .43, .14);
  const bone = surface('enamel', 0xdacfb5, .45, .09);
  const apron = surface('stainless', 0x787b77, .31, .4);
  const steel = surface('stainless', 0xcbc7b9, .27, .44);
  const chrome = surface('stainless', 0xe6dfd6, .204, .52);
  const boot = flat(0x2e302d, .53, .06);
  const gasket = flat(0x141914, .65, .01);
  const brass = surface('stainless', 0xfcb958, .23, .41);

  // Each wall frame's local +Z points into the wash.
  function frame(x: number, z: number, yaw: number) {
    const root = at(x, 0, z, 0, yaw);
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, u: number, y: number, v: number) =>
      b.add(geo, mat, root.clone().multiply(at(u, y, v)));
    const plate = (mat: THREE.Material, u: number, y: number, v: number, w: number, h: number, d: number, r = .008) =>
      put(rounded(w, h, d, r, 1), mat, u, y, v);
    const rod = (p: THREE.Vector3, q: THREE.Vector3, r: number, mat: THREE.Material = chrome, n = 12) =>
      b.add(cylinderBetween(p, q, r, n), mat, root);
    const bolt = (u: number, y: number, v: number, r = .012, mat: THREE.Material = chrome) =>
      rod(new V(u, y, v), new V(u, y, v + .009), r, mat, 6);
    function port() {
      // Higher, flanged sill and a formed gasket against the pressure glass.
      put(bezel(1.935, .934, .124, .235, .068), enamel, 0, 1.722, -.03);
      put(bezel(1.828, .827, .056, .148, .045), gasket, 0, 1.722, -.045);
      put(bezel(1.797, .796, .017, .119, .035), steel, 0, 1.722, -.032);
      plate(steel, 0, .872, .058, 3.63, .051, .1);
      for (let i = -4; i <= 4; i++) for (const y of [.844, 2.595]) bolt(i * .425, y, .04, .01);
      for (const u of [-1.877, 1.877]) for (const y of [1.12, 1.69, 2.31]) bolt(u, y, .04);
      for (const u of [-1.83, 1.83]) plate(enamel, u, 1.73, -.028, .296, 1.79, .035);
      // Four satin steel skirting panels return beneath the ledge.
      for (let i = 0; i < 4; i++) {
        const u = (i - 1.5) * .975;
        plate(apron, u, .517, .002, .969, .744, .044);
        for (const dx of [-.433, .433]) bolt(u + dx, .205, .022, .009);
      }
    }
    function door() {
      // A pressed surround in three depths, with two black sealing lips and
      // compressed bristles on the slide edge. Leave the entire status LCD free.
      const mat = dock && z > 0 ? enamel : bone;
      for (const s of [-1, 1]) {
        const edge = s * 1.16;
        plate(mat, edge, 2.063, .006, .303, .85, .051);
        plate(enamel, edge, .671, .006, .303, 1.34, .051);
        if (mat === bone) plate(bone, edge, dock ? 1.353 : 1.363, .006, .303, dock ? .024 : .041, .051);
        // Only one jamb carries a display. Trim its opposite in the same paint.
        const screenSide = dock ? (z > 0 ? 1 : -1) : (x > 0 || z > 0 ? 1 : -1);
        if (s !== screenSide) {
          plate(mat, edge, 1.507, .006, .302, .261, .05);
        } else {
          for (const dx of [-.132, .132]) plate(mat, edge + dx, 1.508, .006, .047, .26, .05);
          for (const dy of [-.141, .141]) plate(steel, edge, 1.5 + dy, .031, .232, .018, .019);
          for (const dx of [-.11, .11]) plate(steel, edge + dx, 1.5, .031, .016, .278, .019);
        }
        plate(steel, s * 1.049, 1.198, .036, .018, 2.362, .041);
        plate(gasket, s * 1.017, 1.168, .017, .05, 2.305, .079);
        plate(boot, s * .997, 1.167, -.065, .019, 2.29, .05);
        // Fine flexible fibres, staggered with a coarser binder every 12 rows.
        for (let i = 0; i < 129; i++) {
          const w = .021 + .004 * Math.sin(i * 7.31);
          put(new THREE.BoxGeometry(w, .009, .026), i % 12 === 0 ? apron : boot, s * .986, .037 + i * .0176, -.071);
        }
        for (const y of [.101, .593, 1.227, 1.805, 2.317]) bolt(s * 1.279, y, .032);
        // Curved upper corners seat the horizontal wiper clear of head height.
        const bend = new THREE.TorusGeometry(.158, .039, 9, 14, PI / 2);
        if (s < 0) bend.rotateZ(PI / 2);
        put(bend, gasket, s * .845, 2.244, .017);
        plate(mat, s * 1.16, 2.63, .01, .318, .347, .048);
      }
      plate(mat, 0, 2.605, .01, 2.02, .404, .052);
      plate(gasket, 0, 2.405, .033, 1.699, .074, .052);
      plate(steel, 0, 2.445, .035, 1.908, .022, .025);
      plate(apron, 0, .017, -.11, 1.984, .017, .252);
      for (const v of [-.164, -.113, -.062]) plate(steel, 0, .029, v, 1.98, .007, .014);
    }
    function rail(a: number, end: number, y: number) {
      const length = end - a;
      const wire = new THREE.CatmullRomCurve3([
        new V(a, y, .017), new V(a, y, .108), new V(a + .018, y, .146),
        new V(a + .056, y, .162), new V(end - .056, y, .162),
        new V(end - .018, y, .146), new V(end, y, .108), new V(end, y, .017),
      ]);
      put(new THREE.TubeGeometry(wire, 32, .031, 12), chrome, 0, 0, 0);
      for (const u of length < .55 ? [a, end] : [a + .18, a + length * .41, end - .25]) {
        rod(new V(u, y - .101, .022), new V(u, y - .101, .053), .055, steel);
        rod(new V(u, y - .101, .053), new V(u, y, .161), .017);
        rod(new V(u - .018, y, .162), new V(u + .018, y, .162), .036, steel);
        bolt(u, y - .13, .054, .009);
      }
    }
    function speaker() {
      plate(boot, 0, 1.46, .026, .365, .581, .041);
      plate(steel, 0, 1.46, .055, .341, .565, .029);
      for (const dx of [-.143, .143]) for (const dy of [-.244, .244]) bolt(dx, 1.46 + dy, .069, .009);
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        if (i * i + j * j <= 17) bolt(i * .022, 1.565 + j * .022, .063, .007, gasket);
      }
      rod(new V(0, 1.337, .065), new V(0, 1.337, .088), .07, boot, 20);
      rod(new V(0, 1.337, .084), new V(0, 1.337, .099), .054, chrome, 20);
      put(new THREE.TorusGeometry(.044, .005, 6, 20), brass, 0, 1.337, .1);
    }
    return { door, port, rail, speaker, plate, rod, bolt, put };
  }

  // Lower the occupied section under a suspended pan ceiling. Optical slots
  // are built into these trays, below the opaque skins, for the real light rig.
  const half = dock ? 3.7 : 1.7;
  for (let i = 0; i < (dock ? 8 : 4); i++) {
    const x = i + .5 - (dock ? 4 : 2);
    b.add(rounded(.994, .078, 3.56, .013, 1), dock ? apron : bone, at(x, roof + .042, 0));
    b.add(new THREE.BoxGeometry(.023, .033, 3.45), boot, at(x - .5, roof + .003, 0));
  }
  for (const x of dock ? [-2, 2] : [0]) {
    const mount = at(x, roof, 0, 0, dock ? 0 : PI / 2);
    const cover = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffedce, emissiveIntensity: 1.3 });
    b.add(rounded(1.55, .099, .448, .026, 2), boot, mount.clone().multiply(at(0, -.049, 0)));
    b.add(rounded(1.49, .044, .421, .019, 2), steel, mount.clone().multiply(at(0, -.105, 0)));
    for (const side of [-1, 1]) {
      const z = side * .095;
      const tube = b.add(new THREE.CylinderGeometry(.043, .043, 1.393, 12), cover, mount.clone().multiply(at(0, -.15, z, 0, 0, PI / 2)));
      b.dynamic(tube);
      for (const u of [-.692, .692]) b.add(rounded(.065, .113, .119, .019, 1), boot, mount.clone().multiply(at(u, -.148, z)));
    }
    b.light([x, roof - .235, 0], 'ceiling', 0, undefined, { embedded: true, emissive: cover, cone: 70 });
  }
  for (const side of [-1, 1]) {
    if (dock) {
      // Cable ladder tucked between the manifold and ceiling return.
      for (const z of [1.191, 1.427]) {
        b.add(new THREE.BoxGeometry(7.25, .063, .031), steel, at(0, roof - .14, side * z));
      }
      for (let k = 0; k < 53; k++) {
        b.add(new THREE.BoxGeometry(.037, .018, .216), apron, at(-3.54 + k * .136, roof - .166, 1.308 * side));
      }
      const feed = new THREE.CatmullRomCurve3([
        new V(-3.51, roof, side * .78), new V(-3.51, roof - .253, side * .78),
        new V(-3.46, roof - .364, side * .78), new V(-3.34, roof - .405, side * .78),
        new V(3.34, roof - .405, side * .78), new V(3.46, roof - .364, side * .78),
        new V(3.51, roof - .253, side * .78), new V(3.51, roof, side * .78),
      ]);
      b.add(new THREE.TubeGeometry(feed, 72, .062, 18), chrome);
      for (const x of [-3.27, -1.74, 0, 1.74, 3.27]) {
        for (const dx of [-.034, .034]) b.add(new THREE.CylinderGeometry(.078, .078, .029, 16), steel, at(x + dx, roof - .405, side * .78, 0, 0, PI / 2));
      }
      for (let i = 0; i < 14; i++) {
        const x = (i - 6.5) * .45;
        const z = .78 * side;
        b.add(new THREE.CylinderGeometry(.049, .049, .07, 6), brass, at(x, 3, z));
        b.add(new THREE.CylinderGeometry(.027, .039, .084, 12), brass, at(x, 2.93, z));
        b.add(new THREE.CylinderGeometry(.047, .062, .034, 12), brass, at(x, 2.877, z));
        b.add(new THREE.CylinderGeometry(.049, .049, .01, 14), boot, at(x, 2.858, z));
      }
    } else {
      const flank = frame(1.673 * side, 0, -side * PI / 2);
      flank.door();
      for (const dx of [-1.50, 1.50]) {
        flank.plate(enamel, dx, .679, .002, .375, 1.35, .049);
        flank.plate(bone, dx, 2.278, .002, .375, 1.827, .049);
        flank.plate(apron, dx, .086, .028, .374, .167, .02);
      }
      flank.plate(bone, 0, 2.991, -.006, 2.641, .423, .05);
    }
    // Rolled corner seam and mechanical fasteners in the liner.
    for (const k of [-1, 1]) {
      const x = k * (half - .078);
      b.add(new THREE.CylinderGeometry(.063, .063, roof - .12, 14), dock ? enamel : bone, at(x, (roof + .12) / 2, side * 1.607));
      for (const y of [.23, .97, 2.18, 2.91]) {
        b.add(new THREE.CylinderGeometry(.069, .069, .029, 14), steel, at(x, y, side * 1.607));
      }
    }
  }
  if (!dock) {
    const south = frame(0, 1.673, PI);
    south.door();
    south.plate(bone, 0, 2.996, -.004, 2.655, .429, .05);
    const north = frame(0, -1.675, 0);
    north.rail(-1.54, 1.54, .8);
    south.rail(1.315, 1.574, .8);
  }
  return { steel, chrome, gasket, enamel, apron, bone, brass, frame, roof };
}
