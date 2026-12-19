import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import { buildWaitingBench } from './bench.ts';
import { buildTransferOffice } from './office.ts';
import { buildHatch } from './door.ts';
import { cageLamp, fittings, floorShadows, nameplate, viewport, type KesslerSurfaces } from './fittings.ts';

/** A single metre-radius haunch repeated along the 4 m bays. */
function haunch(width: number, thickness: number) {
  const path = new THREE.Shape();
  path.absarc(0, 0, 1, 0, Math.PI / 2, false);
  path.absarc(0, 0, 1 - thickness, Math.PI / 2, 0, true);
  return new THREE.ExtrudeGeometry(path, { depth: width, bevelEnabled: false, curveSegments: 8 });
}

/**
 * Playable ends. Every face of the door dressing stays at least 0.3 m in from the room's end boundary (|z| = 10), so it
 * clears the game's end wall panels and stands flush with the front of the pressure door frame's jambs and header.
 */
const END_INSET = 9.7;
/** The end ribs step in from the boundary so the game's end wall does not bury them. Their deepest face sits at 9.7. */
const END_RIB = 9.56;
/** Half width and head of the dressing's opening: just outside the frame's jamb trim (1.32) and header (2.76). */
const OPEN_HALF = 1.36;
const OPEN_TOP = 2.8;
/** Metres covered by one repeat of the hazard stripe texture. */
const HAZARD_TILE = 0.8;

/** Each end's door sign in playable mode: -Z leads on to K02, +Z back to the SL07 transit. */
function endSign(direction: number): [string, string] {
  return direction < 0 ? ['RECEPTION', 'K02 · KESSLER DEEP HABITAT'] : ['SOUTH LINE', 'ENGINEERING TRANSIT · SOUTHBOUND'];
}

/** An inverted U round the opening, extruded from z = 0 to `depth` with a small bevel. Its legs sink 2 cm into the floor. */
function arch(outerHalf: number, outerTop: number, outerRadius: number, depth: number, innerRadius = 0.12) {
  const ih = OPEN_HALF;
  const it = OPEN_TOP;
  const bottom = -0.02;
  const shape = new THREE.Shape();
  shape.moveTo(-outerHalf, bottom);
  shape.lineTo(-ih, bottom);
  shape.lineTo(-ih, it - innerRadius);
  shape.absarc(-ih + innerRadius, it - innerRadius, innerRadius, Math.PI, Math.PI / 2, true);
  shape.lineTo(ih - innerRadius, it);
  shape.absarc(ih - innerRadius, it - innerRadius, innerRadius, Math.PI / 2, 0, true);
  shape.lineTo(ih, bottom);
  shape.lineTo(outerHalf, bottom);
  shape.lineTo(outerHalf, outerTop - outerRadius);
  shape.absarc(outerHalf - outerRadius, outerTop - outerRadius, outerRadius, 0, Math.PI / 2, false);
  shape.lineTo(-outerHalf + outerRadius, outerTop);
  shape.absarc(-outerHalf + outerRadius, outerTop - outerRadius, outerRadius, Math.PI / 2, Math.PI, false);
  shape.closePath();
  const bevel = Math.min(0.012, depth * 0.25);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geometry.clearGroups();
  geometry.translate(0, 0, bevel);
  return geometry;
}

/** Scuffed scatter shared by the painted canvases: grime, pale scratches and chips down to bare steel. */
function wear(ctx: CanvasRenderingContext2D, width: number, height: number, seed: string, amount: number) {
  const rng = new Rng(seed);
  for (let i = 0; i < amount; i++) {
    ctx.fillStyle = rng.next() < 0.6 ? '#1a100659' : '#c4bba63a';
    ctx.fillRect(rng.next() * width, rng.next() * height, 1 + rng.next() * 4, 1 + rng.next() * 3);
  }
  for (let i = 0; i < amount / 400; i++) {
    ctx.fillStyle = i % 3 ? '#6f6c64' : '#7a3f1fa0';
    ctx.beginPath();
    ctx.ellipse(rng.next() * width, rng.next() * height, 2 + rng.next() * 8, 1 + rng.next() * 4, rng.next() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Worn yellow and black diagonal stripes, seamless over HAZARD_TILE metres. */
function hazardStripes() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d8a31f';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#1b1e1f';
  for (let x = -512; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.lineTo(x + 64, 512);
    ctx.lineTo(x + 576, 0);
    ctx.lineTo(x + 512, 0);
    ctx.fill();
  }
  wear(ctx, 512, 512, 'kessler-hazard', 9000);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.74, metalness: 0.2 });
  mat.userData.keepUvs = true;
  return mat;
}

