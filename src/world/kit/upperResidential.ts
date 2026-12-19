/**
 * Upper Deck residential kit (openspec ep04-upper-deck-art D2, ep04-crew-quarters D2-D4): the crew quarters' berths,
 * lockers, washroom, recreation lounge and Katie's cabin, after the `off-duty` painting (cream riveted enamel, olive
 * curtains, warm wood alcoves, an amber reading lamp, olive lockers, a slatted bench, CRT blue, checkered vinyl).
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { canvasTexture } from './upperIndustryShared.ts';
import { lathe, slab } from './shapes.ts';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';
import {
  checkerVinyl,
  coastPrint,
  courtDaylight,
  crt,
  curtain,
  drapedBlanket,
  drawer,
  fillSupplies,
  lampWarmed,
  liveGroup,
  marker,
  pillowGeometry,
  pinnedPaper,
  readingLamp,
  registerFixture,
  residentialFinish,
  rivets,
  roundOpening,
  rumpledSheet,
  slippers,
  snapshot,
  workBoots,
  type ResidentialFinish,
} from './upperResidentialParts.ts';
import { UPPER_RESIDENTIAL_LOUNGE_PIECES } from './upperResidentialLounge.ts';

export { residentialFixtures, type ResidentialFixture, type ResidentialFixtureKind } from './upperResidentialParts.ts';

const PI = Math.PI;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// Interior face of a pressure frame. Small engraved brass plates stay legible in raking light.
function namePlate(pb: PieceBuilder, f: ResidentialFinish, label: string, w: number, h: number, frame: THREE.Matrix4, backlit = false): void {
  pb.add(rounded(w, h, 0.018, 0.006), f.brass, frame);
  for (const s of [-1, 1]) pb.add(new THREE.SphereGeometry(0.006, 8, 4), f.leather, frame.clone().multiply(at(s * w * 0.45, 0, -0.009)));
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  if (backlit) {
    const enamel = ctx.createLinearGradient(0, 0, 0, 144);
    enamel.addColorStop(0, '#ffe5b1');
    enamel.addColorStop(1, '#cf9a5a');
    ctx.fillStyle = enamel;
    ctx.fillRect(0, 0, 512, 144);
  }
  ctx.fillStyle = '#251d16';
  ctx.textAlign = 'center';
  ctx.font = backlit ? 'bold 99px sans-serif' : 'bold 116px Georgia';
  ctx.fillText(label, 256, 110, 468);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const ink = new THREE.MeshStandardMaterial({ map, alphaTest: 0.4, roughness: 0.65 });
  if (backlit) {
    ink.emissiveMap = map;
    ink.emissive.setHex(0xffefdf);
    ink.emissiveIntensity = 0.46;
  }
  pb.add(new THREE.PlaneGeometry(w * 0.81, h * 0.9).rotateY(PI), ink, frame.clone().multiply(at(0, 0, -0.013)));
}

// The lining sits inside the existing shell. Local -Z faces the aisle on every run.
function cabinLining(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const w = numParam(p, 'w', 7.5);
  const d = numParam(p, 'd', 7.5);
  const entry = numParam(p, 'entry', 0);
  const wet = boolParam(p, 'wet', false);
  const north = boolParam(p, 'north', false);
  const label = strParam(p, 'label', '');
  const enamel = wet ? m.tileWall : f.cream;
  const lower = wet ? f.greenTile : f.petrol;
  const run = (frame: THREE.Matrix4, length: number, opening?: number, service = false, destination = label): void => {
    const place = (x: number, y: number, z: number) => frame.clone().multiply(at(x, y, z));
    const panel = (start: number, end: number): void => {
      if (end - start < 0.05) return;
      const x = (start + end) / 2;
      const span = end - start;
      pb.add(slab(span, 0.22, 0.02), m.steelBrushed, place(x, 0.11, -0.097));
      pb.add(slab(span, 0.98, 0.02), lower, place(x, 0.71, -0.097));
      pb.add(slab(span, 1.21, 0.02), enamel, place(x, 1.805, -0.097));
      pb.add(slab(span, 0.74, 0.02), f.cream, place(x, 2.78, -0.097));
      for (const h of [0.22, 1.2, 2.41]) pb.add(slab(span, 0.026, 0.017), f.brass, place(x, h, -0.111));
      for (let seam = -length / 2 + 1.75; seam < end; seam += 2) {
        if (seam <= start + 0.04) continue;
        pb.add(slab(0.018, 2.17, 0.009), m.steelBrushed, place(seam, 1.31, -0.111));
        for (const y of [0.29, 1.14, 1.26, 2.34]) {
          pb.add(new THREE.SphereGeometry(0.009, 6, 4), f.brass, place(seam, y, -0.115));
        }
      }
    };
    if (opening === undefined) {
      panel(-length / 2, length / 2);
      return;
    }
    panel(-length / 2, opening - 1.31);
    panel(opening + 1.31, length / 2);
    // Keep the full 2 x 2.4 m door socket free, even on the service side when it cracks open.
    for (const s of [-1, 1]) {
      const x = opening + s * 1.16;
      pb.add(rounded(0.31, 2.52, 0.08, 0.032), f.creamWorn, place(x, 1.26, -0.118));
      pb.add(slab(0.026, 2.4, 0.016), f.brass, place(x - s * 0.1, 1.2, -0.16));
      for (let i = 0; i < 9; i++) pb.add(new THREE.SphereGeometry(0.013, 8, 5), m.steelBrushed, place(x + s * 0.07, 0.15 + i * 0.27, -0.157));
    }
    pb.add(rounded(2.63, 0.36, 0.095, 0.035), f.creamWorn, place(opening, 2.6, -0.13));
    pb.add(slab(2.62, 0.38, 0.025), enamel, place(opening, 2.96, -0.1));
    namePlate(pb, f, service ? 'SERVICE' : destination, service || destination.length > 3 ? 0.88 : 0.52, 0.195, place(opening, 2.6, -0.191));
    if (service) {
      // Bolt housing stays on the fixed jamb when the service leaves part.
      const lock = opening - 1.162;
      pb.add(rounded(0.222, 0.306, 0.082, 0.023), m.steelDark, place(lock, 1.16, -0.194));
      pb.add(rounded(0.16, 0.212, 0.024, 0.012), f.brass, place(lock, 1.16, -0.244));
      pb.add(slab(0.086, 0.019, 0.009), f.redGlow, place(lock, 1.215, -0.26));
      pb.add(new THREE.CylinderGeometry(0.041, 0.041, 0.019, 16).rotateX(PI / 2), f.chrome, place(lock, 1.13, -0.267));
      pb.add(slab(0.01, 0.04, 0.006), m.black, place(lock, 1.13, -0.278));
      const lamp = place(opening, 2.94, -0.24);
      pb.add(rounded(0.25, 0.25, 0.12, 0.035), f.brass, place(opening, 2.94, -0.17));
      pb.add(new THREE.SphereGeometry(0.097, 16, 10), f.amberGlow, lamp);
      for (const a of [-0.9, 0, 0.9]) pb.add(new THREE.TorusGeometry(0.108, 0.005, 5, 20), f.leather, lamp.clone().multiply(at(0, 0, 0, 0, PI / 2 + a)));
      // Throw the light back across the moving leaves as well as down the aisle.
      pb.light([0, 2.78, -d / 2 + 0.76], 'wall', 0, undefined, {
        embedded: true, aim: [0, -0.95, -0.31], cone: 76, fill: true, optics: { penumbra: 0.8, decay: 1.45 },
      });
    }
  };
  run(at(0, 0, d / 2), w, north ? undefined : entry);
  const print = strParam(p, 'print', '');
  if (print === 'night' || print === 'headland') {
    // Opposite ends of the same coast, above the return pipe. Leave the
    // entrance clear and the light stripe across Priya's floor intact.
    const x = entry > 0 ? -1.05 : 1.05;
    const z = d / 2 - 0.14;
    coastPrint(pb, f, at(x, 1.801, z), 1.94, print);
    for (const y of [0.341, 0.911])
      pb.add(cylinderBetween(V(x - 0.887, y, z - 0.056), V(x + 0.887, y, z - 0.056), 0.029, 8), f.brass);
    for (const side of [-1, 1]) {
      const end = x + side * 0.88;
      pb.add(cylinderBetween(V(end, 0, z - 0.056), V(end, 0.959, z - 0.056), 0.022, 8), m.steelBrushed);
      pb.add(cylinderBetween(V(end, 0.911, z - 0.056), V(end, 0.911, z - 0.109), 0.014, 8), f.brass);
      pb.add(new THREE.TorusGeometry(0.058, 0.009, 5, 14), f.pin, at(end, 0.911, z - 0.105));
      for (const a of [0, PI / 2]) pb.add(slab(0.011, 0.112, 0.008), f.pin, at(end, 0.911, z - 0.105, 0, 0, a));
    }
    const fin = rounded(0.058, 0.662, 0.143, 0.025, 1);
    for (let i = -9; i <= 9; i++) pb.add(fin, f.lockerGrey, at(x + i * 0.084, 0.624, z - 0.063));
  }
  if (boolParam(p, 'board', false)) {
    const board = new PieceBuilder();
    board.add(rounded(1.039, 0.789, 0.055, 0.018, 1), f.woodDark, at(0, 1.691, 0));
    board.add(slab(0.961, 0.719, 0.016), f.ration, at(0, 1.691, -0.031));
    pinnedPaper(board, f, 0.278, 1.684, -0.044, 0.296, 0.504, -0.05, 'list');
    snapshot(board, f, -0.246, 1.786, -0.045, 0.357, 0.241, 0.106, 0);
    snapshot(board, f, -0.257, 1.517, -0.046, 0.269, 0.169, -0.056, 1);
    pinnedPaper(board, f, 0.014, 1.518, -0.048, 0.154, 0.179, 0.229, 'note');
    board.object.applyMatrix4(at(2.682, 0, -d / 2 + 0.14, 0, PI));
    pb.object.add(board.object);
  }
  run(at(0, 0, -d / 2, 0, PI, 0), w, north ? -entry : wet ? 0 : undefined, wet);
  for (const s of [-1, 1]) {
    const destination = strParam(p, s === -1 ? 'west' : 'east', '');
    run(at(s * w / 2, 0, 0, 0, s * PI / 2), d - 0.2, destination ? s * 2 : undefined, false, destination);
    for (let i = 0; i < 2; i++) {
      const x = s * (w / 2 - 0.24 - i * 0.15);
      pb.add(cylinderBetween(V(x, 3.01, -d / 2 + 0.1), V(x, 3.01, d / 2 - 0.1), 0.05, 12), f.creamWorn);
      for (let z = -d / 2 + 0.42; z < d / 2; z += 1.35) {
        pb.add(new THREE.TorusGeometry(0.052, 0.01, 5, 12), m.steelBrushed, at(x, 3.01, z));
        pb.add(slab(0.018, 0.15, 0.028), m.steelBrushed, at(x, 3.12, z));
      }
    }
  }
  // In a single cell the light occupies the centre, so offset the extractor.
  const ventX = d <= 4 ? 0.82 : 0;
  const vent = at(ventX, 3.09, 0, -PI / 2);
  pb.add(new THREE.CylinderGeometry(0.29, 0.29, 0.08, 32), f.plastic, at(ventX, 3.14, 0));
  for (let i = 1; i <= 6; i++) pb.add(new THREE.TorusGeometry(0.047 * i, 0.01, 5, 32), m.steelBrushed, vent);
  for (const a of [0, PI / 2]) pb.add(slab(0.56, 0.018, 0.012), f.creamWorn, at(ventX, 3.085, 0, 0, a, 0));
  return pb.build();
}

// ------------------------------------------------------------------ berths

type Bedding = 'jay' | 'priya' | 'made' | 'rumpled' | 'infected' | 'stripped' | 'empty';
const BEDDINGS: readonly Bedding[] = ['jay', 'priya', 'made', 'rumpled', 'infected', 'stripped', 'empty'];

function bedding(p: PieceParams, key: string, fallback: Bedding): Bedding {
  const v = strParam(p, key, fallback);
  if (!(BEDDINGS as readonly string[]).includes(v)) throw new Error(`ud_berth_stack: ${key} is one of ${BEDDINGS.join(', ')}, not "${v}"`);
  return v as Bedding;
}

/** A soft pair folded over the lower sill. Each cross section flattens against
 * the sheet, rolls over the edge, then tapers to the toe. */
