import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fixtureMaterial, type Materials } from '../../../../render/materials.ts';
import { at, MergeBuilder } from '../../geom.ts';
import { PieceBuilder, type PieceOutput } from '../../types.ts';
import { Q, brass, cageLamp, copper, finish, forge, gold, green, iron, ivory, rim, sage, stamp, zinc } from './foundry.ts';
import { dial } from './instruments.ts';

const shutterPaint = finish(0x686961, 0.94, 0.16);
const agedBrass = finish(0x9b7645, 0.86, 0.15);
// A neutral diffuser over the lamps. Retain the original pulse and state colours.
const diffuser = new THREE.DataTexture(new Uint8Array([84, 84, 84, 255]), 1, 1);
diffuser.needsUpdate = true;

function refinish(out: PieceOutput, m: Materials) {
  out.object.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.material === m.cleanWall) o.material = ivory;
    else if (o.material === m.cleanSlate) o.material = green;
    else if (o.material === m.hazardClean) o.material = gold;
    else if (o.material === m.steelBrushed) o.material = o.geometry instanceof THREE.CylinderGeometry ? gold : zinc;
    else if (o.material === m.paintDark) o.material = iron;
  });
}

// Limit the luminous area without replacing the animated warning/cooldown material.
export function chuteConsole(pb: PieceBuilder, lens: THREE.MeshStandardMaterial) {
  lens.emissiveMap = diffuser;
  const { slab, bar, panel } = forge(pb);
  // The room mounts the existing REJECT CHUTE enamel sign at y = 1.38.
  panel(iron, 0.25, 0.062, 0.017, 0, 1.585, -0.243);
  bar(brass, 0.088, 0, 1.18, -0.236, 0, 1.18, -0.263, 24);
  bar(rim, 0.067, 0, 1.18, -0.264, 0, 1.18, -0.271, 24);
  for (const s of [-1, 1]) {
    const x = s * 0.33;
    for (let n = 0; n < 3; n++) slab(rim, 0.145, 0.013, 0.014, x, 1.127 + n * 0.025, -0.242);
    for (const y of [1.069, 1.587]) bar(zinc, 0.016, x, y, -0.23, x, y, -0.253, 6);
    panel(green, 1.069, 0.749, 0.038, s * 0.546, 0.448, -0.272);
    bar(zinc, 0.012, s * 0.121, 0.604, -0.321, s * 0.121, 0.717, -0.321);
    for (const y of [0.604, 0.717]) bar(zinc, 0.012, s * 0.121, y, -0.321, s * 0.121, y, -0.281);
    for (let n = 0; n < 4; n++) slab(iron, 0.495, 0.016, 0.027, s * 0.605, 0.196 + n * 0.038, -0.292);
  }
}

export function gate(out: PieceOutput) {
  const shutter = out.object.getObjectByName('freight_grille-shutter')!;
  shutter.clear();
  const grid = new MergeBuilder();
  const { slab, bar } = forge(grid);
  for (let i = -10; i <= 10; i++) {
    const z = i * 0.132;
    slab(i % 5 ? iron : zinc, 0.061, 3.01, i % 5 ? 0.03 : 0.046, 0, 1.529, z);
    for (const y of [0.249, 1.41, 2.76]) bar(brass, 0.012, 0.04, y, z, 0.057, y, z, 6);
  }
  for (let i = 0; i < 20; i++) {
    slab(i % 8 ? iron : rim, 0.021, i % 8 ? 0.027 : 0.065, 2.73, 0.034, 0.249 + i * 0.145, 0);
  }
  slab(gold, 0.14, 0.149, 2.74, 0, 0.108, 0);
  slab(rim, 0.141, 0.035, 2.72, 0, 0.034, 0);
  shutter.add(grid.build('dispatch lattice'));

  // The signal material still belongs to the lock listener, including
  // instantaneous state changes on a save restore.
  const housing = out.object.children[1]!;
  const signal = (housing.children[1] as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>).material;
  signal.emissiveMap = diffuser;
  housing.clear();
  const fitting = new MergeBuilder();
  const f = forge(fitting);
  f.panel(iron, 0.11, 0.32, 0.51, 0.398, 3.265, 0);
  f.panel(rim, 0.27, 0.044, 0.42, 0.519, 3.415, 0);
  cageLamp(fitting, at(0.54, 3.251, 0), signal, 0.128);
  housing.add(fitting.build('gate indicator'));
}