/** Enamel warning placard beside each door, 0.28 x 0.36 m. */
function doorPlacard() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 330;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d3a020';
  ctx.fillRect(0, 0, 256, 330);
  ctx.strokeStyle = '#191a1a';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 232, 306);
  ctx.fillStyle = '#191a1a';
  ctx.textAlign = 'center';
  ctx.font = "bold 44px 'Arial Narrow', Arial, sans-serif";
  ctx.fillText('PRESSURE', 128, 78, 210);
  ctx.font = "bold 62px 'Arial Narrow', Arial, sans-serif";
  ctx.fillText('DOOR', 128, 142, 210);
  ctx.fillRect(32, 164, 192, 6);
  ctx.font = "bold 46px 'Arial Narrow', Arial, sans-serif";
  ctx.fillText('KEEP', 128, 226, 210);
  ctx.fillText('CLEAR', 128, 282, 210);
  wear(ctx, 256, 330, 'kessler-placard', 2600);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
}

/** Bolted station sign over a door, front normal +Z, 1.74 x 0.4 m. Condensed ivory capitals as on the nameplate. */
function doorSign(s: KesslerSurfaces, title: string, sub: string) {
  const g = new THREE.Group();
  const { box, put, pipe } = fittings(g);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 216;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#243332';
  ctx.fillRect(0, 0, 1024, 216);
  ctx.strokeStyle = '#a69c82';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 188);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5e7c2';
  ctx.font = "bold 112px 'Arial Narrow', Arial, sans-serif";
  ctx.fillText(title, 512, 124, 900);
  ctx.fillStyle = '#c9b993';
  ctx.font = "bold 44px 'Arial Narrow', Arial, sans-serif";
  ctx.fillText(sub, 512, 182, 900);
  wear(ctx, 1024, 216, title, 7000);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  box(s.dark, 0, 0, 0.025, 1.74, 0.4, 0.05);
  put(new THREE.PlaneGeometry(1.7, 0.36), new THREE.MeshStandardMaterial({ map, roughness: 0.82 }), 0, 0, 0.0515);
  for (const x of [-0.81, 0.81]) for (const y of [-0.15, 0.15]) pipe(s.steel, x, y, 0.056, 0.016, 0.01, 'z', 6);
  return g;
}

interface DoorPaint {
  hazard: THREE.MeshStandardMaterial;
  placard: THREE.MeshStandardMaterial;
}

/**
 * The dressing round a working pressure_slide door (2 m x 2.4 m, centred on x = 0), in place of the study's hatch and
 * end wall. Local z = 0 is the back face, END_INSET from the boundary; +Z faces into the room. Nothing enters the 2 m
 * opening or the space behind z = 0, where the door frame and its sliding leaves live.
 */