function knitSocks(pb: PieceBuilder, f: ResidentialFinish, x: number, top: number, edge: number): void {
  for (const s of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([
      V(x + s * 0.061, top + 0.036, edge + 0.17),
      V(x + s * 0.047, top + 0.025, edge + 0.045),
      V(x + s * 0.05, top + 0.016, edge - 0.034),
      V(x + s * 0.051, top - 0.035, edge - 0.067),
      V(x + s * 0.057, top - 0.15, edge - 0.083),
      V(x + s * 0.056 + 0.019, top - 0.27 + s * 0.021, edge - 0.093),
    ]);
    const bands = [0, 0.14, 0.24, 0.35, 0.45, 0.56, 0.66, 0.77, 0.85, 1];
    for (let b = 1; b < bands.length; b++) {
      const g = new THREE.PlaneGeometry(1, 1, 12, 5);
      const pos = g.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const a = (pos.getX(i) + 0.5) * PI * 2;
        const t = THREE.MathUtils.lerp(bands[b - 1]!, bands[b]!, pos.getY(i) + 0.5);
        const c = path.getPointAt(t);
        const tangent = path.getTangentAt(t);
        const taper = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.87) / 0.13) ** 2));
        const depth = -Math.sin(a) * (0.012 + 0.003 * Math.sin(t * 32)) * taper;
        pos.setXYZ(i, c.x + Math.cos(a) * (0.044 + 0.002 * Math.sin(t * 23)) * taper, c.y - tangent.z * depth, c.z + tangent.y * depth);
      }
      g.computeVertexNormals();
      pb.add(g, b % 2 ? f.sockPink : f.sockYellow);
    }
  }
}

/**
 * One bunk's mattress and bedding. Mattress base at y0; the bunk spans x ±len/2 and z from `front` to `back`. `lip`:
 * how far the fascia's front stands proud of the mattress, for bedding that spills over it (the lower tier, in view);
 * 0 keeps the bedding inside the berth.
 */
function bunk(pb: PieceBuilder, f: ResidentialFinish, rng: Rng, len: number, front: number, back: number, y0: number, kind: Bedding, head: -1 | 1, lip = 0): void {
  const d = back - front;
  const cz = (front + back) / 2;
  const top = y0 + 0.13;
  const headX = head * (len / 2 - 0.34);
  const footX = -head * (len / 2 - 0.4);
  pb.add(rounded(len, 0.13, d, 0.04, 2), kind === 'stripped' ? f.ticking : f.mattress, at(0, y0 + 0.065, cz));
  // A piped seam round the mattress's top edge.
  pb.add(slab(len - 0.06, 0.008, 0.008), f.ticking, at(0, top - 0.012, front - 0.002));
  if (kind === 'empty') return;
  if (kind === 'stripped') {
    for (let i = 0; i < 3; i++) pb.add(rounded(0.46, 0.05, 0.34, 0.02), i === 1 ? f.navyWool : f.greyWool, at(footX, top + 0.025 + i * 0.05, cz - 0.05, 0, rng.range(-0.08, 0.08), 0));
    return;
  }
  const pillow = (dx = 0, tiltZ = 0, dent = 0.3, mat: THREE.Material = f.pillow): void => {
    pb.add(pillowGeometry(0.56, 0.15, 0.36, rng, dent), mat, at(headX + dx, top + 0.06, cz - 0.02, 0, rng.range(-0.12, 0.12), tiltZ));
  };
  // Over a proud lip the sheet runs forward past the fascia and hangs; inside a berth it just tucks over the edge.
  const sw = lip > 0 ? len - 0.26 : len - 0.04;
  const overLip = lip > 0 ? lip + 0.012 : 0;
  if (kind === 'made') {
    pb.add(rounded(len - 0.02, 0.035, d + 0.02, 0.014, 2), f.greyWool, at(0, top + 0.012, cz));
    pb.add(rounded(0.3, 0.04, d + 0.025, 0.015, 2), f.sheet, at(head * (len / 2 - 0.62), top + 0.02, cz));
    // A hospital fold down the front edge.
    pb.add(rounded(len - 0.06, 0.05, 0.04, 0.018, 2), f.greyWool, at(0, top - 0.01, front + 0.005));
    pillow(0, 0, 0.12);
    return;
  }
  const flatAt = kind === 'jay' ? ([0.16 * -head, -0.56 - cz, 0.19] as const)
    : kind === 'priya' ? ([-head * 0.29, front - cz, 0.14] as const) : undefined;
  // The infected berth's creases stay low: a body lies on it (anchor u07_infected_berth).
  const sheet = rumpledSheet(sw, d - 0.04, kind === 'infected' ? 0.016 : kind === 'jay' ? 0.045 : kind === 'priya' ? 0.051 : 0.02, rng, lip > 0 ? 0.16 : 0.08, overLip, flatAt);
  if (kind === 'jay') {
    // The heavy throw presses down the creases beneath it.
    const pos = sheet.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const under = THREE.MathUtils.smoothstep(-head * pos.getX(i), len / 2 - 0.78, len / 2 - 0.57);
      pos.setY(i, pos.getY(i) - Math.max(0, pos.getY(i)) * under);
    }
    sheet.computeVertexNormals();
  }
  pb.add(sheet, f.sheet, at(0, top + 0.016, cz));
  if (kind === 'jay') {
    // Propped against the back panel under the shelf, as he reads.
    pb.add(pillowGeometry(0.64, 0.2, 0.47, rng, 0.23), f.pillow, at(headX, top + 0.15, back - 0.31, -0.6, head * 0.08, head * 0.06));
    // The mustard knit blanket bunched over the foot of the bunk and spilling down its front, as in the painting.
    const onTop = back - 0.02 - front;
    pb.add(drapedBlanket(0.5, onTop, 0.37, rng, lip > 0 ? lip + 0.019 : 0.03), f.mustard, at(-head * (len / 2 - 0.385), top + 0.034, back - 0.02, 0, head * 0.04, 0));
    return;
  }
  if (kind === 'priya') {
    // Duvet thrown back in a heap toward the wall and foot; the pillow dented; socks where they came off.
    const duvet = rumpledSheet(len * 0.54, d * 0.76, 0.064, rng, 0.09);
    pb.add(duvet, f.duvet, at(footX * 0.64, top + 0.073, cz + 0.08, 0, 0.08, 0));
    pb.add(pillowGeometry(0.55, 0.17, 0.3, rng, 0.54), f.duvet, at(footX * 0.79, top + 0.105, back - 0.24, 0.1, 0.3, 0.1));
    pb.add(pillowGeometry(0.66, 0.215, 0.49, rng, 0.62), f.pillow, at(headX - head * 0.018, top + 0.13, cz + 0.07, -0.24, -0.045, head * 0.14));
    knitSocks(pb, f, -head * 0.29, top, front - lip);
    return;
  }
  // Rumpled and infected: a blanket kicked back into a heap of folds at the foot, one corner rolled.
  const heap = rumpledSheet(len * 0.5, d * 0.9, 0.07, rng, 0);
  pb.add(heap, f.greyWool, at(footX * 0.6, top + 0.045, cz + 0.02, 0, rng.range(-0.15, 0.15), 0));
  pb.add(rounded(0.42, 0.11, 0.3, 0.055, 3), f.greyWool, at(footX * 0.95, top + 0.06, cz + rng.range(-0.12, 0.08), 0, rng.range(-0.6, 0.6), rng.range(-0.12, 0.12)));
  pillow(0.08, head * 0.25, 0.4);
  if (kind === 'infected') {
    // Stains soaked into the sheet: each laid over its creases, a few millimetres proud.
    const sp = sheet.getAttribute('position') as THREE.BufferAttribute;
    const sheetY = (x: number, z: number): number => {
      let best = Infinity;
      let y = 0;
      for (let j = 0; j < sp.count; j++) {
        const dd = (sp.getX(j) - x) ** 2 + (sp.getZ(j) - z) ** 2;
        if (dd < best) {
          best = dd;
          y = sp.getY(j);
        }
      }
      return y;
    };
    for (let i = 0; i < 5; i++) {
      const g = new THREE.CircleGeometry(rng.range(0.05, 0.14), 12).rotateX(-PI / 2);
      g.scale(rng.range(0.7, 1.6), 1, rng.range(0.6, 1.1));
      g.rotateY(rng.range(0, PI));
      const sx = rng.range(-len / 3, len / 3);
      const sz = rng.range(-0.2, 0.2);
      const gp = g.getAttribute('position') as THREE.BufferAttribute;
      for (let j = 0; j < gp.count; j++) gp.setY(j, sheetY(sx + gp.getX(j), sz + gp.getZ(j)) + 0.005);
      g.computeVertexNormals();
      pb.add(g, i < 2 ? f.stainFresh : f.stain, at(sx, top + 0.016, cz + sz));
    }
    const smear = new THREE.CircleGeometry(0.09, 10);
    smear.scale(1.6, 0.5, 1);
    pb.add(smear, f.stain, at(headX, top + 0.07, front - 0.004, 0, PI, 0.1));
  }
}

/**
 * `ud_berth_stack`: a two-tier crew berth set into the wall, back on local z = 0, facing -Z, `length` along x.
 * Params: `lower`/`upper` bedding (jay | priya | made | rumpled | infected | stripped | empty), `head` (-1 or 1, the end
 * with the pillow), `gather` (-1 or 1, the end the curtains draw to), `lowerCurtain`/`upperCurtain` (fixture ids, or
 * empty for a static curtain), `lowerOpen`/`upperOpen` (0..1), `lamp` (fixture id of the lower reading lamp, or
 * `static`, or empty for none), `lampOn`, `drawer` (fixture id of the head-end drawer under the bunk), `nameplate`,
 * `shelf` (the shelf and pinned snapshots at the head end), `torn` (the lower curtain hangs half off its rings),
 * `boots` (a pair of work boots on the floor at the head end).
 */
