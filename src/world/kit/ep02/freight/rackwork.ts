import * as THREE from 'three';
import type { Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { at, MergeBuilder, rounded } from '../../geom.ts';
import { PieceBuilder, numParam, type PieceOutput, type PieceParams } from '../../types.ts';
import { stockRack } from './cargo.ts';
import { Q, brass, copper, finish, forge, gold, green, iron, ivory, rim, stamp, timber, zinc } from './foundry.ts';
import { DustPool, MOTES, PUFF, StalkerTremor, impactFelt, type PoseSample } from './tremor.ts';

const rail = finish(0xac6b23, 0.66, 0.32);
const web = finish(0x676764, 0.52, 0.59);
const blue = finish(0x314056, 0.61, 0.17);

function endFrame(f: MergeBuilder, tag: string, setback = 0) {
  const { slab, bar, plate } = forge(f);
  for (const end of [-1, 1]) {
    const x = end * 3.42 + (end < 0 ? setback : 0);
    for (const s of [-1, 1]) {
      const z = s * 0.72;
      slab(web, 0.024, 4.8, 0.14, x + end * 0.065, 2.4, z);
      slab(web, 0.135, 4.8, 0.024, x, 2.4, z + s * 0.06);
      slab(gold, 0.128, 0.465, 0.142, x, 0.239, z);
      slab(iron, 0.159, 0.048, 0.158, x, 0.024, z);
      if (end < 0) for (let i = 0; i < 33; i++) {
        slab(rim, 0.006, 0.048, 0.021, x - 0.078, 0.521 + i * 0.131, z);
      }
    }
    for (const [i, base] of [0.16, 1.38, 2.6, 3.82].entries()) {
      const top = i === 3 ? 4.724 : base + 1.22;
      const angle = (i % 2 ? 1 : -1) * Math.atan2(top - base, 1.42);
      slab(web, 0.039, 0.059, Math.hypot(1.42, top - base), x, (top + base) * 0.5, 0, angle);
      slab(iron, 0.102, 0.094, 1.41, x, base, 0);
      for (const s of [-1, 1]) {
        const z = s * 0.716;
        slab(rail, 0.023, 0.177, 0.119, x + 0.089 * end, base, z);
        for (const dy of [-0.051, 0.051]) bar(zinc, 0.014, x + 0.1 * end, base + dy, z, x + 0.115 * end, base + dy, z, 6);
      }
    }
  }
  // Offset sign with two bent stand-offs, clear of the top load.
  const z = tag.startsWith('A') || tag.startsWith('B') ? 0.43 : -0.43;
  for (const y of [4.102, 4.518]) slab(web, 0.181, 0.037, 0.05, setback - 3.496, y, z);
  slab(iron, 0.038, 0.645, 0.781, setback - 3.584, 4.316, z);
  plate(stamp(tag, 1.24), 0.755, 0.62, setback - 3.606, 4.316, z, -Q);
}

function chassis(f: MergeBuilder, tag: string, stepped = false) {
  endFrame(f, tag, stepped ? 2.28 : 0);
  const { slab, bar } = forge(f);
  for (const x of [-3.42, -1.14, 1.14, 3.42]) for (const z of [-0.72, 0.72]) {
    const short = stepped && x < -3;
    const h = short ? 1.44 : 4.8;
    slab(iron, 0.114, h, 0.104, x, h / 2, z);
    if (short) {
      slab(gold, 0.135, 0.226, 0.129, x, 1.331, z);
      bar(iron, 0.037, x, 0.171, z, -1.14, 1.353, z);
    } else if (Math.abs(x) < 3) slab(web, 0.071, 4.8, 0.026, x, 2.4, z * 1.075);
  }
  for (const y of [0.16, 1.38, 2.6, 3.82]) {
    const trim = stepped && y > 1.4 ? 2.28 : 0;
    for (const s of [-1, 1]) {
      slab(rail, 6.84 - trim, 0.094, 0.07, trim / 2, y, s * 0.716);
      slab(iron, 6.84 - trim, 0.028, 0.093, trim / 2, y - 0.044, s * 0.716);
      for (const x of [-3.27, -1.14, 1.14, 3.27]) {
        if (!trim || x > -3) slab(web, 0.12, 0.155, 0.018, x, y, s * 0.758);
      }
    }
    slab(iron, 6.83 - trim, 0.045, 1.395, trim / 2, y + 0.0475, 0);
  }
}

// Only the steel frame and its bottom-tier pallets follow the rack hinge.
// Each loose load below has its own original physics binding and centre.
export function movingFrame(frame: Group, id: string) {
  const f = new MergeBuilder();
  chassis(f, id === 'rack_a' ? 'C1' : 'B2');
  const { slab, panel, bar } = forge(f);
  for (const x of [-2.25, 0, 2.25]) {
    for (const z of [-0.49, 0, 0.49]) slab(timber, 2.031, 0.11, 0.082, x, 0.285, z);
    for (let i = -4; i <= 4; i++) slab(timber, 0.19, 0.036, 1.21, x + i * 0.218, 0.356, 0);
    for (const s of [-1, 1]) {
      const cx = x + s * 0.47;
      const h = s > 0 ? 0.63 : 0.824;
      const material = x === 0 ? timber : s > 0 ? green : blue;
      panel(material, 0.848, h, 0.963, cx, 0.373 + h / 2, 0, 0.032);
      for (const dx of [-0.31, 0.31]) slab(iron, 0.045, h + 0.006, 0.977, cx + dx, 0.38 + h / 2, 0);
      for (const dz of [-0.49, 0.49]) {
        slab(zinc, 0.233, 0.113, 0.021, cx, 0.702, dz);
        bar(rim, 0.021, cx - 0.083, 0.701, dz * 1.03, cx + 0.083, 0.701, dz * 1.03);
      }
      slab(iron, 0.876, 0.037, 0.989, cx, 0.26 + h, 0);
    }
  }
  frame.add(f.build('hinged rack'));
}

export function looseCargo(item: Group, index: number, w: number, h: number, d: number, drum: boolean, alternate: boolean) {
  const f = new MergeBuilder();
  const { slab, panel, bar } = forge(f);
  if (drum) {
    bar(alternate ? blue : green, w * 0.478, 0, -h / 2, 0, 0, h / 2, 0, 16);
    for (const y of [-0.39, -0.163, 0.117, 0.371]) bar(iron, w * 0.499, 0, y, 0, 0, y + 0.016, 0, 16);
    bar(index % 2 ? ivory : gold, w * 0.481, 0, 0.16, 0, 0, 0.194, 0, 16);
    bar(iron, 0.029, 0.121, h / 2 - 0.005, 0, 0.121, h / 2 + 0.007, 0);
  } else {
    const skin = index % 3 === 1 ? timber : alternate ? green : blue;
    panel(skin, w - 0.029, h - 0.018, d - 0.029, 0, 0, 0, 0.029);
    slab(iron, w, 0.031, d, 0, h * 0.241, 0);
    for (const s of [-1, 1]) {
      slab(iron, 0.042, h, d - 0.004, s * w * 0.358, 0, 0);
      slab(iron, 0.177, 0.092, 0.014, 0, 0.003, s * (d / 2 - 0.009));
      slab(skin, 0.119, 0.028, 0.014, 0, 0.008, s * (d / 2 - 0.004));
      for (const q of [-1, 1]) slab(iron, 0.047, 0.096, 0.031, s * (w / 2 - 0.025), -h / 2 + 0.059, q * (d / 2 - 0.016));
    }
  }
  item.add(f.build('latched load'));
}

// Replace the kit's fixed bays but leave its single continuous blocker. The slats
// still occupy the real lamp bay. Their gaps project the reveal shadows.
export function stock(out: PieceOutput, p: PieceParams) {
  const beam = numParam(p, 'beamBay', -1), variant = numParam(p, 'variant', 0);
  const tally = ['A1', 'A2', 'B1', 'C2', 'D1', 'D2'][variant]!;
  out.object.clear();
  const f = new MergeBuilder();
  chassis(f, tally, p.receiving === true);
  const { slab, plate } = forge(f);
  if (beam >= 0) {
    const cx = -3.38 + (6.76 / 3) * (beam + 0.5);
    slab(iron, 6.76 / 3 - 0.24, 0.08, 1.36, cx, 0.27, 0);
    for (const [i, h] of [0.86, 0.94, 0.78, 0.92, 0.84].entries()) {
      slab(i % 2 ? iron : web, 0.035, h, 1.24, cx + (i - 2) * 0.42, 0.31 + h / 2, 0, 0, 0, (i - 2) * 0.012);
    }
  }
  const ledger = stamp(tally + '   KG 1800', 4.34, '#c5b896', '#2e261e');
  for (const side of [-1, 1]) plate(ledger, 0.309, 0.071, -2.73, 1.383, side * 0.757, side < 0 ? Math.PI : 0);
  const b = new PieceBuilder();
  stockRack(b, 7, 1.6, variant, beam);
  out.object.add(f.build('bolted-rack'), b.object);
  shelfTremor(out, variant, beam, p.receiving === true);
}

/** Rack-local layout the tremor reads: the frame's half length and depth, its height, and the tiers' shelf heights. */
const RACK = { halfX: 3.45, halfZ: 0.8, height: 4.8, tiers: [1.38, 2.6, 3.82], bay: 6.76 / 3 } as const;
/** A waybill tag on its wire: wire length plus half the card (m), how fast its swing dies (1/s). */
const TAG = { reach: 0.09, damping: 2.2 } as const;

let tagShape: THREE.BufferGeometry | null = null;
/** A card on a short wire, hanging from its pivot at the wire's top (shared by every rack). */
function tagGeometry(): THREE.BufferGeometry {
  if (tagShape) return tagShape;
  const wire = new THREE.BoxGeometry(0.003, 0.055, 0.003).translate(0, -0.0275, 0);
  const card = new THREE.BoxGeometry(0.1, 0.068, 0.003).translate(0, -0.089, 0);
  tagShape = mergeGeometries([wire, card], false)!;
  wire.dispose();
  card.dispose();
  return tagShape;
}

/**
 * The rack answers the Stalker's weight (ep02-freight-sound-and-escape D3, D5; spec freight-storage "Waiting behind a
 * shelf"): waybill tags wired to its rails on both aisle faces tremble with its steps close by and swing out on a heavy
 * contact, and dust sifts off its shelves. All of it reads `freight:stalker_pose`, so a glimpse through the stock agrees
 * with where it really is; standing still it moves nothing. One instanced draw for the tags, one for the dust (only while
 * any is alive), no colliders and nothing in the cargo's or the lamp's path.
 */
function shelfTremor(out: PieceOutput, variant: number, beam: number, receiving: boolean): void {
  let seed = (0x5eed + variant * 977 + (beam + 1) * 131) >>> 0;
  const rand = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const spots: Array<{ x: number; y: number; side: number; yaw: number; drive: number; phase: number }> = [];
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const bay = (j + variant + (side > 0 ? 1 : 0)) % 3;
      let tier = (j + variant + (side > 0 ? 1 : 0)) % 2 ? 2.6 : 1.38;
      // The stepped receiving rack has no rail above its lowest tier at its open end; the lamp's bay keeps its sheets clear.
      if (receiving && bay === 0) tier = 1.38;
      else if (bay === beam) tier = 2.6;
      spots.push({
        x: (bay - 1) * RACK.bay + (rand() - 0.5) * 1.2,
        y: tier - 0.05,
        side,
        yaw: (rand() - 0.5) * 0.5,
        drive: 2 * Math.PI * (4.5 + rand() * 2.5),
        phase: rand() * Math.PI * 2,
      });
    }
  }
  const group = new THREE.Group();
  group.name = 'freight-rack-tremor';
  group.userData.dynamic = true;
  const tags = new THREE.InstancedMesh(tagGeometry(), ivory, spots.length);
  tags.name = 'freight-rack-tags';
  tags.userData['noShadow'] = true;
  tags.castShadow = false;
  group.add(tags);
  const dust = new DustPool(120, 0x777065, seed);
  group.add(dust.points);
  out.object.add(group);

  const theta = new Float32Array(spots.length);
  const omega = new Float32Array(spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const write = (t: number, shake: number): void => {
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i]!;
      // Proud of the rail on its aisle face; a fine rattle on top of the swing while the floor shakes.
      const rattle = shake * 0.0018;
      pos.set(s.x + rattle * Math.sin(t * 61 + i * 1.7), s.y + rattle * Math.sin(t * 53 + i * 2.3), s.side * 0.775);
      q.setFromEuler(e.set(theta[i]! * s.side, s.yaw, 0));
      tags.setMatrixAt(i, m.compose(pos, q, one));
    }
    tags.instanceMatrix.needsUpdate = true;
  };
  write(0, 0);
  tags.computeBoundingSphere();

  const tremor = new StalkerTremor();
  const local = new THREE.Vector3();
  let resting = true;
  let stepPhase = 0;
  let stepSide = 1;
  let sift = 0;
  const distToRack = (p: THREE.Vector3): number =>
    Math.hypot(Math.max(0, Math.abs(p.x) - RACK.halfX), Math.max(0, Math.abs(p.z) - RACK.halfZ), Math.max(0, p.y - RACK.height) * 0.5);
  const reset = (): void => {
    tremor.reset();
    theta.fill(0);
    omega.fill(0);
    stepPhase = 0;
    sift = 0;
    resting = true;
    dust.clear();
    write(0, 0);
  };
  out.listeners = [
    ...(out.listeners ?? []),
    { event: 'freight:stalker_pose', fn: (payload) => tremor.push(payload as PoseSample) },
    { event: 'level:reset', fn: reset },
  ];
  const previous = out.tick;
  out.tick = (t, dt, eye) => {
    previous?.(t, dt, eye);
    dust.update(t);
    const hit = tremor.step(dt);
    if (!(dt > 0)) return;
    let shake = 0;
    let felt = 0;
    let along = 0;
    if (tremor.active || hit) {
      group.updateWorldMatrix(true, false);
      group.worldToLocal(local.copy(tremor.position));
      shake = tremor.shakeAtDistance(distToRack(local));
      along = Math.max(-RACK.halfX + 0.3, Math.min(RACK.halfX - 0.3, local.x));
      if (hit) {
        group.worldToLocal(local.set(hit.x, hit.y, hit.z));
        felt = impactFelt(hit.strength, distToRack(local));
        along = Math.max(-RACK.halfX + 0.3, Math.min(RACK.halfX - 0.3, local.x));
      }
    }
    if (resting && shake <= 0.01 && felt <= 0.01) return;
    resting = false;
    // Each heavy footfall knocks the tags one way, then the other; a hard contact throws them out together.
    let kick = 0;
    if (shake > 0.01) {
      stepPhase += dt * (0.9 + 1.1 * tremor.gait);
      if (stepPhase >= 1) {
        stepPhase -= 1;
        stepSide = -stepSide;
        kick = stepSide * 0.9 * shake;
      }
    }
    const h = Math.min(dt, 0.05);
    const w2 = 9.81 / TAG.reach;
    let energy = 0;
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i]!;
      let w = omega[i]! + kick * (0.7 + 0.3 * Math.sin(s.phase)) + felt * 2.2 * (i % 2 ? 1 : 0.8);
      let a = theta[i]!;
      w += (-w2 * Math.sin(a) - TAG.damping * w + shake * 60 * Math.sin(t * s.drive + s.phase)) * h;
      a += w * h;
      theta[i] = a;
      omega[i] = w;
      energy += Math.abs(a) + Math.abs(w) * 0.1;
    }
    write(t, shake);
    if (shake <= 0.01 && felt <= 0.01 && energy < 1e-3) {
      theta.fill(0);
      omega.fill(0);
      write(t, 0);
      resting = true;
    }
    // Dust sifts off the shelves over where it walks while the floor shakes hard, and falls from every tier on a blow.
    if (shake > 0.35) {
      sift += dt * 24 * (shake - 0.35);
      while (sift >= 1) {
        sift -= 1;
        const tier = RACK.tiers[Math.floor(rand() * RACK.tiers.length)]!;
        dust.emit(t, { at: { x: along + (rand() - 0.5) * 1.8, y: tier - 0.06, z: (rand() - 0.5) * 1.2 }, spread: { x: 0.2, y: 0.02, z: 0.15 }, count: 2, jitter: 0.08, ...MOTES });
      }
    }
    if (felt > 0.1) {
      dust.emit(t, { at: { x: along, y: 3.2, z: 0 }, spread: { x: 2.4, y: 1.4, z: 0.6 }, count: Math.round(44 * felt), vel: { x: 0, y: -0.1, z: 0 }, jitter: 0.3, ...MOTES });
      dust.emit(t, { at: { x: along, y: RACK.height - 0.1, z: 0 }, spread: { x: 2.2, y: 0.05, z: 0.5 }, count: Math.round(4 * felt), jitter: 0.12, ...PUFF });
    }
  };
}

