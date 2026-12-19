import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { commonsFinish, commonsWall } from './commonsHall.ts';
import { breakfastFinish } from './commonsBreakfast.ts';
import { landingWindowWall, UD_COMMONS_WINDOW } from './commonsWindow.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { resolvePalette } from './palettes.ts';
import { lathe, slab } from './shapes.ts';
import { doorSign } from './signage.ts';
import { addCageLamp, canvasTexture, lcg } from './upperIndustryShared.ts';
import { PieceBuilder, WALL_T, WINDOW_HEAD, WINDOW_SILL, boolParam, numParam, strParam, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';

export { UD_COMMONS_WINDOW };

/**
 * The Commons Stair (Episode 4 `U10`) and the view it gives into the Commons (ep04-upper-deck-art D3).
 *
 * - `wall_commons_window`: the Commons' north wall tile with the high window at `8,3,n`. Episode 1's `R02` uses it with
 *   `backed: true` (a dark recess behind the glass, since nothing is built there in that level); Episode 4's view-only
 *   copy `U10C` uses it without, so the glass looks onto `U10`'s landing.
 * - `wall_landing_window`: `U10`'s side of the same opening, on the landing's south wall (`8,2,s`), with a grimy pane,
 *   a deep reveal and a sill to lean on.
 * - `upper_commons_stair`: `U10`'s stair, built on cell `8,1` of the sunken room (floorY -2) in place of its floor: a
 *   top landing at deck level, the upper flight down the west half to the landing, and the lower flight in the east
 *   half, blocked by a collapse and closed by a scissor gate.
 * - `wall_commons_sealed_door`: a Commons portal skin over a shut pressure door with its sign, for `U10C`'s doorways,
 *   which lead nowhere in Episode 4.
 * - `commons_pendant_lamp`: the Commons' amber pendant with its glow driven by a light slot, so a scene can dim it.
 * - `commons_chair_tipped`: a Commons dining chair lying on its side.
 * - `commons_sun_shafts`: the low sun through the display wall's blinds as shafts, motes and skyline haze.
 *
 * Both window tiles cut the same opening: the shared edge is world z = 10, the opening's centre x = 31.85, from 2.88 m
 * to 3.72 m above the Commons floor, clear of the GALLEY board (ends x 31.07) and the wall clock (starts x 32.655).
 */

const PI = Math.PI;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ the stair

/** Inner face of the room's walls in a cell (the walls are 0.25 m thick, inward). */
const IN = 2 - WALL_T;
/** Half the spine wall between the two flights. */
const SPINE = 0.06;
/** Front edge of the top landing, and the foot of the upper flight (= the head of the lower flight; the cell's edge). */
const TOP_Z = -0.75;
const FOOT_Z = 2;
const RISE = 2;
const STEPS = 12;
const TREAD = (FOOT_Z - TOP_Z) / STEPS;
const STEP_H = RISE / STEPS;
/** Bottom of the lower stairwell, below the landing (local y). */
const WELL_Y = -2.2;

/** A box sheared so its top and bottom follow the flight's slope (y rises as z falls). */
function sloped(w: number, h: number, zLen: number, x: number, yAtFoot: number, mat: THREE.Material, pb: PieceBuilder): void {
  const k = -RISE / (FOOT_Z - TOP_Z);
  const zMid = (TOP_Z + FOOT_Z) / 2;
  const shear = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, k, 0, 0, 0, 1, 0, 0, 0, 0, 1);
  const m4 = at(x, yAtFoot + k * (zMid - FOOT_Z) + h / 2, zMid).multiply(shear);
  pb.add(slab(w, h, zLen, 1), mat, m4);
}

/**
 * `U10`'s stair on cell `8,1` (the room's floor is 2 m under deck there, so local y 0 is the landing and y 2 the deck):
 * a top landing at deck level inside the door, the upper flight down the west half to the landing on cell `8,2`, and
 * beside it the lower flight dropping north toward Deck 1, choked by a collapse and closed with a padlocked gate.
 * Screens above the spine and the landing's edge keep the player out of the stairwell.
 */
