import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Rng } from '../../../core/rng.ts';
import { cageLamp, fittings, floorShadows, viewport, type KesslerSurfaces } from './fittings.ts';
import { buildBirthdayTable } from './birthday.ts';
import { buildVideoCart } from './videoCart.ts';
import { buildServingHatch } from './galley.ts';
import { buildHatch } from './door.ts';
import { MESS_EXIT, messNorthRow } from './interiors.ts';

export function birthdayBanner() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 234;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#e2d4ae';
  c.fillRect(0, 0, 1536, 234);
  const rng = new Rng('birthday');
  c.textAlign = 'center';
  c.font = 'bold 162px "Comic Sans MS", sans-serif';
  const message = 'HAPPY 40TH, FRANK!';
  const colors = ['#883630', '#215f70', '#356445', '#ac6f1b', '#6a365d'];
  for (let i = 0; i < message.length; i++) {
    c.save();
    c.translate(64 + i * 83, 170 + rng.next() * 12);
    c.rotate((rng.next() - 0.5) * 0.17);
    c.fillStyle = colors[i % colors.length]!;
    c.fillText(message[i]!, 0, 0, 82);
    c.restore();
  }
  for (let i = 0; i < 5500; i++) {
    c.fillStyle = i % 2 ? '#a48d6629' : '#54332018';
    c.fillRect(1536 * rng.next(), 234 * rng.next(), 5 * rng.next(), 4 * rng.next());
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const cloth = new THREE.PlaneGeometry(5.8, 0.78, 96, 6);
  const pos = cloth.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setY(i, pos.getY(i) + 0.048 * x * x + 0.03 * x);
    pos.setZ(i, 0.027 * Math.sin(9 * x) + 0.018 * Math.sin(16 * x + pos.getY(i)));
  }
  cloth.computeVertexNormals();
  return new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide }));
}

export function seat(s: KesslerSurfaces) {
  const g = new THREE.Group();
  const { pipe, put } = fittings(g);
  const pad = new THREE.MeshStandardMaterial({ color: 0x9c6826, roughness: 0.6 });
  put(new RoundedBoxGeometry(0.43, 0.07, 0.43, 2, 0.032), pad, 0, 0.44, 0);
  const back = put(new RoundedBoxGeometry(0.44, 0.29, 0.068, 2, 0.03), pad, 0, 0.73, -0.22);
  back.rotation.x = -0.09;
  for (const x of [-0.185, 0.185]) {
    pipe(s.steel, x, 0.41, -0.197, 0.018, 0.8, 'y');
    pipe(s.steel, x, 0.22, 0.181, 0.018, 0.44, 'y');
    pipe(s.steel, x, 0.39, 0, 0.016, 0.39, 'z');
    for (const z of [-0.197, 0.181]) pipe(s.gasket, x, 0.022, z, 0.024, 0.044, 'y', 8);
  }
  return g;
}

/** The north face the playable mess draws over the level's backing panel (which stands at most 0.32 m proud of z = -6). */
const NORTH_FACE = -5.64;

/**
 * The short passage from the mess's west wall to the K06 door: a casing on the room side in the pilaster language,
 * the same two-tone walls, rail, skirting and tiles inside, and a tube fitting overhead. Stops 0.06 m short of the
 * door frame's trim (which reaches x = -5.7 within 1.32 m of the door's centre).
 */
