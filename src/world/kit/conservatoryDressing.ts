import * as THREE from 'three';
import type { SampleName } from '../../audio/sounds.ts';
import { at, cylinderBetween, MergeBuilder, rounded } from './geom.ts';
import { PieceBuilder, numParam, strParam, type PieceDef } from './types.ts';
import { drapeJacket } from './sanctuaryJacket.ts';
import { IMPORTED_PROPS, standInSize } from './importedProps.ts';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';

/**
 * Pieces that dress Episode 3's Conservatory beside the dome itself (openspec ep03-conservatory-overhaul D15): the PA
 * speakers playing recorded birdsong over the planted forest, and the dark head of `LIFT 01`'s shaft behind its doors.
 */

/** One sheet of varnished hardwood. Each board uses a different lengthwise cut rather than the
 * world-space projection of timber panels, which would run across the slats when the bench turns. */
function benchWood(rng: Rng): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ name: 'park_varnish', color: 0xc78042, roughness: 0.34 });
  if (typeof document === 'undefined') return mat;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const c = canvas.getContext('2d');
  if (!c) return mat;
  c.fillStyle = '#c98449';
  c.fillRect(0, 0, 1024, 256);
  const knots = [[218, 56], [770, 142], [390, 211]] as const;
  for (let i = -10; i < 515; i++) {
    const y = i / 2;
    c.strokeStyle = rng.range(0, 1) > 0.55 ? 'rgba(90,35,12,0.24)' : 'rgba(255,198,118,0.28)';
    c.lineWidth = rng.range(0.3, 1.9);
    c.beginPath();
    for (let x = 0; x <= 1024; x += 4) {
      let dy = 3 * Math.sin(x / 81 + y * 0.09) + Math.sin(x / 28 + y * 0.34);
      for (const [kx, ky] of knots) {
        const dist = ((x - kx) / 47) ** 2 + ((y - ky) / 14) ** 2;
        dy += 7 * Math.sign(y - ky) * Math.exp(-dist);
      }
      c.lineTo(x, y + dy + rng.range(-0.5, 0.5));
    }
    c.stroke();
  }
  for (const [x, y] of knots) {
    for (let i = 0; i < 5; i++) {
      c.strokeStyle = 'rgba(92,39,10,0.46)';
      c.lineWidth = 1.25;
      c.beginPath();
      c.ellipse(x, y, 3 + i * 4, 1 + i * 1.1, 0.04, 0, Math.PI * 2);
      c.stroke();
    }
  }
  for (let i = 0; i < 1870; i++) {
    c.fillStyle = i % 3 ? 'rgba(60,21,9,0.24)' : 'rgba(255,240,200,0.48)';
    c.fillRect(rng.range(0, 1024), rng.range(0, 256), rng.range(0.3, 6), rng.range(0.2, 1.1));
  }
  mat.color.set(0xffffff);
  mat.map = new THREE.CanvasTexture(canvas);
  mat.map.colorSpace = THREE.SRGBColorSpace;
  mat.map.anisotropy = 4;
  return mat;
}

const ARM = 0.787;
const FEET = [-0.243, 0.253] as const;
const SHADE_WIDTH = 2.8;
const SHADE_DEPTH = 1.6;

/** The sun casts the slats and rails. Add the soft occlusion under the seat and
 * the much tighter contact at each foot, also visible on Low without shadow maps.
 * One transparent batch for the clearing, with the same local +Z as the seat. */