function commonsStair(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const pal = resolvePalette(p, m);
  const { cream } = commonsFinish(m);

  // Top landing at deck level, from the door to the head of the upper flight. Its face over the stairwell runs down
  // into the well; over the upper flight its top tread closes it.
  pb.add(slab(2 * IN, 0.05, -TOP_Z + 2, 1), m.diamond, at(0, RISE - 0.025, (TOP_Z - 2) / 2));
  pb.add(slab(IN - SPINE, RISE - WELL_Y, 0.03), m.concrete, at((IN + SPINE) / 2, (RISE + WELL_Y) / 2, TOP_Z - 0.016));
  pb.solid(-IN, 0, -2, IN, RISE, TOP_Z, 'metal');

  // Upper flight, west half, from the top landing (y 2) down to the landing (y 0) at the cell's south edge.
  const ux0 = -IN;
  const ux1 = -SPINE;
  const uw = ux1 - ux0;
  const ucx = (ux0 + ux1) / 2;
  for (let i = 0; i < STEPS; i++) {
    const top = (i + 1) * STEP_H;
    const zf = FOOT_Z - i * TREAD;
    const zb = zf - TREAD;
    pb.add(slab(uw - 0.02, 0.05, TREAD - 0.015), m.diamond, at(ucx, top - 0.025, (zf + zb) / 2));
    pb.add(slab(uw - 0.02, STEP_H, 0.03), m.paintDark, at(ucx, top - STEP_H / 2, zf - 0.015));
    pb.add(slab(uw - 0.04, 0.025, 0.05), i === 0 || i === STEPS - 1 ? pal.hazard : m.steelBrushed, at(ucx, top - 0.008, zf - 0.03));
    pb.solid(ux0, 0, zb, ux1, top, zf, 'metal');
  }
  // Wall handrail on brackets along the west wall.
  const railX = -IN + 0.13;
  // Glazed wave tiles climb the same rake as the handrail. A single
  // continuous sheet keeps the crests in register across the grout lines.
  const frieze = canvasTexture(1536, 256, c => {
    c.fillStyle = '#d9c49a';
    c.fillRect(0, 0, 1536, 256);
    for (const [row, shade] of ['#76a8a0', '#336e6f', '#153844'].entries()) {
      for (let i = -1; i < 7; i++) {
        const x = i * 256 + (row % 2) * 128;
        const y = 106 + row * 53;
        c.fillStyle = shade;
        c.beginPath();
        c.arc(x, y + 69, 141, PI, 2 * PI);
        c.lineTo(x + 141, 256);
        c.lineTo(x - 141, 256);
        c.fill();
        c.strokeStyle = '#efcf91';
        c.lineWidth = 5;
        for (let r = 90; r <= 130; r += 20) {
          c.beginPath();
          c.arc(x, y + 69, r, PI, 2 * PI);
          c.stroke();
        }
      }
    }
    for (let x = 0; x <= 1536; x += 128) {
      c.fillStyle = '#1a302d';
      c.fillRect(x, 0, 4, 256);
      c.fillStyle = '#fff5cf88';
      c.fillRect(x + 4, 0, 2, 256);
    }
  });
  const ceramic = new THREE.MeshStandardMaterial({
    map: frieze, emissiveMap: frieze, emissive: 0xffffff, emissiveIntensity: 0.18, roughness: 0.31,
  });
  const length = Math.hypot(FOOT_Z - TOP_Z, RISE);
  const rake = Math.atan2(RISE, FOOT_Z - TOP_Z);
  const mid = (TOP_Z + FOOT_Z) / 2;
  const width = length - 0.46;
  pb.add(new THREE.PlaneGeometry(width, 0.49).rotateZ(rake), ceramic, at(-IN + 0.056, 2.72, mid, 0, PI / 2));
  for (const s of [-1, 1]) {
    pb.add(slab(0.071, 0.034, width + 0.04), m.steelBrushed,
      at(-IN + 0.041, 2.72 + s * 0.26 * Math.cos(rake), mid + s * 0.26 * Math.sin(rake), rake));
  }
  pb.add(cylinderBetween(V(railX, 0.95, FOOT_Z), V(railX, 0.95 + RISE, TOP_Z), 0.026, 14), m.steelBrushed);
  for (const [z, y, run] of [[FOOT_Z, 0.95, 0.39], [TOP_Z, 0.95 + RISE, -0.24]] as const) {
    pb.add(cylinderBetween(V(railX, y, z), V(railX, y, z + run), 0.026, 14), m.steelBrushed);
    pb.add(cylinderBetween(V(railX, y, z + run), V(-IN, y, z + run), 0.026, 14), m.steelBrushed);
    for (const end of [z, z + run]) pb.add(new THREE.SphereGeometry(0.026, 12, 8), m.steelBrushed, at(railX, y, end));
  }
  for (const u of [0.1, 0.5, 0.9]) {
    const z = FOOT_Z - u * (FOOT_Z - TOP_Z);
    const y = 0.95 + u * RISE;
    pb.add(cylinderBetween(V(-IN, y - 0.06, z), V(railX, y - 0.02, z), 0.014, 8), m.steelDark);
    pb.add(new THREE.CylinderGeometry(0.054, 0.054, 0.055, 12), m.steelBrushed, at(-IN + 0.034, y - 0.06, z, 0, 0, PI / 2));
  }

  // A low steel toe board and a full-height lattice let the descending player see the wreckage (E1).
  const spine = new THREE.Shape();
  spine.moveTo(-FOOT_Z, WELL_Y);
  spine.lineTo(-TOP_Z, WELL_Y);
  spine.lineTo(-TOP_Z, RISE + 0.21);
  spine.lineTo(-FOOT_Z, 0.21);
  spine.closePath();
  const spineGeo = new THREE.ExtrudeGeometry(spine, { depth: 2 * SPINE, bevelEnabled: false });
  spineGeo.rotateY(PI / 2);
  spineGeo.translate(-SPINE, 0, 0);
  pb.add(spineGeo, pal.wallAlt);
  sloped(2 * SPINE + 0.04, 0.06, FOOT_Z - TOP_Z, 0, 0.95, pal.trim, pb);
  const lattice = 8;
  for (let i = 0; i < lattice; i++) {
    const z = FOOT_Z - i * (FOOT_Z - TOP_Z) / lattice;
    const dz = (FOOT_Z - TOP_Z) / lattice;
    const base = RISE * i / lattice;
    const rise = RISE / lattice;
    for (const y of [0.21, 1.15]) {
      pb.add(cylinderBetween(V(-0.015, base + y, z), V(-0.015, base + rise + y + 0.94, z - dz), 0.016, 4), m.steel);
      pb.add(cylinderBetween(V(0.015, base + y + 0.94, z), V(0.015, base + rise + y, z - dz), 0.016, 4), m.steel);
      pb.add(new THREE.CylinderGeometry(0.023, 0.023, 0.079, 8), m.steelBrushed,
        at(0, base + y + 0.47 + rise / 2, z - dz / 2, 0, 0, PI / 2));
    }
  }
  sloped(0.05, 0.04, FOOT_Z - TOP_Z, 0, 2.1, m.steelDark, pb);
  for (let u = 0; u <= 1.001; u += 0.25) {
    const z = FOOT_Z - 0.05 - u * (FOOT_Z - TOP_Z - 0.1);
    const y = ((FOOT_Z - z) / (FOOT_Z - TOP_Z)) * RISE;
    pb.add(cylinderBetween(V(0, y + 0.18, z), V(0, y + 2.12, z), 0.022, 8), m.steelDark);
  }
  for (let i = 0; i < STEPS; i++) {
    const top = Math.min(RISE, (i + 1) * STEP_H);
    const zf = FOOT_Z - i * TREAD;
    pb.solid(-SPINE - 0.02, WELL_Y, zf - TREAD, SPINE + 0.02, top + 2.15, zf);
  }

  // Guard along the top landing's edge over the stairwell: rail, kick plate, mesh to head height.
  const gx0 = SPINE;
  const gx1 = IN;
  const gz = TOP_Z + 0.03;
  pb.add(slab(gx1 - gx0, 0.15, 0.02), pal.hazard, at((gx0 + gx1) / 2, RISE + 0.075, gz));
  pb.add(slab(gx1 - gx0 - 0.04, 1.1, 0.02), m.grating, at((gx0 + gx1) / 2, RISE + 0.7, gz));
  pb.add(cylinderBetween(V(gx0, RISE + 1.0, gz), V(gx1, RISE + 1.0, gz), 0.025, 8), m.steelBrushed);
  pb.add(cylinderBetween(V(gx0, RISE + 2.12, gz), V(gx1, RISE + 2.12, gz), 0.02, 6), m.steelDark);
  pb.add(slab(gx1 - gx0 - 0.04, 0.9, 0.02), m.grating, at((gx0 + gx1) / 2, RISE + 1.62, gz));
  for (const x of [gx0 + 0.03, (gx0 + gx1) / 2, gx1 - 0.03]) pb.add(cylinderBetween(V(x, RISE, gz), V(x, RISE + 2.14, gz), 0.02, 6), m.steelDark);
  pb.solid(gx0, RISE, TOP_Z, gx1, RISE + 2.15, TOP_Z + 0.06);

  // Lower flight, east half, dropping north from the landing toward Deck 1 under the top landing.
  const lx0 = SPINE;
  const lx1 = IN;
  const lw = lx1 - lx0;
  const lcx = (lx0 + lx1) / 2;
  const shown = 6;
  for (let j = 0; j < shown; j++) {
    const top = -(j + 1) * STEP_H;
    const zf = FOOT_Z - j * TREAD;
    const zb = zf - TREAD;
    pb.add(slab(lw - 0.02, 0.05, TREAD - 0.015), m.diamond, at(lcx, top - 0.025, (zf + zb) / 2));
    pb.add(slab(lw - 0.02, STEP_H, 0.03), m.paintDark, at(lcx, top + STEP_H / 2, zf - 0.015));
    pb.add(slab(lw - 0.04, 0.025, 0.05), m.steelBrushed, at(lcx, top - 0.008, zb + 0.03));
    pb.add(slab(lw, top - 0.05 - WELL_Y, TREAD), m.concrete, at(lcx, (top - 0.05 + WELL_Y) / 2, (zf + zb) / 2));
  }
  // The well's east lining and floor below the room's walls, and the dark below the landing.
  pb.add(slab(0.04, -WELL_Y, FOOT_Z - TOP_Z), m.concrete, at(IN + 0.02, WELL_Y / 2, (TOP_Z + FOOT_Z) / 2));
  pb.add(slab(lw, 0.05, FOOT_Z - TOP_Z), m.black, at(lcx, WELL_Y, (TOP_Z + FOOT_Z) / 2));
  pb.add(rounded(0.06, 0.06, FOOT_Z - TOP_Z, 0.01, 1), m.steelBrushed, at(IN - 0.06, -1.0, (TOP_Z + FOOT_Z) / 2, -Math.atan2(RISE, FOOT_Z - TOP_Z)));

  // The collapse: the landing's fire shutter came down buckled, ceiling panels and a cable tray fell on it, and the
  // lower flight is buried from the sixth step.
  const shutterZ = TOP_Z + 0.08;
  pb.add(rounded(lw, 0.3, 0.32, 0.03, 1), m.steelDark, at(lcx, -0.18, TOP_Z + 0.16));
  for (let k = 0; k < 9; k++) {
    const y = -0.42 - k * 0.11;
    const bow = Math.sin((k / 8) * PI) * 0.18;
    pb.add(slab(lw - 0.06, 0.1, 0.025), k % 2 ? m.steelBrushed : m.steel, at(lcx, y, shutterZ + bow, 0.08 * Math.sin(k * 1.7), 0, 0.03 * (k - 4)));
  }
  const heapZ0 = TOP_Z + 0.1;
  const heapZ1 = FOOT_Z - shown * TREAD + 0.15;
  const heapTop = (z: number): number => {
    const u = (z - heapZ0) / (heapZ1 - heapZ0);
    return 0.15 - u * 1.25;
  };
  // Big ceiling panels leaning across the flight.
  for (let k = 0; k < 4; k++) {
    const z = heapZ0 + (k + 0.6) * ((heapZ1 - heapZ0) / 4.4);
    pb.add(rounded(rng.range(0.9, 1.4), 0.03, rng.range(0.6, 0.95), 0.01, 1), k % 2 ? cream : m.paintDark,
      at(lcx + rng.range(-0.3, 0.3), heapTop(z) - 0.1, z, rng.range(-0.9, -0.35), rng.range(-0.6, 0.6), rng.range(-0.35, 0.35)));
  }
  // A cable tray from the ceiling of Deck 1, wedged corner to corner, with its cables hanging out.
  const trayA = V(lx0 + 0.15, -1.2, heapZ1 - 0.1);
  const trayB = V(lx1 - 0.1, 0.25, heapZ0 + 0.1);
  for (const dx of [-0.14, 0.14]) pb.add(cylinderBetween(trayA.clone().add(V(dx, 0, 0)), trayB.clone().add(V(dx, 0, 0)), 0.018, 6), m.steelDark);
  for (let u = 0.05; u < 1; u += 0.12) {
    const c = trayA.clone().lerp(trayB, u);
    pb.add(slab(0.3, 0.015, 0.03), m.steelDark, at(c.x, c.y, c.z));
  }
  for (let k = 0; k < 5; k++) {
    const c = trayA.clone().lerp(trayB, 0.2 + k * 0.15);
    pb.add(cylinderBetween(c, V(c.x + rng.range(-0.3, 0.2), c.y - rng.range(0.3, 0.8), c.z + rng.range(-0.2, 0.2)), 0.012, 5), m.cable);
  }
  // A length of fallen duct.
  pb.add(cylinderBetween(V(lx0 + 0.2, -0.7, heapZ0 + 0.25), V(lx1 - 0.25, -0.35, heapZ1 - 0.35), 0.16, 12), m.steelBrushed);
  // Rubble over all of it.
  for (let k = 0; k < 46; k++) {
    const z = rng.range(heapZ0, heapZ1);
    const s = rng.range(0.06, 0.28);
    pb.add(rounded(s, s * rng.range(0.4, 0.9), s * rng.range(0.6, 1.3), 0.012, 1), rng.pick([m.concrete, m.paintDark, m.steel, cream]),
      at(rng.range(lx0 + 0.1, lx1 - 0.1), heapTop(z) + rng.range(-0.25, 0.02), z, rng.range(-0.6, 0.6), rng.range(0, PI), rng.range(-0.6, 0.6)));
  }
  pb.add(slab(lw - 0.04, 1.0, heapZ1 - heapZ0), m.black, at(lcx, -1.7, (heapZ0 + heapZ1) / 2));
  // The sheared stringer lies across the return flight with the broken rail folded under it.
  const beam = at(lcx, 0.22, 1.05, -0.27, 0.14, 0.66);
  pb.add(slab(1.96, 0.17, 0.024), m.steel, beam);
  for (const y of [-0.09, 0.09]) pb.add(slab(1.96, 0.022, 0.15), m.steelBrushed, beam.clone().multiply(at(0, y, 0)));
  for (const x of [-0.9, -0.81, 0.81, 0.9]) {
    pb.add(new THREE.CylinderGeometry(0.022, 0.022, 0.046, 6), m.steelDark, beam.clone().multiply(at(x, 0, 0, PI / 2)));
  }
  const broken = new THREE.CatmullRomCurve3([V(IN - 0.09, 0.85, 1.9), V(IN - 0.09, 0.65, 1.52),
    V(1.18, 0.08, 1.44), V(0.67, -0.17, 1.41), V(0.44, -0.43, 1.16)]);
  pb.add(new THREE.TubeGeometry(broken, 16, 0.027, 10), m.steelBrushed);
  const red = addCageLamp(pb, at(IN - 0.05, 1.17, 0.62, 0, -PI / 2), 0xff3a1e, 2);
  pb.light([red.pos.x - 0.12, red.pos.y, red.pos.z], 'emergency', -PI / 2, undefined,
    { aim: [-0.62, -0.75, 0.24], embedded: true, emissive: red.bulb, cone: 70, fill: { ahead: 0.38, share: 0.7 } });

  // Scissor gate across the head of the lower flight, padlocked, with the closure tag.
  const gzL = FOOT_Z - 0.04;
  const gateH = 2.4;
  pb.add(slab(lw, 0.05, 0.06), m.steelDark, at(lcx, gateH - 0.025, gzL));
  pb.add(slab(lw, 0.03, 0.06), m.steelDark, at(lcx, 0.015, gzL));
  const bays = 6;
  for (let k = 0; k <= bays; k++) {
    const x = lx0 + 0.04 + ((lw - 0.08) * k) / bays;
    pb.add(slab(0.025, gateH - 0.05, 0.025), m.steel, at(x, gateH / 2, gzL));
    if (k === bays) break;
    const xn = lx0 + 0.04 + ((lw - 0.08) * (k + 1)) / bays;
    for (const [a, b] of [[0.06, gateH - 0.1], [gateH - 0.1, 0.06]] as const) {
      pb.add(cylinderBetween(V(x, a, gzL + 0.015), V(xn, (a + b) / 2, gzL + 0.015), 0.008, 4), m.steel);
      pb.add(cylinderBetween(V(x, (a + b) / 2, gzL + 0.015), V(xn, b, gzL + 0.015), 0.008, 4), m.steel);
    }
  }
  pb.add(slab(0.23, 0.058, 0.048), m.steelDark, at(lx0 + 0.09, 1.12, gzL + 0.04));
  pb.add(rounded(0.078, 0.098, 0.04, 0.009, 2), m.steelBrushed, at(lx0 + 0.12, 1.044, gzL + 0.084));
  pb.add(new THREE.TorusGeometry(0.03, 0.008, 6, 12), m.steelBrushed, at(lx0 + 0.12, 1.1, gzL + 0.075));
  const notice = new THREE.MeshStandardMaterial({ map: canvasTexture(512, 320, (ctx) => {
    ctx.fillStyle = '#e8ddc4';
    ctx.fillRect(0, 0, 512, 320);
    ctx.strokeStyle = ctx.fillStyle = '#201e18';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 300);
    ctx.textAlign = 'center';
    ctx.font = 'bold 112px Arial, sans-serif';
    ctx.fillText('STAIR', 256, 140);
    ctx.fillText('CLOSED', 256, 266);
  }), roughness: 0.56 });
  // Readable on descent and from the landing side of the gate.
  for (const mount of [at(lcx, 1.45, gzL + 0.048), at(-0.053, 1.8, FOOT_Z - 0.39, 0, -PI / 2)]) {
    pb.add(rounded(0.56, 0.356, 0.022, 0.01, 1), m.steel, mount);
    pb.add(new THREE.PlaneGeometry(0.544, 0.34), notice, mount.clone().multiply(at(0, 0, 0.016)));
    for (const x of [-0.246, 0.246]) for (const y of [-0.145, 0.145]) {
      pb.add(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 6), m.steelBrushed, mount.clone().multiply(at(x, y, 0.017, PI / 2)));
    }
  }
  pb.solid(lx0, 0, FOOT_Z - 0.08, lx1, gateH, FOOT_Z);

  // Walk graph: the top landing, every tread of the upper flight (zig-zag, nodes closer than 0.5 m merge), the foot.
  pb.nav(0.6, RISE, -1.4);
  pb.nav(-0.9, RISE, -1.2);
  for (let i = 0; i < STEPS; i++) pb.nav(ucx + (i % 2 ? 0.35 : -0.35), (i + 1) * STEP_H, FOOT_Z - (i + 0.5) * TREAD);
  pb.socket('floor_center', [0, RISE, -1.4], [0, 0, -1], 'floor');
  return pb.build();
}