function pressureDoorSurround(s: KesslerSurfaces, lamp: THREE.Group, paint: DoorPaint, direction: number) {
  const g = new THREE.Group();
  g.name = 'kessler-pressure-door-surround';
  const { box, pipe, put } = fittings(g);
  /** Local +X that lands on the waiting side (world +X) at both ends. */
  const side = -direction;
  const stripe = (w: number, h: number, x: number, y: number, z: number, floor = false) => {
    const geometry = new THREE.PlaneGeometry(w, h);
    const pos = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    // The stripes mirror about the centre line, so the two posts read as one chevron.
    const flip = x < 0 ? -1 : 1;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (flip * (pos.getX(i) + x)) / HAZARD_TILE, (pos.getY(i) + (floor ? 0 : y)) / HAZARD_TILE);
    }
    if (floor) geometry.rotateX(-Math.PI / 2);
    return put(geometry, paint.hazard, x, y, z);
  };

  // Blackened bulkhead plate round the opening, the teal collar and its bright steel lip, as on the study's hatch.
  put(arch(1.98, 4, 0.05, 0.04), s.dark, 0, 0, 0);
  put(arch(1.54, 2.98, 0.2, 0.16), s.paint, 0, 0, 0.04);
  put(arch(1.4, 2.84, 0.14, 0.015), s.steel, 0, 0, 0.2);
  // Hazard paint on the collar's kick zone and lintel, and on the deck before the threshold.
  for (const x of [-1.465, 1.465]) stripe(0.11, 1, x, 0.52, 0.204);
  stripe(2.56, 0.11, 0, 2.905, 0.204);
  stripe(2.6, 0.52, 0, 0.004, 0.3, true);
  for (const x of [-1.465, 1.465]) for (let y = 1.2; y < 2.7; y += 0.35) pipe(s.steel, x, y, 0.212, 0.02, 0.024, 'z', 6);
  for (const x of [-1.94, 1.94]) for (let y = 0.3; y < 4; y += 0.5) pipe(s.trim, x, y, 0.05, 0.02, 0.02, 'z', 6);
  for (const x of [-1.2, -0.4, 0.4, 1.2]) pipe(s.trim, x, 3.955, 0.05, 0.02, 0.02, 'z', 6);

  // The study's flanking columns, rust collars at the clamps.
  for (const x of [-1.67 * 1.28, 1.67 * 1.28]) {
    pipe(s.dark, x, 2, 0.13, 0.11, 4, 'y');
    for (const y of [0.35, 1.9, 3.6]) pipe(s.trim, x, y, 0.13, 0.125, 0.07, 'y');
  }

  // The study's three amber cages, fed by conduit that climbs over the plate.
  for (const [x, y] of [[-1.67, 1.98], [1.67, 1.98], [0, 3.24]] as const) {
    const cage = lamp.clone();
    cage.position.set(x, y, 0.04);
    g.add(cage);
  }
  for (const x of [-1.67, 1.67]) {
    pipe(s.dark, x, 2.965, 0.06, 0.02, 1.55, 'y');
    for (const y of [2.6, 3.3]) box(s.steel, x, y, 0.07, 0.07, 0.025, 0.06);
    box(s.steel, x, 3.82, 0.085, 0.16, 0.16, 0.09);
    pipe(s.dark, x, 3.945, 0.06, 0.02, 0.09, 'y');
  }

  // Where the door leads, above the top cage.
  const [title, sub] = endSign(direction);
  const sign = doorSign(s, title, sub);
  sign.position.set(0, 3.7, 0.04);
  g.add(sign);

  // Waiting side: the warning placard. Track side: a line-pressure gauge on its capillary and isolating valve.
  const px = side * 1.74;
  box(s.steel, px, 1.38, 0.045, 0.3, 0.38, 0.01);
  put(new THREE.PlaneGeometry(0.28, 0.36), paint.placard, px, 1.38, 0.0515);
  for (const dx of [-0.125, 0.125]) for (const dy of [-0.165, 0.165]) pipe(s.trim, px + dx, 1.38 + dy, 0.054, 0.008, 0.006, 'z', 6);
  const gx = -px;
  pipe(s.steel, gx, 1.45, 0.07, 0.078, 0.06, 'z', 24);
  pipe(s.bone, gx, 1.45, 0.1015, 0.064, 0.004, 'z', 24);
  put(new THREE.TorusGeometry(0.07, 0.008, 6, 24), s.dark, gx, 1.45, 0.103);
  box(s.dark, gx, 1.45, 0.106, 0.008, 0.11, 0.004).rotation.z = -0.9 * side;
  pipe(s.steel, gx, 1.45, 0.109, 0.01, 0.006, 'z', 8);
  pipe(s.trim, gx, 0.79, 0.055, 0.011, 1.18, 'y');
  box(s.steel, gx, 0.2, 0.07, 0.08, 0.07, 0.06);
  pipe(s.ochre, gx, 0.2, 0.108, 0.035, 0.012, 'z', 10);
  return g;
}

/**
 * K01 visual study. Positive X is the waiting side. Car B sits west of the platform.
 *
 * `playable` builds the same room for the episode: no solid end walls or static hatches. Instead each end dresses a
 * working pressure_slide door (2 m x 2.4 m at x = 0, z = ±10) whose frame, end wall panels and floor slab the level
 * supplies. Every end face stays at |z| <= END_INSET.
 */