function berthStack(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const L = numParam(p, 'length', 2.1);
  const D = numParam(p, 'depth', 0.95);
  // Keep the photograph, reading light and work on the mattress in the
  // sightline from a standing eye, even one stride from the lower bunk.
  const soffit = 1.5;
  const upperSill = soffit + 0.34;
  const H = upperSill + 0.87;
  const F = -D;
  const head = (numParam(p, 'head', -1) < 0 ? -1 : 1) as -1 | 1;
  const gather = (numParam(p, 'gather', -head) < 0 ? -1 : 1) as -1 | 1;
  const lower = bedding(p, 'lower', 'made');
  const upper = bedding(p, 'upper', 'made');
  const xi = L / 2 - 0.09;
  const lampId = strParam(p, 'lamp', '');
  const lampOn = boolParam(p, 'lampOn', true);
  // A lit lower alcove glows warm all through, wood and bedding, as the painting's does: the lamp warms its own copies
  // of those finishes (four materials, only on a berth with a lamp).
  const lit = lampId
    ? {
        wood: lampWarmed(f.wood, 'berth-wood'),
        sheet: lampWarmed(f.sheet, 'sheet'),
        pillow: lampWarmed(f.pillow, 'pillow'),
        mustard: lampWarmed(f.mustard, 'blanket-mustard'),
      }
    : null;
  const alcoveWood = lit?.wood ?? f.wood;
  const lowerFinish: ResidentialFinish = lit ? { ...f, sheet: lit.sheet, pillow: lit.pillow, mustard: lit.mustard } : f;
  // The lower lip sits just under the mattress so the bedding shows and spills over it.
  const lipTop = 0.54;
  if (lower === 'priya' && lit) {
    lowerFinish.duvet = f.duvet.clone();
    lit.pillow.color.setHex(0xbdd3ce);
    for (const mat of [lit.sheet, lit.pillow, lowerFinish.duvet]) courtDaylight(mat);
  }

  // Carcass: end panels, plinth, decks, top cap and the wood-lined backs of both alcoves.
  for (const s of [-1, 1]) {
    pb.add(slab(0.05, H, D - 0.02), f.cream, at(s * (L / 2 - 0.025), H / 2, -D / 2 - 0.01));
  }
  pb.add(slab(L - 0.1, 0.38, D - 0.05), f.creamWorn, at(0, 0.19, -D / 2 + 0.005));
  pb.add(slab(L - 0.1, 0.04, D - 0.08), m.steelDark, at(0, 0.4, -D / 2));
  pb.add(slab(L - 0.1, 0.08, D - 0.08), f.cream, at(0, soffit + 0.08, -D / 2));
  pb.add(slab(L - 0.12, 0.012, D - 0.1), alcoveWood, at(0, soffit + 0.034, -D / 2));
  pb.add(slab(L, 0.1, D), f.cream, at(0, H - 0.05, -D / 2));
  pb.add(slab(L - 0.1, soffit - 0.52, 0.02), alcoveWood, at(0, (soffit + 0.6) / 2, -0.01));
  pb.add(slab(L - 0.1, 0.6, 0.02), f.wood, at(0, upperSill + 0.3, -0.01));
  // Wood reveal strips on the inside of the end panels, so the alcoves read as panelled boxes; battens on the backs.
  for (const s of [-1, 1]) {
    pb.add(slab(0.01, soffit - 0.54, D - 0.12), alcoveWood, at(s * (L / 2 - 0.055), (soffit + 0.6) / 2, -D / 2 - 0.02));
    pb.add(slab(0.01, 0.58, D - 0.12), f.wood, at(s * (L / 2 - 0.055), upperSill + 0.3, -D / 2 - 0.02));
  }
  for (const s of [-1, 1]) pb.add(slab(0.008, soffit - 0.54, 0.006), f.walnut, at(s * L * 0.17, (soffit + 0.6) / 2, -0.022));
  pb.add(slab(L - 0.12, 0.03, 0.012), f.walnut, at(0, soffit + 0.015, -0.025));

  // Recessed equipment panel on the exposed end of a stack. Facing the
  // entrance, its little vent and taped reminders interrupt the plain end cap.
  const end = numParam(p, 'endPanel', 0);
  if (end !== 0) {
    const panel = at(Math.sign(end) * (L / 2 + 0.01), 0, -D * 0.51, 0, -Math.sign(end) * PI / 2);
    const here = (x: number, y: number, z: number) => panel.clone().multiply(at(x, y, z));
    pb.add(rounded(0.7, 1.93, 0.02, 0.01), f.petrol, here(0, 1.36, 0));
    pb.add(rounded(0.645, 1.866, 0.016, 0.007), f.cream, here(0, 1.36, -0.015));
    for (let i = 0; i < 6; i++) {
      pb.add(slab(0.42, 0.017, 0.008), f.slate, here(0, 1.99 + i * 0.038, -0.027));
      pb.add(rounded(0.44, 0.017, 0.03, 0.007), f.creamWorn, here(0, 2.0 + i * 0.038, -0.035));
    }
    pb.add(slab(0.535, 0.45, 0.026), f.woodDark, here(0, 1.524, -0.036));
    const board = new PieceBuilder();
    pinnedPaper(board, f, 0.116, 1.52, -0.054, 0.206, 0.311, -0.046, 'list');
    snapshot(board, f, -0.121, 1.58, -0.054, 0.196, 0.146, 0.08, 1);
    pinnedPaper(board, f, -0.117, 1.415, -0.054, 0.141, 0.106, -0.1, 'note');
    for (const mesh of [...board.object.children]) {
      mesh.applyMatrix4(panel);
      pb.object.add(mesh);
    }
  }

  // Front fascia: kick, lower lip, the mid band, the valance and the end posts, with rounded alcove corners.
  pb.add(slab(L - 0.1, 0.08, 0.02), m.black, at(0, 0.04, F + 0.05));
  pb.add(rounded(L, lipTop - 0.4, 0.065, 0.02, 2), f.cream, at(0, (lipTop + 0.4) / 2, F + 0.0325));
  pb.add(rounded(L, 0.34, 0.07, 0.025, 2), f.cream, at(0, soffit + 0.17, F + 0.035));
  pb.add(rounded(L, 0.29, 0.07, 0.025, 2), f.cream, at(0, H - 0.145, F + 0.035));
  for (const s of [-1, 1]) pb.add(rounded(0.09, H, 0.08, 0.025, 2), f.cream, at(s * (L / 2 - 0.045), H / 2, F + 0.04));
  roundOpening(pb, f.cream, -L / 2 + 0.09, L / 2 - 0.09, lipTop, soffit, F + 0.035, 0.08, 0.07);
  roundOpening(pb, f.cream, -L / 2 + 0.09, L / 2 - 0.09, upperSill, H - 0.29, F + 0.035, 0.1, 0.07);
  // A raised bead round each alcove mouth, as the painting's pressed fascia has.
  for (const [y0, y1] of [[lipTop, soffit], [upperSill, H - 0.29]] as const) {
    pb.add(rounded(L - 0.2, 0.014, 0.012, 0.005, 1), f.creamWorn, at(0, y1 + 0.012, F - 0.004));
    pb.add(rounded(L - 0.2, 0.014, 0.012, 0.005, 1), f.creamWorn, at(0, y0 - 0.012, F - 0.004));
    for (const s of [-1, 1]) pb.add(rounded(0.014, y1 - y0 - 0.16, 0.012, 0.005, 1), f.creamWorn, at(s * (xi + 0.012), (y0 + y1) / 2, F - 0.004));
  }
  for (const y of [0.43, 0.5, soffit + 0.03, upperSill - 0.03, H - 0.26, H - 0.04]) rivets(pb, m.steelBrushed, -L / 2 + 0.14, L / 2 - 0.14, y, F - 0.001);
  for (const s of [-1, 1]) for (let y = 0.25; y < H - 0.1; y += 0.24) rivets(pb, m.steelBrushed, s * (L / 2 - 0.045), s * (L / 2 - 0.045) + 0.001, y, F - 0.001, 1);

  // Recessed vents and separate brass grips on the pressed bands. Keep
  // the fabric, the lamp switch and both occupied-berth openings clear.
  for (const y of [soffit + 0.169, H - 0.151]) {
    const vent = -head * 0.572;
    pb.add(rounded(0.61, 0.146, 0.015, 0.006, 1), f.petrol, at(vent, y, F - 0.009));
    for (let j = -2; j <= 2; j++) {
      pb.add(slab(0.566, 0.012, 0.022), f.creamWorn, at(vent, y + j * 0.026, F - 0.024, 0.45));
    }
    for (const s of [-1, 1]) pb.add(slab(0.027, 0.066, 0.058), f.brass, at(s * 0.128, y, F - 0.029));
    pb.add(cylinderBetween(V(-0.14, y, F - 0.053), V(0.14, y, F - 0.053), 0.012, 10), m.steelBrushed);
  }
  // A few strapped sea bags stored in the shallow gap above the top bunk.
  if (upper === 'rumpled' || upper === 'stripped') {
    const cx = head * 0.425;
    pb.add(rounded(0.862, 0.237, 0.426, 0.102, 2), upper === 'stripped' ? f.navyWool : f.quilt, at(cx, H + 0.118, -0.652));
    for (const s of [-1, 1]) {
      const x = cx + s * 0.226;
      pb.add(rounded(0.045, 0.244, 0.437, 0.014, 1), f.leather, at(x, H + 0.122, -0.652));
      pb.add(slab(0.056, 0.051, 0.013), f.brass, at(x, H + 0.115, -0.875));
    }
    pb.add(slab(0.11, 0.062, 0.006), f.paper, at(cx + 0.093, H + 0.097, -0.871, 0, 0, 0.08));
  }

  // Plinth drawers: the head-end one may be a fixture with supplies in it.
  const dW = L / 2 - 0.16;
  for (const s of [-1, 1]) {
    const isHead = s === head;
    const id = isHead ? strParam(p, 'drawer', '') : '';
    pb.add(slab(dW - 0.01, 0.24, 0.004), m.black, at(s * (L / 4 - 0.01), 0.21, F + 0.027));
    drawer(pb, {
      x: s * (L / 4 - 0.01),
      y: 0.21,
      z: F + 0.008,
      w: dW,
      h: 0.26,
      depth: D - 0.2,
      travel: 0.48,
      front: f.creamWorn,
      inside: f.lockerInside,
      handle: m.steelBrushed,
      ...(id ? { fixture: id, fill: fillSupplies(m, f) } : {}),
    });
  }

  bunk(pb, lowerFinish, rng.fork('lower'), L - 0.14, F + 0.075, -0.03, 0.42, lower, head, 0.075);
  bunk(pb, f, rng.fork('upper'), L - 0.14, F + 0.075, -0.03, soffit + 0.12, upper, head);

  // The head end of the lower alcove: a wood shelf, a glass and a watch, and over it the photographs and papers of
  // someone who lives here, pinned to the panel round the lamp.
  if (boolParam(p, 'shelf', lower === 'jay' || lower === 'priya')) {
    const sx = head * (L / 2 - 0.42);
    pb.add(slab(0.62, 0.02, 0.11), alcoveWood, at(sx, 0.86, -0.075));
    pb.add(slab(0.62, 0.035, 0.012), alcoveWood, at(sx, 0.88, -0.13));
    if (lower === 'jay') {
      snapshot(pb, f, -0.78, 1.102, -0.027, 0.16, 0.16, 0.05, 0);
      snapshot(pb, f, -0.575, 1.136, -0.027, 0.18, 0.12, -0.07, 1);
      snapshot(pb, f, -0.632, 0.99, -0.027, 0.096, 0.118, 0.1, 2);
      pinnedPaper(pb, f, -0.046, 1.085, -0.027, 0.105, 0.125, 0.055, 'drawing');
      pb.add(lathe([[0, 0], [0.032, 0], [0.036, 0.11], [0.033, 0.11], [0.029, 0.004], [0, 0.004]], 16), m.glass, at(head * (L / 2 - 0.17), 0.87, -0.075));
      pb.add(new THREE.CylinderGeometry(0.03, 0.028, 0.06, 16), new THREE.MeshStandardMaterial({ name: 'ud-water', color: 0x9fb6bd, roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false }), at(head * (L / 2 - 0.17), 0.905, -0.075));
      pb.add(new THREE.TorusGeometry(0.019, 0.004, 6, 16).rotateX(PI / 2), m.steelBrushed, at(head * (L / 2 - 0.34), 0.875, -0.08));
      pb.add(new THREE.CylinderGeometry(0.016, 0.016, 0.006, 16), f.photoBorder, at(head * (L / 2 - 0.34), 0.878, -0.08));
      pb.add(slab(0.11, 0.004, 0.018), f.plastic, at(head * (L / 2 - 0.29), 0.872, -0.08, 0, 0.3, 0));
    }
  }
  if (boolParam(p, 'nameplate', false)) {
    const x = head * (L / 2 - 0.36);
    namePlate(pb, f, 'PRIYA ANAND', 0.36, 0.09, at(x, soffit + 0.17, F - 0.012));
  }

  // Slippers and boots sit against the plinth, outside the walking lane.
  if (lower === 'jay') slippers(pb, f, rng.fork('slippers'), -head * 0.22, F - 0.23, PI / 2 + head * 0.25);
  if (boolParam(p, 'boots', false)) workBoots(pb, f, head * (L / 2 - 0.38), F - 0.17, PI / 2 - head * 0.2);

  // Curtains on hidden rails behind the fascia.
  const lowerId = strParam(p, 'lowerCurtain', '');
  const upperId = strParam(p, 'upperCurtain', '');
  const torn = boolParam(p, 'torn', false);
  curtain(pb, rng.fork('lc'), {
    x0: -xi,
    x1: xi,
    top: soffit - 0.015,
    bottom: torn ? 0.47 : 0.54,
    z: F + 0.08,
    gatherAt: gather,
    material: f.curtain,
    initial: numParam(p, 'lowerOpen', lower === 'jay' ? 1 : 0),
    rail: m.steelBrushed,
    ...(lowerId ? { fixture: { id: lowerId, kind: 'curtain' as const } } : {}),
  });
  if (upper !== 'empty' || upperId) {
    curtain(pb, rng.fork('uc'), {
      x0: -xi,
      x1: xi,
      top: H - 0.3,
      bottom: upperSill + 0.02,
      z: F + 0.08,
      gatherAt: gather,
      material: f.curtain,
      initial: numParam(p, 'upperOpen', 0),
      rail: m.steelBrushed,
      ...(upperId ? { fixture: { id: upperId, kind: 'curtain' as const } } : {}),
    });
  }

  if (lit) {
    // Retain the actual switchable materials. The room merge otherwise clones
    // opaque surfaces and freezes the starting lamp state into the wood.
    const wood: THREE.BufferGeometry[] = [];
    for (const child of [...pb.object.children]) {
      if (!(child instanceof THREE.Mesh)) continue;
      if (child.material === lit.wood) {
        child.updateMatrix();
        const geo = child.geometry as THREE.BufferGeometry;
        wood.push((geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(child.matrix));
        geo.dispose();
        child.removeFromParent();
      } else if ([lit.sheet, lit.pillow, lit.mustard, lowerFinish.duvet].includes(child.material)) {
        child.userData.dynamic = true;
      }
    }
    const panels = mergeGeometries(wood, false);
    for (const g of wood) g.dispose();
    if (panels) pb.dynamic(new THREE.Mesh(panels, lit.wood));
  }
  if (lampId) {
    readingLamp(pb, m, f, {
      x: head * (L / 2 - 0.73),
      y: 1.03,
      z: -0.02,
      on: lampOn,
      reach: 0.22,
      ...(lit ? { warms: [[lit.wood, 0.29], [lit.sheet, 0.045], [lit.pillow, 0.05], [lit.mustard, 0.22]] as const } : {}),
      ...(lampId !== 'static' ? { fixture: lampId } : {}),
    });
  }

  // Colliders: plinth and lower lip, the upper tier, the ends. The lower alcove stays open for a body lying in it.
  pb.solid(-L / 2, 0, F, L / 2, 0.59, 0, 'metal', undefined, true, 'wood');
  pb.solid(-L / 2, soffit, F, L / 2, H, 0, 'metal', undefined, true, 'wood');
  for (const s of [-1, 1]) pb.solid(s < 0 ? -L / 2 : L / 2 - 0.09, 0, F, s < 0 ? -L / 2 + 0.09 : L / 2, H, 0, 'metal');
  return pb.build();
}

// ------------------------------------------------------------------ lockers

/** A printed watch slip clipped over the workbench or magneted to a locker. */
function watchSlip(pb: PieceBuilder, f: ResidentialFinish, frame: THREE.Matrix4, roster: boolean): void {
  const place = (x: number, y: number, z: number) => frame.clone().multiply(at(x, y, z));
  const w = roster ? 0.41 : 0.335;
  pb.add(slab(w * 0.69, 0.17, 0.052), f.rubber, place(0, 0, 0.033));
  const h = w * 0.8;
  pb.add(rounded(w + 0.03, h + 0.04, 0.016, 0.006), f.leather, frame);
  pb.add(slab(w, h, 0.006), f.paper, place(0, 0, -0.011));
  pb.add(rounded(w * 0.36, 0.034, 0.02, 0.005), f.brass, place(0, h / 2, -0.019));
  if (typeof document === 'undefined') return;
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#f6ebcd';
  ctx.fillRect(0, 0, 640, 512);
  ctx.fillStyle = '#20423e';
  ctx.fillRect(20, 45, 600, 82);
  ctx.fillStyle = '#f8f4da';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(roster ? '02  /  WATCH ROSTER' : '02  /  STORES', 37, 102);
  ctx.font = 'bold 38px monospace';
  const lines = roster
    ? ['SECURITY    HEINS', 'MAINT.      COLE', 'Laundry key issued', 'COLE   /   BUNK B']
    : ['Need a spare?', 'Cole left the key', 'in the yellow locker', 'BUNK ROOM B'];
  for (const [i, line] of lines.entries()) {
    const y = 198 + 87 * i;
    ctx.fillStyle = i === 3 ? '#992f1d' : '#262e2b';
    if (i === 3) ctx.font = 'bold 55px monospace';
    ctx.fillText(line, 35, y, 560);
    ctx.fillRect(35, y + 13, 565, 2);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const paper = new THREE.MeshStandardMaterial({ map, roughness: 0.84 });
  pb.add(new THREE.PlaneGeometry(w, h).rotateY(PI), paper, place(0, 0, -0.018));
}

/** Fixed lock on the hall jamb. Its brass escutcheon matches the key ring in Bunk B. */
function laundryKeyway(_p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  pb.add(rounded(0.49, 0.79, 0.105, 0.035), m.steelDark, at(0, 0.073, 0.019));
  pb.add(rounded(0.44, 0.73, 0.024, 0.009), f.creamWorn, at(0, 0.073, -0.04));
  namePlate(pb, f, 'LAUNDRY', 0.413, 0.124, at(0, 0.325, -0.063));
  namePlate(pb, f, 'MAINT. KEY', 0.413, 0.108, at(0, 0.185, -0.063));
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    pb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 6).rotateX(PI / 2), m.steelBrushed, at(0.187 * s, 0.075 + 0.332 * t, -0.058));
  }
  pb.add(new THREE.CylinderGeometry(0.109, 0.109, 0.041, 24).rotateX(PI / 2), f.brass, at(0, -0.024, -0.073));
  pb.add(new THREE.TorusGeometry(0.082, 0.006, 6, 24), m.steelBrushed, at(0, -0.024, -0.095));
  pb.add(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 16).rotateX(PI / 2), m.black, at(0, -0.005, -0.095));
  pb.add(slab(0.024, 0.052, 0.01), m.black, at(0, -0.044, -0.096));
  pb.add(slab(0.24, 0.04, 0.013), f.plastic, at(0, -0.19, -0.06));
  pb.add(slab(0.21, 0.018, 0.014), f.amberGlow, at(0, -0.19, -0.07));
  return pb.build();
}