/** Sunrise over the water, like the breakfast room's illuminated skyline.
 * The brass edge is worn through to the cream undercoat at the corners. */
function commonsEnamel() {
  const map = canvasTexture(1024, 256, c => {
    c.fillStyle = '#163c3b';
    c.fillRect(0, 0, 1024, 256);
    c.lineWidth = 4;
    c.strokeStyle = '#c29559';
    c.strokeRect(16, 16, 992, 224);
    c.fillStyle = '#edbb70';
    c.beginPath();
    c.arc(148, 137, 62, Math.PI, 2 * Math.PI);
    c.fill();
    for (let k = 0; k < 4; k++) c.fillRect(62 + k * 14, 146 + k * 16, 172 - k * 28, 8);
    c.fillRect(268, 45, 4, 166);
    c.fillStyle = '#f4e3bf';
    c.font = 'bold 112px Georgia, serif';
    c.fillText('COMMONS', 314, 164, 646);
    const random = lcg(140);
    for (let j = 0; j < 800; j++) {
      const x = 1024 * random();
      const inset = 29 * random() ** 3;
      c.fillStyle = j % 3 ? '#eedfc452' : '#66371d80';
      c.fillRect(x, j % 2 ? inset : 255 - inset, 1 + random() * 6, 1 + random() * 2);
    }
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.4, emissive: 0xffdb9e, emissiveMap: map, emissiveIntensity: 0.18 });
}

