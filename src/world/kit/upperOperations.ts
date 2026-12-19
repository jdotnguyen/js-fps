import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { operationsGallery, OPS_TERRACE } from './upperGallery.ts';
import { cableJunction, followPower, loadBoard, transferPanel, transferRepeater } from './upperPowerPanel.ts';
import { createShaft } from '../../render/fx/shafts.ts';
import { aisleRunner, logSheet, watchFinishes, watchPhone, type WatchFinishes } from './upperWatch.ts';
import { at, cylinderBetween, MergeBuilder, pipe, rounded } from './geom.ts';
import { PieceBuilder, boolParam, numParam, type PieceDef } from './types.ts';
import { D2R, canvasTexture, glow, lcg, mul, solidUnder, std } from './upperIndustryShared.ts';

/**
 * Station Operations, U16 (openspec ep04-upper-deck-art D5, `docs/ep04-map.md`): the painting `station-operations.png`
 * as an amphitheatre. Curved console tiers face a backlit habitat section on the east wall; the duty desk stands at the
 * stage in front of it. The room rises in three 0.18 m steps from the low centre to a carpeted terrace round the west,
 * north and south, where the lock enters; amber step lights lead down the central aisle.
 *
 * Every piece but the board is placed in the room's own frame: origin on the floor at the room centre, +x east.
 * - `ops_command_floor`: terraces, steps, nosing, step lights, carpet and the two door vestibules, with stepped colliders.
 * - `ops_console_arc`: one tier of console segments on an arc round the stage centre (`OPS_STAGE`), faces outward.
 * - `ops_duty_desk`: the long walnut counter, user side +z, with a task lamp above the card reader.
 * - `ops_station_board`: the backlit THALASSA section, four clocks and picture lights. Wall-mounted, back on z = 0.
 * - `ops_ceiling_rig`: coffered beams, a grille duct and six enamel pendants (four carry `pendant` slots).
 */

/** Interior half-span of the 20 x 20 m room (walls are 0.25 m thick, inward). */
const IN = 9.75;
/** The stage: centre of the console arcs and the terrace circle, in room-local x (z = 0). */
export const OPS_STAGE = 6;
const RISE = OPS_TERRACE / 3;
const TREAD = 0.3;
/** Terrace top (three risers). */
export { OPS_TERRACE };
/** Level-3 terrace circle radius and east edge; lower treads reach a tread further. */
const R_TOP = 7.9;
const E_TOP = 7.0;
/** The lock vestibule (north-west, door on the west wall at z = -8) and the Muster vestibule (south wall, x = 0). */
// The lock steps face east. The north gallery stair runs up the west
// bulkhead, ending above the south edge of this vestibule.
const VW_X = -6.8;
const VW_Z = -6.0;
const VS_X = 1.6;
const VS_Z = 7.6;

interface LevelSpec {
  top: number;
  r: number;
  e: number;
  vw: number;
  vs: number;
}

function levelSpec(k: 1 | 2 | 3): LevelSpec {
  const o = TREAD * (3 - k);
  return { top: RISE * k, r: R_TOP - o, e: E_TOP + o, vw: VW_X - o, vs: VS_Z + o };
}

/** Outline (x, z) of one terrace level, counter-clockwise: the room minus the stage circle, the east strip and both vestibules. */
export function terraceOutline(s: LevelSpec, arcSteps = 96): Array<[number, number]> {
  const zc = Math.sqrt(s.r * s.r - (s.e - OPS_STAGE) ** 2);
  const pts: Array<[number, number]> = [
    [s.e, zc], [s.e, IN], [VS_X, IN], [VS_X, s.vs], [-VS_X, s.vs], [-VS_X, IN], [-IN, IN], [-IN, VW_Z], [s.vw, VW_Z], [s.vw, -IN], [s.e, -IN], [s.e, -zc],
  ];
  const b = Math.acos((OPS_STAGE - s.e) / s.r);
  for (let i = 1; i < arcSteps; i++) {
    const beta = -b + (2 * b * i) / arcSteps;
    pts.push([OPS_STAGE - s.r * Math.cos(beta), s.r * Math.sin(beta)]);
  }
  return pts;
}

/** Whether (x, z) is on a terrace level (used by the colliders and by tests of the walk surface). */
export function onTerrace(s: LevelSpec, x: number, z: number): boolean {
  if (x > s.e || Math.abs(x) > IN || Math.abs(z) > IN) return false;
  if (Math.hypot(x - OPS_STAGE, z) < s.r) return false;
  if (x < s.vw && z < VW_Z) return false;
  if (Math.abs(x) < VS_X && z > s.vs) return false;
  return true;
}

function cut(list: Array<[number, number]>, a: number, b: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const [x0, x1] of list) {
    if (b <= x0 || a >= x1) out.push([x0, x1]);
    else {
      if (a > x0) out.push([x0, a]);
      if (b < x1) out.push([b, x1]);
    }
  }
  return out;
}

/** Stepped AABB colliders for one level, in z slices, each kept inside the drawn tread so no ledge floats in the air. */
function terraceColliders(b: PieceBuilder, s: LevelSpec): void {
  const zs = new Set<number>();
  for (let z = -IN; z < IN - 1e-6; z += 0.4) zs.add(Math.round(z * 1000) / 1000);
  for (const z of [IN, VW_Z, s.vs, -s.r, s.r]) if (z >= -IN && z <= IN) zs.add(z);
  const edges = [...zs].sort((a, c) => a - c);
  let open: { key: string; z0: number; z1: number; iv: Array<[number, number]> } | null = null;
  const flush = (): void => {
    if (!open) return;
    for (const [x0, x1] of open.iv) b.solid(x0, 0, open.z0, x1, s.top, open.z1, 'rubber');
    open = null;
  };
  for (let i = 0; i < edges.length - 1; i++) {
    const z0 = edges[i]!;
    const z1 = edges[i + 1]!;
    if (z1 - z0 < 1e-4) continue;
    const zm = (z0 + z1) / 2;
    const zNear = z0 <= 0 && z1 >= 0 ? 0 : Math.min(Math.abs(z0), Math.abs(z1));
    let iv: Array<[number, number]> = [[-IN, s.e]];
    if (zNear < s.r) {
      const w = Math.sqrt(s.r * s.r - zNear * zNear);
      iv = cut(iv, OPS_STAGE - w, OPS_STAGE + w);
    }
    if (zm < VW_Z) iv = cut(iv, -Infinity, s.vw);
    if (zm > s.vs) iv = cut(iv, -VS_X, VS_X);
    iv = iv.filter(([a, c]) => c - a > 0.05);
    const key = iv.map(([a, c]) => `${a.toFixed(3)}:${c.toFixed(3)}`).join('|');
    if (open && open.key === key) {
      open.z1 = z1;
    } else {
      flush();
      open = { key, z0, z1, iv };
    }
  }
  flush();
}