type Part = { g: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4 };

/** One locker door's parts, hinge at the origin, extending +x, its back on z = 0 facing -Z. */
function lockerDoor(f: ResidentialFinish, m: Materials, paint: THREE.Material, dw: number, H: number, base: number): Part[] {
  const parts: Part[] = [];
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, mx: THREE.Matrix4): void => {
    parts.push({ g, mat, m: mx });
  };
  add(rounded(dw, H - 0.04, 0.02, 0.008), paint, at(dw / 2, base + H / 2, -0.012));
  // A pressed panel border.
  add(slab(dw - 0.06, 0.006, 0.004), paint, at(dw / 2, base + 0.05, -0.024));
  add(slab(dw - 0.06, 0.006, 0.004), paint, at(dw / 2, base + H - 0.08, -0.024));
  for (const yTop of [base + H - 0.14, base + 0.36]) {
    for (let i = 0; i < 6; i++) {
      add(slab(dw * 0.52, 0.011, 0.004), m.black, at(dw / 2, yTop - i * 0.027, -0.0225));
      add(slab(dw * 0.52, 0.004, 0.014), paint, at(dw / 2, yTop - i * 0.027 + 0.008, -0.026, -0.7, 0, 0));
    }
  }
  add(slab(0.045, 0.22, 0.004), m.steelBrushed, at(dw - 0.05, base + 1.05, -0.0245));
  add(rounded(0.026, 0.13, 0.03, 0.008), m.steelBrushed, at(dw - 0.05, base + 1.03, -0.04));
  add(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), m.black, at(dw - 0.05, base + 1.13, -0.03, PI / 2));
  add(slab(0.1, 0.055, 0.004), m.steelBrushed, at(dw / 2, base + H - 0.3, -0.0245));
  add(slab(0.085, 0.04, 0.002), f.paper, at(dw / 2, base + H - 0.3, -0.027));
  for (const y of [base + 0.2, base + H - 0.25]) add(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), m.steelBrushed, at(0.004, y, -0.012));
  return parts;
}

/** What hangs inside an open locker: coveralls, a duffel on the shelf, boots, a towel. */
function lockerContents(f: ResidentialFinish, m: Materials, w: number, D: number, base: number, H: number, rng: Rng): Part[] {
  const parts: Part[] = [];
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, mx: THREE.Matrix4): void => {
    parts.push({ g, mat, m: mx });
  };
  const cz = -D / 2;
  add(slab(w - 0.03, 0.012, D - 0.05), f.lockerInside, at(0, base + H - 0.36, cz));
  add(cylinderBetween(V(-w / 2 + 0.02, base + H - 0.42, cz), V(w / 2 - 0.02, base + H - 0.42, cz), 0.007, 8), m.steelBrushed, new THREE.Matrix4());
  add(rounded(w * 0.78, 0.95, 0.1, 0.04, 3), f.coverall, at(rng.range(-0.02, 0.02), base + H - 0.92, cz + 0.02, 0, 0.12, 0));
  add(rounded(w * 0.6, 0.42, 0.06, 0.03, 2), f.mustard, at(0.04, base + H - 0.72, cz - 0.07, 0, -0.2, 0.05));
  add(rounded(w * 0.7, 0.16, 0.22, 0.06, 3), f.lockerOlive, at(0, base + H - 0.27, cz, 0, 0.2, 0));
  for (const s of [-1, 1]) add(rounded(0.1, 0.16, 0.26, 0.04, 2), f.rubber, at(s * 0.06, base + 0.08, cz, 0, s * 0.08, 0));
  return parts;
}

// Keep each pickup separate from its fixed shelf and the moving door.
function stockedLocker(
  pb: PieceBuilder, live: THREE.Group, m: Materials, f: ResidentialFinish,
  fixtureId: string, access: string, centre: number, depth: number, width: number,
): void {
  const key = access === 'key';
  const item = new THREE.Group();
  item.name = key ? 'ud_maintenance_key' : 'supplies:' + fixtureId;
  item.position.set(centre, 1.18, -depth + 0.105);
  live.add(item);
  const put = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, tilt = 0) => {
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.z = tilt;
    item.add(mesh);
  };
  pb.add(slab(width - 0.024, 0.014, depth - 0.045), m.steelBrushed, at(centre, 1.061, -depth / 2));
  pb.add(rounded(width - 0.055, 0.36, 0.014, 0.006), f.petrol, at(centre, 1.265, -depth + 0.22));
  if (key) {
    // A brass bow with stepped teeth and a worn enamel float, hung from a bent pin.
    pb.add(cylinderBetween(V(centre, 1.36, -depth + 0.22), V(centre, 1.38, -depth + 0.071), 0.009), m.steelBrushed);
    put(new THREE.TorusGeometry(0.054, 0.009, 7, 24), f.brass, 0, 0.142, 0);
    put(rounded(0.059, 0.131, 0.024, 0.011), f.sockYellow, -0.064, 0.046, 0.012, -0.47);
    put(new THREE.TorusGeometry(0.029, 0.009, 6, 20), m.steelBrushed, 0.015, 0.068, -0.008);
    put(slab(0.021, 0.136, 0.013), f.brass, 0.027, -0.022, -0.008, 0.14);
    for (const [i, width] of [0.038, 0.024, 0.035].entries()) {
      put(slab(width, 0.011, 0.013), f.brass, 0.035 + width / 2, -0.08 + i * 0.018, -0.008, 0.14);
    }
    return;
  }
  put(rounded(0.28, 0.153, 0.184, 0.012), f.lockerOlive, 0, -0.036, 0);
  put(rounded(0.29, 0.032, 0.19, 0.008), m.steelBrushed, 0, 0.056, 0);
  put(slab(0.17, 0.049, 0.005), f.paper, 0, -0.026, -0.094);
  for (const offset of [-0.045, 0, 0.045]) {
    put(new THREE.CylinderGeometry(0.011, 0.011, 0.064, 8), f.brass, offset, 0.104, -0.026);
  }
}

/**
 * `ud_locker_bank`: `count` steel crew lockers `width` wide, back on z = 0, facing -Z. `color` olive | grey.
 * `fixture` names door `fixtureIndex` (0 = the -x end) as a locker fixture, starting at `open`; `ajar` leaves another
 * door standing a little open (static). Open doors show the locker's contents.
 */