/** Landing face, looking south. Keep the shared glass and the sill free across the entire opening. */
function landingTrim(m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const { green } = commonsFinish(m);
  const bronze = new THREE.MeshStandardMaterial({ color: 0xb58649, metalness: 0.62, roughness: 0.36 });
  const screw = new THREE.CylinderGeometry(0.013, 0.013, 0.009, 6);
  const centre = UD_COMMONS_WINDOW.x - 32;
  pb.add(rounded(1.96, 0.52, 0.078, 0.024, 1), bronze, at(centre, 2.46, 1.711));
  pb.add(new THREE.PlaneGeometry(1.9, 0.475), commonsEnamel(), at(centre, 2.46, 1.667, 0, PI));
  // Dark louvres under the pipe heads, carried by a pair of flanged uprights.
  pb.add(slab(2.91, 0.66, 0.083), green, at(0, 3.55, 1.703));
  pb.add(slab(2.78, 0.53, 0.018), m.steelDark, at(0, 3.55, 1.651));
  for (let k = -2; k <= 2; k++) {
    pb.add(slab(2.76, 0.027, 0.12), m.steelBrushed, at(0, 3.55 + k * 0.094, 1.601, -0.43));
  }
  for (const s of [-1, 1]) {
    const x = s * 1.51;
    // Fluted shades and bronze end caps frame the descent in both directions.
    const glass = new THREE.MeshStandardMaterial({ color: 0xffdfac, emissive: 0xffd498, emissiveIntensity: 0.68 });
    for (const z of [-1.19, 1.12]) {
      pb.add(slab(0.093, 0.904, 0.284), green, at(s * 1.683, 2.277, z));
      pb.add(new THREE.CylinderGeometry(0.092, 0.092, 0.733, 12), glass, at(s * 1.638, 2.277, z));
      for (const y of [1.892, 2.662]) pb.add(new THREE.CylinderGeometry(0.109, 0.109, 0.06, 12), bronze, at(s * 1.638, y, z));
      for (const dz of [-0.067, 0, 0.067]) {
        pb.add(slab(0.016, 0.731, 0.012), bronze, at(s * (dz ? 1.574 : 1.547), 2.277, z + dz));
      }
    }
    pb.add(slab(0.113, 5.19, 0.126), green, at(x, 2.595, 1.673));
    pb.add(slab(0.147, 5.19, 0.031), m.steelBrushed, at(x, 2.595, 1.601));
    for (const y of [0.29, 1.03, 1.91, 2.82, 3.91, 4.76]) {
      pb.add(slab(0.17, 0.114, 0.05), green, at(x, y, 1.576));
      pb.add(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 6), bronze, at(x, y, 1.547, PI / 2));
    }
    // Wrap the old green chair rail around both sides of the landing.
    pb.add(slab(0.064, 0.163, 3.28), green, at(s * 1.702, 1.032, -0.1));
    pb.add(slab(0.035, 0.022, 3.28), bronze, at(s * 1.662, 1.09, -0.1));
    for (const z of [-1.58, 0, 1.38]) {
      pb.add(slab(0.063, 0.234, 0.088), m.steelBrushed, at(s * 1.671, 1.032, z));
      pb.add(screw, bronze, at(s * 1.635, 1.032, z, 0, 0, PI / 2));
    }
    pb.add(slab(1.735, 0.403, 0.016), green, at(s * 0.87, 0.32, 1.739));
    pb.add(rounded(0.026, 0.69, 3.5, 0.008, 1), green, at(s * 1.713, 0.464, -0.04));
    pb.add(slab(0.039, 0.038, 3.5), m.steelBrushed, at(s * 1.71, 0.82, -0.04));
    for (const x of [0.05, 1.62]) for (const y of [0.17, 0.477]) {
      pb.add(screw, m.steelBrushed, at(s * x, y, 1.728, PI / 2));
    }
  }
  // Raised bronze 10 to the player's right. The zero has a slightly flattened oval section.
  const oval = new THREE.TorusGeometry(0.089, 0.017, 8, 28).scale(0.74, 1.23, 1);
  pb.add(oval, bronze, at(-1.3, 1.35, 1.734));
  pb.add(rounded(0.032, 0.25, 0.032, 0.005, 1), bronze, at(-1.14, 1.35, 1.734));
  pb.add(slab(0.069, 0.028, 0.03), bronze, at(-1.12, 1.448, 1.734, 0, 0, -0.48));
  pb.add(slab(0.094, 0.023, 0.033), bronze, at(-1.14, 1.235, 1.734));
  pb.add(rounded(0.2, 0.26, 0.07, 0.012, 1), m.steelBrushed, at(-1.22, 1.78, 1.717));
  const lamp = addCageLamp(pb, at(-1.22, 1.78, 1.682, 0, PI), 0xffe6b9, 1.8);
  pb.add(cylinderBetween(V(-1.22, 2.48, 1.662), V(-1.22, 5.2, 1.662), 0.014, 8), m.steelDark);
  for (const y of [2.49, 3.72, 4.85]) pb.add(slab(0.055, 0.04, 0.112), m.steelBrushed, at(-1.22, y, 1.696));
  pb.light([lamp.pos.x, lamp.pos.y, lamp.pos.z - 0.1], 'wall', PI, undefined,
    { embedded: true, emissive: lamp.bulb, aim: [0.42, -0.88, -0.21], cone: 72, fill: { ahead: 0.24, share: 0.48 } });
  // Reflected morning light starts on the stair side of the sealed pane.
  pb.light([-0.15, 1.32, 1.37], 'wall', PI, undefined,
    { embedded: true, aim: [0, -0.98, -0.2], cone: 73, fill: { ahead: 0.16, share: 0.48 } });
  return pb.build();
}