const commandFloorPiece: PieceDef = {
  id: 'ops_command_floor',
  family: 'prop',
  footprint: [0, 0],
  generate(_params, _rng, mats) {
    const b = new PieceBuilder();
    const carpet = std(0x56616d, 0.97, 0, { map: mats.carpet.map, emissive: 0x10171e });
    const carpetTerrace = std(0x606c72, 0.97, 0, { map: mats.carpet.map, emissive: 0x141e26 });
    const runner = aisleRunner();
    const riser = std(0x3b271b, 0.52, 0.05);
    const brass = std(0xc09a5b, 0.36, 0.71, { emissive: 0x44331e });
    const steel = std(0x4d555a, 0.45, 0.8);
    const stepLamp = glow(0xffae4a, 2.6, 0);
    const stepLampDim = glow(0xffa040, 1.2, 0);
    stepLamp.userData.glow = stepLampDim.userData.glow = true;

    // Carpet over the whole floor (hidden under the terraces), and the paler aisle runner with brass edges.
    b.add(new THREE.PlaneGeometry(IN * 2, IN * 2).rotateX(-Math.PI / 2), carpet, at(0, 0.004, 0));
    const runnerX0 = OPS_STAGE - levelSpec(1).r + 0.04;
    const runnerX1 = 4.85;
    const rl = runnerX1 - runnerX0;
    b.add(new THREE.PlaneGeometry(2, rl).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), runner, at(runnerX0 + rl / 2, 0.007, 0));
    for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(rl, 0.006, 0.03), brass, at(runnerX0 + rl / 2, 0.008, s * 1.0));

    for (const k of [1, 2, 3] as const) {
      const s = levelSpec(k);
      const pts = terraceOutline(s);
      // Cap.
      const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const cap = new THREE.ShapeGeometry(shape);
      cap.rotateX(-Math.PI / 2);
      b.add(cap, k === 3 ? carpetTerrace : carpet, at(0, s.top, 0));
      // Risers, nosing and step lights along every edge not against a wall.
      for (let i = 0; i < pts.length; i++) {
        const [x0, z0] = pts[i]!;
        const [x1, z1] = pts[(i + 1) % pts.length]!;
        const onWall = (Math.abs(x0) >= IN - 1e-6 && Math.abs(x1) >= IN - 1e-6 && x0 === x1) || (Math.abs(z0) >= IN - 1e-6 && Math.abs(z1) >= IN - 1e-6 && z0 === z1);
        if (onWall) continue;
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) continue;
        const nx = dz / len;
        const nz = -dx / len;
        const ry = Math.atan2(nx, nz);
        const mx = (x0 + x1) / 2;
        const mz = (z0 + z1) / 2;
        b.add(new THREE.PlaneGeometry(len + 0.004, RISE), riser, at(mx, s.top - RISE / 2, mz, 0, ry, 0));
        b.add(new THREE.BoxGeometry(len + 0.01, 0.02, 0.03), brass, at(mx + nx * 0.004, s.top - 0.006, mz + nz * 0.004, 0, ry, 0));
      }
      // Step lights: a bright pair at each riser of the aisle, a dim one every few metres round the rest of the arc.
      const tick = (beta: number, mat: THREE.Material): void => {
        const px = OPS_STAGE - s.r * Math.cos(beta);
        const pz = s.r * Math.sin(beta);
        const nx = Math.cos(beta);
        const nz = -Math.sin(beta);
        b.add(new THREE.BoxGeometry(0.15, 0.035, 0.012), mat, at(px + nx * 0.006, s.top - RISE / 2, pz + nz * 0.006, 0, Math.atan2(nx, nz), 0));
      };
      // Recess the amber lenses into the treads as well as the risers.
      // From the entrance the vertical faces are hidden by the stair noses.
      for (const zz of [-0.78, 0.78]) {
        const angle = Math.asin(zz / s.r);
        tick(angle, stepLamp);
        const x = OPS_STAGE - s.r * Math.cos(angle) - 0.1;
        b.add(new THREE.BoxGeometry(0.12, 0.009, 0.268), steel, at(x, s.top + 0.003, zz, 0, -angle));
        for (let j = -2; j <= 2; j++) {
          const m = at(x, s.top + 0.009, zz, 0, -angle).multiply(at(0, 0, j * 0.042));
          b.add(new THREE.BoxGeometry(0.067, 0.005, 0.031), stepLamp, m);
        }
      }
      const bMax = Math.acos((OPS_STAGE - s.e) / s.r) - 0.05;
      for (let beta = 0.42; beta < bMax; beta += 0.36) {
        tick(beta, stepLampDim);
        tick(-beta, stepLampDim);
      }
      terraceColliders(b, s);
    }
    // The vestibule steps get their own lamp pairs.
    for (const k of [1, 2, 3] as const) {
      const s = levelSpec(k);
      for (const z of [-8.8, -7.2]) {
        b.add(new THREE.BoxGeometry(0.012, 0.035, 0.15), stepLamp, at(s.vw - 0.006, s.top - RISE / 2, z));
      }
      for (const x of [-1.15, 1.15]) {
        b.add(new THREE.BoxGeometry(0.15, 0.035, 0.012), stepLamp, at(x, s.top - RISE / 2, s.vs + 0.006));
      }
    }
    // Brass handrails along the vestibule drops (posts, rail, collider), and steel door thresholds.
    const rail = (ax: number, az: number, bx: number, bz: number): void => {
      const y = OPS_TERRACE;
      const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.9) + 1);
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        b.add(new THREE.CylinderGeometry(0.022, 0.022, 0.95, 10), brass, at(x, y + 0.475, z));
        b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), brass, at(x, y + 0.01, z));
      }
      b.add(cylinderBetween(new THREE.Vector3(ax, y + 0.95, az), new THREE.Vector3(bx, y + 0.95, bz), 0.028, 12), brass);
      b.add(cylinderBetween(new THREE.Vector3(ax, y + 0.5, az), new THREE.Vector3(bx, y + 0.5, bz), 0.014, 8), brass);
      b.solid(Math.min(ax, bx) - 0.05, y, Math.min(az, bz) - 0.05, Math.max(ax, bx) + 0.05, y + 1.0, Math.max(az, bz) + 0.05);
    };
    rail(-7.81, VW_Z + 0.05, VW_X, VW_Z + 0.05);
    rail(-VS_X - 0.12, VS_Z - 0.05, -VS_X - 0.12, IN - 0.15);
    rail(VS_X + 0.12, VS_Z - 0.05, VS_X + 0.12, IN - 0.15);
    b.add(new THREE.BoxGeometry(0.5, 0.012, 2.2), steel, at(-IN + 0.25, 0.01, -8));
    b.add(new THREE.BoxGeometry(2.2, 0.012, 0.5), steel, at(0, 0.01, IN - 0.25));
    b.add(new THREE.BoxGeometry(0.5, 0.012, 2.2), steel, at(IN - 0.25, 0.01, 8));
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Consoles.
// ---------------------------------------------------------------------------------------------------------------

interface ConsoleMats extends WatchFinishes {
  recess: THREE.MeshStandardMaterial;
  bezel: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  screen: THREE.MeshStandardMaterial;
  gauge: THREE.MeshStandardMaterial;
  needle: THREE.MeshStandardMaterial;
  amber: THREE.MeshStandardMaterial;
  green: THREE.MeshStandardMaterial;
  red: THREE.MeshStandardMaterial;
  lampShade: THREE.MeshStandardMaterial;
  lampBulb: THREE.MeshStandardMaterial;
  binders: THREE.MeshStandardMaterial[];
  label: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  mug: THREE.MeshStandardMaterial;
  seat: THREE.MeshStandardMaterial;
  black: THREE.MeshStandardMaterial;
}

function screenTexture(): THREE.Texture {
  return canvasTexture(256, 192, (ctx) => {
    ctx.fillStyle = '#041208';
    ctx.fillRect(0, 0, 256, 192);
    const g = ctx.createRadialGradient(128, 96, 10, 128, 96, 150);
    g.addColorStop(0, 'rgba(60,180,90,0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = 'rgba(120,255,150,0.25)';
    ctx.lineWidth = 1;
    for (let x = 16; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 10);
      ctx.lineTo(x, 182);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(172,221,127,0.17)';
    for (let y = 40; y < 192; y += 32) {
      ctx.beginPath();
      ctx.moveTo(10, y);
      ctx.lineTo(246, y);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ade786';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 10; x < 246; x += 3) {
      const y = 100 - Math.sin(x * 0.06) * 28 - Math.sin(x * 0.17) * 10 + (x > 150 && x < 170 ? -40 : 0);
      if (x === 10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#ade786';
    ctx.font = '14px monospace';
    ctx.fillText('LOOP 3  P 4.21', 14, 26);
    for (let y = 0; y < 192; y += 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, y, 256, 1);
    }
  }, [6, 30, 12]);
}

function gaugeTexture(): THREE.Texture {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#e9e2cc';
    ctx.beginPath();
    ctx.arc(64, 64, 63, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2a2a26';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI * 0.75 + (i / 20) * Math.PI * 1.5;
      const r0 = i % 5 === 0 ? 40 : 47;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * r0, 64 + Math.sin(a) * r0);
      ctx.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
      ctx.stroke();
    }
    ctx.strokeStyle = '#b8322a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 51, Math.PI * 1.95, Math.PI * 2.25);
    ctx.stroke();
    ctx.fillStyle = '#2a2a26';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('kPa', 64, 96);
  }, [230, 226, 204]);
}