function lockerBank(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const n = Math.max(1, Math.round(numParam(p, 'count', 3)));
  const w = numParam(p, 'width', 0.42);
  const D = numParam(p, 'depth', 0.5);
  const H = 1.86;
  const base = 0.1;
  const W = n * w + 0.024;
  const paint = strParam(p, 'color', 'olive') === 'grey' ? f.lockerGrey : f.lockerOlive;
  const fixtureId = strParam(p, 'fixture', '');
  const access = strParam(p, 'access', '');
  if (boolParam(p, 'clue', false)) watchSlip(pb, f, at(-w, 1.33, -D - 0.077, 0, 0, -0.033), false);
  const fi = Math.round(numParam(p, 'fixtureIndex', 0));
  const ajar = Math.round(numParam(p, 'ajar', -1));

  for (const s of [-1, 1]) pb.add(slab(0.012, H + base + 0.02, D), paint, at(s * (W / 2 - 0.006), (H + base + 0.02) / 2, -D / 2));
  pb.add(rounded(W + 0.01, 0.03, D + 0.01, 0.008), paint, at(0, H + base + 0.035, -D / 2));
  pb.add(slab(W - 0.024, H + base, 0.01), f.lockerInside, at(0, (H + base) / 2, -0.008));
  pb.add(slab(W - 0.02, base, 0.02), m.black, at(0, base / 2, -D + 0.04));
  pb.add(slab(W - 0.024, 0.012, D - 0.02), f.lockerInside, at(0, base + 0.006, -D / 2));
  for (let i = 1; i < n; i++) pb.add(slab(0.01, H, D - 0.02), paint, at(-W / 2 + 0.012 + i * w, base + H / 2, -D / 2));
  // A dent and scuffs low on the bank, and a number stencil on each door's frame.
  pb.add(slab(W - 0.03, 0.012, 0.006), paint, at(0, base + H + 0.005, -D - 0.002));

  for (let i = 0; i < n; i++) {
    const x0 = -W / 2 + 0.012 + i * w + 0.004;
    const dw = w - 0.012;
    const isFixture = fixtureId !== '' && i === fi;
    const parts = lockerDoor(f, m, isFixture && access === 'key' ? f.sockYellow : paint, dw, H, base);
    const isAjar = i === ajar;
    const hinge = at(x0, 0, -D);
    if ((isFixture && !access) || isAjar) {
      const inside = lockerContents(f, m, w - 0.02, D, base, H, rng.fork(`in${i}`));
      for (const part of inside) pb.add(part.g, part.mat, at(x0 + dw / 2, 0, 0).multiply(part.m));
    }
    if (!isFixture) {
      const swing = isAjar ? 0.42 : 0;
      const place = hinge.clone().multiply(at(0, 0, 0, 0, swing, 0));
      for (const part of parts) pb.add(part.g, part.mat, place.clone().multiply(part.m));
      continue;
    }
    const live = liveGroup(pb, `locker:${fixtureId}`);
    if (access) {
      const centre = x0 + dw / 2;
      const text = access === 'key' ? 'COLE' : access === 'security' ? 'FULL ACCESS' : 'MAINT. KEY';
      pb.add(rounded(Math.min(W, 0.67), 0.109, 0.052, 0.011), m.steelDark, at(centre, 2.052, -D * 0.5 + 0.031));
      namePlate(pb, f, text, Math.min(W, 0.68), 0.144, at(centre, 2.092, -D * 0.5));
      parts.push({ g: slab(dw - 0.055, 0.039, 0.012), mat: access === 'security' ? f.redCross : f.amberGlow, m: at(dw / 2, 1.46, -0.031) });
      stockedLocker(pb, live, m, f, fixtureId, access, centre, D, w);
    }
    const pivot = new THREE.Group();
    pivot.position.set(x0, 0, -D);
    live.add(pivot);
    // One mesh per material for the moving door, not one per louvre.
    const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const part of parts) {
      const g = (part.g.index ? part.g.toNonIndexed() : part.g.clone()).applyMatrix4(part.m);
      part.g.dispose();
      const list = byMat.get(part.mat) ?? [];
      list.push(g);
      byMat.set(part.mat, list);
    }
    for (const [mat, list] of byMat) {
      const merged = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (merged) pivot.add(new THREE.Mesh(merged, mat));
    }
    const node = marker(live, x0 + dw - 0.05, base + 1.03, -D - 0.04);
    registerFixture(pb, fixtureId, 'locker', node, numParam(p, 'open', 0), (v) => {
      pivot.rotation.y = v * 1.85;
    }, 2);
  }
  pb.solid(-W / 2, 0, -D, W / 2, H + base + 0.05, 0, 'metal');
  return pb.build();
}

// ------------------------------------------------------------------ bench

/** `ud_bench`: a slatted wood bench on square steel legs, `length` along x, centred on the origin. */
function bench(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const L = numParam(p, 'length', 1.6);
  const d = 0.38;
  for (let i = 0; i < 4; i++) pb.add(rounded(L, 0.032, 0.078, 0.01), f.woodDark, at(0, 0.445, -d / 2 + 0.05 + i * 0.093));
  for (const s of [-1, 1]) {
    const x = s * (L / 2 - 0.12);
    pb.add(slab(0.04, 0.03, d - 0.02), m.steelDark, at(x, 0.415, 0));
    for (const zs of [-1, 1]) pb.add(slab(0.035, 0.42, 0.035), m.steelDark, at(x, 0.21, zs * (d / 2 - 0.04)));
    pb.add(slab(0.03, 0.03, d - 0.08), m.steelDark, at(x, 0.1, 0));
    for (const zs of [-1, 1]) pb.add(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 10), f.rubber, at(x, 0.006, zs * (d / 2 - 0.04)));
  }
  pb.add(slab(L - 0.26, 0.03, 0.03), m.steelDark, at(0, 0.1, 0));
  pb.solid(-L / 2, 0, -d / 2, L / 2, 0.47, d / 2, 'metal');
  if (boolParam(p, 'towel', false)) {
    pb.add(drapedBlanket(0.33, 0.31, 0.29, rng, 0.045), f.sheet, at(0.18, 0.458, 0.148));
    workBoots(pb, f, -0.256, -0.179, PI / 2);
  } else if (boolParam(p, 'linen', false)) {
    for (const [i, cloth] of [f.greyWool, f.sheet, f.duvet].entries()) {
      const y = 0.493 + i * 0.062;
      pb.add(rounded(0.395, 0.064, 0.324, 0.026), cloth, at(-0.25, y, 0, 0, i * 0.04));
      pb.add(rounded(0.375, 0.026, 0.312, 0.011, 1), cloth, at(-0.247, y - 0.014, -0.016, 0, i * 0.04));
    }
  }
  const seats = Math.max(1, Math.floor(L / 0.6));
  for (let i = 0; i < seats; i++) pb.spot('sit_stool', -L / 2 + (L / seats) * (i + 0.5), 0, -0.35, 0, 0.46);
  return pb.build();
}

// ------------------------------------------------------------------ Katie's cabin

/** Katie's working drawing. A navy print with its own scale grid, sections and
 * registration marks, mounted in a shallow frame behind the model bench. */
function halcyonPlan(f: ResidentialFinish): THREE.Material {
  if (typeof document === 'undefined') return f.pics.sea;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext('2d');
  if (!ctx) return f.pics.sea;
  ctx.fillStyle = '#234c59';
  ctx.fillRect(0, 0, 1024, 576);
  ctx.strokeStyle = '#52747a';
  ctx.lineWidth = 1;
  for (let x = 32; x < 992; x += 32) ctx.strokeRect(x, 32, 32, 512);
  for (let y = 32; y < 544; y += 32) ctx.strokeRect(32, y, 960, 32);
  ctx.strokeStyle = ctx.fillStyle = '#f5ebcc';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 976, 528);
  ctx.font = 'bold 36px Georgia';
  ctx.fillText('HALCYON', 56, 85);
  ctx.font = '18px monospace';
  ctx.fillText('MODEL STUDY   /   K. HEINS', 658, 83);
  ctx.fillText('SIDE ELEVATION', 58, 347);
  ctx.fillText('HULL SECTIONS', 58, 404);
  const ring = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, PI * 2);
    ctx.stroke();
  };
  ctx.beginPath();
  ctx.moveTo(196, 167);
  ctx.lineTo(420, 167);
  ctx.lineTo(444, 120);
  ctx.lineTo(532, 120);
  ctx.lineTo(548, 167);
  ctx.lineTo(675, 167);
  ctx.bezierCurveTo(791, 167, 784, 206, 907, 218);
  ctx.lineTo(907, 248);
  ctx.bezierCurveTo(784, 260, 791, 299, 675, 299);
  ctx.lineTo(196, 299);
  ctx.bezierCurveTo(35, 299, 35, 167, 196, 167);
  ctx.stroke();
  ctx.strokeRect(465, 90, 6, 30);
  ctx.strokeRect(490, 102, 6, 18);
  ctx.strokeRect(907, 187, 11, 92);
  for (let i = 0; i < 10; i++) ring(204 + 47 * i, 207, 10);
  ctx.strokeRect(105, 237, 774, 8);
  for (let i = 0; i < 6; i++) {
    const x = 296 + 120 * i;
    const r = 50 - Math.abs(i - 2) ** 2 * 2.6;
    ring(x, 440, r);
    ring(x, 440, r - 6);
    ctx.fillRect(x - r, 439, r * 2, 2);
    ctx.fillRect(x - 1, 440 - r, 2, r * 2);
    ctx.fillText('0' + (i + 1), x - 11, 524);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.88 });
}

function modelShelf(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  pb.add(rounded(1.46, 0.878, 0.057, 0.015), f.woodDark, at(0, 1.845, -0.032));
  pb.add(slab(1.399, 0.817, 0.014), f.paper, at(0, 1.845, -0.065));
  pb.add(new THREE.PlaneGeometry(1.292, 0.727).rotateY(PI), halcyonPlan(f), at(0, 1.845, -0.077));
  // The reflector projects beyond the frame and throws warm light back onto the print.
  for (const x of [-0.28, 0.28]) {
    pb.add(cylinderBetween(V(x, 2.295, 0), V(x, 2.357, -0.274), 0.011, 8), f.brass);
    pb.add(slab(0.034, 0.18, 0.146), f.brass, at(x, 1.005, -0.08));
  }
  pb.add(rounded(0.89, 0.074, 0.105, 0.03), f.brass, at(0, 2.35, -0.286));
  pb.add(slab(0.813, 0.017, 0.063), f.amberGlow, at(0, 2.309, -0.286));
  pb.light([0, 2.27, -0.43], 'wall', 0, undefined, {
    embedded: true, aim: [0, -0.97, 0.23], cone: 78, fill: true, optics: { decay: 1.1, penumbra: 0.88 },
  });
  pb.add(rounded(1.55, 0.047, 0.22, 0.01), f.wood, at(0, 1.116, -0.113));
  pb.solid(-0.775, 1.09, -0.22, 0.775, 1.14, 0);
  const books = [f.pics.sea, f.ration, f.redCross, f.paper, f.leather, f.petrol];
  for (let i = 0; i < books.length; i++) {
    const x = -0.642 + i * 0.041;
    const h = rng.range(0.164, 0.236);
    pb.add(slab(0.038, h, 0.148), books[i]!, at(x, 1.14 + h / 2, -0.102));
    for (const y of [1.173, 1.188]) pb.add(slab(0.036, 0.005, 0.004), f.brass, at(x, y, -0.178));
  }
  for (const [x, tone] of [[-0.237, 1], [-0.032, 0]] as const) {
    pb.add(slab(0.177, 0.19, 0.023), f.walnut, at(x, 1.235, -0.138));
    snapshot(pb, f, x, 1.235, -0.152, 0.154, 0.166, 0, tone);
  }
  pb.add(lathe([[0, 0], [0.061, 0], [0.086, 0.121], [0.09, 0.146], [0, 0.146]], 18), f.pics.red, at(0.48, 1.14, -0.119));
  for (let i = 0; i < 16; i++) {
    const a = i * PI / 8;
    const len = rng.range(0.126, 0.246);
    const tilt = rng.range(0.15, 1.1);
    const stem = at(0.48, 1.277, -0.119, tilt, a, 0);
    pb.add(new THREE.SphereGeometry(1, 7, 6).scale(0.024, len * 0.54, 0.008), i % 2 ? f.petrol : f.lockerOlive,
      stem.multiply(at(0, len / 2, 0)));
  }
  return pb.build();
}