export function dispatch(out: PieceOutput, m: Materials) {
  refinish(out, m);
  const b = new PieceBuilder();
  const { bar, slab, panel, plate } = forge(b);
  for (const s of [-1, 1]) {
    const z = 1.54 * s;
    slab(iron, 0.061, 3.071, 0.142, 0.3, 1.54, z);
    for (const h of [0.15, 1.21, 2.86]) {
      slab(iron, 0.409, 0.166, 0.38, 0.16, h, z);
      bar(zinc, 0.042, 0.362, h, z, 0.383, h, z);
    }
    for (const offset of [0.206, 0.349]) {
      bar(offset > 0.3 ? copper : green, 0.061, 0.118, 0.03, z + offset * s, 0.118, 3.963, z + offset * s);
      for (const h of [0.26, 0.82, 2.44, 3.47]) {
        bar(brass, 0.075, 0.118, h, z + offset * s, 0.118, h + 0.063, z + offset * s);
      }
    }
    for (let n = 0; n < 8; n++) slab(rim, 0.022, 0.106, 0.28, 0.288, 1.36 + 0.17 * n, z - 0.056 * s, 0.45 * s);
    for (let i = 0; i < 6; i++) {
      slab(iron, 0.082, 2.98, 0.075, -0.36 - i * 0.5, 1.52, 1.421 * s);
    }
    slab(sage, 0.58, 0.18, 0.224, 0.144, 3.981, 1.535 * s);
    slab(rim, 0.58, 0.11, 0.203, 0.144, 3.26, 1.535 * s);
  }
  for (let i = -5; i <= 5; i++) slab(gold, 0.45, 0.004, 0.116, 0.334, 0.004, i * 0.24, 0, -0.54);
  for (let i = -10; i <= 10; i++) slab(iron, 0.038, 0.006, 2.692, -1.55 + i * 0.123, 0.032, 0);
  // Caged hatch, with an opening between the sill and the ticket rail.
  panel(green, 0.78, 0.17, 1.988, 0.742, 3.923, -2.58);
  for (let i = -10; i <= 10; i++) bar(iron, 0.011, 0.76, 1.559, -2.58 + i * 0.084, 0.76, 3.895, -2.58 + i * 0.084, 5);
  for (let i = 0; i < 24; i++) slab(iron, 0.024, 0.021, 1.766, 0.773, 1.56 + i * 0.095, -2.58);
  panel(green, 0.21, 0.078, 1.771, 0.745, 1.532, -2.58);
  panel(green, 0.071, 0.478, 1.824, 0.811, 3.441, -2.58);
  plate(stamp('WAYBILLS', 4.1), 1.697, 0.412, 0.852, 3.441, -2.58, Q);
  for (const z of [-3.23, -2.58, -1.93]) {
    slab(sage, 0.048, 0.78, 0.568, 1.032, 0.53, z);
    for (let i = 0; i < 6; i++) slab(iron, 0.034, 0.019, 0.425, 1.068, 0.393 + i * 0.056, z, 0, 0, -0.49);
  }
  out.object.add(b.object);
  waybillBoards(out);
}

/** Where the waybill clipboards hang on the hatch cage's hall face (piece metres: hook x, y, z), and their swing. */
export const WAYBILL_HOOKS: ReadonlyArray<readonly [number, number, number]> = [[0.8, 2.36, -3.18], [0.8, 2.3, -2.9], [0.8, 2.36, -1.98]];
const BOARD = { reach: 0.17, damping: 1.6, rest: -0.02 } as const;

function boardGeometry(): THREE.BufferGeometry {
  const part = (w: number, h: number, d: number, x: number, y: number, color: number): THREE.BufferGeometry => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, 0);
    const c = new THREE.Color(color);
    const n = g.getAttribute('position').count;
    const rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) rgb.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    return g;
  };
  const parts = [
    part(0.004, 0.03, 0.004, 0.006, -0.015, 0x2b2d2c),
    part(0.012, 0.3, 0.22, 0.006, -0.18, 0x6b4a2c),
    part(0.004, 0.26, 0.19, 0.014, -0.195, 0xd9cfb8),
    part(0.02, 0.03, 0.07, 0.016, -0.045, 0x9ea19d),
  ];
  const merged = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  return merged;
}

