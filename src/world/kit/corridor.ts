import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import type { Materials } from '../../render/materials.ts';
import { at, rounded } from './geom.ts';
import { resolvePalette } from './palettes.ts';
import { slab } from './shapes.ts';
import { departmentFace } from './signage.ts';
import { OFFICE_PIECES } from './telemetryOffice.ts';
import { BAY_PIECES } from './researchBay.ts';
import { boolParam, numParam, strParam, PieceBuilder, type PieceDef, type PieceParams } from './types.ts';

// Local -Z is the finished face. Colour variations batch with the kit's other flat enamels.
const finishes = new Map<string, THREE.MeshStandardMaterial>();
function enamel(color: string) {
  let mat = finishes.get(color);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.18 });
    mat.userData.flat = true;
    finishes.set(color, mat);
  }
  return mat;
}
const accent = (p: PieceParams) => enamel(strParam(p, 'finish', '#50988a'));
type Draw = (pb: PieceBuilder, m: Materials, p: PieceParams) => void;
function prop(id: string, draw: Draw): PieceDef {
  return { id, family: 'prop', footprint: [0, 0], generate(p, _rng, m) {
    const pb = new PieceBuilder();
    draw(pb, m, p);
    return pb.build();
  } };
}

// Keep the original PBR maps and metre UVs. Only this deck gets the satin topcoat.
const coated = new WeakMap<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
const deck: PieceDef = {
  id: 'corridor_deck', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const pb = new PieceBuilder();
    const { floor, floorSurface } = resolvePalette(p, m);
    let mat = coated.get(floor);
    if (!mat) {
      mat = floor.clone();
      mat.roughness *= 0.38;
      mat.normalScale.multiplyScalar(0.55);
      coated.set(floor, mat);
    }
    pb.add(slab(4, 0.1, 4), m.paintDark, at(0, -0.17, 0));
    pb.add(slab(4, 0.08, 4), mat, at(0, -0.04, 0));
    pb.solid(-2, -0.2, -2, 2, 0, 2, floorSurface);
    // A sealed deck sounds like the substrate but slides like the original smooth tiles.
    pb.colliders[0]!.friction = 0.45;
    pb.socket('floor_center', [0, 0, 0], [0, 0, -1], 'floor');
    pb.nav(0, 0, 0);
    return pb.build();
  },
};

const rib: Draw = (pb, m, p) => {
  const half = numParam(p, 'span', 8) / 2;
  const h = numParam(p, 'height', 4.5);
  const d = numParam(p, 'depth', 0.22);
  const web = m.steelDark;
  // A folded channel with flanges on both approaches. The knees transfer the
  // load to the uprights while leaving the central ceiling clear for services.
  function channel(x: number, y: number, len: number, angle: number) {
    pb.add(slab(0.16, len, d - 0.04), web, at(x, y, 0, 0, 0, angle));
    for (const face of [-1, 1]) {
      pb.add(slab(0.22, len, 0.02), m.steelBrushed, at(x, y, face * (d / 2 - 0.01), 0, 0, angle));
    }
  }
  for (const s of [-1, 1]) {
    const x = s * (half - 0.11);
    channel(x, h / 2, h, 0);
    channel(x - s * 0.46, h - 0.52, 1.04, s * Math.PI / 4);
    pb.solidC(x, (h - 0.85) / 2, 0, 0.22, h - 0.85, d, 'metal');
    for (const y of [0.18, h - 1.02]) {
      pb.add(slab(0.215, 0.28, d + 0.024), web, at(x, y, 0));
      for (const dy of [-0.084, 0.084]) {
        pb.add(new THREE.CylinderGeometry(0.022, 0.022, d + 0.04, 6), m.steel, at(x, y + dy, 0, Math.PI / 2));
      }
    }
    pb.add(slab(0.223, 0.105, d + 0.01), accent(p), at(x, 0.38, 0));
  }
  channel(0, h - 0.11, half * 2 - 0.22, Math.PI / 2);
};