function benchShade(): THREE.MeshBasicMaterial {
  const w = 224, h = 128;
  const data = new Uint8Array(w * h * 2);
  for (let j = 0; j < h; j++) {
    const z = (0.5 - (j + 0.5) / h) * SHADE_DEPTH;
    for (let i = 0; i < w; i++) {
      const x = Math.abs(((i + 0.5) / w - 0.5) * SHADE_WIDTH);
      const dx = Math.max(x - 0.71, 0);
      const dz = Math.max(Math.abs(z - 0.045) - 0.16, 0);
      const seat = 0.73 * Math.exp(-((dx / 0.29) ** 2 + (dz / 0.27) ** 2));
      const u = Math.max(Math.abs(x - ARM) - 0.046, 0);
      const v = Math.max(Math.min(Math.abs(z - FEET[0]), Math.abs(z - FEET[1])) - 0.0765, 0);
      const r2 = u * u + v * v;
      const foot = 0.58 * Math.exp(-r2 / 0.0016) + 0.27 * Math.exp(-r2 / 0.026);
      data[2 * (j * w + i) + 1] = Math.round(255 * (seat + (1 - seat) * foot));
    }
  }
  const map = new THREE.DataTexture(data, w, h, THREE.RGFormat);
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({
    name: 'bench_contact', color: 0x000000, alphaMap: map, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
}

const finishes = new WeakMap<Materials, { wood: THREE.MeshStandardMaterial; shade: THREE.MeshBasicMaterial }>();

/** Seat slats in bench space, from the leading edge towards the backrest. */
export const seatSlats = Array.from({ length: 6 }, (_, i) => {
  const edge = (i - 2.5) / 2.5;
  return { y: 0.419 + 0.015 * edge * edge, z: 0.067 + 0.084 * (2.5 - i), tilt: -Math.PI / 2 + edge * 0.104 };
});

/** The clearing's seats. +Z faces into the clearing. Same stand-in envelope as park_bench,
 * including under the jacket, so changing the finish does not change walk-past clearance. */
export const sanctuaryBenchPiece: PieceDef = {
  id: 'sanctuary_bench',
  family: 'prop',
  footprint: [0, 0],
  generate(params, rng, materials) {
    const b = new PieceBuilder();
    const iron = new THREE.MeshStandardMaterial({ color: 0x293637, metalness: 0.56, roughness: 0.38 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc08850, metalness: 0.68, roughness: 0.36 });
    iron.userData.flat = brass.userData.flat = true;
    let finish = finishes.get(materials);
    if (!finish) finishes.set(materials, finish = { wood: benchWood(rng), shade: benchShade() });
    const { wood, shade } = finish;
    const arm = ARM;
    const [width, height, depth] = standInSize(IMPORTED_PROPS['park_bench']!.size);
    const FACE = Math.PI / 2;
    const board = (width: number, row: number, y: number, z: number, tilt: number) => {
      const g = rounded(1.866, width, 0.034, 0.009, 1);
      const pos = g.getAttribute('position');
      const uv = g.getAttribute('uv');
      for (let i = 0; i < pos.count; i++) {
        const u = 0.5 + pos.getX(i) * (row % 2 ? 0.52 : -0.52);
        const v = 0.12 + ((row * 0.189) % 0.757) + (pos.getY(i) + 0.38 * pos.getZ(i)) * 2;
        uv.setXY(i, u, v);
      }
      const mounting = at(0, y, z, tilt);
      b.add(g, wood, mounting);
      for (const x of [-arm, arm]) {
        const screw = new THREE.CylinderGeometry(0.008, 0.011, 0.005, 8).rotateX(FACE);
        b.add(screw, brass, mounting.clone().multiply(at(x, 0, 0.018)));
      }
    };
    seatSlats.forEach(({ y, z, tilt }, i) => board(0.072, i, y, z, tilt));
    for (let i = 0; i < 4; i++) board(0.076, 6 + i, 0.534 + 0.092 * i, -0.173 - 0.026 * i, -0.27);

    // Curved castings with bolted foot pads and a rounded return below the hand rest.
    for (const sign of [-1, 1]) {
      const x = arm * sign;
      const rail = (r: number, ...points: [number, number][]) => {
        const path = new THREE.CatmullRomCurve3(points.map(([y, z]) => new THREE.Vector3(x, y, z)));
        b.add(new THREE.TubeGeometry(path, points.length * 3, r, 8, false), iron);
      };
      rail(0.029, [0.023, -0.254], [0.253, -0.15], [0.37, -0.143], [0.435, -0.201], [0.832, -0.301]);
      rail(0.03, [0.029, 0.267], [0.249, 0.132], [0.345, 0.178], [0.384, 0.281]);
      rail(0.025, [0.387, -0.162], [0.377, 0.04], [0.388, 0.264]);
      rail(0.016, [0.288, -0.145], [0.33, -0.05], [0.321, 0.084], [0.275, 0.149]);
      rail(0.024, [0.788, -0.29], [0.702, -0.189], [0.695, 0.11], [0.671, 0.226],
        [0.602, 0.268], [0.508, 0.216], [0.44, 0.242], [0.38, 0.277]);
      b.add(rounded(0.077, 0.026, 0.337, 0.012, 1), iron, at(x, 0.707, -0.012, 0.022));
      for (const z of FEET) {
        b.add(rounded(0.092, 0.035, 0.153, 0.01, 1), iron, at(x, 0.0175, z));
        for (const dz of [-0.053, 0.053]) b.add(new THREE.CylinderGeometry(0.01, 0.011, 0.01, 6), brass, at(x, 0.038, z + dz));
      }
      for (const [y, z] of [[0.598, 0.264], [0.374, 0.198], [0.388, -0.165]] as const) {
        b.add(new THREE.CylinderGeometry(0.037, 0.037, 0.073, 12), iron, at(x, y, z, 0, 0, FACE));
        b.add(new THREE.CylinderGeometry(0.016, 0.016, 0.081, 8), brass, at(x, y, z, 0, 0, FACE));
      }
    }
    b.add(new THREE.CylinderGeometry(0.025, 0.025, arm * 2, 10), iron, at(0, 0.289, -0.151, 0, 0, FACE));
    if (params['jacket'] === true) drapeJacket(b, arm);
    b.add(new THREE.PlaneGeometry(SHADE_WIDTH, SHADE_DEPTH), shade, at(0, 0.001, 0, -FACE));
    // The level encloses each rotated box in a world AABB. Short sections
    // keep that box out of the legroom in front of a diagonal seat.
    const sections = 5;
    for (let i = 0; i < sections; i++) {
      const x = (i / sections - 0.5) * width;
      b.solid(x, 0, -depth / 2, x + width / sections, height, depth / 2, 'metal');
    }
    return b.build();
  },
};

/**
 * A PA speaker on a post, playing a nature recording from where it stands (the forest is planted, the birds are a tape).
 * It plays while the breather lasts, on `conservatory:calm_music`: it starts with the dome's music and dies with the
 * first bang from the lift shaft. Its pilot lamp is lit while it plays. Faces -Z.
 *
 * Params: `sound` (a registered loop), `gain`, `range` (m), `post` (m, the speaker's height).
 */
export const natureSpeakerPiece: PieceDef = {
  id: 'nature_speaker',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const post = Math.max(1.2, numParam(p, 'post', 2.7));
    const steel = new THREE.MeshStandardMaterial({ name: 'cons_speaker_post', color: 0x2c3438, roughness: 0.5, metalness: 0.65 });
    const shell = new THREE.MeshStandardMaterial({ name: 'cons_speaker_shell', color: 0xa9ada0, roughness: 0.6, metalness: 0.15 });
    const grille = new THREE.MeshStandardMaterial({ name: 'cons_speaker_grille', color: 0x14181a, roughness: 0.85, metalness: 0.2 });
    const mb = new MergeBuilder();
    mb.add(new THREE.CylinderGeometry(0.035, 0.045, post, 10), steel, at(0, post / 2, 0));
    mb.add(new THREE.CylinderGeometry(0.13, 0.17, 0.06, 14), steel, at(0, 0.03, 0));
    // Cabinet tipped a little down at the path, with a woofer, a tweeter and a rain hood.
    const head = at(0, post - 0.1, -0.1, -0.2);
    const on = (x: number, y: number, z: number): THREE.Matrix4 => head.clone().multiply(at(x, y, z));
    mb.add(rounded(0.3, 0.5, 0.22, 0.03), shell, on(0, 0, 0));
    mb.add(rounded(0.25, 0.44, 0.02, 0.01), grille, on(0, 0, -0.112));
    mb.add(new THREE.TorusGeometry(0.09, 0.012, 6, 24), shell, on(0, -0.08, -0.122));
    mb.add(new THREE.TorusGeometry(0.04, 0.008, 6, 18), shell, on(0, 0.12, -0.122));
    mb.add(rounded(0.36, 0.025, 0.32, 0.01), steel, on(0, 0.27, -0.03));
    mb.add(cylinderBetween(new THREE.Vector3(0, post - 0.22, 0), new THREE.Vector3(0, post - 0.14, -0.06), 0.03, 8), steel);
    // The feed cable clipped down the post.
    mb.add(cylinderBetween(new THREE.Vector3(0.045, 0.05, 0.02), new THREE.Vector3(0.045, post - 0.2, 0.02), 0.008, 5), grille);
    b.dynamic(mb.build('nature_speaker'));
    const lampMat = new THREE.MeshStandardMaterial({ name: 'cons_speaker_lamp', color: 0x101a12, emissive: 0x62f088, emissiveIntensity: 0.05, roughness: 0.35 });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), lampMat);
    lamp.applyMatrix4(on(0.1, 0.2, -0.124));
    b.dynamic(lamp);
    b.solid(-0.08, 0, -0.08, 0.08, post, 0.08, 'metal');

    let playing = false;
    const set = (next: boolean): void => {
      playing = next;
      lampMat.emissiveIntensity = next ? 2.5 : 0.05;
    };
    b.on('conservatory:calm_music', (payload) => set((payload as { on?: boolean } | undefined)?.on === true));
    b.soundLoop({
      sound: strParam(p, 'sound', 'conservatorySpeakerBirdsA') as SampleName,
      pos: [0, post - 0.1, -0.2],
      gain: numParam(p, 'gain', 0.5),
      maxDist: numParam(p, 'range', 18),
      reverb: 0.25,
      bus: 'ambience',
      active: () => playing,
    });
    return b.build();
  },
};

