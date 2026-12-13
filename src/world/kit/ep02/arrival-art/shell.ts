import * as THREE from 'three';
import { at, boxUv, MergeBuilder, rounded } from '../../geom.ts';
import { tile } from '../../structure.ts';
import { fittings, piece } from '../../researchBay.ts';
import { PieceBuilder, boolParam, numParam, strParam } from '../../types.ts';
import { rolledSteel, satinDeck } from './patina.ts';

const iron = new THREE.MeshStandardMaterial({ color: 0x554c40, metalness: 0.35, roughness: 0.55 });
const copper = new THREE.MeshStandardMaterial({ color: 0x94603c, metalness: 0.45, roughness: 0.42 });
const brushed = new THREE.MeshStandardMaterial({ color: 0xa49b8c, metalness: 0.6, roughness: 0.42 });
const brass = new THREE.MeshStandardMaterial({ color: 0xb99a57, metalness: 0.51, roughness: 0.42 });
const green = new THREE.MeshStandardMaterial({ color: 0x40554a, metalness: 0.13, roughness: 0.49 });
const pale = new THREE.MeshStandardMaterial({ color: 0xafa190, metalness: 0.2, roughness: 0.52 });
const shade = new THREE.MeshStandardMaterial({ color: 0x24231e, roughness: 0.63 });

// Folded steel sheets in a pressure frame. One pilaster at the tile's left
// joint, a smaller batten on the centre seam, pipes running in the upper chase.
const wall = tile('wall_berth', (p, rng, m) => {
  if (!pale.map) for (const paint of [pale, green, iron, brushed]) rolledSteel(paint);
  const h = numParam(p, 'height', 4.5);
  const pb = new PieceBuilder();
  const { box, rod } = fittings(pb, m);
  box(shade, 4, h, 0.148, 0, h / 2, -1.924);
  const post = -1.91;
  for (const x of [-1, 1]) {
    box(green, 1.988, 0.982, 0.054, x, 0.66, -1.823);
    box(pale, 1.988, 1.244, 0.054, x, 1.776, -1.823);
    box(iron, 1.982, h - 2.41, 0.058, x, (h + 2.4) / 2, -1.821);
    for (const edge of [-0.945, 0.945]) {
      for (const y of [0.23, 1.08, 1.215, 2.324, 2.47, h - 0.2]) {
        pb.add(new THREE.CylinderGeometry(0.016, 0.022, 0.018, 6), brushed, at(x + edge, y, -1.79, Math.PI / 2));
      }
    }
    const wear = new THREE.BufferGeometry();
    const paint: number[] = [];
    for (let i = 0; i < 105; i++) {
      const start = x + rng.range(-0.98, 0.98);
      const y = rng.pick([0.204, 1.108, 1.186, 2.36]) + rng.range(-0.012, 0.012);
      const d = rng.range(0.004, 0.024);
      paint.push(start, y, -1.794, start + d, y - rng.range(0.004, 0.07), -1.794, start + d, y, -1.794);
    }
    wear.setAttribute('position', new THREE.Float32BufferAttribute(paint, 3));
    wear.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(paint.length / 3 * 2), 2));
    wear.computeVertexNormals();
    pb.add(wear, iron);
  }
  for (const y of [0.134, 1.15, 2.4]) {
    box(y < 0.2 ? brushed : iron, 4, y < 0.2 ? 0.113 : 0.043, 0.085, 0, y, -1.802);
    box(brushed, 4, 0.012, 0.09, 0, y + 0.02, -1.796);
  }
  box(iron, 4, 0.075, 0.084, 0, 0.0375, -1.794);
  box(iron, 0.04, h, 0.04, 0, h / 2, -1.778);
  box(shade, 0.138, h, 0.119, post, h / 2, -1.783);
  box(iron, 0.186, h, 0.033, post, h / 2, -1.724);
  pb.keepout({ min: [-2, 0, -1.843], max: [-1.817, h, -1.684] });
  pb.keepout({ min: [-2, h - 0.54, -1.75], max: [2, h - 0.24, -1.659] });
  for (const y of [0.16, 0.53, 0.96, 1.32, 1.94, 2.31, 2.9, h - 0.23]) {
    pb.add(new THREE.CylinderGeometry(0.018, 0.027, 0.024, 6), brushed, at(post, y, -1.697, Math.PI / 2));
  }
  for (let i = 0; i < 3; i++) {
    const y = h - 0.29 - i * 0.103;
    rod(-2, y, -1.705, 2, y, -1.705, 0.034, i ? iron : copper);
    for (const x of [-1.73, -0.08, 1.75]) rod(x, y, -1.705, x + 0.046, y, -1.705, 0.045, brushed);
  }
  if (rng.chance(0.5)) {
    for (const x of [1.759, 1.844]) {
      rod(x, 0.21, -1.759, x, h - 0.52, -1.759, 0.024, copper);
      for (const y of [0.23, 1.19, 2.4, h - 0.54]) box(iron, 0.08, 0.053, 0.088, x, y, -1.754);
    }
  }
  pb.solid(-2, 0, -2, 2, h, -1.75);
  pb.socket('wall_center', [0, 1.4, -1.75], [0, 0, 1], 'wall');
  return pb.build();
});