function singleBed(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  pb.add(slab(1.98, 0.09, 0.8), f.plastic, at(0, 0.045, -0.43));
  pb.add(rounded(2, 0.31, 0.86, 0.025), f.cream, at(0, 0.225, -0.43));
  for (const x of [-0.49, 0.49]) {
    drawer(pb, { x, y: 0.219, z: -0.88, w: 0.921, h: 0.228, depth: 0.55, travel: 0, front: f.creamWorn, inside: f.lockerInside, handle: m.steelBrushed });
  }
  pb.add(rounded(1.99, 0.18, 0.86, 0.06, 3), f.pillow, at(0, 0.46, -0.43));
  // Wrap the foot and long side in the same tensioned cloth, with compressed corners.
  const cover = new THREE.BoxGeometry(1.52, 0.23, 0.872, 36, 9, 22);
  const pos = cover.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = pos.getY(i);
    const edge = Math.max(Math.abs(x) - 0.69, Math.abs(z) - 0.366, 0) / 0.07;
    const crease = Math.sin(x * 24 + z * 6 + y * 16) * 0.003 + Math.sin(x * 10 - z * 11) * 0.004;
    const tuck = Math.max(0, 0.06 - y) * 0.092;
    pos.setXYZ(i, x * (1 - tuck), y - 0.037 * edge ** 2 + crease, z * (1 - tuck + crease));
  }
  cover.computeVertexNormals();
  pb.add(cover, f.quilt, at(0.236, 0.474, -0.44));
  pb.add(rounded(0.285, 0.063, 0.9, 0.026, 3), f.sheet, at(-0.407, 0.574, -0.45));
  pb.add(rounded(0.28, 0.208, 0.018, 0.008), f.sheet, at(-0.407, 0.48, -0.89));
  pb.add(pillowGeometry(0.48, 0.2, 0.746, rng, 0.04), f.pillow, at(-0.757, 0.65, -0.45, 0, -0.009, -0.09));
  pb.add(rounded(0.046, 0.83, 0.91, 0.022), f.walnut, at(-1.018, 0.415, -0.455));
  // Completed half-hull models mounted flat above the bed. Only the
  // unfinished Halcyon at the workbench can be taken down for inspection.
  for (const [index, hull] of [f.redCross, f.pics.sea, f.petrol].entries()) {
    const x = (index - 1) * 0.568;
    const y = 1.675;
    pb.add(rounded(0.536, 0.403, 0.047, 0.019, 1), f.walnut, at(x, y, -0.024));
    pb.add(slab(0.491, 0.358, 0.011), f.cream, at(x, y, -0.051));
    pb.add(slab(0.151, 0.038, 0.013), f.brass, at(x, y - 0.14, -0.062));
    const length = [0.391, 0.351, 0.427][index]!;
    const body = new THREE.Shape();
    body.moveTo(-length / 2, 0);
    body.lineTo(length / 2, 0.012);
    body.quadraticCurveTo(length / 2 - 0.022, -0.084, 0, -0.066);
    body.lineTo(-length / 2 + 0.028, -0.05);
    body.closePath();
    pb.add(new THREE.ExtrudeGeometry(body, { depth: 0.034, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 }), hull,
      at(x, y - 0.005, -0.089));
    for (const side of [-1, 1]) {
      const mast = x + side * length * 0.22;
      const height = side > 0 ? 0.138 : 0.088 + index * 0.022;
      pb.add(cylinderBetween(V(mast, y, -0.068), V(mast, y + height, -0.068), 0.004, 6), f.woodDark);
      pb.add(cylinderBetween(V(mast, y + height - 0.018, -0.068), V(x + side * (length / 2 - 0.012), y, -0.068), 0.0018, 5), f.ink);
      pb.add(slab(0.039, 0.019, 0.004), f.pin, at(mast - 0.022, y + height - 0.011, -0.069));
    }
    const bridge = x + (index - 1) * 0.067;
    pb.add(rounded(0.102, 0.056, 0.028, 0.006, 1), f.plasticTan, at(bridge, y + 0.031, -0.07));
    pb.add(slab(0.117, 0.008, 0.037), f.leather, at(bridge, y + 0.059, -0.073));
    for (let i = -2; i <= 2; i++) pb.add(slab(0.012, 0.014, 0.005), f.ink, at(bridge + i * 0.019, y + 0.038, -0.086));
  }
  pb.solid(-1, 0, -0.9, 1, 0.59, 0, 'rubber');
  pb.solid(-1.04, 0, -0.91, -0.993, 0.83, 0);
  return pb.build();
}

function modelBench(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const top = 0.75;
  pb.add(rounded(1.62, 0.053, 0.69, 0.013), f.wood, at(0, top - 0.0265, -0.345));
  pb.add(slab(1.58, 0.09, 0.034), f.walnut, at(0, top - 0.09, -0.06));
  pb.add(rounded(0.49, 0.7, 0.625, 0.012), f.creamWorn, at(0.54, 0.35, -0.34));
  for (const z of [-0.08, -0.61]) pb.add(slab(0.045, 0.71, 0.045), m.steelDark, at(-0.746, 0.355, z));
  for (const [y, h] of [[0.24, 0.41], [0.572, 0.195]] as const) {
    const id = strParam(p, 'drawer', '');
    drawer(pb, {
      x: 0.54, y, z: -0.675, w: 0.466, h, depth: 0.49, travel: 0.35,
      front: f.cream, inside: f.lockerInside, handle: m.steelBrushed,
      ...(y > 0.5 && id ? { fixture: id, fill: fillSupplies(m, f) } : {}),
    });
  }
  // The circular stool fits fully under the apron, outside the drawer's travel.
  pb.add(new THREE.CylinderGeometry(0.194, 0.18, 0.052, 32), f.woodDark, at(-0.24, 0.45, -0.587));
  for (let i = 0; i < 4; i++) {
    const x = Math.sin(i * PI / 2 + 0.78);
    const z = Math.cos(i * PI / 2 + 0.78);
    pb.add(cylinderBetween(V(-0.24 + x * 0.19, 0, -0.587 + z * 0.19), V(-0.24 + x * 0.125, 0.43, -0.587 + z * 0.125), 0.015, 10), m.steelDark);
  }
  pb.add(new THREE.TorusGeometry(0.16, 0.01, 6, 20), f.brass, at(-0.24, 0.17, -0.587, PI / 2));
  pb.solid(-0.81, 0, -0.69, 0.81, top, 0, 'metal');
  pb.solid(-0.43, 0, -0.78, -0.05, 0.475, 0, 'metal');
  pb.spot('sit_stool', -0.24, 0, -0.587, 0, 0.476);

  // Leave the centre of the mat and the near side of the plan clear for the two examinables.
  if (boolParam(p, 'roster', false)) watchSlip(pb, f, at(0.32, 1.34, -0.055), true);
  // One mipmapped grid avoids the sub-pixel strips sparkling under the lamp.
  const grid = canvasTexture(650, 430, c => {
    c.fillStyle = '#205c51';
    c.fillRect(0, 0, 650, 430);
    for (let i = 0; i <= 60; i++) {
      c.fillStyle = i % 5 ? '#307169' : '#a3cbad';
      c.fillRect(25 + 10 * i, 15, i % 5 ? 1 : 2, 400);
      if (i <= 40) c.fillRect(25, 15 + 10 * i, 600, i % 5 ? 1 : 2);
    }
    c.strokeStyle = '#a3cbad';
    c.lineWidth = 2;
    for (const r of [15, 25, 35, 45]) {
      c.beginPath();
      c.arc(125, 115, r, 0, 2 * PI);
      c.stroke();
    }
  });
  pb.add(new THREE.BoxGeometry(0.65, 0.004, 0.43), new THREE.MeshStandardMaterial({ map: grid, roughness: 0.89 }), at(0, top + 0.002, -0.37));
  const plan = at(-0.54, top + 0.002, -0.36, 0, 0.09, 0);
  pb.add(slab(0.364, 0.003, 0.45), f.paper, plan);
  for (const z of [-0.062, 0.074]) {
    const curve = new THREE.EllipseCurve(0, z, 0.145, 0.032, 0, 2 * PI, false, 0);
    const line = curve.getPoints(32).map((v) => V(v.x, 0.002, v.y));
    pb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 32, 0.0008, 4), f.ink, plan);
    for (let i = -5; i <= 5; i++) pb.add(slab(0.001, 0.001, 0.082), f.ink, plan.clone().multiply(at(i * 0.022, 0.002, z)));
  }
  for (let i = 0; i < 3; i++) {
    pb.add(new THREE.TorusGeometry(0.034, 0.003, 5, 20), f.tape, at(0.364 + i * 0.084, top + 0.004, -0.442, PI / 2));
  }
  pb.add(cylinderBetween(V(-0.18, top + 0.011, -0.55), V(0.07, top + 0.011, -0.51), 0.004, 8), f.brass);
  pb.add(lathe([[0, 0], [0.046, 0], [0.049, 0.12], [0.04, 0.12], [0.04, 0.008], [0, 0.008]], 20), f.brass, at(-0.67, top, -0.086));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 2 * PI;
    const end = V(-0.67 + 0.07 * Math.cos(a), top + rng.range(0.19, 0.285), -0.086 + 0.06 * Math.sin(a));
    const base = V(-0.67, top + 0.02, -0.086);
    pb.add(cylinderBetween(base, end, 0.004, 6), i % 2 ? f.wood : f.redCross);
    pb.add(cylinderBetween(end, end.clone().lerp(base, -0.105), 0.005, 6), f.leather);
  }
  for (const [i, paint] of [f.brass, f.sockTeal, f.sheet, f.pics.blue, f.redCross].entries()) {
    const x = 0.22 + i * 0.071;
    pb.add(new THREE.CylinderGeometry(0.027, 0.027, 0.047, 14), paint, at(x, top + 0.024, -0.08));
    pb.add(new THREE.CylinderGeometry(0.029, 0.029, 0.013, 14), f.chrome, at(x, top + 0.054, -0.08));
  }
  // Divided wall cabinet with tins and labelled parts boxes.
  for (const y of [1.62, 1.94, 2.23]) pb.add(slab(1.52, 0.03, 0.235), f.walnut, at(0, y, -0.118));
  for (const x of [-0.75, -0.25, 0.25, 0.75]) pb.add(slab(0.026, 0.62, 0.235), f.woodDark, at(x, 1.925, -0.118));
  for (const x of [-0.5, 0, 0.5]) {
    const y = x === 0 ? 2.04 : 1.72;
    pb.add(rounded(0.406, 0.17, 0.2, 0.012), f.ration, at(x, y, -0.11));
    pb.add(slab(0.42, 0.025, 0.212), f.woodDark, at(x, y + 0.085, -0.11));
    pb.add(slab(0.12, 0.042, 0.005), f.paper, at(x, y, -0.213));
    for (let i = -1; i <= 1; i++) {
      const cx = x + i * 0.13;
      const base = x === 0 ? 1.635 : 1.955;
      pb.add(new THREE.CylinderGeometry(0.053, 0.048, 0.156, 16), f.plasticTan, at(cx, base + 0.078, -0.1));
      pb.add(new THREE.CylinderGeometry(0.055, 0.055, 0.014, 16), f.brass, at(cx, base + 0.16, -0.1));
    }
  }
  readingLamp(pb, m, { ...f, shadeOut: f.brass }, {
    x: -0.36, y: top, z: -0.111, desk: true, reach: 0.13, swing: 0.32,
    on: boolParam(p, 'lampOn', true), fixture: strParam(p, 'lamp', 'katie_lamp'),
  });
  return pb.build();
}

// ------------------------------------------------------------------ washroom