// All six arcs and the duty desk use the same finishes and instrument faces.
const consoleFinishes = new WeakMap<Materials, ConsoleMats>();
function consoleMats(mats: Materials): ConsoleMats {
  const cached = consoleFinishes.get(mats);
  if (cached) return cached;
  const screenTex = screenTexture();
  const gaugeTex = gaugeTexture();
  const finishes = {
    ...watchFinishes(mats),
    recess: std(0x14171a, 0.8, 0.2),
    bezel: std(0x2a2d2e, 0.55, 0.4),
    chrome: std(0xd6c8a9, 0.32, 0.64, { emissive: 0x382e20 }),
    screen: std(0x26432b, 0.31, 0, { map: screenTex, emissive: 0xfff5d8, emissiveMap: screenTex, emissiveIntensity: 1.05 }),
    gauge: new THREE.MeshStandardMaterial({ map: gaugeTex, emissive: 0xfff1d0, emissiveMap: gaugeTex, emissiveIntensity: 0.18, roughness: 0.4 }),
    needle: std(0x1a1a18, 0.5, 0.3),
    amber: glow(0xffa83c, 2.4, 0x3a2008),
    green: glow(0x94d277, 1.22, 0x0a2210),
    red: glow(0xff4a36, 2.0, 0x2a0806),
    lampShade: std(0x2c3a33, 0.45, 0.6),
    lampBulb: glow(0xffc27a, 1.06, 0x614227),
    binders: [0x111317, 0x1b2230, 0x2a2b2c, 0x1f1a14].map((c) => std(c, 0.7, 0.05)),
    label: std(0xe8e3d4, 0.85, 0),
    paper: std(0xe6e1d2, 0.9, 0),
    mug: std(0xece7dc, 0.3, 0),
    seat: std(0x35424b, 0.62, 0, { map: mats.carpet.map, emissive: 0x121820 }),
    black: std(0x0e1012, 0.55, 0.3),
  };
  for (const lamp of [finishes.amber, finishes.green, finishes.red, finishes.lampBulb]) lamp.userData.glow = true;
  for (const flat of [...finishes.binders, finishes.label, finishes.paper, finishes.recess, finishes.black, finishes.bezel]) flat.userData.flat = true;
  consoleFinishes.set(mats, finishes);
  return finishes;
}

/** Desk height (m) of a console's writing top. */
export const CONSOLE_DESK = 0.74;
/** Height (m) of a console's instrument back: the top the player must never be able to step onto. */
export const CONSOLE_TOP = 1.14;

function addDeskLamp(b: PieceBuilder, c: ConsoleMats, m: THREE.Matrix4, x: number, y: number, z: number, side: number): THREE.Vector3 {
  b.add(new THREE.CylinderGeometry(0.07, 0.08, 0.025, 16), c.black, mul(m, at(x, y + 0.012, z)));
  b.add(pipe([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 0.28, z - 0.02), new THREE.Vector3(x + side * 0.05, y + 0.4, z + 0.1), new THREE.Vector3(x + side * 0.08, y + 0.4, z + 0.2)], 0.008, 1, 6), c.black, m);
  const head = mul(m, at(x + side * 0.08, y + 0.38, z + 0.22, 0.35, 0, 0));
  b.add(new THREE.CylinderGeometry(0.035, 0.11, 0.12, 18, 1, true), c.lampShade, head);
  b.add(new THREE.SphereGeometry(0.03, 8, 5), c.lampBulb, mul(head, at(0, -0.04, 0)));
  return new THREE.Vector3(0, -0.06, 0).applyMatrix4(head);
}

function addChair(b: PieceBuilder, c: ConsoleMats, m: THREE.Matrix4): void {
  b.add(new THREE.PlaneGeometry(0.95, 0.86).rotateX(-Math.PI / 2), c.contact, mul(m, at(0, 0.008, 0)));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.add(new THREE.BoxGeometry(0.03, 0.025, 0.3), c.chrome, mul(m, at(Math.sin(a) * 0.14, 0.06, Math.cos(a) * 0.14, 0, a, 0)));
    b.add(new THREE.CylinderGeometry(0.027, 0.027, 0.024, 6), c.black, mul(m, at(Math.sin(a) * 0.28, 0.027, Math.cos(a) * 0.28, 0, a, Math.PI / 2)));
  }
  b.add(new THREE.CylinderGeometry(0.025, 0.03, 0.38, 10), c.chrome, mul(m, at(0, 0.25, 0)));
  b.add(rounded(0.5, 0.09, 0.47, 0.04, 1), c.seat, mul(m, at(0, 0.47, 0.01)));
  b.add(rounded(0.46, 0.5, 0.08, 0.04, 1), c.seat, mul(m, at(0, 0.82, -0.22, -0.12, 0, 0)));
  b.add(new THREE.BoxGeometry(0.04, 0.3, 0.03), c.chrome, mul(m, at(0, 0.6, -0.24, -0.1, 0, 0)));
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.05, 0.03, 0.3), c.black, mul(m, at(s * 0.26, 0.66, 0.0)));
    b.add(new THREE.BoxGeometry(0.02, 0.16, 0.02), c.chrome, mul(m, at(s * 0.26, 0.57, -0.08)));
  }
  solidUnder(b, m, -0.27, 0, -0.27, 0.27, 0.95, 0.27);
}