const ceiling = tile('ceiling_berth', (p, _rng, m) => {
  const pb = new PieceBuilder();
  const h = numParam(p, 'height', 4.5);
  const { box, rod } = fittings(pb, m);
  box(shade, 4, 0.12, 4, 0, h + 0.06, 0);
  pb.solid(-2, h, -2, 2, h + 0.12, 2);
  for (const z of [-1.5, -0.5, 0.5, 1.5]) {
    box(iron, 4, 0.095, 0.047, 0, h - 0.045, z);
    box(iron, 4, 0.029, 0.103, 0, h - 0.095, z);
  }
  for (const x of [-1, 1]) {
    box(iron, 0.067, 0.153, 4, x, h - 0.076, 0);
    box(brushed, 0.129, 0.027, 4, x, h - 0.16, 0);
  }
  // Offset rows of electrical ladder trunking, with their own conduits.
  for (const z of [-1.71, -1.398]) box(iron, 4, 0.106, 0.03, 0, h - 0.218, z);
  for (let i = 0; i < 22; i++) box(iron, 0.087, 0.023, 0.316, -2 + (i + 0.5) / 5.5, h - 0.25, -1.555);
  rod(-2, h - 0.196, -1.56, 2, h - 0.196, -1.56, 0.041, copper);
  if (boolParam(p, 'fixture', true)) {
    const y = h - 0.24;
    const glow = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffe7c1, emissiveIntensity: 1.1 });
    const tubes = new MergeBuilder();
    // In the low checkpoint ceiling a double housing spans the counter.
    // Both halves follow the same controller and count as one light in smoke.
    for (const cx of h < 4 ? [-0.91, 0.91] : [0]) {
      pb.add(rounded(1.72, 0.129, 0.408, 0.036, 1), iron, at(cx, y + 0.025, 0));
      box(brushed, 1.635, 0.026, 0.385, cx, y - 0.05, 0);
      for (const s of [-1, 1]) {
        tubes.add(new THREE.CylinderGeometry(0.042, 0.042, 1.524, 12), glow, at(cx, y - 0.085, s * 0.077, 0, 0, Math.PI / 2));
        box(shade, 0.075, 0.091, 0.326, cx + s * 0.78, y - 0.101, 0);
        box(iron, 1.66, 0.083, 0.029, cx, y - 0.102, s * 0.183);
      }
      for (const x of [-0.65, 0, 0.65]) box(iron, 0.018, 0.018, 0.383, cx + x, y - 0.139, 0);
    }
    // A static AO merge clones materials, which would disconnect the
    // tubes from the emergency light controller during the breach.
    pb.dynamic(tubes.build('berth_tubes'));
    pb.light([0, y - 0.159, 0], 'ceiling', Math.PI / 2, undefined, { embedded: true, emissive: glow });
  }
  return pb.build();
});