/** A local wisp from the running shower. Soft, translucent particles share one draw. */
function showerSteam(pb: PieceBuilder, rng: Rng): void {
  const seeds = new Float32Array(80 * 3);
  for (let i = 0; i < seeds.length; i += 3) {
    seeds[i] = rng.range(-0.49, 0.49);
    seeds[i + 1] = rng.range(0, 1);
    seeds[i + 2] = rng.range(-0.82, -0.35);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  geo.boundingSphere = new THREE.Sphere(V(0, 2.18, -0.8), 1.45);
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: time },
    vertexShader: `
      uniform float uTime;
      varying float opacity;
      void main() {
        float t = fract(position.y + uTime * (0.12 - 0.08 * position.z));
        vec3 p = vec3(position.x + 0.09 * sin(t * 9.0 + position.y * 17.0), 1.52 + 1.46 * t,
                      position.z - 0.62 * t * t + 0.08 * cos(t * 13.0 + position.x * 5.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((92.0 + 163.0 * t) / max(0.7, -mv.z), 1.0, 156.0);
        opacity = 0.026 * sin(t * 3.14159) * smoothstep(0.25, 1.2, -mv.z);
      }`,
    fragmentShader: `
      varying float opacity;
      void main() {
        vec2 xy = gl_PointCoord - 0.5;
        float falloff = 1.0 - smoothstep(0.0, 0.245, dot(xy, xy));
        falloff *= 0.81 + 0.19 * sin(33.0 * xy.x + sin(13.0 * xy.y) * 1.5);
        gl_FragColor = vec4(0.74, 0.81, 0.84, falloff * falloff * opacity);
      }`,
  });
  const plume = pb.dynamic(new THREE.Points(geo, mat));
  plume.name = 'shower-steam';
  plume.userData.skipGtao = true;
  pb.tick((t) => { time.value = t; });
}

/** A wiped patch reveals a sharper reflection through the mist. One small
 * linear map drives both the wet sheen and the scattering of the droplets. */
function mistedMirror(f: ResidentialFinish, rng: Rng, wiped: boolean): THREE.MeshStandardMaterial {
  const mat = f.mirror.clone();
  if (typeof document === 'undefined') return mat;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (!ctx) return mat;
  ctx.fillStyle = '#c6c6c6';
  ctx.fillRect(0, 0, 384, 384);
  if (wiped) {
    ctx.lineCap = 'round';
    for (let i = 0; i < 42; i++) {
      ctx.strokeStyle = 'rgba(12,12,12,0.42)';
      ctx.lineWidth = rng.range(6, 18);
      ctx.beginPath();
      ctx.arc(212, 264, rng.range(116, 204), 3.3 + rng.range(0, 0.3), 5.46 + rng.range(0, 0.22));
      ctx.stroke();
    }
  }
  for (let i = 0; i < 1400; i++) {
    const x = rng.range(0, 384);
    const y = rng.range(0, 384);
    const r = rng.range(0.35, 1.45);
    ctx.fillStyle = '#262626';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * PI);
    ctx.fill();
    if (rng.chance(0.055)) ctx.fillRect(x, y, 0.8, -rng.range(4, 47));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y + r, 0.95, 0.95);
  }
  mat.roughnessMap = new THREE.CanvasTexture(canvas);
  mat.roughness = 0.85;
  mat.metalness = 0.83;
  mat.bumpMap = mat.roughnessMap;
  mat.bumpScale = 0.0018;
  mat.userData.keepUvs = true;
  return mat;
}

/**
 * `ud_shower_stall`: a tiled stall `width` wide and 0.9 m deep, back on z = 0, facing -Z, with a cream enamel
 * partition each side, a ceramic tray, a chrome head and mixer and a vinyl curtain. `fixture` names the curtain (a
 * `shower` fixture, 0 drawn shut, 1 pushed aside) starting at `open`. `wet`: water beaded on the tray.
 */
function showerStall(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const W = numParam(p, 'width', 1.3);
  const D = 0.9;
  pb.add(slab(W - 0.06, 2.05, 0.02), m.tileWall, at(0, 1.05, -0.01));
  pb.add(slab(W - 0.06, 0.05, 0.03), m.steelBrushed, at(0, 2.1, -0.016));
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.025);
    pb.add(rounded(0.04, 1.95, D, 0.012), f.cream, at(x, 0.1 + 0.975, -D / 2));
    pb.add(slab(0.05, 0.02, D + 0.01), m.steelBrushed, at(x, 2.08, -D / 2));
    for (const zz of [-0.15, -D + 0.05]) pb.add(slab(0.05, 0.1, 0.05), m.steelBrushed, at(x, 0.05, zz));
    pb.add(slab(0.008, 1.8, 0.004), m.steelBrushed, at(x - s * 0.021, 1.08, -D + 0.002));
    pb.solid(x - 0.02, 0, -D, x + 0.02, 2.1, 0, 'metal');
  }
  if (boolParam(p, 'wet', true)) {
    // The outside face looks toward the service door. Keep the towel out
    // of the gap between stalls and off the moving curtain.
    const frame = at(W / 2 - 0.002, 0, -D / 2, 0, -PI / 2);
    const here = (x: number, y: number, z: number) => frame.clone().multiply(at(x, y, z));
    for (const s of [-1, 1]) {
      pb.add(slab(0.052, 0.092, 0.11), f.chrome, here(s * 0.291, 1.49, -0.038));
      pb.add(slab(0.021, 1.934, 0.017), f.brass, here(s * 0.411, 1.075, -0.005));
    }
    pb.add(new THREE.CylinderGeometry(0.013, 0.013, 0.6, 12).rotateZ(PI / 2), f.chrome, here(0, 1.49, -0.09));
    pb.add(drapedBlanket(0.357, 0.058, 0.61, rng.fork('bath-towel'), 0.026), f.sheet, here(0.047, 1.497, -0.022));
    pb.add(slab(0.358, 0.459, 0.018), f.sheet, here(0.047, 1.267, -0.058));
    pb.add(slab(0.578, 0.067, 0.042), f.petrol, here(0, 1.832, -0.022));
    for (const x of [-0.214, 0, 0.214]) {
      pb.add(new THREE.TorusGeometry(0.041, 0.009, 6, 12, PI).rotateY(PI / 2).rotateZ(PI), f.chrome, here(x, 1.823, -0.078));
    }
  }
  pb.add(rounded(W - 0.1, 0.08, D - 0.04, 0.02), f.ceramic, at(0, 0.04, -D / 2));
  pb.add(new THREE.CylinderGeometry(0.06, 0.06, 0.004, 18), m.steelBrushed, at(0, 0.082, -D / 2 + 0.1));
  for (let i = -2; i <= 2; i++) pb.add(slab(0.08, 0.002, 0.006), m.black, at(0, 0.085, -D / 2 + 0.1 + i * 0.018));
  pb.solid(-W / 2 + 0.05, 0, -D + 0.02, W / 2 - 0.05, 0.08, -0.02, 'metal');
  // Riser, arm and rose; the mixer below; a soap shelf.
  pb.add(cylinderBetween(V(0, 1.1, -0.04), V(0, 1.95, -0.04), 0.012, 10), f.chrome);
  pb.add(cylinderBetween(V(0, 1.95, -0.04), V(0, 1.98, -0.26), 0.012, 10), f.chrome);
  pb.add(lathe([[0, 0], [0.06, 0], [0.065, 0.012], [0.03, 0.04], [0.014, 0.05]], 18), f.chrome, at(0, 1.96, -0.27, PI + 0.4, 0, 0));
  pb.add(new THREE.CylinderGeometry(0.055, 0.055, 0.015, 18), f.chrome, at(0, 1.1, -0.028, PI / 2));
  pb.add(rounded(0.016, 0.1, 0.02, 0.006), f.chrome, at(0, 1.13, -0.045, 0.5, 0, 0));
  pb.add(rounded(0.22, 0.016, 0.12, 0.006), f.chrome, at(W / 2 - 0.2, 1.25, -0.07));
  pb.add(rounded(0.08, 0.025, 0.05, 0.012), f.pillow, at(W / 2 - 0.22, 1.27, -0.07));
  pb.add(lathe([[0, 0], [0.025, 0], [0.028, 0.14], [0.012, 0.17], [0.01, 0.19], [0, 0.19]], 12), f.sockTeal, at(W / 2 - 0.13, 1.258, -0.07));
  if (boolParam(p, 'wet', true)) {
    showerSteam(pb, rng.fork('vapour'));
    const film = new THREE.MeshStandardMaterial({ name: 'ud-wet', color: 0x0d1416, roughness: 0.02, metalness: 0.2, transparent: true, opacity: 0.4, depthWrite: false });
    for (let i = 0; i < 2; i++) {
      const g = new THREE.CircleGeometry(rng.range(0.15, 0.3), 14).rotateX(-PI / 2);
      g.scale(rng.range(0.8, 1.4), 1, 1);
      pb.add(g, film, at(rng.range(-W / 4, W / 4), 0.0825, -D / 2 + rng.range(-0.2, 0.2)));
    }
  }
  const id = strParam(p, 'fixture', '');
  curtain(pb, rng.fork('shower'), {
    x0: -W / 2 + 0.06,
    x1: W / 2 - 0.06,
    top: 2.03,
    bottom: 0.12,
    z: -D + 0.03,
    gatherAt: numParam(p, 'gather', -1) < 0 ? -1 : 1,
    material: f.showerCurtain,
    initial: numParam(p, 'open', 0),
    rail: f.chrome,
    amp: 0.054,
    ...(id ? { fixture: { id, kind: 'shower' as const } } : {}),
  });
  return pb.build();
}

/**
 * Cast enamel basins with rolled rims on a common wall bracket. The vanity
 * strip owns the existing wall light slot.
 */