/** One straight console module, width `w` along x, the operator on +z. */
function addConsoleModule(b: PieceBuilder, c: ConsoleMats, m: THREE.Matrix4, w: number, rng: Rng, lamp: 'slot' | 'glow' | 'none', aisleEnd: number): THREE.Vector3 | null {
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, local: THREE.Matrix4): void => {
    b.add(g, mat, mul(m, local));
  };
  const H = CONSOLE_TOP;
  const D = CONSOLE_DESK;
  // Walnut fascia on the stage side with a rounded cap rail; walnut end cheeks mark each segment.
  add(new THREE.BoxGeometry(w, H - 0.02, 0.05), c.walnut, at(0, (H - 0.02) / 2, -0.355));
  for (const y of [0.12, H - 0.08]) add(new THREE.BoxGeometry(w, 0.018, 0.016), c.chrome, at(0, y, -0.384));
  add(new THREE.BoxGeometry(w * 0.65, 0.22, 0.015), c.recess, at(0, 0.7, -0.387));
  add(new THREE.PlaneGeometry(0.52, 0.065), c.circuits, at(0, 0.93, -0.385, 0, Math.PI, 0));
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.026, H - 0.22, 0.025), c.brass, at(s * (w / 2 - 0.075), H / 2, -0.39));
    add(new THREE.BoxGeometry(0.053, 0.024, 0.015), s < 0 ? c.amber : c.green, at(s * 0.32, 0.93, -0.39));
  }
  for (let j = 0; j < 5; j++) add(new THREE.BoxGeometry(w * 0.62, 0.023, 0.018), c.bezel, at(0, 0.62 + j * 0.04, -0.4, -0.3, 0, 0));
  add(new THREE.CylinderGeometry(0.035, 0.035, w, 10), c.walnut, at(0, H, -0.345, 0, 0, Math.PI / 2));
  add(new THREE.BoxGeometry(w, 0.012, 0.019), c.brass, at(0, H - 0.033, -0.369));
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.015);
    add(new THREE.BoxGeometry(0.03, H - 0.04, 0.72), c.walnut, at(x, (H - 0.04) / 2, 0.0));
    add(new THREE.BoxGeometry(0.036, 0.024, 0.73), c.chrome, at(x, H - 0.044, 0));
    add(new THREE.BoxGeometry(0.036, H - 0.05, 0.028), c.chrome, at(x, (H - 0.05) / 2, 0.36));
    add(new THREE.BoxGeometry(0.036, 0.045, 0.73), c.bezel, at(x, 0.055, 0));
    if (s === aisleEnd) {
      for (const y of [0.104, 0.86, 1.022]) add(new THREE.BoxGeometry(0.04, 0.009, 0.663), c.brass, at(x, y, 0));
      add(new THREE.BoxGeometry(0.038, 0.51, 0.61), c.enamel, at(x, 0.4, 0));
      add(new THREE.PlaneGeometry(0.41, 0.051), c.circuits, at(x + s * 0.02, 0.78, 0, 0, s * Math.PI / 2, 0));
      for (let k = 0; k < 5; k++) add(new THREE.BoxGeometry(0.045, 0.013, 0.37), c.bezel, at(x, 0.46 + k * 0.03, 0));
      for (const y of [0.19, 0.61, 0.98])
        for (const z of [-0.27, 0.27]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.046, 6), c.chrome, at(x, y, z, 0, 0, Math.PI / 2));
    }
  }
  // Enamel body, toe recess, knee space.
  add(new THREE.BoxGeometry(w - 0.06, D - 0.02, 0.4), c.enamel, at(0, (D - 0.02) / 2, -0.13));
  add(new THREE.BoxGeometry(w - 0.07, 0.08, 0.02), c.recess, at(0, 0.04, 0.075));
  // Writing top.
  add(new THREE.BoxGeometry(w - 0.02, 0.04, 0.46), c.walnut, at(0, D, 0.15));
  add(new THREE.CylinderGeometry(0.02, 0.02, w - 0.02, 8), c.walnut, at(0, D, 0.38, 0, 0, Math.PI / 2));
  // Instrument back: a cream box with a sloped face, a walnut cap.
  add(new THREE.BoxGeometry(w - 0.06, H - D - 0.02, 0.13), c.enamel, at(0, (H + D) / 2, -0.28));
  add(new THREE.BoxGeometry(w - 0.06, 0.03, 0.16), c.walnut, at(0, H - 0.01, -0.27));
  const tilt = -Math.atan2(0.28, 0.32);
  const panel = mul(m, at(0, D + 0.18, -0.08, tilt, 0, 0));
  b.add(new THREE.BoxGeometry(w - 0.06, 0.43, 0.03), c.enamel, panel);
  // The lip shades the top of the panel. A warm reading strip rakes the toggle banks.
  b.add(new THREE.BoxGeometry(w - 0.055, 0.045, 0.1), c.walnut, mul(panel, at(0, 0.202, 0.038)));
  b.add(new THREE.BoxGeometry(w - 0.085, 0.009, 0.01), c.brass, mul(panel, at(0, 0.19, 0.09)));
  if (lamp !== 'none') {
    b.add(new THREE.BoxGeometry(0.43, 0.016, 0.036), c.lampBulb, mul(panel, at(0, 0.174, 0.066)));
    b.add(new THREE.PlaneGeometry(w - 0.09, 0.38), c.wash, mul(panel, at(0, -0.014, 0.016)));
  }
  // Instruments: slots along the panel, each a screen, gauges, toggles with lamps, or knobs.
  const usable = w - 0.16;
  const slots = Math.max(1, Math.round(usable / 0.32));
  const sw = usable / slots;
  for (let i = 0; i < slots; i++) {
    const u = -usable / 2 + sw * (i + 0.5);
    // Keep the seeded dressing sequence stable while varying the visible banks.
    const drawn = i === 0 ? 0 : rng.int(0, 3);
    const kind = lamp === 'slot' && i > 0 ? Math.min(i, 3) : drawn;
    const P = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 => mul(panel, at(x, y, z, rx, ry, rz));
    if (kind === 0) {
      b.add(rounded(0.26, 0.2, 0.035, 0.012, 1), c.bezel, P(u, 0.04, 0.02));
      b.add(new THREE.BoxGeometry(0.223, 0.166, 0.005), c.recess, P(u, 0.04, 0.038));
      b.add(new THREE.PlaneGeometry(0.21, 0.155), c.screen, P(u, 0.04, 0.041));
      for (let k = 0; k < 4; k++) {
        b.add(new THREE.BoxGeometry(0.03, 0.02, 0.015), c.black, P(u - 0.09 + k * 0.06, -0.13, 0.02));
        b.add(new THREE.BoxGeometry(0.023, 0.008, 0.008), k === 0 ? c.green : c.amber, P(u - 0.09 + k * 0.06, -0.13, 0.03));
      }
    } else if (kind === 1) {
      for (const dx of [-0.075, 0.075]) {
        b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 14), c.chrome, P(u + dx, 0.05, 0.02, Math.PI / 2, 0, 0));
        b.add(new THREE.CircleGeometry(0.052, 14), c.gauge, P(u + dx, 0.05, 0.036));
        b.add(new THREE.BoxGeometry(0.004, 0.045, 0.004), c.needle, P(u + dx, 0.06, 0.04, 0, 0, rng.range(-1.1, 1.1)));
      }
      for (let k = 0; k < 3; k++) b.add(new THREE.CircleGeometry(0.012, 8), [c.amber, c.green, c.red][rng.int(0, 2)]!, P(u - 0.06 + k * 0.06, -0.11, 0.025));
    } else if (kind === 2) {
      for (let r = 0; r < 2; r++)
        for (let k = 0; k < 5; k++) {
          const x = u - 0.11 + k * 0.055;
          const y = 0.08 - r * 0.12;
          b.add(new THREE.PlaneGeometry(0.03, 0.04), c.chrome, P(x, y, 0.019));
          b.add(new THREE.BoxGeometry(0.008, 0.035, 0.008), c.chrome, P(x, y + 0.008, 0.031, rng.chance(0.5) ? 0.7 : -0.7, 0, 0));
          b.add(new THREE.CircleGeometry(0.009, 6), rng.chance(0.6) ? c.amber : c.green, P(x, y + 0.045, 0.022));
        }
    } else {
      for (let k = 0; k < 3; k++) b.add(new THREE.CylinderGeometry(0.025, 0.03, 0.03, 10), c.black, P(u - 0.08 + k * 0.08, -0.06, 0.03, Math.PI / 2, 0, 0));
      b.add(new THREE.BoxGeometry(0.2, 0.09, 0.02), c.bezel, P(u, 0.08, 0.02));
      b.add(new THREE.PlaneGeometry(0.17, 0.065), c.gauge, P(u, 0.08, 0.031));
      b.add(new THREE.BoxGeometry(0.004, 0.05, 0.004), c.needle, P(u + rng.range(-0.05, 0.05), 0.08, 0.035, 0, 0, rng.range(-0.5, 0.5)));
    }
  }
  // Desk things: binders standing at one end, papers, a mug, a microphone, a keyboard. Every module a little different.
  const top = D + 0.02;
  if (lamp === 'slot') {
    logSheet(b, c, m, 0.05, top + 0.003, 0.218, 0.09);
    add(new THREE.CylinderGeometry(0.045, 0.041, 0.105, 14), c.mug, at(-0.23, top + 0.0525, 0.25));
    add(new THREE.CircleGeometry(0.041, 16), c.coffee, at(-0.23, top + 0.106, 0.25, -Math.PI / 2, 0, 0));
    add(new THREE.TorusGeometry(0.028, 0.006, 5, 10), c.mug, at(-0.278, top + 0.056, 0.25));
    for (let k = 0; k < 3; k++) {
      const x = -w / 2 + 0.068 + k * 0.066;
      add(new THREE.BoxGeometry(0.059, 0.288, 0.238), c.binders[k]!, at(x, top + 0.144, 0.2));
      add(new THREE.BoxGeometry(0.042, 0.086, 0.004), c.label, at(x, top + 0.196, 0.32));
      add(new THREE.CircleGeometry(0.012, 10), c.chrome, at(x, top + 0.055, 0.321));
    }
    return addDeskLamp(b, c, m, w / 2 - 0.18, top, 0.09, -1);
  }
  // Reserve the opposite end for a handset or a cup and leave the centre for writing.
  const side = rng.chance(0.5) ? -1 : 1;
  if (rng.chance(0.65)) {
    const n = Math.min(rng.int(3, 6), Math.floor((w / 2 - 0.24) / 0.062));
    for (let k = 0; k < n; k++) {
      const x = side * (w / 2 - 0.08 - k * 0.062);
      const lean = k === n - 1 ? side * -0.18 : 0;
      const mat = c.binders[rng.int(0, c.binders.length - 1)]!;
      b.add(new THREE.BoxGeometry(0.055, 0.3, 0.25), mat, mul(m, at(x, top + 0.15, 0.08, 0, 0, lean)));
      b.add(new THREE.BoxGeometry(0.035, 0.06, 0.004), c.label, mul(m, at(x, top + 0.2, 0.207, 0, 0, lean)));
    }
  }
  const hasLog = rng.chance(0.5);
  if (hasLog) logSheet(b, c, m, 0, top + 0.002, 0.21, rng.range(-0.23, 0.23));
  if (rng.chance(0.35)) {
    const x = -side * (w / 2 - 0.12);
    b.add(new THREE.CylinderGeometry(0.04, 0.036, 0.1, 14), c.mug, mul(m, at(x, top + 0.05, 0.26)));
    b.add(new THREE.TorusGeometry(0.025, 0.007, 6, 10), c.mug, mul(m, at(x + 0.045, top + 0.05, 0.26, 0, 0, 0)));
  } else if (rng.chance(0.4)) {
    const x = -side * (w / 2 - 0.13);
    b.add(new THREE.CylinderGeometry(0.05, 0.06, 0.025, 10), c.black, mul(m, at(x, top + 0.012, 0.15)));
    b.add(pipe([new THREE.Vector3(x, top, 0.15), new THREE.Vector3(x, top + 0.2, 0.16), new THREE.Vector3(x, top + 0.3, 0.26)], 0.006, 1, 6), c.black, m);
    b.add(new THREE.CylinderGeometry(0.018, 0.014, 0.06, 8), c.black, mul(m, at(x, top + 0.31, 0.29, 1.2, 0, 0)));
  }
  if (!hasLog && rng.chance(0.6)) {
    b.add(new THREE.BoxGeometry(0.45, 0.03, 0.16), c.enamel, mul(m, at(0, top + 0.015, 0.17, 0.08, 0, 0)));
    b.add(new THREE.BoxGeometry(0.42, 0.006, 0.13), c.bezel, mul(m, at(0, top + 0.033, 0.17, 0.08, 0, 0)));
  }
  return null;
}