// A hinged marine cage around an amber frosted envelope. The embedded
// controller fades the glass with the real light instead of a separate glow card.
const sconce = piece('arrival_sconce', (pb, m, p) => {
  const { rod } = fittings(pb, m);
  const y = numParam(p, 'y', 2.45);
  const glow = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffb268, emissiveIntensity: 1.3 });
  pb.add(new THREE.CylinderGeometry(0.133, 0.136, 0.06, 18), iron, at(0, y + 0.216, 0, Math.PI / 2));
  rod(0, y + 0.218, 0, 0, y + 0.218, -0.235, 0.046, copper);
  pb.add(new THREE.CylinderGeometry(0.078, 0.158, 0.088, 24), iron, at(0, y + 0.158, -0.235));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.099, 20, 12).scale(1, 1.46, 1), glow);
  bulb.position.set(0, y, -0.235);
  pb.dynamic(bulb);
  for (let j = 0; j < 6; j++) {
    const a = Math.PI * j / 3;
    const x = Math.sin(a) * 0.107;
    const z = Math.cos(a) * 0.107 - 0.235;
    rod(x, y + 0.125, z, x, y - 0.088, z, 0.009, brass);
    rod(x, y - 0.088, z, 0, y - 0.17, -0.235, 0.009, brass);
  }
  for (const dy of [-0.077, 0.063, 0.116]) pb.add(new THREE.TorusGeometry(0.107, 0.009, 5, 18), iron, at(0, y + dy, -0.235, Math.PI / 2));
  pb.light([0, y - 0.13, -0.276], 'wall', 0, undefined, { embedded: true, emissive: glow });
});

const well = tile('floor_berth_well', (p, _rng, m) => {
  const pb = new PieceBuilder();
  const { box } = fittings(pb, m);
  // Six grid cells share a 10 × 5.2 m opening. The southern and eastern
  // cells carry strips of real deck so the walk to Dock Control stays dry.
  const rim = strParam(p, 'rim', 'nw');
  const east = rim.includes('e');
  const south = rim.includes('s');
  const x1 = east ? 0 : 2;
  const z1 = south ? -0.8 : 2;
  const cx = (x1 - 2) / 2;
  const cz = (z1 - 2) / 2;
  box(shade, x1 + 2, 0.1, z1 + 2, cx, -3.05, cz);
  pb.solid(-2, -3.2, -2, x1, -3, z1, 'water');
  const deck = (x: number, z: number, w: number, d: number) => {
    box(satinDeck(m.concretePainted), w, 0.08, d, x + w / 2, -0.04, z + d / 2);
    pb.solid(x, -0.2, z, x + w, 0, z + d, 'metal');
  };
  if (south) deck(-2, z1, 4, 2 - z1);
  if (east) deck(x1, -2, 2 - x1, z1 + 2);
  if (south || east) pb.nav(east ? 1 : 0, 0, 0);
  const z = south ? z1 - 0.1 : -1.9;
  box(iron, x1 + 2, 3, 0.1, cx, -1.5, z + (south ? 0.05 : -0.05));
  pb.solid(-2, 0, z - 0.1, x1, 2.4, z + 0.1, 'metal');
  if (east || rim.includes('w')) {
    const x = east ? x1 - 0.1 : -1.9;
    box(iron, 0.1, 3, z1 + 2, x + (east ? 0.05 : -0.05), -1.5, cz);
    pb.solid(x - 0.1, 0, -2, x + 0.1, 2.4, z1, 'metal');
  }
  return pb.build();
});

// Deep haunches extend each paired steel column into the overhead crossbeam.
const portal = piece('arrival_portal', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  for (const s of [-1, 1]) {
    const x = s * 5.18;
    box(iron, 0.21, 4.43, 0.198, x, 2.215, 0);
    for (const edge of [-1, 1]) {
      box(iron, 0.34, 4.43, 0.036, x, 2.215, edge * 0.107);
      for (const y of [0.2, 0.91, 1.85, 2.9, 3.4]) {
        for (const dx of [-0.128, 0.128]) rod(x + dx, y, edge * 0.118, x + dx, y, edge * 0.139, 0.02, brushed);
      }
      pb.add(boxUv(0.154, 1.22, 0.048), iron, at(x - s * 0.42, 3.793, edge * 0.099, 0, 0, -s * 0.785));
    }
    box(iron, 0.41, 0.21, 0.322, x, 0.105, 0);
    pb.solidC(x, 2.22, 0, 0.34, 4.44, 0.25, 'metal');
  }
  box(iron, 10.63, 0.166, 0.17, 0, 4.31, 0);
  box(iron, 10.63, 0.034, 0.312, 0, 4.21, 0);
});

export const shell = [wall, ceiling, sconce, well, portal];