// ------------------------------------------------------------------ sealed doorways in the view-only Commons

/**
 * A Commons doorway that leads nowhere in this level: the portal skin (`commons_portal`) over a shut pressure door,
 * with its door sign. `title`, `sub` and `style` are the sign's (`door_sign`); `glass` gives the leaves glazed panels
 * (the admin lobby's glass slide).
 */
function sealedDoorWall(p: PieceParams, rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const pal = resolvePalette(p, m);
  const h = numParam(p, 'height', 4);
  const glass = boolParam(p, 'glass', false);
  // Back the sealed opening behind the leaves so the panel faces and glazing remain visible.
  pb.add(slab(4, h + 0.1, 0.085), m.steelDark, at(0, h / 2, -1.948));
  const skin = commonsWall(m, h, true);
  for (const c of [...skin.object.children]) pb.object.add(c);
  // Jambs and head inside the arch, and two leaves shut on the centre line.
  for (const s of [-1, 1]) pb.add(rounded(0.28, 2.74, 0.24, 0.02, 1), m.steelBrushed, at(s * 1.14, 1.37, -1.84));
  pb.add(rounded(2.56, 0.34, 0.24, 0.02, 1), m.steelBrushed, at(0, 2.57, -1.84));
  const leafZ = -1.86;
  for (const s of [-1, 1]) {
    const x = s * 0.5;
    pb.add(rounded(0.995, 2.4, 0.06, 0.012, 1), pal.doorPanel, at(x, 1.2, leafZ));
    pb.add(slab(0.86, 0.12, 0.012), m.steelDark, at(x, 0.2, leafZ + 0.034));
    if (glass) {
      pb.add(slab(0.78, 1.7, 0.01), m.black, at(x, 1.35, leafZ + 0.033));
      pb.add(slab(0.8, 0.03, 0.014), m.steelBrushed, at(x, 0.49, leafZ + 0.035));
    } else {
      pb.add(slab(0.32, 0.46, 0.01), m.black, at(x - s * 0.1, 1.62, leafZ + 0.033));
      pb.add(rounded(0.36, 0.5, 0.016, 0.01, 1), m.steelBrushed, at(x - s * 0.1, 1.62, leafZ + 0.03));
    }
    pb.add(slab(0.03, 0.5, 0.02), m.steelBrushed, at(s * 0.06, 1.05, leafZ + 0.04));
  }
  pb.add(slab(0.012, 2.4, 0.07), m.black, at(0, 1.2, leafZ));
  // Status lamp on the right jamb: dead red.
  pb.add(rounded(0.07, 0.1, 0.03, 0.008, 1), m.paintDark, at(1.14, 1.35, -1.71));
  pb.add(slab(0.04, 0.05, 0.006), lockLamp(), at(1.14, 1.36, -1.693));

  const title = strParam(p, 'title', '');
  if (title) {
    const sign = doorSign({ title, sub: strParam(p, 'sub', ''), style: strParam(p, 'style', 'light'), y: numParam(p, 'signY', 3.25) }, rng, m);
    const mount = new THREE.Group();
    mount.position.set(0, 0, -1.69);
    mount.rotation.y = PI;
    mount.add(sign.object);
    pb.dynamic(mount);
  }
  pb.solid(-2, 0, -2, 2, h, -2 + WALL_T);
  pb.keepout({ min: [-1.42, 0, -1.75], max: [1.42, 2.9, -1.64] });
  return pb.build();
}