const trim: Draw = (pb, m, p) => {
  const w = numParam(p, 'length', 3.4);
  const y = numParam(p, 'y', 1);
  const h = numParam(p, 'band', 0.22);
  pb.add(slab(w, h + 0.036, 0.026), m.steelDark, at(0, y, -0.013));
  pb.add(slab(w - 0.012, h, 0.022), accent(p), at(0, y, -0.037));
  pb.add(slab(w, 0.012, 0.057), m.steel, at(0, y - h / 2 - 0.013, -0.0285));
  for (const x of [0.064 - w / 2, w / 2 - 0.064]) {
    pb.add(new THREE.CylinderGeometry(0.015, 0.015, 0.01, 6), m.steel, at(x, y, -0.052, Math.PI / 2));
  }
};

const surround: Draw = (pb, m, p) => {
  const width = numParam(p, 'width', 3.86);
  const sill = numParam(p, 'sill', 0.87);
  const top = numParam(p, 'top', 2.6);
  const reveal = Math.max(0, numParam(p, 'reveal', 0));
  if (reveal > 0) {
    // Pull the vented apron out into the corridor, leaving the actual window on
    // its original plane. Only the projecting plinth needs a new solid.
    pb.add(slab(width, sill, reveal), m.steelDark, at(0, sill / 2, -reveal / 2));
    pb.add(slab(width, 0.04, reveal), m.steelBrushed, at(0, sill + 0.02, -reveal / 2));
    pb.add(slab(width, 0.22, reveal), m.steelDark, at(0, top + 0.11, -reveal / 2));
    for (const side of [-1, 1]) {
      pb.add(slab(0.09, top - sill, reveal), m.steel, at(side * (width / 2 - 0.055), (top + sill) / 2, -reveal / 2));
    }
    pb.solid(-width / 2, 0, -reveal - 0.165, width / 2, sill, 0, 'metal');
    if (reveal >= 0.32 && boolParam(p, 'light', false)) {
      pb.add(slab(1.32, 0.035, 0.3), m.steelBrushed, at(0, top - 0.018, -reveal / 2));
      pb.light([0, top - 0.047, -reveal / 2], 'ceiling');
    }
  }
  const start = pb.object.children.length;
  pb.add(slab(width, sill, 0.08), m.steelDark, at(0, sill / 2, -0.04));
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.055);
    pb.add(slab(0.11, top, 0.135), m.steelBrushed, at(x, top / 2, -0.068));
    pb.add(slab(0.028, top - sill, 0.05), m.rubber, at(x - side * 0.067, (top + sill) / 2, -0.054));
    if (boolParam(p, 'grille', true)) {
      const cx = side * width * 0.245;
      pb.add(slab(width * 0.29, 0.29, 0.018), m.black, at(cx, 0.37, -0.09));
      for (let j = 0; j < 6; j++) {
        pb.add(slab(width * 0.28, 0.026, 0.05), m.steelBrushed, at(cx, 0.25 + j * 0.047, -0.111, 0.34));
      }
    }
  }
  for (const y of [sill - 0.09, top + 0.09]) {
    pb.add(slab(width, 0.18, 0.165), accent(p), at(0, y, -0.083));
    pb.add(slab(width, 0.024, 0.19), m.steelBrushed, at(0, y + 0.094, -0.095));
    for (const s of [-1, 1]) {
      pb.add(new THREE.CylinderGeometry(0.019, 0.019, 0.015, 6), m.steel, at(s * (width / 2 - 0.13), y, -0.17, Math.PI / 2));
    }
  }
  for (const mesh of pb.object.children.slice(start)) mesh.position.z -= reveal;
};