export function buildPlatform(s: KesslerSurfaces, playable = false): THREE.Group {
  const room = new THREE.Group();
  const { box, pipe, put } = fittings(room);
  const lamp = cageLamp(s);
  const port = viewport(s);
  const curve = haunch(4, 0.08);
  const support = haunch(0.16, 0.22);
  const mount = (part: THREE.Group, x: number, y: number, z: number, yaw = 0) => {
    part.position.set(x, y, z);
    part.rotation.y = yaw;
    room.add(part);
  };
  box(s.gasket, 1, -0.17, 0, 6, 0.18, 20);
  box(s.dark, -4, -0.76, 0, 4, 0.14, 20);
  for (let i = 0; i < 10; i++) {
    const z = -9 + i * 2;
    box(s.grate, -1.8, -0.04, z, 0.38, 0.08, 1.99);
    box(s.ochre, -1.47, -0.04, z, 0.25, 0.08, 1.99);
    for (let j = 0; j < 3; j++) {
      const x = -0.45 + 1.78 * j;
      box(s.floor, x, -0.04, z, 1.77, 0.08, 1.992);
      for (const dx of [-0.81, 0.81]) for (const dz of [-0.91, 0.91]) {
        pipe(s.dark, x + dx, 0, z + dz, 0.018, 0.004, 'y', 8);
      }
    }
    box(s.paint, 4.1, 1.91, z, 0.2, 3.82, 2);
    box(s.steel, 3.966, 1.91, z - 1, 0.07, 3.82, 0.09);
    for (const h of [0.15, 1.22, 3.62]) {
      box(h === 0.15 ? s.dark : s.paint, 3.96, h, z, 0.08, h === 0.15 ? 0.3 : 0.13, 2);
      for (let n = 0; n < 7; n++) pipe(s.trim, 3.91, h, z - 0.91 + n * 0.3, 0.019, 0.025, 'x', 6);
    }
    for (let n = 0; n < 9; n++) pipe(s.trim, 3.917, 0.43 + n * 0.37, z - 1, 0.02, 0.034, 'x', 6);
  }
  box(s.dark, -6, 1.6, 0, 0.25, 5.4, 20);
  box(s.dark, -1.5, 4.86, 0, 9, 0.12, 20);
  for (const z of [-8, -4, 0, 4, 8]) {
    put(curve, s.paint, 3, 3.8, z - 2);
    box(s.dark, 0, 4.36, z, 0.53, 0.2, 2.08);
    box(s.steel, 0, 4.23, z, 0.47, 0.08, 2);
    for (const x of [-0.12, 0.12]) pipe(s.tube, x, 4.17, z, 0.047, 1.86, 'z');
    for (const dz of [-0.79, 0.79]) pipe(s.steel, 0, 4.62, z + dz, 0.03, 0.4, 'y');
  }
  for (let i = 0; i < 6; i++) {
    const z = playable && (i === 0 || i === 5) ? Math.sign(i - 2.5) * END_RIB : i * 4 - 10;
    put(support, s.dark, 3, 3.8, z - 0.08);
    box(s.dark, -1.5, 4.69, z, 9, 0.22, 0.16);
    box(s.dark, 3.89, 1.9, z, 0.22, 3.8, 0.16);
    box(s.paint, 3.76, 1.9, z, 0.058, 3.8, 0.28);
    if (i > 0 && i < 5) mount(lamp.clone(), 3.725, 2.3, z, -Math.PI / 2);
    for (let y = 0.34; y < 3.75; y += 0.39) pipe(s.dark, 3.72, y, z, 0.058, 0.024, 'x');
  }
  for (const x of [-3.5, -2.9, -1.8, 1.1, 1.45, 1.78, 2.8, 3.26]) {
    const r = Math.abs(x) > 2 ? 0.149 : 0.081;
    const y = Math.abs(x) > 2 ? 3.95 : 4.21;
    pipe(x === 1.45 ? s.ochre : s.steel, x, y, 0, r, 20, 'z');
    for (let z = -9; z < 10; z += 2) pipe(s.dark, x, y, z, r + 0.03, 0.082, 'z');
  }
  for (let z = -10; z < 10; z += 0.42) {
    if (!playable || Math.abs(z) < 9.6) box(s.trim, 1.45, 4.08, z, 1.02, 0.045, 0.065);
  }
  for (const x of [0.95, 1.95]) box(s.dark, x, 4.14, 0, 0.055, 0.16, 20);
  for (const z of [-8.3, 0.84, 8.2]) mount(port.clone(), 3.99, 2.07, z, -Math.PI / 2);
  const paint: DoorPaint | null = playable ? { hazard: hazardStripes(), placard: doorPlacard() } : null;
  for (const direction of [-1, 1]) {
    const z = 10 * direction;
    const yaw = direction < 0 ? 0 : Math.PI;
    if (paint) {
      mount(pressureDoorSurround(s, lamp, paint, direction), 0, 0, END_INSET * direction, yaw);
      continue;
    }
    box(s.paint, -1, 2, z + direction * 0.12, 10, 6, 0.24);
    mount(buildHatch(), 0, 0, z - direction * 0.014, yaw);
    for (const x of [-1.67, 1.67]) {
      mount(lamp.clone(), x, 1.98, z, yaw);
      pipe(s.dark, x * 1.28, 2, z - direction * 0.14, 0.11, 4, 'y');
    }
    mount(lamp.clone(), 0, 3.24, z, yaw);
  }
  mount(nameplate(s, 'KESSLER DEEP'), 3.91, 2.58, 4, -Math.PI / 2);
  mount(buildWaitingBench(), 3.84, 0, 4, -Math.PI / 2);
  mount(buildTransferOffice(), 3.87, 0, -4, -Math.PI / 2);
  const shade = floorShadows(room);
  shade(3.52, 4, 2.5, 5.2);
  shade(2.87, 3.75, 1.18, 3.6);
  shade(3, -4, 3.2, 5.8);
  for (const z of [-5.63, -4.45, -3.27]) {
    pipe(s.ochre, 1.75, 0.48, z, 0.039, 0.96, 'y');
    pipe(s.steel, 1.75, 0.05, z, 0.1, 0.1, 'y');
  }
  for (const h of [0.42, 0.95]) pipe(s.ochre, 1.75, h, -4.45, 0.038, 2.44, 'z');
  return room;
}