let lockLampMat: THREE.MeshStandardMaterial | null = null;
function lockLamp(): THREE.MeshStandardMaterial {
  lockLampMat ??= new THREE.MeshStandardMaterial({ name: 'ud-door-lock-lamp', color: 0x2a0806, emissive: 0xff2a14, emissiveIntensity: 0.9 });
  return lockLampMat;
}

// The low return under the radio survives the closure. A full-height extractor here would cover the booth.
function closedPass(m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const { green, cream } = commonsFinish(m);
  pb.add(slab(0.69, 0.86, 1.36), green, at(1.82, 0.43, -1.11));
  pb.add(rounded(0.78, 0.065, 1.4, 0.022, 2), m.steelBrushed, at(1.82, 0.888, -1.12));
  pb.add(rounded(0.61, 0.64, 0.024, 0.011, 1), cream, at(1.88, 0.46, -1.796));
  pb.add(slab(0.25, 0.025, 0.045), m.steelBrushed, at(1.88, 0.707, -1.83));
  pb.solid(1.43, 0, -1.82, 2.21, 0.92, -0.42, 'metal');
  // Five pressed steel lids over the breakfast pans and their upright utensils.
  const bay = (3.8 - 1.07) / 5;
  for (let i = 0; i < 5; i++) {
    const x = 1.9 - 0.067 - (i + 0.5) * bay;
    pb.add(rounded(bay - 0.009, 0.218, 0.636, 0.04, 2), m.steelBrushed, at(x, 1.059, 0.014));
    for (const dx of [-0.053, 0.053]) pb.add(slab(0.012, 0.039, 0.023), m.steel, at(x + dx, 1.183, 0.012));
    pb.add(rounded(0.127, 0.014, 0.026, 0.006, 1), m.steelDark, at(x, 1.204, 0.012));
  }
  return pb.build();
}

// ------------------------------------------------------------------ pendants and a chair

/**
 * The Commons amber pendant (`pendant_light` with `shade: amber`, the same pressed bell) whose bulb is a `pendant`
 * light slot driving the lamp's own glow, so the room's `lights` can dim or kill it. `count` lamps `spacing` apart
 * along x, `drop` below the ceiling (`ceiling` is filled in by the level).
 */
function pendantLamp(p: PieceParams, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const { amber } = commonsFinish(m);
  const ceiling = numParam(p, 'ceiling', 4);
  const drop = numParam(p, 'drop', 1.56);
  const n = Math.max(1, Math.round(numParam(p, 'count', 1)));
  const gap = numParam(p, 'spacing', 1.25);
  const y = ceiling - drop;
  const wire = ceiling - y - 0.352;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * gap;
    const glow = new THREE.MeshStandardMaterial({ name: 'ud-commons-opal', color: 0x51402a, emissive: 0xffbc67, emissiveIntensity: 1.35 });
    pb.add(new THREE.CylinderGeometry(0.082, 0.064, 0.046, 14), m.steelDark, at(x, ceiling - 0.023, 0));
    pb.add(new THREE.CylinderGeometry(0.007, 0.007, wire, 6), m.cable, at(x, ceiling - wire / 2, 0));
    pb.add(lathe([[0.06, 0.24], [0.052, 0.34], [0.036, 0.36], [0, 0.36]], 16), m.steelDark, at(x, y, 0));
    pb.add(lathe([[0.255, 0], [0.271, 0.004], [0.271, 0.014], [0.26, 0.018], [0.246, 0.09], [0.214, 0.15],
      [0.162, 0.19], [0.093, 0.215], [0.076, 0.23], [0.075, 0.26], [0.048, 0.265]], 28), amber, at(x, y, 0));
    pb.add(lathe([[0, 0.165], [0.13, 0.154], [0.205, 0.102], [0.252, 0]], 24), glow, at(x, y, 0));
    pb.add(new THREE.SphereGeometry(0.079, 12, 8), glow, at(x, y + 0.068, 0));
    pb.light([x, y + 0.02, 0], 'pendant', 0, undefined, { embedded: true, emissive: glow });
  }
  return pb.build();
}