/**
 * The head of `LIFT 01`'s shaft on Deck 9, behind the doors in the dome wall: a near-black box 4 m square and 4 m tall
 * with guide rails, hoist cables and a torn hatch over the drop the Stalker climbs. Its -Z side is open to the doors. It
 * lines the cell's own walls, so nothing pale shows past the doors, and it keeps dark under the dome's lamps. The
 * origin is the cell's floor centre.
 */
export const liftShaftHeadPiece: PieceDef = {
  id: 'lift_shaft_head',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const mb = new MergeBuilder();
    const dark = new THREE.MeshStandardMaterial({ name: 'cons_shaft_wall', color: 0x07090a, roughness: 0.95, metalness: 0 });
    const steel = new THREE.MeshStandardMaterial({ name: 'cons_shaft_steel', color: 0x14181a, roughness: 0.7, metalness: 0.4 });
    const drop = new THREE.MeshBasicMaterial({ name: 'cons_shaft_drop', color: 0x000000 });
    // Inside the cell's own wall panels and their ribs, which would show pale in the dome's light.
    const W = 1.5;
    const H = 3.6;
    for (const s of [-1, 1]) mb.add(new THREE.BoxGeometry(0.04, H, 4), dark, at(s * W, H / 2, -0.25));
    mb.add(new THREE.BoxGeometry(W * 2, H, 0.04), dark, at(0, H / 2, W));
    // Cheeks from the box's mouth out to the cell's walls.
    for (const s of [-1, 1]) mb.add(new THREE.BoxGeometry(0.6, H, 0.04), dark, at(s * (W + 0.28), H / 2, -2.2));
    mb.add(new THREE.BoxGeometry(W * 2, 0.04, 4), dark, at(0, H, 0));
    mb.add(new THREE.BoxGeometry(W * 2, 0.02, 4), dark, at(0, 0.012, 0));
    // The hatch over the drop, with its grating bent up and back where something came through.
    mb.add(new THREE.PlaneGeometry(1.7, 1.5), drop, at(0, 0.026, 0.7, -Math.PI / 2));
    for (const s of [-1, 1]) {
      mb.add(new THREE.BoxGeometry(1.86, 0.05, 0.08), steel, at(0, 0.04, 0.7 + s * 0.79));
      mb.add(new THREE.BoxGeometry(0.08, 0.05, 1.5), steel, at(s * 0.89, 0.04, 0.7));
    }
    for (let i = 0; i < 9; i++) {
      const len = 0.35 + 0.3 * Math.abs(Math.sin(i * 2.3));
      mb.add(new THREE.BoxGeometry(0.02, 0.04, len), steel, at(-0.76 + i * 0.19, 0.06 + len * 0.3, 1.46 - len * 0.36, 0.7 + 0.35 * Math.sin(i * 1.7), 0.2 * Math.sin(i * 3.1)));
    }
    // Guide rails on the side walls, crossbeams, and the hoist cables running down into the drop.
    for (const s of [-1, 1]) {
      mb.add(new THREE.BoxGeometry(0.1, H, 0.16), steel, at(s * (W - 0.08), H / 2, 0.7));
      mb.add(new THREE.BoxGeometry(0.05, H, 0.05), steel, at(s * (W - 0.16), H / 2, 0.7));
    }
    for (const z of [0.2, 1.2]) mb.add(new THREE.BoxGeometry(W * 2, 0.22, 0.14), steel, at(0, H - 0.3, z));
    for (const [x, z] of [[-0.3, 0.6], [-0.18, 0.68], [0.2, 0.62], [0.32, 0.7]] as const) {
      mb.add(cylinderBetween(new THREE.Vector3(x, 0.02, z), new THREE.Vector3(x, H - 0.3, z), 0.016, 6), steel);
    }
    const built = mb.build('lift_shaft_head');
    built.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
    b.dynamic(built);
    return b.build();
  },
};