/**
 * Loose stock at the dispatch counter (ep02-freight-sound-and-escape D5): clipboards of waybills hung on the hatch cage.
 * A body slammed into the grille's bars (`freight:grille_slam`) throws them out from the cage; they swing back and clap
 * against its bars until they settle. One instanced draw; no colliders.
 */
function waybillBoards(out: PieceOutput): void {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.05 });
  material.name = 'freight-waybill-board';
  const boards = new THREE.InstancedMesh(boardGeometry(), material, WAYBILL_HOOKS.length);
  boards.name = 'freight-waybill-boards';
  boards.userData.dynamic = true;
  boards.userData['noShadow'] = true;
  const theta = new Float32Array(WAYBILL_HOOKS.length).fill(BOARD.rest);
  const omega = new Float32Array(WAYBILL_HOOKS.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const write = (): void => {
    WAYBILL_HOOKS.forEach(([x, y, z], i) => boards.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromEuler(e.set(0, 0, theta[i]!)), one)));
    boards.instanceMatrix.needsUpdate = true;
  };
  write();
  boards.computeBoundingSphere();
  out.object.add(boards);
  let swinging = false;
  const settle = (): void => {
    theta.fill(BOARD.rest);
    omega.fill(0);
    swinging = false;
    write();
  };
  out.listeners = [
    ...(out.listeners ?? []),
    {
      event: 'freight:grille_slam',
      fn: (payload) => {
        const raw = (payload as { strength?: unknown } | null)?.strength;
        const s = Math.max(0, Math.min(1, typeof raw === 'number' ? raw : 1));
        for (let i = 0; i < omega.length; i++) omega[i] = omega[i]! + s * (0.5 + 0.12 * i);
        swinging = s > 0 || swinging;
      },
    },
    { event: 'level:reset', fn: settle },
  ];
  const previous = out.tick;
  out.tick = (t, dt, eye) => {
    previous?.(t, dt, eye);
    if (!swinging || !(dt > 0)) return;
    const h = Math.min(dt, 0.05);
    const w2 = 9.81 / BOARD.reach;
    let energy = 0;
    for (let i = 0; i < theta.length; i++) {
      let w = omega[i]!;
      let a = theta[i]!;
      w += (-w2 * Math.sin(a - BOARD.rest) - BOARD.damping * w) * h;
      a += w * h;
      // It hangs against the cage: swinging back, it claps on the bars and bounces off them.
      if (a < BOARD.rest) {
        a = BOARD.rest;
        w = -w * 0.35;
      }
      theta[i] = a;
      omega[i] = w;
      energy += Math.abs(a - BOARD.rest) + Math.abs(w) * 0.1;
    }
    write();
    if (energy < 1e-3) settle();
  };
}

/** The booth's pilot lamps on battery (D1): two dim amber points either side of its nameplate, a landmark in the dark. */
const pilot = fixtureMaterial(0xff9a3c, 0.85);
pilot.name = 'freight-booth-pilot';
/** Piece z of each pilot lamp, clear of the nameplate panel (±1.91) and the window posts (±2.29). */
export const BOOTH_PILOT_Z = 2.08;