const consoleArcPiece: PieceDef = {
  id: 'ops_console_arc',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng, mats) {
    const b = new PieceBuilder();
    const c = consoleMats(mats);
    const r = numParam(p, 'radius', 5);
    const from = numParam(p, 'from', 14) * D2R;
    const to = numParam(p, 'to', 78) * D2R;
    const lampAt = Math.round(numParam(p, 'lamp', -1));
    const glows = numParam(p, 'glows', 0.35);
    const chairs = boolParam(p, 'chairs', true);
    const arc = Math.abs(to - from);
    const n = Math.max(1, Math.round((r * arc) / 1.3));
    const dphi = (to - from) / n;
    const chord = 2 * r * Math.sin(Math.abs(dphi) / 2);
    for (let i = 0; i < n; i++) {
      const phi = from + dphi * (i + 0.5);
      const x = -r * Math.cos(phi);
      const z = r * Math.sin(phi);
      const ry = Math.atan2(-Math.cos(phi), Math.sin(phi));
      const m = at(x, 0, z, 0, ry, 0);
      const mode = i === lampAt ? 'slot' : rng.chance(glows) ? 'glow' : 'none';
      const end = i === 0 ? -Math.sign(dphi) : i === n - 1 ? Math.sign(dphi) : 0;
      const lampPos = addConsoleModule(b, c, m, chord + 0.01, rng.fork(`m${i}`), mode, end);
      if (mode === 'slot' && lampPos) {
        const aim = new THREE.Vector3(0, -1, 0.25).normalize().transformDirection(m);
        b.light([lampPos.x, lampPos.y, lampPos.z], 'wall', 0, undefined, { aim: [aim.x, aim.y, aim.z], embedded: true, cone: 55, fill: { ahead: 0, share: 0.21 } });
      }
      // Collider in three short boxes along the module, so a turned module's AABB never fills the lane behind it.
      for (let k = 0; k < 3; k++) {
        const x0 = -chord / 2 + (chord * k) / 3;
        solidUnder(b, m, x0, 0, -0.38, x0 + chord / 3, CONSOLE_TOP, 0.3, 'metal');
      }
      if (chairs && (mode === 'slot' || rng.chance(0.85))) {
        const pulled = mode === 'slot' && phi > 0;
        const offset = mode === 'slot' ? -Math.sign(phi) * 0.22 : rng.range(-0.2, 0.2);
        addChair(b, c, mul(m, at(offset, 0, pulled ? 0.71 : 0.66, 0, Math.PI + (pulled ? 0.48 : rng.range(-0.28, 0.28)), 0)));
      }
    }
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

const dutyDeskPiece: PieceDef = {
  id: 'ops_duty_desk',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng, mats) {
    const b = new PieceBuilder();
    const c = consoleMats(mats);
    const W = numParam(p, 'width', 5.4);
    const H = 0.98;
    const brass = c.brass;
    // The front (-z) faces the aisle: walnut with reveals, a brass return-air grille, a raised ledge.
    b.add(new THREE.BoxGeometry(W, H, 0.05), c.walnut, at(0, H / 2, -0.4));
    for (const y of [0.1, 0.9, 1.1]) b.add(new THREE.BoxGeometry(W, 0.018, 0.02), c.chrome, at(0, y, -0.438));
    for (const s of [-1, 1]) {
      const end = s * (W / 2 - 0.08);
      b.add(rounded(0.17, H + 0.1, 0.92, 0.04, 1), c.walnut, at(end, (H + 0.1) / 2, 0));
      b.add(new THREE.BoxGeometry(0.045, 0.94, 0.024), brass, at(end, 0.55, -0.466));
      b.add(new THREE.BoxGeometry(0.74, 0.025, 0.09), c.bezel, at(s * 1.96, 0.924, -0.47));
      b.add(new THREE.BoxGeometry(0.61, 0.012, 0.02), c.lampBulb, at(s * 1.96, 0.902, -0.5));
      b.add(new THREE.PlaneGeometry(1.96, 0.81), c.wash, at(s * 1.96, 0.493, -0.459, 0, Math.PI, 0));
      for (let x = 0.6; x < W / 2; x += 0.11) {
        b.add(new THREE.BoxGeometry(0.017, 0.72, 0.028), c.walnut, at(s * x, 0.5, -0.44));
      }
    }
    for (const y of [0.18, 0.62]) b.add(new THREE.BoxGeometry(W - 0.1, 0.012, 0.01), c.recess, at(0, y, -0.428));
    b.add(new THREE.BoxGeometry(0.95, 0.26, 0.02), c.recess, at(0, 0.38, -0.43));
    for (let k = 0; k < 11; k++) b.add(new THREE.BoxGeometry(0.88, 0.008, 0.02), brass, at(0, 0.27 + k * 0.022, -0.438));
    b.add(new THREE.BoxGeometry(W + 0.04, 0.12, 0.2), c.walnut, at(0, H + 0.06, -0.33));
    b.add(new THREE.CylinderGeometry(0.03, 0.03, W + 0.04, 10), c.walnut, at(0, H + 0.12, -0.33, 0, 0, Math.PI / 2));
    // Top, ends, drawer pedestals on the user side.
    b.add(new THREE.BoxGeometry(W + 0.1, 0.05, 0.86), c.walnut, at(0, H - 0.025, 0.02));
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.06, H - 0.05, 0.84), c.enamel, at(s * (W / 2 - 0.03), (H - 0.05) / 2, 0.02));
      b.add(new THREE.BoxGeometry(0.5, H - 0.08, 0.7), c.enamel, at(s * (W / 2 - 0.35), (H - 0.08) / 2, 0.05));
      for (let k = 0; k < 3; k++) {
        b.add(new THREE.BoxGeometry(0.46, 0.008, 0.01), c.recess, at(s * (W / 2 - 0.35), 0.3 + k * 0.22, 0.405));
        b.add(new THREE.BoxGeometry(0.12, 0.02, 0.02), brass, at(s * (W / 2 - 0.35), 0.4 + k * 0.22 - 0.1, 0.415));
      }
    }
    const top = H;
    // The lamp rakes the abandoned log and the bezel of the lift reader.
    const lampPos = addDeskLamp(b, c, new THREE.Matrix4(), 0.75, top, -0.15, -1);
    const aim = new THREE.Vector3(-0.68, -0.53, -0.37).normalize();
    b.soundLoop({ sound: 'freightBoothHum', pos: [2.45, top + 0.2, 0], gain: 0.16, maxDist: 6, reverb: 0.19 });
    b.light([lampPos.x, lampPos.y, lampPos.z], 'wall', 0, undefined, { aim: [aim.x, aim.y, aim.z], embedded: true, cone: 60, fill: { ahead: 0.33, share: 0.28 } });
    // Binder rows, a lying stack, the phone, pen pot, papers, a small terminal and a nameplate facing the aisle.
    for (let k = 0; k < 7; k++) {
      const mat = c.binders[rng.int(0, c.binders.length - 1)]!;
      b.add(new THREE.BoxGeometry(0.06, 0.3, 0.26), mat, at(-2.1 + k * 0.066, top + 0.15, -0.12, 0, 0, k === 6 ? -0.2 : 0));
      b.add(new THREE.BoxGeometry(0.038, 0.06, 0.004), c.label, at(-2.1 + k * 0.066, top + 0.2, 0.012, 0, 0, k === 6 ? -0.2 : 0));
    }
    for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(0.3, 0.055, 0.25), c.binders[k % c.binders.length]!, at(1.45 + rng.range(-0.02, 0.02), top + 0.03 + k * 0.056, -0.1, 0, rng.range(-0.08, 0.08), 0));
    // Telephone.
    watchPhone(b, c, at(2.0, top, 0.05, 0, 0.3), c.black);
    // Pen pot, papers, clipboard.
    b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 12, 1, true), c.chrome, at(1.0, top + 0.05, -0.15));
    for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.004, 0.004, 0.15, 5), [c.black, c.red, c.bezel][k % 3]!, at(1.0 + rng.range(-0.015, 0.015), top + 0.1, -0.15 + rng.range(-0.015, 0.015), rng.range(-0.2, 0.2), 0, rng.range(-0.2, 0.2)));
    for (let k = 0; k < 3; k++) b.add(new THREE.BoxGeometry(0.21, 0.004, 0.297), c.paper, at(rng.range(-0.3, 0.2), top + 0.003 + k * 0.004, rng.range(0.0, 0.15), 0, rng.range(-0.35, 0.35), 0));
    b.add(new THREE.BoxGeometry(0.23, 0.008, 0.32), c.walnut, at(-0.6, top + 0.004, 0.12, 0, 0.15, 0));
    b.add(new THREE.BoxGeometry(0.21, 0.004, 0.28), c.paper, at(-0.6, top + 0.01, 0.13, 0, 0.15, 0));
    // Small terminal at the far right.
    b.add(rounded(0.42, 0.34, 0.38, 0.03), c.enamel, at(2.45, top + 0.17, -0.12, 0, -0.25, 0));
    const term = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), c.screen);
    term.applyMatrix4(at(2.45, top + 0.18, -0.12, 0, -0.25, 0).multiply(at(0, 0, 0.192)));
    term.userData['noShadow'] = true;
    b.dynamic(term);
    // Nameplate on the ledge, facing the aisle.
    b.add(new THREE.BoxGeometry(1.18, 0.157, 0.03), brass, at(0, 0.79, -0.451));
    b.add(new THREE.PlaneGeometry(1.15, 0.145), c.duty, at(0, 0.79, -0.468, 0, Math.PI, 0));
    logSheet(b, c, new THREE.Matrix4(), -0.6, top + 0.013, 0.13, 0.15);
    b.solid(-W / 2 - 0.05, 0, -0.45, W / 2 + 0.05, H + 0.12, 0.42, 'metal');
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------
// The board.
// ---------------------------------------------------------------------------------------------------------------