function sidePassage(room: THREE.Group, s: KesslerSurfaces, lantern: THREE.Group, floors: [THREE.Material, THREE.Material], shade: (x: number, z: number, w: number, d: number) => void) {
  const { box, pipe } = fittings(room);
  const mid = (MESS_EXIT.z0 + MESS_EXIT.z1) / 2;
  const half = (MESS_EXIT.z1 - MESS_EXIT.z0) / 2;
  const back = 4.2;
  const end = 5.64;
  const len = end - back;
  const cx = -(back + end) / 2;
  const top = 2.76;
  // Room-side casing: posts and header standing as proud as the pilasters, bolted, over a steel threshold.
  for (const n of [-1, 1]) {
    box(s.paint, -4.03, MESS_EXIT.height / 2, mid + n * (half + 0.1), 0.58, MESS_EXIT.height, 0.2);
    box(s.dark, -4.03, 0.12, mid + n * (half + 0.11), 0.6, 0.24, 0.2);
    for (const y of [0.45, 1.2, 1.95]) pipe(s.trim, -3.735, y, mid + n * (half + 0.1), 0.022, 0.02, 'x', 6);
  }
  box(s.paint, -4.03, 2.52, mid, 0.58, 0.24, half * 2 + 0.4);
  box(s.dark, -3.735, 2.6, mid, 0.02, 0.05, half * 2 + 0.36);
  for (const dz of [-0.75, 0, 0.75]) pipe(s.trim, -3.733, 2.48, mid + dz, 0.022, 0.02, 'x', 6);
  box(s.steel, -4.03, 0.006, mid, 0.58, 0.012, half * 2);
  for (const x of [-4.26, -3.8]) for (const dz of [-0.85, 0, 0.85]) pipe(s.steel, x, 0.015, mid + dz, 0.018, 0.012, 'y', 6);
  const lamp = lantern.clone();
  lamp.position.set(-3.995, 3, mid);
  lamp.rotation.y = Math.PI / 2;
  room.add(lamp);
  // Tiles carry the room's checker on through the wall and under the door sill.
  for (let i = -4; i < 0; i++) for (let j = 2; j < 6; j++) {
    box(floors[(((i + j) % 2) + 2) % 2]!, -3.75 + i / 2, -0.035, -5.75 + j / 2, 0.498, 0.07, 0.498);
  }
  for (const n of [-1, 1]) {
    const at = (d: number) => mid + n * (half + d);
    box(s.paint, cx, 0.57, at(0.2), len, 1.14, 0.2);
    box(s.bone, cx, (1.14 + top) / 2, at(0.2), len, top - 1.14, 0.2);
    box(s.paint, cx, 1.14, at(0.06), len, 0.12, 0.1);
    box(s.dark, cx, 0.12, at(0.055), len, 0.24, 0.09);
    box(s.dark, cx, (1.2 + top) / 2, at(0.095), 0.05, top - 1.2, 0.012);
    for (const y of [1.45, 1.95, 2.45]) pipe(s.trim, cx, y, at(0.085), 0.017, 0.012, 'z', 6);
    pipe(s.steel, cx, 2.7, mid + n * (half - 0.07), 0.042, len, 'x');
    for (const x of [-back - 0.03, -end + 0.03]) pipe(s.gasket, x, 2.7, mid + n * (half - 0.07), 0.058, 0.05, 'x');
    shade(cx, at(-0.12), len, 0.42);
  }
  // Ceiling meets the door frame's header (top 2.76) and reaches the surround above it at x = -5.75.
  box(s.dark, -(back + 5.74) / 2, top + 0.05, mid, 5.74 - back, 0.1, half * 2 + 0.6);
  box(s.steel, cx, 2.725, mid, 1, 0.07, 0.26);
  for (const dz of [-0.065, 0.065]) pipe(s.tube, cx, 2.672, mid + dz, 0.026, 0.9, 'x');
}

/**
 * The K05 mess hall. `playable` fits it to the level: the level's pressure door replaces the entry wall and hatch at
 * z = 6, the north face sits proud of the level's backing, a passage leads west to K06 ({@link MESS_EXIT}) and the
 * northern tables stand back from the route to it.
 */
