import * as THREE from 'three';
import { cylinderBetween, pipe, rounded } from '../../geom.ts';
import type { Vec3 } from '../../types.ts';
import { type Finish, unwrap } from './finish.ts';
import { portal } from './portals.ts';

const vector = (v: Vec3) => new THREE.Vector3(...v);

function markings() {
  let map: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 1024;
    const g = canvas.getContext('2d')!;
    g.fillStyle = g.strokeStyle = '#edd6aa';
    g.font = 'bold 76px Arial';
    g.fillText('TAG', 46, 125);
    g.lineWidth = 8;
    for (const a of [0, Math.PI]) {
      g.beginPath();
      g.ellipse(125, 96, 106, 72, -0.28, a + 0.27, a + 2.85);
      g.stroke();
    }
    g.beginPath();
    for (const [x, y] of [[22, 902], [102, 826], [102, 876], [232, 876], [232, 928], [102, 928], [102, 978]] as const) {
      g.lineTo(x, y);
    }
    g.fill();
    for (let i = 1; i < 900; i++) {
      g.clearRect((i * 79.92) % 256, (i * 177.4) % 1024, i % 8, i % 5);
    }
    map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
  }
  return new THREE.MeshStandardMaterial({
    map, alphaTest: 0.45, emissiveMap: map, emissive: 0xffdcb9, emissiveIntensity: 0.175, roughness: 0.78,
  });
}