const BOARD_PX_W = 2048;
const BOARD_PX_H = 742;

interface BoardNode {
  u: number;
  v: number;
  blink: boolean;
}

function drawCapsule(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  const r = (y1 - y0) / 2;
  ctx.beginPath();
  ctx.moveTo(x0 + r, y0);
  ctx.lineTo(x1 - r, y0);
  ctx.arc(x1 - r, y0 + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x0 + r, y1);
  ctx.arc(x0 + r, y0 + r, r, Math.PI / 2, Math.PI * 1.5);
  ctx.closePath();
  ctx.stroke();
}

function moduleInterior(ctx: CanvasRenderingContext2D, rnd: () => number, x0: number, y0: number, x1: number, y1: number): void {
  const mid = (y0 + y1) / 2;
  ctx.save();
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(x0 + 12, mid);
  ctx.lineTo(x1 - 12, mid);
  ctx.stroke();
  let x = x0 + 22;
  while (x < x1 - 40) {
    const w = 18 + rnd() * 34;
    const top = rnd() < 0.5;
    const h = (y1 - y0) / 2 - 10 - rnd() * 8;
    ctx.strokeRect(x, top ? mid - h - 2 : mid + 4, w, h);
    if (rnd() < 0.4) {
      ctx.beginPath();
      ctx.moveTo(x + w / 2, top ? mid - h - 2 : mid + 4);
      ctx.lineTo(x + w / 2, top ? mid - 2 : mid + 4 + h);
      ctx.stroke();
    }
    x += w + 6 + rnd() * 8;
  }
  ctx.restore();
}

function legs(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number, w: number): void {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y0);
  ctx.lineTo(x - w * 0.7, y1);
  ctx.moveTo(x + w / 2, y0);
  ctx.lineTo(x + w * 0.7, y1);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const a = y0 + ((y1 - y0) * i) / n;
    const c2 = y0 + ((y1 - y0) * (i + 1)) / n;
    const wa = w / 2 + (w * 0.2 * i) / n;
    const wc = w / 2 + (w * 0.2 * (i + 1)) / n;
    ctx.moveTo(x - wa, a);
    ctx.lineTo(x + wc, c2);
    ctx.moveTo(x + wa, a);
    ctx.lineTo(x - wc, c2);
    ctx.moveTo(x - wc, c2);
    ctx.lineTo(x + wc, c2);
  }
  ctx.stroke();
  ctx.restore();
}

function boardTexture(nodes: BoardNode[]): THREE.Texture {
  return canvasTexture(BOARD_PX_W, BOARD_PX_H, (ctx) => {
    const W = BOARD_PX_W;
    const H = BOARD_PX_H;
    const rnd = lcg(4101);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d2130');
    bg.addColorStop(0.55, '#102b36');
    bg.addColorStop(1, '#0a1c24');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // Blueprint grid, cloth speckle, a soft hot spot from the picture lights.
    ctx.strokeStyle = 'rgba(160,200,230,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1);
    }
    for (let i = 0; i < 8; i++) {
      const x = W * (i + 0.5) / 8;
      const g = ctx.createRadialGradient(x, 0, 0, x, 0, 148);
      g.addColorStop(0, 'rgba(164,212,235,0.54)');
      g.addColorStop(0.45, 'rgba(133,192,211,0.16)');
      g.addColorStop(1, 'rgba(150,200,235,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, 300);
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(205,222,235,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, W - 36, H - 36);

    // Title and rules.
    ctx.fillStyle = '#e2cba2';
    ctx.font = '600 73px sans-serif';
    let tx = 115;
    for (const ch of 'THALASSA') {
      ctx.fillText(ch, tx, 160);
      tx += ctx.measureText(ch).width + 24;
    }
    ctx.strokeStyle = 'rgba(224,204,168,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(115, 196);
    ctx.lineTo(910, 196);
    ctx.moveTo(1138, 196);
    ctx.lineTo(1500, 196);
    ctx.stroke();
    ctx.fillStyle = 'rgba(200,220,235,0.55)';
    ctx.font = '20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('DEEP HABITAT  ·  SECTION A–A  ·  OPERATIONS COPY', 116, 232);

    const ink = '#e3d9bf';
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.shadowColor = 'rgba(150,205,255,0.45)';
    ctx.shadowBlur = 3;
    ctx.lineWidth = 2.5;

    // Seabed: a contoured line with hatching below.
    const bed = (x: number): number => 650 + Math.sin(x * 0.006) * 14 + Math.sin(x * 0.021) * 6 + (Math.abs(x - 1024) < 220 ? -10 : 0);
    ctx.beginPath();
    for (let x = 30; x <= W - 30; x += 8) {
      if (x === 30) ctx.moveTo(x, bed(x));
      else ctx.lineTo(x, bed(x));
    }
    ctx.stroke();
    ctx.save();
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.45;
    for (let k = 1; k < 4; k++) {
      ctx.beginPath();
      for (let x = 30; x <= W - 30; x += 10) {
        const y = bed(x) + k * 16 + Math.sin(x * 0.03 + k) * 3;
        if (x === 30) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();

    // The central shaft (Main Stairwell and LIFT 01) with its dome and mast, nine deck ticks.
    const cx = W / 2;
    ctx.strokeRect(cx - 22, 214, 44, bed(cx) - 214);
    ctx.beginPath();
    ctx.moveTo(cx - 8, 214);
    ctx.lineTo(cx - 8, bed(cx));
    ctx.moveTo(cx + 8, 214);
    ctx.lineTo(cx + 8, bed(cx));
    ctx.stroke();
    for (let d = 0; d < 9; d++) {
      const y = 300 + d * 38;
      ctx.beginPath();
      ctx.moveTo(cx - 30, y);
      ctx.lineTo(cx + 30, y);
      ctx.stroke();
      nodes.push({ u: cx, v: y, blink: d === 1 });
    }
    ctx.beginPath();
    ctx.arc(cx, 214, 78, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 96, 214);
    ctx.lineTo(cx + 96, 214);
    ctx.moveTo(cx - 60, 170);
    ctx.lineTo(cx + 60, 170);
    ctx.moveTo(cx, 136);
    ctx.lineTo(cx, 84);
    ctx.moveTo(cx - 14, 100);
    ctx.lineTo(cx + 14, 100);
    ctx.stroke();
    for (let a = 0; a < 7; a++) {
      const t = Math.PI + ((a + 0.5) / 7) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(t) * 78, 214 + Math.sin(t) * 78);
      ctx.lineTo(cx + Math.cos(t) * 40, 214);
      ctx.stroke();
    }

    // Habitat modules either side of the shaft, joined by tubes; outer pods stand on trussed legs.
    type Pod = [number, number, number, number, string];
    const pods: Pod[] = [
      [cx - 300, 290, cx - 40, 372, 'COMMONS'],
      [cx - 270, 392, cx - 40, 462, 'MEDBAY'],
      [cx - 300, 482, cx - 40, 556, 'DEPARTURE'],
      [cx + 40, 282, cx + 310, 360, 'UPPER DECK'],
      [cx + 40, 380, cx + 280, 452, 'LABS'],
      [cx + 40, 472, cx + 300, 548, 'DIVE BAY'],
      [cx - 690, 376, cx - 470, 470, 'CONSERVATORY'],
      [cx - 930, 392, cx - 780, 466, 'RESEARCH'],
      [cx + 470, 372, cx + 690, 466, 'ARRIVAL'],
      [cx + 780, 388, cx + 930, 464, 'RELAY'],
    ];
    for (const [x0, y0, x1, y1] of pods) {
      drawCapsule(ctx, x0, y0, x1, y1);
      moduleInterior(ctx, rnd, x0, y0, x1, y1);
    }
    // Walkway tubes (two lines) and their amber junction lamps.
    const tube = (x0: number, x1: number, y: number): void => {
      ctx.beginPath();
      ctx.moveTo(x0, y - 7);
      ctx.lineTo(x1, y - 7);
      ctx.moveTo(x0, y + 7);
      ctx.lineTo(x1, y + 7);
      ctx.stroke();
      nodes.push({ u: x0 + 4, v: y, blink: false }, { u: x1 - 4, v: y, blink: false });
    };
    tube(cx - 470, cx - 300, 420);
    tube(cx - 780, cx - 690, 428);
    tube(cx + 300, cx + 470, 418);
    tube(cx + 690, cx + 780, 426);
    for (const [x0, , x1, y1] of pods.slice(6)) legs(ctx, (x0 + x1) / 2, y1, bed((x0 + x1) / 2), (x1 - x0) * 0.5);
    legs(ctx, cx - 170, 556, bed(cx - 170), 120);
    legs(ctx, cx + 170, 548, bed(cx + 170), 120);
    // Labels, small and low-key: read up close only.
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(205,224,236,0.62)';
    ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    for (const [x0, , x1, y1, name] of pods) ctx.fillText(name, (x0 + x1) / 2, y1 + 20);
    ctx.fillText('MAIN STAIRWELL · LIFT 01', cx, bed(cx) + 24);
    // You are here: Operations, on the Upper Deck pod.
    ctx.strokeStyle = '#ff6a4a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx + 250, 320, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff8a6a';
    ctx.textAlign = 'left';
    ctx.fillText('OPS', cx + 266, 312);
    // Clock captions (the clocks themselves are 3D).
    ctx.fillStyle = 'rgba(205,224,236,0.6)';
    ctx.textAlign = 'center';
    ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
    for (const [i, name] of ['STATION', 'TOPSIDE', 'TOKYO', 'UTC'].entries()) ctx.fillText(name, 1620 + i * 104, 256);
    for (let i = 0; i < 6; i++) nodes.push({ u: cx - 300 + rnd() * 600, v: 300 + rnd() * 240, blink: i % 3 === 0 });
  }, [14, 34, 54]);
}

function clockFaceTexture(): THREE.Texture {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#ece7da';
    ctx.beginPath();
    ctx.arc(64, 64, 63, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b1b19';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      ctx.lineWidth = big ? 4 : 1.5;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * (big ? 46 : 52), 64 + Math.sin(a) * (big ? 46 : 52));
      ctx.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58);
      ctx.stroke();
    }
  }, [236, 231, 218]);
}