export function booth(out: PieceOutput, m: Materials) {
  refinish(out, m);
  out.object.getObjectByName('freight-cabin-shutter')!.traverse(o => {
    if (o instanceof THREE.Mesh) o.material = shutterPaint;
  });
  for (const mesh of [...out.object.children]) {
    if (mesh instanceof THREE.Group && mesh.position.x === 0.16 && mesh.position.z === -0.82) {
      const lever = new MergeBuilder();
      const l = forge(lever);
      l.bar(zinc, 0.014, 0.031, 0.003, 0, 0.065, 0.118, 0);
      l.bar(gold, 0.022, 0.065, 0.118, -0.072, 0.065, 0.118, 0.072, 12);
      mesh.add(lever.build('park handle'));
    }
    if (!(mesh instanceof THREE.Mesh) || !mesh.material.emissiveIntensity || !mesh.material.emissive?.getHex()) continue;
    const { x, y } = mesh.position;
    if ((x === -0.45 && y > 5.4) || (x === 1.1 && y < 2)) mesh.removeFromParent();
    if (x === 0.21) {
      mesh.scale.set(1, 0.82, 0.27);
      mesh.material.emissiveMap = diffuser;
    }
  }
  const b = new PieceBuilder();
  const { slab, panel, bar, plate } = forge(b);
  // Give the cabin a continuous steel worktop and rolled window reveals.
  panel(green, 0.456, 0.055, 5.58, -0.197, 3.269, 0);
  for (const s of [-1, 1]) {
    const z = s * 0.82;
    panel(iron, 0.237, 0.241, 0.857, 0.036, 3.121, z);
    panel(green, 0.22, 0.257, 0.769, -0.164, 3.41, z);
    plate(stamp(s < 0 ? '01   PARK HOIST' : '02   RELEASE', 5.65, '#e2d6b7', '#251e15', 0.18),
      0.686, 0.122, -0.051, 3.404, z, Q);
    for (const edge of [-0.323, 0.323]) {
      bar(agedBrass, 0.016, -0.038, 3.348, z + edge, 0.19, 3.348, z + edge);
      bar(agedBrass, 0.016, 0.19, 3.348, z + edge, 0.19, 3.258, z + edge);
    }
    panel(green, 0.41, 0.37, 0.863, -0.078, 3.447, s * 1.753);
    for (let i = 0; i < 3; i++) {
      dial(b, at(0.131, 3.456, s * (1.501 + i * 0.258), 0, Q), ['A', 'PSI', 'V'][i]!, i * 0.6 - 0.73);
    }
    slab(sage, 0.21, 1.683, 0.175, -0.278, 4.092, 2.376 * s);
    slab(rim, 0.128, 1.54, 0.058, -0.278, 4.067, 2.252 * s);
    bar(copper, 0.035, -0.146, 3.26, 2.46 * s, -0.146, 5.087, 2.46 * s);
    for (const y of [3.4, 3.78, 4.47, 4.819]) bar(zinc, 0.022, -0.171, y, 2.377 * s, -0.154, y, 2.377 * s);
    for (let i = 0; i < 12; i++) {
      slab(iron, 0.029, 0.51, 0.031, 0.144, 5.177, s * (1.363 + i * 0.094));
    }
  }
  // Keep the actuator travel clear of the new desk lip.
  panel(sage, 0.321, 0.285, 0.741, -0.018, 3.396, 0);
  for (let i = -1; i <= 1; i++) dial(b, at(0.145, 3.403, i * 0.224, 0, Q), ['kN', 'RPM', 'kV'][i + 1]!, -0.33 + i * 0.56);
  for (let i = -6; i <= 6; i++) {
    const z = i * 0.329;
    bar(iron, 0.037, 0.183, 3.126, z, 0.23, 3.126, z);
    bar(i % 3 ? ivory : gold, 0.023, 0.23, 3.126, z, 0.242, 3.126, z);
  }
  slab(sage, 0.095, 0.17, 5.82, -0.208, 4.88, 0);
  for (const y of [2.73, 3.183, 4.812, 5.41]) bar(brass, 0.039, -0.574, y, -3.097, -0.574, y, 3.097);
  panel(green, 0.112, 0.503, 3.819, -0.483, 5.196, 0);
  plate(stamp('TAG  /  HOIST CONTROL', 8.3), 3.721, 0.439, -0.542, 5.196, 0, -Q);
  for (const s of [-1, 1]) {
    const z = s * BOOTH_PILOT_Z;
    panel(iron, 0.05, 0.11, 0.11, -0.564, 5.196, z, 0.008);
    bar(brass, 0.04, -0.589, 5.196, z, -0.594, 5.196, z, 12);
    bar(pilot, 0.029, -0.594, 5.196, z, -0.604, 5.196, z, 12);
  }
  out.object.add(b.object);
}