/** The Commons' bent-tube dining chair, knocked over onto its left side; its seat faces -x. */
function tippedChair(m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const { olive } = breakfastFinish(m);
  const tip = at(0, 0.236, 0, 0, 0, PI / 2);
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, local?: THREE.Matrix4): void => {
    pb.add(g, mat, local ? tip.clone().multiply(local) : tip);
  };
  for (const s of [-1, 1]) {
    const x = s * 0.191;
    add(cylinderBetween(V(x, 0.02, -0.203), V(x, 0.431, -0.145), 0.014, 7), m.steelBrushed);
    add(cylinderBetween(V(x, 0.02, 0.21), V(x, 0.431, 0.154), 0.014, 7), m.steelBrushed);
    add(cylinderBetween(V(x, 0.421, -0.184), V(x, 0.421, 0.18), 0.014, 7), m.steelBrushed);
  }
  const bend = new THREE.CatmullRomCurve3([
    V(-0.191, 0.42, 0.168), V(-0.221, 0.56, 0.193), V(-0.221, 0.857, 0.24), V(-0.182, 0.91, 0.246),
    V(0.182, 0.91, 0.246), V(0.221, 0.857, 0.24), V(0.221, 0.56, 0.193), V(0.191, 0.42, 0.168),
  ]);
  add(new THREE.TubeGeometry(bend, 20, 0.015, 7), m.steelBrushed);
  add(rounded(0.438, 0.067, 0.413, 0.032, 1), olive, at(0, 0.4565, -0.014));
  add(rounded(0.419, 0.284, 0.059, 0.029, 1), olive, at(0, 0.755, 0.21, 0.15));
  pb.solid(-0.93, 0, -0.23, 0, 0.46, 0.27, 'rubber');
  return pb.build();
}

// ------------------------------------------------------------------ the low sun through the display wall

/**
 * The window seat painting's light (`window-seat.png`): low gold sun through the display wall's blinds, seen from the
 * landing as shafts in the Commons' dusty air, with motes turning in them and a haze over the skyline.
 *
 * It traces the same light `commonsDaylight.ts` projects onto the furniture and deck, so the shafts land on the
 * stripes: the panel's inner face is this piece's z = 0 (place it at world z 25.75, x 24, rot 0); a point `depth` in
 * from the panel traces back to it `0.54 * depth` toward -x and `0.515 * depth` up; mullions on even x; panes from
 * `inner` to `outer` either side of the sealed door. Below `slats` the blinds are open, above it the light comes
 * through in sheets between slats. Everything is additive, unlit, shadowless and ignored by rays: 3 draws.
 */
const SUN_SKEW = 0.54;
const SUN_DROP = 0.515;
const SUN_TINT = new THREE.Vector3(1.0, 0.665, 0.31);

const SHAFT_VERT = /* glsl */ `
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const SHAFT_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  uniform vec3 uTint;
  uniform vec3 uPanes;
  varying vec3 vLocal;
  void main() {
    float depth = -vLocal.z;
    float bay = vLocal.x - depth * ${SUN_SKEW.toFixed(3)};
    float penumbra = 0.02 + 0.012 * max(depth, 0.0);
    float stop = abs(bay);
    float edge = bay < 0.0 ? uPanes.y : uPanes.z;
    float panes = smoothstep(uPanes.x, uPanes.x + penumbra, stop) * (1.0 - smoothstep(edge, edge + penumbra, stop));
    float mullion = abs(mod(bay + 1.0, 2.0) - 1.0);
    panes *= smoothstep(0.057, 0.057 + penumbra * 2.0, mullion);
    // Brightest just inside the glass, thinning into the room; gone where the sheet meets the deck.
    float fade = smoothstep(0.0, 0.35, depth) * exp(-depth * 0.32) * smoothstep(0.0, 0.3, vLocal.y);
    // Slow drift in the dust's density, so the light looks like it hangs in air rather than on glass.
    float drift = 0.72 + 0.28 * sin(bay * 2.3 + depth * 1.4 + uTime * 0.13) * sin(vLocal.y * 3.7 - depth * 0.8 - uTime * 0.09);
    gl_FragColor = vec4(uTint * uStrength * panes * fade * drift, 1.0);
  }`;