export function buildMess(s: KesslerSurfaces, playable = false) {
  const room = new THREE.Group();
  const { box, pipe, put } = fittings(room);
  const port = viewport(s);
  const lantern = cageLamp(s);
  const chair = seat(s);
  const shade = floorShadows(room);
  const laminate = new THREE.MeshStandardMaterial({ color: 0xbdb9a6, roughness: 0.62 });
  const galley = buildServingHatch();
  galley.position.z = playable ? NORTH_FACE : -5.72;
  room.add(galley);
  if (!playable) {
    const door = buildHatch();
    door.position.set(0, 0, 6);
    door.rotation.y = Math.PI;
    room.add(door);
    box(s.bone, 0, 1.8, 6.1, 8, 3.6, 0.2);
  }
  if (playable) box(s.dark, 0, 3.36, (NORTH_FACE - 6) / 2, 8, 0.49, 6 + NORTH_FACE);
  else box(s.dark, 0, 3.36, -5.86, 8, 0.49, 0.25);
  box(s.dark, 0, 3.65, 0, 8, 0.1, 12);
  const floor = s.floor.clone();
  for (let i = 0; i < 16; i++) for (let j = 0; j < 24; j++) {
    box((i + j) % 2 ? s.floor : floor, -3.75 + i / 2, -0.035, -5.75 + j / 2, 0.498, 0.07, 0.498);
  }
  floor.color.setHex(0x635a4c);
  for (const z of [-2, 2]) box(s.paint, 0, 3.46, z, 8, 0.28, 0.26);
  const run = (side: number, z0: number, z1: number) => {
    const z = (z0 + z1) / 2;
    const d = z1 - z0;
    box(s.paint, 4.1 * side, 0.57, z, 0.2, 1.14, d);
    box(s.bone, 4.1 * side, 2.37, z, 0.2, 2.46, d);
    box(s.paint, 3.96 * side, 1.14, z, 0.1, 0.12, d);
    box(s.dark, 3.96 * side, 0.12, z, 0.1, 0.24, d);
  };
  for (const side of [-1, 1]) {
    if (playable) box(s.paint, 3.25 * side, 1.8, (NORTH_FACE - 6) / 2, 1.5, 3.6, 6 + NORTH_FACE);
    else box(s.paint, 3.25 * side, 1.8, -5.88, 1.5, 3.6, 0.32);
    if (playable && side < 0) {
      const cut = [MESS_EXIT.z0 - 0.2, MESS_EXIT.z1 + 0.2] as const;
      run(side, -6, cut[0]);
      run(side, cut[1], 6);
      box(s.bone, -4.1, (MESS_EXIT.height + 3.6) / 2, (cut[0] + cut[1]) / 2, 0.2, 3.6 - MESS_EXIT.height, cut[1] - cut[0]);
    } else {
      run(side, -6, 6);
    }
    for (const z of [-4, 0, 4]) {
      if (playable && side < 0 && z === -4) continue;
      const window = port.clone();
      window.position.set(4 * side, 1.87, z);
      window.rotation.y = -side * Math.PI / 2;
      room.add(window);
    }
    for (const z of [-2, 2]) {
      const light = lantern.clone();
      light.position.set(3.74 * side, 2.15, z);
      light.rotation.y = -side * Math.PI / 2;
      room.add(light);
      box(s.paint, 3.87 * side, 1.8, z, 0.26, 3.6, 0.22);
    }
    for (const x of [0.37, 0.62, 3.25, 3.52]) pipe(s.steel, x * side, 3.36, 0, 0.081, 12, 'z');
    for (const z of [-3, 0.45, 4.3]) {
      box(s.dark, side * 1.8, 3.14, z, 0.45, 0.13, 1.42);
      for (const dx of [-0.1, 0.1]) pipe(s.tube, side * 1.8 + dx, 3.047, z, 0.04, 1.3, 'z');
    }
  }
  const birthday = buildBirthdayTable();
  birthday.position.set(-1.85, 0, 2.4);
  room.add(birthday);
  const tv = buildVideoCart();
  tv.position.set(2.43, 0, 1.4);
  tv.rotation.y = -0.48;
  room.add(tv);
  shade(tv.position.x, tv.position.z, 1.84, 1.46);
  const banner = birthdayBanner();
  banner.position.set(0, 2.58, -0.3);
  room.add(banner);
  for (const side of [-1, 1]) {
    const points = [new THREE.Vector3(side * 2.88, 3.27 + side * 0.08, -0.3), new THREE.Vector3(side * 3.95, 3.4, -0.3)];
    put(new THREE.TubeGeometry(new THREE.LineCurve3(points[0]!, points[1]!), 2, 0.01, 5), s.trim, 0, 0, 0);
  }
  for (const x of [-1.85, 1.85]) for (const row of [-3.1, -0.35, 2.4]) {
    if (x > 0 && row > 0) continue;
    // In play the north row stands 0.25 m back so the way between its chairs and the galley counter to the K06
    // passage stays 1.5 m clear.
    const z = playable && row === -3.1 ? messNorthRow : row;
    shade(x, z, 3.5, 2.74);
    if (z < 0) {
      box(laminate, x, 0.735, z, 1.85, 0.05, 0.92);
      for (const dx of [-0.78, 0.78]) for (const dz of [-0.36, 0.36]) pipe(s.steel, x + dx, 0.36, z + dz, 0.022, 0.72, 'y');
    }
    for (const dx of [-0.52, 0.52]) for (const side of [-1, 1]) {
      if (z > 0 && side > 0) continue;
      const item = chair.clone();
      item.position.set(x + dx, 0, z + side * 0.72);
      item.rotation.y = (side === 1 ? Math.PI : 0) + dx * 0.19;
      if (x > 0 && z === -0.35 && dx < 0 && side > 0) {
        item.rotation.set(0, -0.35, Math.PI / 2);
        item.position.set(1.5, 0.22, 0.67);
      }
      room.add(item);
      shade(item.position.x, item.position.z, 1.05, 1.05);
    }
  }
  if (playable) sidePassage(room, s, lantern, [floor, s.floor], shade);
  return room;
}