// World-space fabrication drawing. Both end returns stop short of the adjoining rooms.
export function plant(f: Finish) {
  const run = new THREE.Group();
  function add(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    run.add(mesh);
    return mesh;
  }
  function box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, radius = 0) {
    return add(radius ? rounded(w, h, d, radius, 1) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  }
  function turn(mat: THREE.Material, radius: number, ...points: Vec3[]) {
    const path = points.length === 2 ? cylinderBetween(vector(points[0]!), vector(points[1]!), radius)
      : pipe(points.map(vector), radius, 1, 10);
    add(path, mat, 0, 0, 0);
  }
  function ring(x: number, y: number, z: number, radius: number, mat = f.edge) {
    add(new THREE.TorusGeometry(radius, 0.008, 5, 14), mat, x, y, z);
  }
  function cage(x: number, y: number, z: number, amber: boolean) {
    const radius = amber ? 0.083 : 0.093;
    for (const sign of [-1, 1]) {
      add(new THREE.CylinderGeometry(radius + 0.009, radius + 0.011, 0.047, 16), f.iron, x, y + sign * 0.13, z);
    }
    for (const dy of [-0.087, -0.02, 0.047, 0.104]) {
      add(new THREE.TorusGeometry(radius, 0.0045, 5, 20), f.edge, x, y + dy, z).rotation.x = Math.PI / 2;
    }
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4;
      add(new THREE.CylinderGeometry(0.004, 0.004, 0.245, 6), f.iron, x + radius * Math.cos(a), y, z + radius * Math.sin(a));
    }
    if (amber) {
      const lamp = new THREE.MeshStandardMaterial({
        color: 0xe29325, emissive: 0xff8e17, emissiveIntensity: 1.26, roughness: 0.34,
      });
      add(new THREE.CylinderGeometry(0.068, 0.069, 0.196, 16), lamp, x, y, z);
      box(f.iron, x, y, z - 0.147, 0.205, 0.26, 0.06, 0.021);
      box(f.edge, x, y - 0.122, z - 0.074, 0.062, 0.055, 0.17);
    }
  }
  const north = portal(f, 'DECONTAMINATION', -1);
  north.position.set(72, 0, 50);
  const post = portal(f, 'SECTOR COMMS', 1);
  post.position.set(70, 0, 52);
  post.rotation.y = Math.PI / 2;
  const south = portal(f, 'PORT TRANSFER', 1);
  south.position.set(72, 0, 62);
  south.rotation.y = Math.PI;
  run.add(north, post, south);

  // Packed return between the wide Comms pressure frame and the narrower
  // wall beyond. The folded joint remains visible from the reverse route.
  for (const [bottom, top, mat] of [[0.076, 0.76, f.rail], [0.765, 3.386, f.enamel]] as const) {
    const y = (bottom + top) / 2;
    const skin = unwrap(rounded(0.278, top - bottom, 0.08, 0.011, 1), 11.852, y);
    add(skin, mat, 70.25, y, 53.874).rotation.y = Math.PI / 2 - 0.22;
  }
  box(f.iron, 70.247, 0.041, 53.873, 0.12, 0.082, 0.276);
  for (const y of [0.154, 0.766, 1.596, 2.437, 3.202]) {
    turn(f.edge, 0.013, [70.277, y, 53.863], [70.303, y, 53.863]);
  }
  // A flush service hatch opposite the incomer with an inset rotating catch.
  box(f.rubber, 70.257, 1.487, 57.467, 0.024, 1.084, 0.776, 0.012);
  box(f.iron, 70.283, 1.487, 57.467, 0.054, 1.063, 0.753, 0.019);
  const cover = unwrap(rounded(0.691, 0.999, 0.023, 0.008, 1), 8.493, 1.487);
  add(cover, f.rail, 70.319, 1.487, 57.467).rotation.y = Math.PI / 2;
  for (const y of [1.102, 1.866]) {
    add(new THREE.CylinderGeometry(0.019, 0.019, 0.126, 8), f.edge, 70.327, y, 57.124);
    for (const z of [57.17, 57.755]) turn(f.brass, 0.009, [70.328, y, z], [70.341, y, z]);
  }
  turn(f.iron, 0.061, [70.326, 1.466, 57.707], [70.346, 1.466, 57.707]);
  turn(f.edge, 0.019, [70.346, 1.466, 57.707], [70.389, 1.466, 57.707]);
  box(f.edge, 70.381, 1.466, 57.657, 0.023, 0.027, 0.132, 0.007).rotation.x = 0.252;
  for (let i = 0; i < 5; i++) {
    const y = 1.134 + 0.028 * i;
    box(f.rubber, 70.333, y, 57.441, 0.008, 0.018, 0.389);
    box(f.iron, 70.34, y + 0.007, 57.441, 0.025, 0.006, 0.392).rotation.z = -0.39;
  }

  // Caged amber telltale, heavy feeder box and a run that skirts the jamb display.
  cage(72, 3.052, 50.488, true);
  for (const s of [-1, 1]) {
    const postX = s < 0 ? 70.39 : 73.434;
    turn(f.iron, 0.052, [postX, 0.08, 50.425], [postX, 3.11, 50.425]);
    for (const y of [0.32, 1.09, 2.26, 2.94]) box(f.edge, postX, y, 50.42, 0.142, 0.04, 0.145, 0.012);
  }
  for (let i = 0; i < 3; i++) {
    const x = 70.51 + i * 0.071;
    const y = 3.2 - i * 0.068;
    const rise = 0.303 + 0.078 * i;
    turn(i === 1 ? f.edge : f.copper, 0.021, [70.293, rise, 50.416], [x - 0.131, rise, 50.416],
      [x - 0.045, rise + 0.018, 50.416], [x, rise + 0.091, 50.416], [x, rise + 0.24, 50.416], [x, y - 0.32, 50.416],
      [x, y - 0.13, 50.416], [x + 0.05, y - 0.04, 50.416], [x + 0.14, y, 50.416],
      [x + 0.34, y, 50.416], [71.91, y, 50.416]);
    for (const sy of [0.72, 1.54, 2.3]) add(new THREE.CylinderGeometry(0.032, 0.032, 0.067, 8), f.brass, x, sy, 50.416);
  }
  box(f.iron, 70.58, 1.217, 50.453, 0.397, 0.47, 0.153, 0.025);
  box(f.hatch, 70.58, 1.217, 50.54, 0.363, 0.44, 0.024, 0.012);
  box(f.brass, 70.58, 1.273, 50.557, 0.138, 0.061, 0.009);
  for (const x of [70.43, 70.73]) for (const y of [1.034, 1.397]) {
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.017, 6), f.iron, x, y, 50.556).rotation.x = Math.PI / 2;
  }

  // Slotted sheet-metal ladder. Three open rows cast genuine shadows from the
  // cable bed. The last bend takes the cables into the soffit ahead of Freight.
  for (const x of [72.666, 73.121]) {
    box(f.iron, x, 2.926, 55.77, 0.023, 0.123, 9.48);
    box(f.edge, x, 2.99, 55.77, 0.046, 0.018, 9.48);
  }
  for (let j = 0; j < 4; j++) {
    box(f.edge, 72.688 + j * 0.137, 2.863, 55.77, 0.041, 0.017, 9.48);
  }
  for (let i = 0; i < 75; i++) {
    box(f.edge, 72.894, 2.867, 51.06 + i * 0.127, 0.439, 0.022, 0.055);
  }
  for (let i = 0; i < 6; i++) {
    const x = 72.715 + i * 0.071;
    turn(i === 1 ? f.copper : f.rubber, 0.032,
      [x, 3.35, 50.87], [x, 3.062, 50.87], [x, 2.935, 50.99], [x, 2.923, 51.31],
      [x, 2.923, 60.18], [x, 2.946, 60.48], [x, 3.076, 60.57], [x, 3.356, 60.57]);
  }
  for (const z of [51.37, 53.59, 55.83, 58.24, 60.245]) {
    box(f.iron, 72.894, 2.842, z, 0.603, 0.032, 0.073);
    for (const x of [72.615, 73.17]) {
      add(new THREE.CylinderGeometry(0.013, 0.013, 0.54, 8), f.edge, x, 3.113, z);
      add(new THREE.CylinderGeometry(0.024, 0.024, 0.026, 6), f.edge, x, 2.815, z);
      box(f.iron, x, 3.37, z, 0.083, 0.055, 0.121);
    }
  }
  // The wire race on the opposite side has smaller takeoffs and a bolted stop valve.
  for (let i = 0; i < 3; i++) {
    const x = 70.536 + 0.153 * i, radius = i === 2 ? 0.035 : 0.057;
    turn(i === 2 ? f.iron : f.copper, radius, [x, 2.931, 50.361], [x, 2.931, 60.216],
      [x, 2.944, 60.461], [x, 3.053, 60.567], [x, 3.343, 60.567]);
    for (const z of [51.637, 53.918, 55.36, 57.988, 60.09]) {
      ring(x, 2.931, z, radius + 0.005);
      ring(x, 2.931, z + 0.044, radius + 0.005, f.iron);
      box(f.iron, x, 3.102, z, 0.029, 0.265, 0.043);
    }
  }
  for (const z of [53.47, 53.558, 56.487, 56.578, 58.85, 58.939, 59.034]) {
    const x = z < 54 ? 70.379 : 70.329;
    turn(f.copper, 0.023, [x, 0.084, z], [x, 0.95, z], [x, 1.093, z], [x + 0.052, 1.2, z],
      [x + 0.052, 1.42, z], [x + 0.052, 2.622, z], [x + 0.084, 2.74, z], [70.535, 2.836, z], [70.535, 2.925, z]);
    for (const y of [0.351, 0.938, 1.549, 2.398]) {
      const clip = y > 1.2 ? x + 0.052 : x;
      add(new THREE.CylinderGeometry(0.031, 0.031, 0.042, 8), f.edge, clip, y, z);
      box(f.iron, clip - 0.036, y, z, 0.063, 0.047, 0.086);
    }
  }
  for (const z of [53.713, 56.823]) {
    const x = z < 54 ? 70.342 : 70.295;
    box(f.iron, x, 1.264, z, 0.087, 0.282, 0.186, 0.024);
    box(f.hatch, x + 0.05, 1.264, z, 0.035, 0.242, 0.162, 0.009);
    turn(f.brass, 0.046, [x + 0.041, 1.303, z], [x + 0.088, 1.303, z]);
    turn(f.rubber, 0.027, [x + 0.085, 1.303, z], [x + 0.11, 1.303, z]);
  }
  add(new THREE.PlaneGeometry(0.288, 1.152), markings(), 70.254, 1.517, 54.315).rotation.y = Math.PI / 2;
  for (const z of [54.45, 54.91, 57.48, 60.32]) {
    box(f.iron, 73.569, 2.285, z, 0.352, 0.066, 0.083);
    box(f.edge, 73.713, 2.356, z, 0.046, 0.194, 0.105);
  }
  // The moving reflectors and lamps remain the live, gated kit.
  box(f.iron, 73.645, 2.452, 54.91, 0.2, 0.411, 0.291, 0.02);
  for (const y of [2.34, 2.63]) {
    box(f.iron, 73.483, y, 54.91, 0.216, 0.041, 0.049, 0.009);
    for (const dz of [-0.106, 0.106]) {
      add(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6), f.edge, 73.54, y, 54.91 + dz).rotation.z = Math.PI / 2;
    }
  }
  cage(73.38, 2.486, 54.91, false);
  cage(70.483, 2.569, 60.747, false);
  for (let i = 0; i < 2; i++) {
    const y = 2.555 + 0.143 * i;
    const z = 50.76 + 0.125 * i;
    turn(i === 0 ? f.iron : f.copper, i === 0 ? 0.042 : 0.025, [73.433, 2.238, z],
      [73.433, y - 0.182, z], [73.433, y - 0.051, z + 0.039], [73.433, y, z + 0.159],
      [73.433, y, 53.41], [73.432, y, 53.781], [73.555, y, 53.977], [73.604, y, 54.19],
      [73.604, y, 60.639], [73.604, y, 60.752], [73.604, y - 0.062, 60.829], [73.604, 2.047, 60.829]);
  }
  for (const z of [51.134, 52.575, 53.411, 54.59, 55.841, 57.278, 58.833, 60.391]) {
    const x = z < 54 ? 73.433 : 73.604;
    box(f.iron, (x + 73.74) / 2, 2.629, z, 73.74 - x, 0.036, 0.035);
    box(f.edge, x, 2.625, z, 0.127, 0.249, 0.024, 0.005);
  }
  // Feed and return descend into the deck behind the bank at Freight.
  // Their saddles occupy only the gap after the final bay.
  for (const z of [61.059, 61.193]) {
    turn(f.iron, 0.048, [73.579, 0.028, z], [73.579, 3.302, z]);
    for (const y of [0.134, 0.893, 1.589, 2.313, 2.982]) {
      add(new THREE.CylinderGeometry(0.062, 0.062, 0.052, 10), f.edge, 73.579, y, z);
      box(f.iron, 73.677, y, z, 0.156, 0.043, 0.079);
    }
    add(new THREE.CylinderGeometry(0.065, 0.065, 0.09, 12), f.iron, 73.579, 0.045, z);
  }
  return run;
}