const stationBoardPiece: PieceDef = {
  id: 'ops_station_board',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const W = numParam(p, 'width', 11.6);
    const H = numParam(p, 'height', 4.2);
    const y0 = numParam(p, 'bottom', 1.5);
    const frame = std(0x424c53, 0.5, 0.53, { emissive: 0x1b2529 });
    const rivet = std(0xb09c79, 0.35, 0.67, { emissive: 0x473626 });
    const backing = std(0x05090d, 0.9, 0.1);
    const nodes: BoardNode[] = [];
    const tex = boardTexture(nodes);
    const face = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.79, roughness: 0.82, metalness: 0 });
    const toLocal = (u: number, v: number): [number, number] => [(u / BOARD_PX_W - 0.5) * W, y0 + H * (1 - v / BOARD_PX_H)];

    b.add(new THREE.BoxGeometry(W, H, 0.06), backing, at(0, y0 + H / 2, 0.03));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(W, H), face);
    panel.position.set(0, y0 + H / 2, 0.062);
    b.dynamic(panel);
    const [statusX, statusY] = toLocal(1110, 113);
    transferRepeater(b, statusX, statusY, W * 744 / BOARD_PX_W, rivet);
    // Frame: deep steel border with rivet rows, a lower ledge.
    const fw = 0.16;
    for (const edge of [-1, 1]) {
      const x = edge * (W / 2 + fw + 0.18);
      b.add(new THREE.BoxGeometry(0.22, 6.3, 0.28), frame, at(x, 3.15, 0.035));
      b.add(new THREE.CylinderGeometry(0.045, 0.045, 6.3, 10), rivet, at(x, 3.15, 0.19));
      for (const y of [0.32, 1.3, 3.2, 5.69]) b.add(new THREE.BoxGeometry(0.3, 0.1, 0.36), frame, at(x, y, 0.08));
    }
    for (let i = 0; i < 12; i++) {
      const x = (i - 5.5) * W / 12;
      b.add(new THREE.BoxGeometry(W / 12 - 0.03, y0 - 0.2, 0.12), frame, at(x, (y0 - 0.2) / 2, -0.01));
      for (let j = 0; j < 5; j++) b.add(new THREE.BoxGeometry(0.78, 0.04, 0.026), backing, at(x, 0.4 + j * 0.1, 0.055));
    }
    b.add(new THREE.BoxGeometry(W + fw * 2, fw, 0.14), frame, at(0, y0 + H + fw / 2, 0.07));
    b.add(new THREE.BoxGeometry(W + fw * 2, fw, 0.14), frame, at(0, y0 - fw / 2, 0.07));
    for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(fw, H, 0.14), frame, at(s * (W / 2 + fw / 2), y0 + H / 2, 0.07));
    b.add(new THREE.BoxGeometry(W + 0.5, 0.06, 0.3), frame, at(0, y0 - fw - 0.03, 0.15));
    for (let x = -W / 2; x <= W / 2 + 1e-6; x += 0.4) for (const y of [y0 + H + fw / 2, y0 - fw / 2]) b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6), rivet, at(x, y, 0.145, Math.PI / 2, 0, 0));
    for (let y = y0; y <= y0 + H + 1e-6; y += 0.4) for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6), rivet, at(s * (W / 2 + fw / 2), y, 0.145, Math.PI / 2, 0, 0));

    // Four clocks on the upper right.
    const clockMap = clockFaceTexture();
    const clockFace = new THREE.MeshStandardMaterial({ color: 0xc4b796, map: clockMap, emissiveMap: clockMap, emissive: 0xffedcf, emissiveIntensity: 0.27, roughness: 0.58 });
    const hand = std(0x111111, 0.5, 0.4);
    const chrome = std(0xcba56a, 0.3, 0.76, { emissive: 0x422d1c });
    const times: Array<[number, number]> = [[10, 8], [2, 41], [7, 19], [1, 8]];
    let secondHand: THREE.Object3D | null = null;
    for (let i = 0; i < 4; i++) {
      const [x, y] = toLocal(1620 + i * 104, 170);
      const r = 0.255;
      b.add(new THREE.CylinderGeometry(r, r, 0.06, 32), backing, at(x, y, 0.1, Math.PI / 2, 0, 0));
      b.add(new THREE.TorusGeometry(r, 0.02, 8, 36), chrome, at(x, y, 0.13));
      b.add(new THREE.CircleGeometry(r - 0.01, 32), clockFace, at(x, y, 0.131));
      const [hh, mm] = times[i]!;
      const ha = -((hh % 12) + mm / 60) * (Math.PI / 6);
      const ma = -mm * (Math.PI / 30);
      b.add(new THREE.BoxGeometry(0.014, 0.12, 0.004), hand, at(x, y, 0.136, 0, 0, ha).multiply(at(0, 0.05, 0)));
      b.add(new THREE.BoxGeometry(0.01, 0.17, 0.004), hand, at(x, y, 0.14, 0, 0, ma).multiply(at(0, 0.075, 0)));
      b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10), chrome, at(x, y, 0.143, Math.PI / 2, 0, 0));
      if (i === 0) {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, 0.146);
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.19, 0.002), std(0xb8322a, 0.5, 0.2));
        s.position.y = 0.07;
        s.userData['noShadow'] = true;
        pivot.add(s);
        secondHand = b.dynamic(pivot);
      }
    }

    // Status lamps: real bulbs in front of the drawn nodes; a few blink.
    const steady = glow(0xffad45, 2.2, 0);
    steady.userData.glow = true;
    const blink = glow(0xffad45, 2.2, 0x3a2208);
    for (const n of nodes) {
      const [x, y] = toLocal(n.u, n.v);
      const bulb = new THREE.SphereGeometry(0.036, 8, 5);
      b.add(new THREE.TorusGeometry(0.042, 0.009, 5, 12), rivet, at(x, y, 0.075));
      if (n.blink) {
        const light = new THREE.Mesh(bulb, blink);
        light.position.set(x, y, 0.08);
        light.userData['noShadow'] = true;
        b.dynamic(light);
      } else b.add(bulb, steady, at(x, y, 0.08));
    }

    // Picture lights along the top: arms back to the wall, cans aimed down at the face. Two carry `wall` slots.
    const canMat = std(0x1d2226, 0.45, 0.7);
    const lens = glow(0xdff0ff, 0.86, 0xbfd2d9);
    const aim = new THREE.Vector3(0, -0.9, -0.42).normalize();
    const cans = 8;
    for (let i = 0; i < cans; i++) {
      const x = -W / 2 + (W * (i + 0.5)) / cans;
      const y = y0 + H + 0.42;
      b.add(new THREE.BoxGeometry(0.05, 0.05, 0.5), canMat, at(x, y, 0.25));
      b.add(new THREE.BoxGeometry(0.12, 0.12, 0.02), canMat, at(x, y, 0.01));
      const can = at(x, y - 0.04, 0.52, -0.45, 0, 0);
      b.add(new THREE.CylinderGeometry(0.07, 0.06, 0.17, 14, 1, true), canMat, can);
      b.add(new THREE.CircleGeometry(0.058, 14), lens, mul(can, at(0, -0.08, 0, Math.PI / 2, 0, 0)));
      if (i === 2 || i === 5) b.light([x, y - 0.14, 0.5], 'wall', 0, undefined, { aim: [aim.x, aim.y, aim.z], embedded: true, cone: 58, fill: { ahead: 0, share: 0.08 }, optics: { decay: 1.4, penumbra: 0.7 } });
    }

    const sh = secondHand as THREE.Object3D | null;
    b.tick((t) => {
      blink.emissiveIntensity = Math.sin(t * 2.4) > 0.1 ? 2.4 : 0.35;
      if (sh) sh.rotation.z = -Math.floor(t) * (Math.PI / 30);
    });
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