// Chip the narrow exposed lip first. Keep the cached department artwork pristine.
function wornFace(source: THREE.MeshStandardMaterial, seed: string) {
  const art = source.map!.image as HTMLCanvasElement;
  const canvas = document.createElement('canvas');
  canvas.width = art.width;
  canvas.height = art.height;
  const g = canvas.getContext('2d');
  if (!g) return source;
  const rng = new Rng(seed);
  const { width, height } = canvas;
  g.drawImage(art, 0, 0);
  for (let i = 0; i < 90; i++) {
    const x = rng.range(0, width);
    const y = rng.chance(0.85) ? rng.pick([0, height]) : rng.range(0, height);
    const r = rng.range(1, 8);
    for (let j = 0; j < 26; j++) {
      g.fillStyle = rng.pick(['#211911af', '#b9865480', '#d5c5acaf', '#59412b77']);
      g.fillRect(x + rng.range(-2 * r, 2 * r), y + rng.range(-r, r), rng.range(1, 5), rng.range(1, 3));
    }
    if (y === 0) {
      g.fillStyle = '#66341d44';
      g.fillRect(x, 0, rng.range(1, 4), rng.range(6, height / 3));
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  trackAnisotropy(map);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = source.clone();
  face.map = face.emissiveMap = map;
  face.emissiveIntensity = 0.085;
  face.roughness = 0.49;
  return face;
}

const fascia: Draw = (pb, m, p) => {
  const w = Math.max(2, numParam(p, 'span', 5.8));
  const y = numParam(p, 'y', 3.33);
  const ceiling = numParam(p, 'ceiling', 4.5);
  const label = strParam(p, 'label', 'TAG');
  const finish = strParam(p, 'finish', '#395548');
  const h = Math.max(0.36, numParam(p, 'height', 0.72));
  const face = departmentFace(label, finish, w - 0.13, h - 0.11);
  pb.add(rounded(w, h, 0.13, 0.025, 1), m.steelDark, at(0, y, 0));
  for (const s of [-1, 1]) {
    const art = boolParam(p, 'weathered', false) ? wornFace(face, label + '/' + s) : face;
    pb.add(new THREE.PlaneGeometry(w - 0.13, h - 0.11), art, at(0, y, s * 0.071, 0, s < 0 ? Math.PI : 0));
    const x = s * (w / 2 - 0.28);
    for (const dy of [0.145 - h / 2, h / 2 - 0.145]) {
      pb.add(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 6), m.steelBrushed, at(s * (w / 2 - 0.14), y + dy, 0, Math.PI / 2));
    }
    const length = ceiling - y - h / 2;
    if (length > 0) pb.add(slab(0.052, length, 0.075), m.steel, at(x, ceiling - length / 2, 0));
    pb.add(slab(0.135, 0.12, 0.15), m.steelBrushed, at(x, y + h / 2 + 0.01, 0));
    pb.add(slab(w, 0.018, 0.15), m.steelBrushed, at(0, y + s * (h / 2 - 0.023), 0));
  }
};

// The lane is 4 mm above the deck and below the 8 mm blood layer. Keep
// the UVs local to the strip so changing its direction also turns its wear.
const lanes = new Map<string, THREE.MeshStandardMaterial>();
const lane: Draw = (pb, _m, p) => {
  const length = numParam(p, 'length', 4);
  const width = numParam(p, 'width', 0.11);
  const color = strParam(p, 'color', '#efae36');
  const wear = THREE.MathUtils.clamp(numParam(p, 'wear', 0.5), 0, 1);
  // A named run spans both ends of a route without restarting wear at cell boundaries.
  const run = strParam(p, 'run', '');
  const key = JSON.stringify([color, wear, run, run ? length : 0]);
  let material = lanes.get(key);
  if (!material) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = run ? Math.min(8192, Math.max(256, Math.round(341 * length))) : 2048;
    const g = c.getContext('2d');
    if (g) {
      const rng = new Rng(run || 'lane');
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      if (run) {
        // Scuffed patches take little flakes of paint with them. Most of the centre stays intact.
        for (let i = 0; i < length * 16 * wear; i++) {
          const x = rng.chance(0.75) ? rng.pick([0, 64]) : rng.range(0, 64);
          const y = rng.range(0, c.height);
          const radius = rng.range(2, 13);
          g.fillStyle = rng.pick(['#49331542', '#ffe3aa57', '#5c412626']);
          for (let j = 0; j < 23; j++) {
            const u = x + rng.range(-radius, radius);
            const v = y + rng.range(-radius, radius);
            if (rng.chance(0.54)) g.clearRect(u, v, rng.range(1, 6), rng.range(1, 5));
            else g.fillRect(u, v, rng.range(2, 8), rng.range(1, 4));
          }
        }
      }
      for (let i = 0; i < 2200 * wear * c.height / 2048; i++) {
        const x = rng.chance(0.7) ? rng.pick([-2, 60]) : rng.range(0, 64);
        g.clearRect(x, rng.range(0, c.height), rng.range(1, 6), rng.range(1, 14));
      }
    }
    const map = new THREE.CanvasTexture(c);
    trackAnisotropy(map);
    map.colorSpace = THREE.SRGBColorSpace;
    material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, roughness: 0.42 });
    lanes.set(key, material);
  }
  const segments = run ? 1 : Math.max(1, Math.round(length / 4));
  const step = length / segments;
  for (let i = 0; i < segments; i++) {
    pb.add(new THREE.PlaneGeometry(width, step), material, at(0, 0.004, step * (i + 0.5) - length / 2, -Math.PI / 2));
  }
};

