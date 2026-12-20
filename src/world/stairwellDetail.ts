import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { lathe, slab } from './kit/shapes.ts';
import { dressWear, weatherPaint } from './stairwellWear.ts';

type Texture = (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => THREE.Texture;
type Own = <T extends THREE.Material>(mat: T) => T;

// Keep wear in the same places after a cut or checkpoint restore.
function generator(seed: number) {
  return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
}

export function lobbyPaint(texture: Texture, own: Own) {
  const map = texture(1024, 1024, (ctx) => {
    const random = generator(101);
    ctx.fillStyle = '#ebe7e0';
    ctx.fillRect(0, 0, 1024, 1024);
    // Uneven washes collect in broad patches under the service runs.
    for (let i = 0; i < 410; i++) {
      const x = random() * 1024, y = random() * 1024, r = 18 + random() * 93;
      const wash = ctx.createRadialGradient(x, y, 0, x, y, r);
      wash.addColorStop(0, i % 3 ? '#4c36250c' : '#4047411a');
      wash.addColorStop(1, '#46392e00');
      ctx.fillStyle = wash;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Oxide blooms with a dark core and a thin wash running down from the chip.
    for (let i = 0; i < 850; i++) {
      const x = random() * 1024, y = random() * 1024, size = 1 + 6 * random() ** 5;
      ctx.fillStyle = '#9e4a1942';
      ctx.fillRect(x, y, size * 0.6, size * (1 + random() * 13));
      for (let j = 0; j < 14; j++) {
        ctx.fillStyle = j > 10 ? '#48291ba0' : '#aa532854';
        ctx.fillRect(x + (random() - 0.5) * size * 2, y + (random() - 0.5) * size, random() * size, random() * size);
      }
    }
    ctx.fillStyle = '#38211922';
    for (let i = 0; i < 24000; i++) ctx.fillRect(random() * 1024, random() * 1024, 2, 1);
    weatherPaint(ctx);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.setScalar(0.5);
  map.anisotropy = 4;
  function paint(color: number, roughness: number) {
    return own(new THREE.MeshStandardMaterial({
      color, roughness, metalness: 0.24, map, bumpMap: map, bumpScale: 0.002,
    }));
  }
  return {
    enamel: paint(0x81a698, 0.37), ivory: paint(0xc4bdb0, 0.49),
    blue: paint(0x307378, 0.61), rail: paint(0xffaf26, 0.39),
  };
}

/** Deck 1 service runs and finish layers. Keep moving parts out of the static batches. */
export function buildLobbyDetail(root: THREE.Group, leaf: THREE.Group, m: ReturnType<typeof lobbyPaint> & {
  steel: THREE.Material; dark: THREE.Material; grate: THREE.Material; own: Own; texture: Texture;
  circuit: THREE.MeshStandardMaterial[];
}) {
  dressWear(root, leaf, m);
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat)!.push(geo.translate(x, y, z));
  };
  function box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    put(mat, slab(w, h, d, 1, 4), x, y, z);
  }
  function rod(mat: THREE.Material, x: number, y: number, z: number, r: number, len: number, axis: 'x' | 'y' | 'z') {
    const geo = new THREE.CylinderGeometry(r, r, len, r > 0.07 ? 20 : 8);
    // Preserve the scale of paint chips right along the service headers.
    if (len > 1) {
      const uv = geo.getAttribute('uv');
      for (let i = 0; i < 2 * (geo.parameters.radialSegments + 1); i++) {
        uv.setXY(i, uv.getX(i) * Math.PI * 2 * r, uv.getY(i) * len);
      }
    }
    if (axis === 'z') geo.rotateX(Math.PI / 2);
    if (axis === 'x') geo.rotateZ(Math.PI / 2);
    put(mat, geo, x, y, z);
  }

  // The relief and gasket share the moving door's local origin, even as the door lands face up.
  for (const [r, offset, mat] of [[0.026, 0.099, m.dark], [0.014, 0.122, m.steel]] as const) {
    const radius = 0.145;
    for (const side of [-1, 1]) {
      rod(mat, offset, 1.25, side * 0.756, r, 1.99, 'y');
      rod(mat, offset, 1.25 + side * 1.14, 0, r, 1.222, 'z');
      for (const end of [-1, 1]) {
        const angle = Math.atan2(end, side) - Math.PI / 4;
        put(mat, new THREE.TorusGeometry(radius, r, 6, 8, Math.PI / 2).rotateZ(angle).rotateY(-Math.PI / 2),
          offset, 1.25 + end * 0.995, side * 0.611);
      }
    }
  }
  function flush(target: THREE.Group) {
    for (const [mat, batch] of parts) {
      const mesh = new THREE.Mesh(mergeGeometries(batch), mat);
      mesh.receiveShadow = true;
      target.add(mesh);
      for (const piece of batch) piece.dispose();
    }
    parts.clear();
  }

  // Countersunk perimeter seal and bolted retainers travel with the leaf.
  for (const side of [-1, 1]) {
    box(m.dark, 0.089, 1.25, side * 0.846, 0.016, 2.4, 0.085);
    box(m.ivory, 0.105, 1.25, side * 0.83, 0.04, 2.38, 0.067);
    box(m.ivory, 0.094, 1.25, side * 0.35, 0.024, 2.21, 0.036);
    for (let i = 0; i < 12; i++) rod(m.steel, 0.133, 0.15 + i * 0.2, side * 0.83, 0.021, 0.024, 'x');
  }
  for (const y of [0.085, 2.415]) {
    box(m.ivory, 0.107, y, 0, 0.04, 0.087, 1.6);
    for (let i = -3; i <= 3; i++) rod(m.steel, 0.133, y, i * 0.21, 0.021, 0.024, 'x');
  }
  flush(leaf);

  // Plant identification band and plates across the lift and pressure walls.
  box(m.blue, 0, 2.51, -5.976, 12, 0.74, 0.034);
  // Split the wall's paint and framing at the hatch. Its opening must stay clear after the breach.
  box(m.blue, -5.976, 2.51, -4.37, 0.034, 0.74, 3.26);
  box(m.blue, -5.976, 2.51, 4.77, 0.034, 0.74, 10.46);
  box(m.blue, 0, 2.51, 9.974, 12, 0.74, 0.034);
  for (let i = -4; i <= 4; i += 2) {
    box(m.steel, i, 2.02, -5.951, 0.038, 3.98, 0.033);
    for (let j = 0; j < 8; j++) rod(m.dark, i, 0.39 + j * 0.47, -5.928, 0.012, 0.02, 'z');
  }
  for (let z = -4; z <= 8; z += 2) {
    if (z !== -2) box(m.steel, -5.949, 1.95, z, 0.04, 3.9, 0.055);
    box(m.dark, -5.69, 3.22, z, 0.61, 0.09, 0.09);
    box(m.steel, -5.93, 3.18, z, 0.09, 0.43, 0.21);
  }
  // Riveted liner under the stair and service clips above the lift.
  for (let z = -5; z <= 9; z += 2) {
    box(m.blue, 5.975, 2.51, z, 0.04, 0.74, 1.994);
    for (const y of [0.35, 1.12, 1.89, 2.66, 3.43]) {
      rod(m.steel, 5.948, y, z + 0.89, 0.026, 0.035, 'x');
    }
  }
  for (const x of [-3.89, -3.5, -0.69, 0.76]) {
    box(m.dark, x, 1.96, -5.935, 0.044, 3.9, 0.06);
    for (const y of [0.33, 1.31, 2.32, 3.39]) {
      box(m.steel, x, y, -5.901, 0.14, 0.052, 0.036);
      for (const side of [-1, 1]) rod(m.dark, x + side * 0.048, y, -5.876, 0.012, 0.019, 'z');
    }
  }
  for (const x of [-3.04, -0.96]) {
    for (let i = 0; i < 10; i++) rod(m.steel, x, 0.2 + 0.245 * i, -5.709, 0.017, 0.025, 'z');
  }
  // Transfer the upper column load to the north wall and landing edge.
  box(m.dark, 1.02, 3.83, -4.55, 0.22, 0.25, 2.9);
  for (const y of [3.692, 3.959]) box(m.steel, 1.02, y, -4.55, 0.33, 0.032, 2.9);
  put(m.dark, slab(0.18, 0.18, 2.72).rotateX(-0.39), 1.02, 3.22, -4.72);
  for (const z of [1.6]) {
    box(m.dark, 1.02, 0.085, z, 0.34, 0.17, 0.34);
    box(m.steel, 1.02, 0.164, z, 0.32, 0.05, 0.32);
    for (const y of [0.28, 0.36, 2.67, 2.75, 3.5, 3.58]) {
      for (const side of [-1, 1]) rod(m.steel, 0.902, y, z + side * 0.072, 0.023, 0.031, 'x');
    }
  }
  // The return plenum sits behind the first flight, inside the skirting relief.
  for (const z of [-2.7, -1.22, 0.26, 1.74]) {
    box(m.dark, 5.979, 1.18, z, 0.032, 1.66, 1.4);
    for (let i = 0; i < 19; i++) box(m.steel, 5.942, 0.41 + 0.086 * i, z, 0.045, 0.037, 1.29);
    for (const side of [-1, 1]) box(m.enamel, 5.936, 1.18, z + side * 0.67, 0.055, 1.66, 0.054);
  }
  for (const z of [-5.4, -4.96, -4.52]) {
    rod(m.blue, 5.75, 1.95, z, 0.122, 3.9, 'y');
    for (const y of [0.38, 1.97, 3.69]) {
      rod(m.steel, 5.75, y, z, 0.157, 0.095, 'y');
      box(m.dark, 5.93, y, z, 0.14, 0.24, 0.26);
    }
  }
  // Flanged supply and two returns hung over the pressure door.
  for (const [x, y, r, mat] of [[-5.54, 3.53, 0.22, m.ivory], [-5.17, 3.48, 0.108, m.blue], [-5.83, 3.38, 0.057, m.steel]] as const) {
    rod(mat, x, y, 2, r, 16, 'z');
    for (let z = -5; z < 10; z += 2) {
      rod(m.dark, x, y, z, r * 1.23, 0.075, 'z');
      for (const dz of [-0.045, 0.045]) rod(m.steel, x, y, z + dz, r * 1.22, 0.034, 'z');
      if (r > 0.2) for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5;
        rod(m.dark, x + Math.cos(a) * 0.246, y + Math.sin(a) * 0.246, z, 0.014, 0.15, 'z');
      }
    }
  }
  // Bolted supply main above the first steps, with smaller copper lines at the turn.
  const copper = m.own(new THREE.MeshStandardMaterial({
    color: 0xc4693b, map: m.ivory.map, metalness: 0.53, roughness: 0.32,
  }));
  rod(m.ivory, 3.38, 3.43, -5.64, 0.218, 5.24, 'x');
  for (const x of [1.36, 3.42, 5.38]) {
    rod(m.dark, x, 3.43, -5.64, 0.27, 0.06, 'x');
    for (const side of [-1, 1]) rod(m.ivory, x + side * 0.047, 3.43, -5.64, 0.268, 0.043, 'x');
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      rod(m.steel, x, 3.43 + 0.246 * Math.cos(a), -5.64 + 0.246 * Math.sin(a), 0.017, 0.17, 'x');
    }
  }
  for (let i = 0; i < 3; i++) {
    rod(copper, -5.895, 2.95 + i * 0.078, 2, 0.025, 16, 'z');
    rod(copper, 3.38, 2.89 + i * 0.078, -5.848, 0.025, 5.24, 'x');
  }
  for (const x of [1.08, 2.63, 4.31, 5.51]) box(m.dark, x, 2.968, -5.84, 0.052, 0.305, 0.059);
  for (let i = 0; i < 4; i++) {
    rod(m.steel, -0.59 + i * 0.07, 2.85, -5.87, 0.021, 1.78, 'y');
    rod(copper, -2.82, 3.74 + i * 0.058, -5.876, 0.023, 5.75, 'x');
  }
  for (let z = -5; z < 10; z += 1.5) box(m.steel, -5.863, 3.022, z, 0.044, 0.26, 0.055);
  for (const [x, z] of [[-5.49, -5.42], [-5.75, -5.68]] as const) {
    for (let y = 0.42; y < 12; y += 1.65) {
      rod(m.steel, x, y, z, x > -5.6 ? 0.183 : 0.126, 0.091, 'y');
    }
  }

  // Overhead cable tray with a grated underside and straps over the waiting bay.
  box(m.grate, -3.83, 3.66, 2.05, 1.85, 0.044, 15.86);
  for (const x of [-4.77, -2.9]) {
    box(m.dark, x, 3.65, 2.05, 0.08, 0.185, 15.86);
    box(m.steel, x, 3.558, 2.05, 0.13, 0.028, 15.86);
    for (const z of [-4, 0, 4, 8]) box(m.dark, x, 3.64, z, 0.09, 0.44, 0.09);
  }
  for (let z = -5.7; z < 10; z += 1.3) box(m.dark, -3.83, 3.585, z, 1.8, 0.104, 0.074);

  // Support the two full-height shaft mains where they terminate above the desk.
  // The outer one overhangs the tray, so carry both on a saddle fixed to the west wall.
  for (const z of [-4.84, -3.46]) {
    box(m.dark, -4.95, 3.7, z, 2.1, 0.142, 0.086);
    box(m.steel, -5.88, 3.64, z, 0.21, 0.41, 0.181);
    put(m.dark, slab(1.13, 0.075, 0.077).rotateZ(0.32), -5.35, 3.485, z);
  }
  box(m.steel, -4.75, 3.784, -4.15, 1.17, 0.061, 1.52);
  for (const [x, z, radius] of [[-4.52, -4.36, 0.32], [-4.96, -3.84, 0.2]] as const) {
    rod(m.ivory, x, 3.911, z, radius + 0.008, 0.212, 'y');
    rod(m.dark, x, 3.876, z, radius + 0.05, 0.066, 'y');
    for (const y of [3.831, 3.921]) rod(m.ivory, x, y, z, radius + 0.068, 0.043, 'y');
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      rod(m.steel, x + (radius + 0.038) * Math.cos(a), 3.887, z + (radius + 0.038) * Math.sin(a), 0.021, 0.152, 'y');
    }
  }

  // Drain, divider paint and the brushed lift casing.
  for (const x of [0.55, 0.83]) box(m.steel, x, 0.005, 2, 0.035, 0.01, 16);
  box(m.dark, 0.69, 0.003, 2, 0.25, 0.006, 16);
  for (let z = -5.95; z < 10; z += 0.064) box(m.steel, 0.69, 0.009, z, 0.24, 0.008, 0.025);
  for (const x of [-3.18, -0.82]) {
    box(m.steel, x, 1.32, -5.731, 0.225, 2.64, 0.152);
    box(m.dark, x, 1.33, -5.65, 0.02, 2.55, 0.016);
    box(m.dark, x, 0.116, -5.72, 0.239, 0.232, 0.18);
  }
  box(m.steel, -2, 2.671, -5.688, 2.596, 0.242, 0.11);
  box(m.steel, -2, 0.008, -5.647, 2.49, 0.016, 0.24);
  box(m.dark, -2, 2.663, -5.62, 0.325, 0.092, 0.035);
  box(m.dark, -2, 3.095, -5.768, 1.89, 0.5, 0.123);
  box(m.dark, -2, 3.489, -5.644, 1.38, 0.14, 0.282);

  box(m.ivory, 0.055, 2.871, -5.909, 1.4, 1.54, 0.113);
  box(m.blue, 0.055, 2.508, -5.844, 1.4, 0.74, 0.016);
  box(m.dark, -2, 3.58, -3.35, 2.12, 0.084, 0.12);

  // Recessed relays, bus wires and a caged incandescent over the breaker row.
  const glow = m.own(new THREE.MeshStandardMaterial({ color: 0xffd594, emissive: 0xff9b30, emissiveIntensity: 2.3 }));
  const lens = m.own(new THREE.MeshStandardMaterial({ color: 0x779698, emissive: 0x94e2eb, emissiveIntensity: 1.35 }));
  m.circuit.push(glow, lens);
  // Caged marine work lights with a bolted shoe and a cast iron rain cap.
  for (const [x, y, z, west] of [[-5.73, 2.44, -3.38, true], [-5.73, 2.44, 1.29, true], [1.17, 2.4, -5.73, false]] as const) {
    const mount = (mat: THREE.Material, geo: THREE.BufferGeometry, dx: number, dy: number, dz: number) => {
      geo.translate(dx, dy, dz);
      if (west) geo.rotateY(Math.PI / 2);
      put(mat, geo, x, y, z);
    };
    mount(m.dark, slab(0.23, 0.45, 0.072), 0, 0, -0.203);
    mount(m.steel, slab(0.111, 0.09, 0.208), 0, 0.142, -0.114);
    mount(m.dark, lathe([[0.16, 0.115], [0.16, 0.134], [0.113, 0.158], [0.082, 0.212], [0, 0.212]], 16), 0, 0, 0);
    mount(lens, lathe([[0, -0.165], [0.054, -0.154], [0.084, -0.116], [0.088, -0.06], [0.088, 0.125]], 16), 0, 0, 0);
    for (const dy of [0.093, -0.082]) mount(m.dark, new THREE.TorusGeometry(0.113, 0.009, 5, 16).rotateX(Math.PI / 2), 0, dy, 0);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 4;
      mount(m.dark, new THREE.TorusGeometry(0.11, 0.008, 5, 10, Math.PI).rotateZ(Math.PI).rotateY(a), 0, -0.08, 0);
      for (const sign of [-1, 1]) mount(m.dark, new THREE.CylinderGeometry(0.008, 0.008, 0.205, 5),
        sign * Math.cos(a) * 0.11, 0.02, -sign * Math.sin(a) * 0.11);
    }
  }
  box(lens, -2, 3.465, -5.493, 1.17, 0.057, 0.04);
  box(glow, -2, 2.66, -5.596, 0.243, 0.049, 0.014);
  // Recessed amber service strip illuminates the whole width of the open panel.
  box(m.dark, -0.31, 1.962, -5.751, 0.68, 0.067, 0.238);
  box(glow, -0.31, 1.919, -5.673, 0.525, 0.026, 0.041);
  rod(glow, -0.315, 1.849, -5.665, 0.039, 0.128, 'y');
  for (const y of [1.776, 1.918]) rod(m.steel, -0.315, y, -5.665, 0.059, 0.026, 'y');
  for (const x of [-0.371, -0.26]) rod(m.dark, x, 1.85, -5.64, 0.008, 0.15, 'y');
  // Land the wiring on a terminal strip below the separate status display.
  box(m.steel, -0.31, 1.41, -5.731, 0.546, 0.055, 0.068);
  for (let i = 0; i < 6; i++) {
    const x = -0.52 + 0.085 * i;
    const bend = new THREE.CubicBezierCurve3(
      new THREE.Vector3(x, 1.25, -5.704), new THREE.Vector3(x, 1.30, -5.646),
      new THREE.Vector3(x - 0.026, 1.39, -5.649), new THREE.Vector3(x - 0.026, 1.41, -5.706),
    );
    put(i % 3 === 0 ? m.rail : m.dark, new THREE.TubeGeometry(bend, 9, 0.009, 6), 0, 0, 0);
    rod(m.steel, x, 1.255, -5.699, 0.018, 0.041, 'y');
  }
  flush(root);

  const random = generator(88);
  function erode(ctx: CanvasRenderingContext2D, width: number, height: number, count: number) {
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < count; i++) {
      const x = random() * width, y = random() * height;
      const size = 1 + 9 * random() ** 5;
      for (let j = 0; j < 4; j++) ctx.fillRect(x + random() * size, y + random() * size, size * random(), size * random());
    }
  }
  const number = m.texture(768, 768, (ctx) => {
    ctx.font = '900 910px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e7deca';
    ctx.fillText('01', 384, 705, 735);
    erode(ctx, 768, 768, 4200);
  });
  const stencil = new THREE.Mesh(new THREE.PlaneGeometry(1.37, 1.49),
    m.own(new THREE.MeshStandardMaterial({ map: number, alphaTest: 0.45, roughness: 0.78 })));
  stencil.position.set(0.055, 2.87, -5.823);
  root.add(stencil);

  // The repeating texture carries only the fine grain of the painted concrete.
  const damp = m.texture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#8f9390';
    ctx.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 3100; i++) {
      const x = random() * 1024, y = random() * 1024;
      const r = 4 + random() ** 4 * 38;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, i % 2 === 0 ? '#16253178' : '#fcf8ea61');
      gradient.addColorStop(1, '#6d726c00');
      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 38000; i++) {
      ctx.fillStyle = i % 2 ? '#111c245a' : '#dadbd359';
      ctx.fillRect(random() * 1024, random() * 1024, 1 + random() * 6, 1 + random() * 2);
    }
  });
  damp.wrapS = damp.wrapT = THREE.RepeatWrapping;
  damp.repeat.set(3, 4);
  damp.anisotropy = 8;
  // Weight the film once in lobby metres. The channel stays damp along its
  // length and the service valves leave a smaller trace at the wall.
  const lane = new THREE.PlaneGeometry(12, 16, 48, 32);
  const vertices = lane.getAttribute('position');
  const film = new THREE.BufferAttribute(new Float32Array(vertices.count * 4), 4);
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = 2 - vertices.getY(i);
    const width = 0.85 + 0.21 * Math.sin(z * 1.6) + 0.14 * Math.sin(z * 3.5);
    const channel = 1 - THREE.MathUtils.smoothstep(Math.abs(x - 0.69), 0.14, width);
    const valves = 1 - THREE.MathUtils.smoothstep(Math.hypot(x + 5.72, (z + 1.6) * 0.54), 0.2, 1.55);
    film.setXYZW(i, 1, 1, 1, 0.4 * Math.max(channel, valves));
  }
  lane.setAttribute('color', film);
  const sheen = new THREE.Mesh(lane, m.own(new THREE.MeshStandardMaterial({
    color: 0x657176, map: damp, roughnessMap: damp, roughness: 0.68, metalness: 0.06,
    bumpMap: damp, bumpScale: 0.004, transparent: true, vertexColors: true, depthWrite: false,
  })));
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.set(0, 0.004, 2);
  sheen.receiveShadow = true;
  root.add(sheen);

  // Broad, low-contrast spill from the fixed task lights. Only the narrow
  // damp areas beside the drain and valves catch a moving highlight.
  const spill = m.texture(512, 512, (ctx) => {
    const falloff = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    falloff.addColorStop(0, '#ffffffed');
    falloff.addColorStop(0.15, '#ffffff81');
    falloff.addColorStop(0.52, '#ffffff24');
    falloff.addColorStop(1, '#ffffff00');
    ctx.fillStyle = falloff;
    ctx.fillRect(0, 0, 512, 512);
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 7000; i++) {
      ctx.fillStyle = i % 2 ? '#00000032' : '#00000014';
      ctx.fillRect(random() * 512, random() * 512, 5 + random() * 40, 1 + random() * 2);
    }
  });
  // Black metal contributes only the emissive lobe. The reflections vanish with the power.
  const reflected = (map: THREE.Texture, color: number, opacity: number) => {
    const mat = m.own(new THREE.MeshStandardMaterial({
      map, color: 0, metalness: 1, emissive: color, transparent: true,
      blending: THREE.AdditiveBlending, opacity, depthWrite: false,
    }));
    m.circuit.push(mat);
    return mat;
  };
  const amber = reflected(spill, 0xff912d, 0.086);
  const cool = reflected(spill, 0x88e2ee, 0.09);
  for (const [x, z, w, h, mat] of [
    [-4.47, 1.96, 1.65, 3.1, amber], [-2, -1.95, 2.18, 4.5, amber],
    [-0.37, -3.23, 1.36, 2.6, amber], [-4.3, -3.05, 1.52, 2.7, cool],
    [-4.95, -1.98, 1.15, 2.22, cool], [1.14, -3.65, 1.06, 2.4, cool],
  ] as const) {
    const bounce = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    bounce.rotation.x = -Math.PI / 2;
    bounce.position.set(x, 0.009, z);
    bounce.renderOrder = 1;
    root.add(bounce);
  }

  // The brushed doors streak the amber panel light horizontally. Keep the
  // two leaves separate so the centre seam and dark stiles still read.
  const streak = m.texture(256, 256, (ctx) => {
    const band = ctx.createLinearGradient(0, 0, 0, 256);
    band.addColorStop(0, '#fb954000');
    band.addColorStop(0.38, '#fb954024');
    band.addColorStop(0.5, '#ffc27ccc');
    band.addColorStop(0.62, '#ff953d33');
    band.addColorStop(1, '#fb954000');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 480; i++) {
      ctx.fillStyle = i % 2 ? '#0002' : '#0005';
      ctx.fillRect(random() * 256, 0, 0.5 + random(), 256);
    }
  });
  const glint = reflected(streak, 0xffad54, 0.56);
  for (const x of [-2.515, -1.485]) {
    const band = new THREE.Mesh(new THREE.PlaneGeometry(1.005, 1.29), glint);
    band.position.set(x, 1.49, -5.736);
    root.add(band);
  }

  const stripe = m.texture(128, 1024, (ctx) => {
    ctx.fillStyle = '#e9a333';
    ctx.fillRect(8, 0, 112, 1024);
    erode(ctx, 128, 1024, 1950);
  });
  stripe.wrapT = THREE.RepeatWrapping;
  stripe.repeat.y = 7;
  stripe.anisotropy = 8;
  const line = m.own(new THREE.MeshStandardMaterial({ map: stripe, alphaTest: 0.38, roughness: 0.37 }));
  for (const x of [-3.17, -0.83]) {
    const paint = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 14), line);
    paint.rotation.x = -Math.PI / 2;
    paint.position.set(x, 0.014, 1.5);
    paint.receiveShadow = true;
    root.add(paint);
  }
}