// Two rolling mail cages share the original kinematic parent. The smaller
// sacks expose the rack through the wire instead of filling it with boxes.
export function mail(out: PieceOutput) {
  const cage = out.object.getObjectByName('freight-lane-cage')!.children[0]!;
  cage.clear();
  const f = new MergeBuilder();
  const { slab, panel, bar, plate } = forge(f);
  for (const s of [-1, 1]) {
    const z = s * 0.735;
    const top = s > 0 ? 2.18 : 1.86;
    slab(iron, 1.04, 0.114, 1.442, 0, 0.213, z);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      const x = dx * 0.382;
      const w = z + dz * 0.531;
      bar(rim, 0.088, x - 0.041, 0.088, w, x + 0.041, 0.088, w, 12);
      bar(zinc, 0.029, x - 0.052, 0.088, w, x + 0.052, 0.088, w);
      slab(iron, 0.11, 0.074, 0.08, x, 0.146, w);
      bar(zinc, 0.025, dx * 0.489, 0.258, z + dz * 0.68, dx * 0.489, top, z + dz * 0.68);
    }
    for (const dx of [-0.491, 0.491]) {
      bar(zinc, 0.026, dx, top, z - 0.688, dx, top, z + 0.688);
      for (let j = -5; j <= 5; j++) bar(web, 0.008, dx, 0.254, z + j * 0.117, dx, top, z + j * 0.117, 5);
      for (let y = 0.356; y < top; y += 0.134) slab(web, 0.017, 0.013, 1.37, dx, y, z);
    }
    for (const side of [-0.68, 0.68]) {
      bar(zinc, 0.026, -0.489, top, z + side, 0.489, top, z + side);
      for (let i = -3; i <= 3; i++) bar(web, 0.009, i * 0.131, 0.269, z + side, i * 0.131, top, z + side, 5);
      for (let y = 0.356; y < top; y += 0.213) slab(web, 0.95, 0.013, 0.018, 0, y, z + side);
    }
    for (let j = 0; j < 3; j++) {
      const y = 0.482 + j * 0.425;
      panel((j + s) % 2 ? ivory : timber, 0.806, 0.443, 1.136 - j * 0.153, 0.01, y, z + Math.sin(j * 2.8) * 0.207, 0.094, 0.035 * s * j);
      for (const dz of [-0.273, 0.279]) slab(j === 2 ? copper : brass, 0.831, 0.431, 0.04, 0.01, y, z + dz, 0.06 * j);
    }
    if (s > 0) plate(stamp('MAIL', 2.51, '#ccbb94', '#2a211b'), 0.62, 0.246, -0.512, 1.081, z, -Q);
    else {
      f.add(rounded(0.672, 0.178, 0.652, 0.039, 1), blue, at(0.04, 1.616, z + 0.12, 0.063, 0.112));
      slab(iron, 0.708, 0.03, 0.68, 0.04, 1.619, z + 0.12, 0.063, 0.112);
    }
  }
  cage.add(f.build('mail'));
}