const fixture: Draw = (pb, m, p) => {
  if (strParam(p, 'kind', 'cage') === 'ceiling') {
    // Flank the existing 1.2 x 0.24 m diffuser without claiming its slot.
    const y = numParam(p, 'height', 4.5) - 0.1;
    for (const s of [-1, 1]) {
      pb.add(slab(0.064, 0.095, 1.45), m.steelDark, at(s * 0.197, y + 0.005, 0));
      pb.add(slab(0.34, 0.075, 0.076), m.steelBrushed, at(0, y - 0.012, s * 0.66));
    }
    pb.add(slab(0.02, 0.022, 1.24), m.steelDark, at(0, y - 0.026, 0));
    return;
  }
  const y = numParam(p, 'y', 2.2);
  pb.add(rounded(0.26, 0.48, 0.055, 0.02, 1), m.steelDark, at(0, y, -0.028));
  for (const s of [-1, 1]) {
    pb.add(new THREE.CylinderGeometry(0.128, 0.128, 0.052, 12), m.steel, at(0, y + s * 0.158, -0.143));
    pb.add(new THREE.TorusGeometry(0.112, 0.009, 4, 12), m.steelDark, at(0, y + s * 0.058, -0.143, Math.PI / 2));
  }
  for (let i = -2; i <= 2; i++) {
    const a = i * Math.PI / 4;
    pb.add(slab(0.013, 0.28, 0.013), m.steelDark, at(Math.sin(a) * 0.114, y, -0.143 - Math.cos(a) * 0.114));
  }
  pb.light([0, y, -0.143], 'wall');
};

// A framed field plate with a branching deep-sea coral study.
let study: THREE.MeshStandardMaterial | undefined;
function marineStudy() {
  if (study) return study;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 704;
  const g = canvas.getContext('2d');
  if (g) {
    const rng = new Rng('octocoral');
    g.fillStyle = '#f1e0bd';
    g.fillRect(0, 0, 512, 704);
    g.fillStyle = '#173d3e';
    g.fillRect(18, 99, 476, 478);
    g.font = 'bold 25px monospace';
    g.fillText('TAG  /  MARINE SURVEY', 23, 54);
    g.fillText('07   DEEP-SEA CORALS', 23, 632);
    g.font = '16px monospace';
    g.fillText('OCTOCORALLIA    •    FIELD PLATE', 23, 664);
    function branch(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, n: number) {
      const u = x + Math.sin(a) * l, v = y - Math.cos(a) * l;
      ctx.strokeStyle = n > 2 ? '#e5c6a4' : '#ef9c74';
      ctx.lineWidth = 1 + n * n * 0.13;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
      ctx.stroke();
      if (n > 0) for (const s of [-1, 1]) branch(ctx, u, v, a * 0.81 + s * rng.range(0.12, 0.68), l * rng.range(0.64, 0.84), n - 1);
    }
    for (const spread of [-1.24, -0.64, 0, 0.56, 1.16]) branch(g, 255, 540, spread, 87, 7);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(map);
  study = new THREE.MeshStandardMaterial({ map, roughness: 0.56 });
  return study;
}

const plate: Draw = (pb, m, p) => {
  const y = numParam(p, 'y', 1.72);
  pb.add(rounded(1.09, 1.46, 0.065, 0.022, 1), m.steelDark, at(0, y, -0.035));
  pb.add(new THREE.PlaneGeometry(1, 1.375), marineStudy(), at(0, y, -0.074, 0, Math.PI));
  for (const s of [-1, 1]) pb.add(slab(1.06, 0.016, 0.032), m.steel, at(0, y + s * 0.7, -0.07));
};

export const CORRIDOR_PIECES: PieceDef[] = [
  ...BAY_PIECES, ...OFFICE_PIECES,
  deck,
  prop('corridor_rib', rib), prop('corridor_trim', trim), prop('corridor_surround', surround),
  prop('corridor_fascia', fascia), prop('corridor_lane', lane), prop('corridor_fixture', fixture),
  prop('corridor_plate', plate),
];