/** Pendants (room-local x, z). The first four carry `pendant` light slots, in this order. */
export const OPS_PENDANTS: ReadonlyArray<[number, number]> = [[0.8, -4.4], [0.8, 4.4], [4.8, -3.25], [4.8, 3.25], [0.8, 0], [-5.6, 0]];

const ceilingRigPiece: PieceDef = {
  id: 'ops_ceiling_rig',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const H = numParam(p, 'height', 7);
    const drop = numParam(p, 'drop', 5.2);
    const slots = Math.round(numParam(p, 'slots', 4));
    const beam = std(0x414f58, 0.62, 0.4, { emissive: 0x101b20 });
    const beamLight = std(0x75828b, 0.6, 0.45, { emissive: 0x273138 });
    // Two nested two-sided shells, so the dark enamel shows outside and the white inside whichever way the lathe winds.
    const shadeOut = std(0x34403c, 0.4, 0.7, { side: THREE.DoubleSide });
    const shadeIn = std(0x887e6c, 0.78, 0.05, { side: THREE.DoubleSide, emissive: 0x403e39 });
    const cage = std(0x1a1d1f, 0.5, 0.7);
    const lampGlow = glow(0xffedd2, 0.91, 0);
    lampGlow.userData.glow = true;
    const grille = std(0x1a1f23, 0.6, 0.5);
    // Coffered grid: deep beams along z, shallower ones along x, haunch plates where they meet the walls.
    for (const x of [-7.5, -2.5, 2.5, 7.5]) {
      b.add(new THREE.BoxGeometry(0.34, 0.62, IN * 2), beam, at(x, H - 0.31, 0));
      b.add(new THREE.BoxGeometry(0.42, 0.04, IN * 2), beamLight, at(x, H - 0.6, 0));
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.34, 0.5, 0.5), beam, at(x, H - 0.85, s * (IN - 0.25)));
    }
    for (const z of [-7.5, -2.5, 2.5, 7.5]) b.add(new THREE.BoxGeometry(IN * 2, 0.44, 0.26), beam, at(0, H - 0.22, z));
    // A long grille duct across the room, between the pendants.
    b.add(new THREE.BoxGeometry(16, 0.5, 0.72), beam, at(-0.5, H - 0.95, 0.9));
    for (let x = -8.3; x < 7.4; x += 0.11) b.add(new THREE.BoxGeometry(0.03, 0.02, 0.64), grille, at(x, H - 1.21, 0.9));
    for (const x of [-8, -4, 0, 4]) b.add(new THREE.BoxGeometry(0.04, 0.5, 0.04), cage, at(x, H - 0.45, 0.9));
    // Suspended runs along the inner edge of each gallery. The supply pipes
    // turn up at the last girder, leaving the board lamps clear.
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const z = side * (5.7 + 0.22 * k);
        const y = H - 0.87;
        b.add(new THREE.CylinderGeometry(0.064, 0.064, 15.4, 8, 1, true), k === 1 ? beamLight : beam, at(-0.3, y, z, 0, 0, Math.PI / 2));
        b.add(new THREE.TorusGeometry(0.28, 0.064, 6, 6, Math.PI / 2), beam, at(7, y + 0.28, z, 0, 0, -Math.PI / 2));
        b.add(new THREE.CylinderGeometry(0.064, 0.064, 0.59, 8), beam, at(7.28, H - 0.295, z));
      }
      for (const x of [-7.5, -2.5, 2.5, 7.5]) {
        b.add(new THREE.BoxGeometry(0.09, 0.07, 1.05), beamLight, at(x, H - 0.98, side * 5.92));
        for (const z of [5.47, 6.37]) b.add(new THREE.BoxGeometry(0.06, 0.45, 0.06), cage, at(x, H - 0.77, side * z));
        b.add(new THREE.BoxGeometry(0.26, 0.82, 0.28), beam, at(x, H - 0.87, side * 7.13, side * 0.75, 0, 0));
      }
    }
    // Enamel domes and protective hoops silhouetted against the diffusers.
    const prof = [new THREE.Vector2(0.42, 0), new THREE.Vector2(0.412, 0.04), new THREE.Vector2(0.34, 0.14), new THREE.Vector2(0.19, 0.22), new THREE.Vector2(0.09, 0.235)];
    const profIn = prof.map((v) => new THREE.Vector2(v.x * 0.965, v.y - 0.006));
    const diffusers = new MergeBuilder();
    const shafts: THREE.Mesh[] = [];
    for (const [i, [x, z]] of OPS_PENDANTS.entries()) {
      b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 14), cage, at(x, H - 0.025, z));
      const links = 9;
      const length = H - drop - 0.41;
      b.add(new THREE.CylinderGeometry(0.018, 0.018, length, 6), cage, at(x, H - length / 2, z));
      for (let j = 0; j < links; j++) {
        const link = new THREE.TorusGeometry(0.031, 0.008, 3, 6).scale(1, length / links / 0.048, 1);
        b.add(link, beamLight, at(x, H - (j + 0.5) * length / links, z, 0, (j % 2) * Math.PI / 2, 0));
      }
      b.add(new THREE.CylinderGeometry(0.074, 0.1, 0.2, 12), beamLight, at(x, drop + 0.32, z));
      b.add(new THREE.LatheGeometry(prof, 16), shadeOut, at(x, drop, z));
      b.add(new THREE.LatheGeometry(profIn, 16), shadeIn, at(x, drop, z));
      diffusers.add(new THREE.CylinderGeometry(0.32, 0.29, 0.065, 20), lampGlow, at(x, drop + 0.004, z));
      for (const r of [0.18, 0.34, 0.42])
        b.add(new THREE.TorusGeometry(r, 0.011, 4, 20), cage, at(x, drop - (r === 0.42 ? 0 : 0.067), z, Math.PI / 2));
      for (let k = 0; k < 4; k++)
        b.add(new THREE.BoxGeometry(0.016, 0.018, 0.78), cage, at(x, drop - 0.066, z, 0, k * Math.PI / 4, 0));
      const shaft = createShaft(0.29, 1.58, 3.95, 0xa4d4ed);
      shaft.mesh.position.set(x, drop - 2.04, z);
      shaft.mesh.userData.noShadow = true;
      shaft.uniforms.uIntensity.value = 0.055;
      if (shaft.mesh.material instanceof THREE.ShaderMaterial) shaft.mesh.material.forceSinglePass = true;
      b.dynamic(shaft.mesh);
      shafts.push(shaft.mesh);
      b.tick((t) => { shaft.uniforms.uTime.value = t; });
      if (i < slots) b.light([x, drop - 0.2, z], 'pendant', 0, undefined, { embedded: true, aim: [0, -1, 0], cone: 65, fill: { ahead: 0.75, share: 0.82 }, optics: { decay: 1.45, penumbra: 0.7 } });
    }
    b.dynamic(diffusers.build('hall-diffusers'));
    followPower(b, state => {
      lampGlow.emissiveIntensity = state.lights ? 0.91 : 0;
      for (const mesh of shafts) mesh.visible = state.lights;
    });
    return b.build();
  },
};

export const UPPER_OPERATIONS_PIECES: PieceDef[] = [
  commandFloorPiece, consoleArcPiece, dutyDeskPiece, stationBoardPiece, ceilingRigPiece, operationsGallery, transferPanel, loadBoard, cableJunction,
];