function softDot(): THREE.Texture {
  return canvasDot ??= ((): THREE.Texture => {
    if (typeof document === 'undefined') {
      const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      t.needsUpdate = true;
      return t;
    }
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
}
let canvasDot: THREE.Texture | null = null;

/** Warm haze over the skyline: low and strongest where the sun sits behind the towers, thin by the blind head. */
function hazeTexture(): THREE.Texture {
  return hazeTex ??= ((): THREE.Texture => {
    if (typeof document === 'undefined') {
      const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
      t.needsUpdate = true;
      return t;
    }
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const v = ctx.createLinearGradient(0, 0, 0, 64);
    v.addColorStop(0, 'rgba(255,255,255,0.08)');
    v.addColorStop(0.55, 'rgba(255,255,255,0.55)');
    v.addColorStop(0.72, 'rgba(255,255,255,0.7)');
    v.addColorStop(1, 'rgba(255,255,255,0.3)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 128, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
}
let hazeTex: THREE.Texture | null = null;

function noRays<T extends THREE.Object3D>(o: T): T {
  o.userData['noShadow'] = true;
  o.castShadow = false;
  o.receiveShadow = false;
  o.raycast = () => {};
  return o;
}

function sunShafts(p: PieceParams, rng: Rng): PieceOutput {
  const pb = new PieceBuilder();
  const inner = numParam(p, 'inner', 2.1);
  const outer = numParam(p, 'outer', 9.87);
  const west = numParam(p, 'west', outer);
  const sill = numParam(p, 'sill', WINDOW_SILL);
  const head = numParam(p, 'head', WINDOW_HEAD);
  const slatFrom = numParam(p, 'slats', head - 8 * 0.084);
  const strength = numParam(p, 'strength', 0.035);
  /** World x of the piece: the slats' tilt follows world x in `commonsDaylight.ts`. Place it on an even x. */
  const worldX = numParam(p, 'worldX', 24);

  // Sheets: a few through the open lower blinds, then one per slat gap, each from the panel down to the deck.
  const rises: number[] = [];
  for (let r = sill + 0.07; r < slatFrom - 0.02; r += 0.2) rises.push(r);
  const sides: Array<[number, number]> = [[-west, -inner], [inner, outer]];
  const pos: number[] = [];
  const index: number[] = [];
  const quad = (x0: number, x1: number, r: number): void => {
    const d = r / SUN_DROP;
    const i = pos.length / 3;
    pos.push(x0, r, -0.06, x1, r, -0.06, x1 + SUN_SKEW * d, 0, -0.06 - d, x0 + SUN_SKEW * d, 0, -0.06 - d);
    index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (const [x0, x1] of sides) {
    for (const r of rises) quad(x0, x1, r);
    // The slats tilt with the bay (commonsDaylight's 0.026 per metre): take the gaps at the side's middle.
    const mid = worldX + (x0 + x1) / 2;
    for (let k = Math.ceil((slatFrom + 0.026 * mid) / 0.084); k * 0.084 - 0.026 * mid < head; k++) quad(x0, x1, k * 0.084 - 0.026 * mid);
  }
  const sheets = new THREE.BufferGeometry();
  sheets.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sheets.setIndex(index);
  const uniforms = { uTime: { value: 0 }, uStrength: { value: strength }, uTint: { value: SUN_TINT.clone() }, uPanes: { value: new THREE.Vector3(inner, west, outer) } };
  const shaftMat = new THREE.ShaderMaterial({
    name: 'commons-sun-shafts', uniforms, vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const shafts = noRays(new THREE.Mesh(sheets, shaftMat));
  shafts.renderOrder = 6;
  pb.dynamic(shafts);

  // Haze over the skyline, one card per bay between the mullions, between the screens and the blinds.
  const cards: THREE.BufferGeometry[] = [];
  for (const [x0, x1] of sides) {
    for (let a = Math.floor(x0 / 2) * 2; a < x1; a += 2) {
      const lo = Math.max(a, x0) + 0.075;
      const hi = Math.min(a + 2, x1) - 0.075;
      if (hi - lo < 0.2) continue;
      const g = new THREE.PlaneGeometry(hi - lo, head - sill).rotateY(PI);
      g.translate((lo + hi) / 2, (head + sill) / 2, -0.012);
      cards.push(g);
    }
  }
  const hazeGeo = mergeGeometries(cards, false);
  for (const g of cards) g.dispose();
  if (hazeGeo) {
    const hazeMat = new THREE.MeshBasicMaterial({
      name: 'commons-sun-haze', map: hazeTexture(), color: new THREE.Color(1.0, 0.6, 0.27).multiplyScalar(numParam(p, 'haze', 0.32)),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    const haze = noRays(new THREE.Mesh(hazeGeo, hazeMat));
    haze.renderOrder = 5;
    pb.dynamic(haze);
  }

  // Motes in the light, each on a slow loop of its own, kept inside the beam they started in.
  const count = Math.max(0, Math.round(numParam(p, 'dust', 240)));
  const base = new Float32Array(count * 3);
  const phase = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [x0, x1] = rng.pick(sides);
    const r = rng.range(sill + 0.1, head - 0.05);
    const d = rng.range(0.25, (r / SUN_DROP) * 0.85);
    base[i * 3] = rng.range(x0 + 0.1, x1 - 0.1) + SUN_SKEW * d;
    base[i * 3 + 1] = r - SUN_DROP * d;
    base[i * 3 + 2] = -0.06 - d;
    for (let k = 0; k < 3; k++) phase[i * 3 + k] = rng.range(0, PI * 2);
  }
  if (count) {
    const live = new THREE.BufferAttribute(base.slice(), 3);
    live.setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', live);
    geo.computeBoundingSphere();
    if (geo.boundingSphere) geo.boundingSphere.radius += 0.3;
    const moteMat = new THREE.PointsMaterial({
      name: 'commons-sun-motes', color: new THREE.Color(1.0, 0.78, 0.5), size: numParam(p, 'moteSize', 0.03), sizeAttenuation: true,
      map: softDot(), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const motes = noRays(new THREE.Points(geo, moteMat));
    motes.renderOrder = 7;
    pb.dynamic(motes);
    const arr = live.array as Float32Array;
    pb.tick((t) => {
      for (let i = 0; i < count; i++) {
        const j = i * 3;
        arr[j] = base[j]! + 0.05 * Math.sin(t * 0.19 + phase[j]!);
        arr[j + 1] = base[j + 1]! + 0.035 * Math.sin(t * 0.11 + phase[j + 1]!) + 0.012 * Math.sin(t * 0.7 + phase[j]!);
        arr[j + 2] = base[j + 2]! + 0.05 * Math.sin(t * 0.15 + phase[j + 2]!);
      }
      live.needsUpdate = true;
    });
  }
  pb.tick((t) => {
    uniforms.uTime.value = t;
  });
  return pb.build();
}

// ------------------------------------------------------------------ definitions

const structure = (id: string, generate: PieceDef['generate']): PieceDef => ({ id, family: 'structure', footprint: [1, 1], generate });
const prop = (id: string, generate: PieceDef['generate']): PieceDef => ({ id, family: 'prop', footprint: [0, 0], generate });

export const sharedPendant = prop('commons_pendant_lamp', (p, _rng, m) => pendantLamp(p, m));
export const sealedCommonsDoor = structure('wall_commons_sealed_door', (p, rng, m) => sealedDoorWall(p, rng, m));

/** Episode 4's side of the Commons Stair. Both episodes use wall_commons_window from the shared kit. */
export const UPPER_COMMONS_PIECES: readonly PieceDef[] = [
  structure('wall_landing_window', (p, _rng, m) => landingWindowWall(p, m)),
  structure('upper_commons_stair', (p, rng, m) => commonsStair(p, rng, m)),
  prop('upper_landing_trim', (_p, _rng, m) => landingTrim(m)),
  prop('upper_closed_pass', (_p, _rng, m) => closedPass(m)),

  prop('commons_chair_tipped', (_p, _rng, m) => tippedChair(m)),
  prop('commons_sun_shafts', (p, rng) => sunShafts(p, rng)),
];