function washBasins(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const n = Math.max(1, Math.round(numParam(p, 'count', 2)));
  const L = numParam(p, 'length', n * 0.9 + 0.1);
  const d = 0.61;
  const top = 0.9;
  const mw = L - 0.16;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (L / n) * (i + 0.5);
    const sink = lathe([[0, -0.21], [0.075, -0.21], [0.136, -0.178], [0.204, -0.096],
      [0.229, -0.039], [0.254, -0.031], [0.257, -0.009], [0.252, 0], [0.204, 0],
      [0.195, -0.008], [0.186, -0.055], [0.149, -0.124], [0.087, -0.166], [0, -0.173]], 48);
    const pos = sink.getAttribute('position');
    const corner = (v: number) => Math.sign(v) * Math.abs(v) ** 0.52;
    for (let j = 0; j < pos.count; j++) {
      const r = Math.hypot(pos.getX(j), pos.getZ(j));
      if (r === 0) continue;
      pos.setX(j, 1.48 * r * corner(pos.getX(j) / r));
      pos.setZ(j, r * corner(pos.getZ(j) / r));
    }
    sink.computeVertexNormals();
    pb.add(sink, f.ceramic, at(x, top, -0.343));
    pb.add(rounded(0.72, 0.09, 0.14, 0.024), f.ceramic, at(x, top - 0.047, -0.074));
    pb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 16), f.chrome, at(x, top - 0.17, -0.343));
    pb.add(new THREE.CylinderGeometry(0.019, 0.019, 0.009, 16), m.black, at(x, top - 0.169, -0.343));
    pb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      V(x, top, -0.09), V(x, top + 0.125, -0.09), V(x, top + 0.14, -0.24), V(x, top + 0.106, -0.265),
    ]), 16, 0.016, 10), f.chrome);
    for (const s of [-1, 1]) {
      const tap = x + s * 0.129;
      pb.add(new THREE.CylinderGeometry(0.013, 0.024, 0.079, 12), f.chrome, at(tap, top + 0.038, -0.09));
      for (const a of [0.36, 1.93]) pb.add(rounded(0.083, 0.013, 0.014, 0.006), f.chrome, at(tap, top + 0.077, -0.09, 0, a, 0));
      pb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.009, 12), s > 0 ? f.redCross : f.pics.blue, at(tap, top + 0.085, -0.09));
    }
    pb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      V(x, top - 0.2, -0.343), V(x, 0.405, -0.343), V(x, 0.321, -0.262), V(x, 0.458, -0.183), V(x, 0.46, 0),
    ]), 24, 0.022, 10), f.chrome);
    pb.add(new THREE.CylinderGeometry(0.05, 0.05, 0.037, 20), f.chrome, at(x, 0.46, -0.017, PI / 2));
    const width = L / n - 0.18;
    pb.add(new THREE.PlaneGeometry(width, 0.89).rotateY(PI), mistedMirror(f, rng, i === n - 1), at(x, 1.52, -0.027));
    for (const s of [-1, 1]) {
      pb.add(rounded(width + 0.04, 0.023, 0.038, 0.007), f.chrome, at(x, 1.52 + s * 0.45, -0.02));
      pb.add(rounded(0.024, 0.91, 0.038, 0.007), f.chrome, at(x + s * (width / 2 + 0.008), 1.52, -0.02));
    }
    if (i === n - 1) {
      pb.add(rounded(0.12, 0.03, 0.067, 0.012), f.noteYellow, at(x + 0.243, top + 0.015, -0.078, 0, -0.17, 0));
      // Interrupted shave. The razor lies across the rim below the wiped mirror.
      const razor = at(x - 0.333, top + 0.009, -0.342, 0, 0.14);
      pb.add(rounded(0.02, 0.018, 0.142, 0.008, 1), f.petrol, razor);
      pb.add(rounded(0.061, 0.02, 0.026, 0.006, 1), f.chrome, razor.clone().multiply(at(0, 0, -0.069)));
      pb.add(lathe([[0, 0], [0.033, 0], [0.033, 0.13], [0.023, 0.145], [0.013, 0.145], [0.013, 0.169], [0, 0.169]], 16), f.ceramic, at(x - 0.265, top, -0.08));
      pb.add(new THREE.CylinderGeometry(0.034, 0.034, 0.082, 16), f.pics.sea, at(x - 0.265, top + 0.067, -0.08));
      pb.add(new THREE.CylinderGeometry(0.035, 0.035, 0.058, 16), f.pics.sea, at(x - 0.338, top + 0.029, -0.079));
    } else {
      const mug = x + 0.249;
      pb.add(lathe([[0, 0], [0.045, 0], [0.045, 0.103], [0.041, 0.103], [0.04, 0.006], [0, 0.006]], 20), f.ceramic, at(mug, top, -0.08));
      pb.add(new THREE.TorusGeometry(0.033, 0.006, 6, 16), f.ceramic, at(mug + 0.05, top + 0.055, -0.08));
      for (const s of [-1, 1]) {
        pb.add(cylinderBetween(V(mug, top + 0.01, -0.08), V(mug + s * 0.05, top + 0.19, -0.07), 0.005, 7), s > 0 ? f.sockTeal : f.paper);
        pb.add(slab(0.012, 0.025, 0.012), f.ceramic, at(mug + s * 0.05, top + 0.19, -0.08, 0, 0, -s * 0.27));
      }
    }
  }
  pb.add(rounded(mw, 0.08, 0.12, 0.02), f.cream, at(0, 2.04, -0.06));
  const strip = new THREE.MeshStandardMaterial({ name: 'ud-vanity', color: 0x101010, emissive: 0xe6f0ff, emissiveIntensity: 2.2, roughness: 0.4 });
  const live = liveGroup(pb, 'vanity');
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, mw - 0.06, 16).rotateZ(PI / 2), strip);
  lens.position.set(0, 2.014, -0.131);
  lens.userData['noShadow'] = true;
  live.add(lens);
  pb.light([0, 1.97, -0.16], 'wall', 0, undefined, { embedded: true, emissive: strip, aim: [0, -0.55, -0.83], cone: 70, optics: { penumbra: 0.9 } });
  for (const x of [-mw / 2, mw / 2]) pb.add(rounded(0.049, 0.088, 0.165, 0.009), f.chrome, at(x, 2.024, -0.085));
  pb.solid(-L / 2, 0, -d, L / 2, top, 0, 'metal');
  return pb.build();
}

/** `ud_laundry_hamper`: a canvas laundry bag on a chrome frame with casters, clothes heaped in it. */
function laundryHamper(_p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const w = 0.55;
  const d = 0.45;
  const h = 0.8;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    pb.add(cylinderBetween(V(sx * w / 2, 0.07, sz * d / 2), V(sx * w / 2, h, sz * d / 2), 0.011, 8), m.steelBrushed);
    pb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 12).rotateZ(PI / 2), f.rubber, at(sx * w / 2, 0.03, sz * d / 2));
  }
  for (const y of [0.1, h]) {
    pb.add(cylinderBetween(V(-w / 2, y, -d / 2), V(w / 2, y, -d / 2), 0.01, 8), m.steelBrushed);
    pb.add(cylinderBetween(V(-w / 2, y, d / 2), V(w / 2, y, d / 2), 0.01, 8), m.steelBrushed);
    pb.add(cylinderBetween(V(-w / 2, y, -d / 2), V(-w / 2, y, d / 2), 0.01, 8), m.steelBrushed);
    pb.add(cylinderBetween(V(w / 2, y, -d / 2), V(w / 2, y, d / 2), 0.01, 8), m.steelBrushed);
  }
  const bag = new THREE.BoxGeometry(w - 0.03, h - 0.2, d - 0.03, 6, 6, 6);
  const pos = bag.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const sag = 1 - 0.06 * Math.cos(((y + (h - 0.2) / 2) / (h - 0.2)) * PI);
    pos.setXYZ(i, pos.getX(i) * sag, y, pos.getZ(i) * sag);
  }
  bag.computeVertexNormals();
  pb.add(bag, f.tape, at(0, h / 2 + 0.1 - 0.0, 0));
  for (let i = 0; i < 4; i++) pb.add(rounded(0.3, 0.12, 0.22, 0.05, 3), [f.coverall, f.sheet, f.greyWool, f.mustard][i]!, at(rng.range(-0.1, 0.1), h + 0.02 - i * 0.02, rng.range(-0.08, 0.08), rng.range(-0.3, 0.3), rng.range(0, PI), 0));
  pb.solid(-w / 2, 0, -d / 2, w / 2, h, d / 2, 'metal');
  return pb.build();
}

/** `ud_intercom`: a cream wall intercom with a speaker grille and a call button, back on z = 0, facing -Z. */
function intercom(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const y = numParam(p, 'y', 1.45);
  pb.add(rounded(0.16, 0.24, 0.06, 0.015), f.creamWorn, at(0, y, -0.03));
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    if ((r - 2) ** 2 + (c - 2) ** 2 > 5) continue;
    pb.add(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 8), m.black, at(-0.04 + c * 0.02, y + 0.07 - r * 0.02, -0.061, PI / 2));
  }
  pb.add(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 14), f.plastic, at(0, y - 0.07, -0.064, PI / 2));
  pb.add(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 8), f.redGlow, at(0.05, y - 0.07, -0.061, PI / 2));
  // Conduit down to the skirting.
  pb.add(cylinderBetween(V(0, y - 0.12, -0.02), V(0, 0.12, -0.02), 0.013, 8), m.steelBrushed);
  return pb.build();
}

// ------------------------------------------------------------------ loose pieces

/** `ud_checker_floor`: worn checkered vinyl `w` x `d` metres, centred on the origin (`tile` metres a square). */
function checkerFloor(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const f = residentialFinish(m);
  const wet = boolParam(p, 'wet', false);
  const finish = { ...f };
  if (!wet) {
    for (const key of ['vinylLight', 'vinylDark'] as const) {
      const mat = f[key].clone();
      mat.normalMap = m.vinylPanel.normalMap;
      mat.normalScale.setScalar(0.25);
      mat.roughness = 0.294;
      finish[key] = mat;
    }
  }
  if (wet) {
    // Reuse the existing tile microstructure. Only this washroom has the
    // saturated, low-roughness checks and floor drain.
    for (const key of ['vinylDark', 'vinylDark2', 'vinylLight', 'vinylLight2'] as const) {
      const mat = f[key].clone();
      mat.color.setHex(key.startsWith('vinylDark') ? 0x456955 : 0xd2cab3);
      mat.roughness = key.endsWith('2') ? 0.22 : 0.094;
      mat.metalness = 0.13;
      mat.normalMap = m.cleanWall.normalMap;
      mat.normalScale.setScalar(0.23);
      mat.userData.flat = false;
      finish[key] = mat;
    }
    pb.add(new THREE.CylinderGeometry(0.12, 0.12, 0.006, 32), f.brass, at(0, 0.007, 1.5));
    pb.add(new THREE.TorusGeometry(0.107, 0.004, 6, 32), m.steelBrushed, at(0, 0.011, 1.5, PI / 2));
    for (let i = -3; i <= 3; i++) {
      const w = 2 * Math.sqrt(0.093 ** 2 - (0.025 * i) ** 2);
      pb.add(slab(w, 0.003, 0.012), m.black, at(0, 0.011, 1.5 + 0.025 * i));
    }
  }
  checkerVinyl(pb, finish, numParam(p, 'w', 7.5), numParam(p, 'd', 7.5), numParam(p, 'tile', 0.3), rng, boolParam(p, 'daylight', false));
  return pb.build();
}

/** `ud_crt_tv`: the small CRT, on a wall bracket (`bracket`, default true) or a shelf at `y`; `fixture`, `on`. */
function crtTv(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const bracket = boolParam(p, 'bracket', true);
  const id = strParam(p, 'fixture', '');
  const f = residentialFinish(m);
  const y = numParam(p, 'y', bracket ? 1.95 : 0);
  crt(pb, m, f, { y, bracket, on: boolParam(p, 'on', true), ...(id ? { fixture: id } : {}) });
  if (bracket) {
    pb.add(rounded(0.132, 0.196, 0.046, 0.012, 1), f.creamWorn, at(0.478, y - 0.609, -0.032));
    pb.add(rounded(0.071, 0.061, 0.052, 0.012, 1), f.rubber, at(0.478, y - 0.595, -0.071));
    const cord = new THREE.CatmullRomCurve3([V(0.163, y + 0.145, -0.09), V(0.334, y, -0.116),
      V(0.284, y - 0.672, -0.087), V(0.417, y - 0.802, -0.062), V(0.478, y - 0.605, -0.091)]);
    pb.add(new THREE.TubeGeometry(cord, 24, 0.008, 6), f.rubber);
  }
  return pb.build();
}

/** `ud_reading_lamp`: the gooseneck wall lamp alone (`y` mount height), or a desk lamp (`desk`); `fixture`, `on`. */
function readingLampPiece(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const id = strParam(p, 'fixture', '');
  readingLamp(pb, m, residentialFinish(m), { x: 0, y: numParam(p, 'y', 1.2), z: 0, on: boolParam(p, 'on', true), desk: boolParam(p, 'desk', false), ...(id ? { fixture: id } : {}) });
  return pb.build();
}

function def(id: string, generate: (p: PieceParams, rng: Rng, m: Materials) => PieceOutput): PieceDef {
  return { id, family: 'prop', footprint: [0, 0], generate };
}

/** Every residential piece for Episode 4. */
export const UPPER_RESIDENTIAL_PIECES: PieceDef[] = [
  def('ud_cabin_lining', cabinLining),
  def('ud_laundry_keyway', laundryKeyway),
  def('ud_cabin_plate', (p, _rng, m) => {
    const pb = new PieceBuilder();
    const f = residentialFinish(m);
    // Align the light, legend and surround to the same local mounting point on either wall.
    pb.add(rounded(0.662, 0.232, 0.072, 0.01), f.walnut, at(0, 0, 0.029));
    pb.add(rounded(0.65, 0.059, 0.187, 0.012), f.brass, at(0, 0.235, -0.04));
    pb.add(rounded(0.556, 0.04, 0.061, 0.008), new THREE.MeshBasicMaterial({ color: 0xffedc4 }), at(0, 0.196, -0.088));
    namePlate(pb, f, strParam(p, 'label', ''), 0.636, 0.196, at(0, 0, -0.022), true);
    return pb.build();
  }),
  def('ud_single_bed', singleBed),
  def('ud_model_bench', modelBench),
  def('ud_model_shelf', modelShelf),
  def('ud_berth_stack', berthStack),
  def('ud_locker_bank', lockerBank),
  def('ud_bench', bench),
  def('ud_shower_stall', showerStall),
  def('ud_wash_basins', washBasins),
  def('ud_laundry_hamper', laundryHamper),
  def('ud_intercom', intercom),
  def('ud_checker_floor', checkerFloor),
  def('ud_crt_tv', crtTv),
  def('ud_reading_lamp', readingLampPiece),
  ...UPPER_RESIDENTIAL_LOUNGE_PIECES,
];
