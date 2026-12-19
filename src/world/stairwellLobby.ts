import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { plate, slab } from './kit/shapes.ts';
import { buildStairwellConsole } from './stairwellConsole.ts';
import { dressWeldingCart } from './stairwellWeldingCart.ts';

export { WELDING_CART_BOX } from './stairwellWeldingCart.ts';

type Finish = THREE.Material;
interface LobbyFinishes {
  enamel: THREE.MeshStandardMaterial;
  ivory: THREE.MeshStandardMaterial;
  own: (mat: THREE.Material) => THREE.Material;
  texture: (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => THREE.Texture;
  steel: Finish;
  dark: Finish;
  teal: Finish;
  amber: Finish;
  hazard: Finish;
  lamp: Finish;
  sign: (title: string, line: string, accent?: string) => Finish;
}

/** Shared fit-out. World +X faces into the lobby from the desk, +Z from the lift. */
export function dressStairwellLobby(root: THREE.Group, leaf: THREE.Group, m: LobbyFinishes) {
  const batches = new Map<Finish, THREE.BufferGeometry[]>();
  function box(mat: Finish, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0): void {
    const parts = batches.get(mat) ?? [];
    parts.push(slab(w, h, d).rotateX(tilt).translate(x, y, z));
    batches.set(mat, parts);
  }
  function placard(x: number, y: number, z: number, yaw: number, width: number, title: string, line: string, accent?: string) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), m.sign(title, line, accent));
    face.rotation.y = yaw;
    face.position.set(x, y, z);
    root.add(face);
  }

  // The working face of the open service cabinet. The cover swings clear to the right.
  box(m.steel, -0.31, 1.39, -5.9, 0.67, 1.14, 0.19);
  box(m.dark, -0.31, 1.39, -5.79, 0.59, 1.06, 0.06);
  box(m.teal, 0.31, 1.38, -5.78, 0.55, 1.13, 0.08);
  for (const y of [0.99, 1.76]) box(m.steel, 0.02, y, -5.72, 0.07, 0.14, 0.07);
  for (let i = 0; i < 6; i++) {
    const x = -0.52 + i * 0.085;
    box(m.steel, x, 1.08, -5.724, 0.071, 0.28, 0.06);
    box(i === 2 ? m.amber : m.dark, x, 1.11, -5.67, 0.054, 0.1, 0.055);
    box(m.lamp, x, 1.18, -5.685, 0.024, 0.013, 0.012);
    box(m.dark, x, 0.42, -5.92, 0.04, 0.84, 0.06);
    box(m.dark, 0.31, 1.19 + 0.065 * i, -5.73, 0.4, 0.021, 0.02);
  }
  placard(0.31, 1.72, -5.728, 0, 0.46, 'LIFT  01', 'LOCAL SERVICE', '#ffba55');

  // Split latch housings stay on the jamb when the centre leaf is torn away.
  const latched = m.own(new THREE.MeshStandardMaterial({ color: 0x80dfbf, emissive: 0x3fcf92, emissiveIntensity: 1.45 }));
  const handles = [1, -1].map((side) => {
    const z = -1.6 + side * 1.04;
    box(m.steel, -5.7, 1.22, z, 0.12, 0.91, 0.29);
    box(m.dark, -5.622, 1.22, z, 0.05, 0.8, 0.23);
    for (const y of [0.25, 0.59, 1.84, 2.2]) {
      box(m.steel, -5.683, y, z, 0.18, 0.17, 0.34);
      box(m.dark, -5.58, y, z, 0.04, 0.065, 0.21);
    }
    const lever = new THREE.Group();
    lever.name = side > 0 ? 'stair_lock_left' : 'stair_lock_right';
    lever.position.set(-5.57, 1.06, z);
    // A physical tab comes through the slot above the crank at full travel.
    box(m.steel, -5.578, 1.57, z, 0.085, 0.142, 0.29);
    box(m.dark, -5.53, 1.57, z, 0.022, 0.094, 0.255);
    const flag = new THREE.Mesh(slab(0.032, 0.061, 0.214), latched);
    flag.position.set(-5.504, 1.57, z);
    flag.visible = false;
    flag.name = lever.name + '_flag';
    root.add(flag);
    // Batch the cast wheel separately from the steel hub and the rubber palm pad.
    // The hand still travels around a 32 cm radius as the handle turns.
    const wheel = [
      new THREE.TorusGeometry(0.305, 0.033, 10, 36).rotateY(Math.PI / 2).translate(0.07, 0, 0),
      slab(0.076, 0.39, 0.066).translate(0.07, 0.16, 0),
      new THREE.CylinderGeometry(0.092, 0.101, 0.068, 20).rotateZ(Math.PI / 2).translate(0.083, 0, 0),
    ];
    for (let i = 1; i < 5; i++) {
      wheel.push(new THREE.CylinderGeometry(0.017, 0.03, 0.24, 8)
        .translate(0.07, 0.18, 0).rotateX(i * Math.PI * 0.4));
    }
    const hub = [
      new THREE.CylinderGeometry(0.112, 0.112, 0.12, 16).rotateZ(Math.PI / 2),
      new THREE.CylinderGeometry(0.056, 0.056, 0.062, 6).rotateZ(Math.PI / 2).translate(0.124, 0, 0),
      new THREE.CylinderGeometry(0.026, 0.026, 0.045, 12).rotateZ(Math.PI / 2).translate(0.151, 0, 0),
    ];
    const crank = [
      new THREE.CylinderGeometry(0.038, 0.043, 0.31, 12).rotateZ(Math.PI / 2).translate(0.21, 0.32, 0),
      new THREE.CylinderGeometry(0.069, 0.078, 0.042, 16).rotateZ(Math.PI / 2).translate(0.38, 0.32, 0),
    ];
    for (const [pieces, mat] of [[wheel, m.amber], [hub, m.steel], [crank, m.dark]] as const) {
      const mesh = new THREE.Mesh(mergeGeometries(pieces), mat);
      mesh.receiveShadow = true;
      lever.add(mesh);
      for (const g of pieces) g.dispose();
    }
    root.add(lever);
    return lever;
  });
  for (const y of [0.28, 0.72, 2.16]) {
    const rib = new THREE.Mesh(slab(0.06, 0.12, 1.78), m.dark);
    rib.position.set(0.106, y, 0);
    leaf.add(rib);
  }
  box(m.hazard, -5.707, 2.62, -1.6, 0.05, 0.12, 1.9);

  // The camera console, after the CAM 02 painting (its own module).
  buildStairwellConsole(root, m);

  // Sliding maintenance rail, parked open until the lobby encounter takes ownership.
  const gate = new THREE.Group();
  gate.name = 'stair_access_gate';
  gate.position.set(2.2, 0.6, -2.06);
  for (const h of [0.48, 0.97]) {
    const rail = new THREE.Mesh(slab(1.92, 0.084, 0.07), m.hazard);
    rail.position.y = h;
    gate.add(rail);
  }
  gate.visible = false;
  root.add(gate);
  for (const x of [1.21, 3.19]) {
    box(m.dark, x, 1.1, -2.06, 0.1, 1.16, 0.11);
    box(m.amber, x, 1.69, -2.06, 0.12, 0.08, 0.13);
  }

  // Bracket the projecting lamp and carry the service run back to the wall.
  box(m.dark, -5.07, 3.28, -2.63, 1.88, 0.1, 0.14);
  box(m.steel, -5.94, 3.29, -2.63, 0.1, 0.46, 0.34);
  box(m.dark, -5.27, 3.43, 2.34, 1.44, 0.11, 0.12);
  box(m.steel, -5.94, 3.42, 2.34, 0.1, 0.46, 0.34);
  const bench = new THREE.Group();
  // The seat kit is drawn along X facing -Z. Turn it onto the west wall beside the pressure leaf.
  bench.rotation.y = -Math.PI / 2;
  bench.position.set(4.01, 0, 3.91);
  root.add(bench);
  const benchParts = new Map<Finish, THREE.BufferGeometry[]>();
  function benchBox(mat: Finish, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    const pieces = benchParts.get(mat) ?? [];
    pieces.push(slab(w, h, d).rotateX(tilt).translate(x, y, z));
    benchParts.set(mat, pieces);
  }
  // Pressed shell seats with rolled lips. Merge their bevels apart from the indexed boxes.
  const shells: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const x = -3.11 + i * 0.6;
    shells.push(
      plate(0.551, 0.55, 0.061, 0.075).rotateX(Math.PI / 2).translate(x, 0.49, 9.44),
      plate(0.55, 0.505, 0.062, 0.085).rotateX(0.16).translate(x, 0.765, 9.689),
    );
    for (const y of [0.664, 0.722, 0.78, 0.838]) {
      benchBox(m.dark, x, y, 9.649 + (y - 0.76) * 0.16, 0.412, 0.013, 0.018, 0.16);
    }
    if (i % 2 === 0) {
      benchBox(m.dark, x, 0.22, 9.45, 0.12, 0.44, 0.38);
      benchBox(m.steel, x, 0.028, 9.45, 0.2, 0.056, 0.5);
    }
  }
  const seats = new THREE.Mesh(mergeGeometries(shells), m.enamel);
  for (const part of shells) part.dispose();
  seats.castShadow = seats.receiveShadow = true;
  bench.add(seats);
  for (const x of [-3.4, -2.2, -1, 0.2]) {
    benchBox(m.steel, x, 0.527, 9.44, 0.038, 0.39, 0.062);
    benchBox(m.dark, x, 0.702, 9.43, 0.057, 0.047, 0.4);
  }
  benchBox(m.dark, -1.61, 0.35, 9.45, 3.64, 0.13, 0.17);
  const bag = new THREE.Mesh(plate(0.635, 0.322, 0.319, 0.08, 0.029), m.dark);
  bag.position.set(-2.85, 0.72, 9.39);
  bag.castShadow = bag.receiveShadow = true;
  bench.add(bag);
  benchBox(m.ivory, -2.83, 0.74, 9.22, 0.154, 0.076, 0.014);
  for (const x of [-3.04, -2.66]) {
    benchBox(m.amber, x, 0.72, 9.39, 0.039, 0.402, 0.36);
    benchBox(m.dark, x, 0.99, 9.39, 0.032, 0.18, 0.034);
  }
  benchBox(m.dark, -2.85, 1.075, 9.39, 0.41, 0.03, 0.034);
  for (const [mat, pieces] of benchParts) {
    const mesh = new THREE.Mesh(mergeGeometries(pieces), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    bench.add(mesh);
    for (const g of pieces) g.dispose();
  }
  box(m.dark, -1.6, 1.79, 9.93, 3.85, 0.98, 0.11);
  placard(-1.6, 1.79, 9.86, Math.PI, 3.6, 'EVACUATION   /   01', 'UPPER REFUGE    •    DECK 09    ↑');
  for (let x = -5; x <= 5; x += 2) {
    box(m.steel, x, 3.68, 8.04, 0.13, 0.31, 3.9);
    box(m.dark, x, 1.83, 9.92, 0.12, 3.6, 0.09);
  }
  for (const z of [5.86, 9.45]) box(m.dark, 0, 3.51, z, 12, 0.24, 0.17);
  for (const y of [2.8, 3.1]) {
    box(m.teal, 0, y, 9.68, 12, 0.15, 0.15);
    for (const x of [-4, -2, 0, 2, 4]) box(m.steel, x, y, 9.68, 0.12, 0.2, 0.2);
  }
  dressWeldingCart(m, batches);
  for (const [mat, parts] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), mat);
    mesh.receiveShadow = true;
    mesh.castShadow = mat !== m.lamp;
    root.add(mesh);
    for (const part of parts) part.dispose();
  }
  return { handles, gate };
}
