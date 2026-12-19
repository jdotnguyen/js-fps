import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { slab } from './kit/shapes.ts';

/**
 * The Deck 1 lobby's camera console (openspec ep03-main-stairwell-refinement 3.2b), after the CAM 02 painting
 * (`public/assets/episodes/ep03/concept-art/cam-02.png`): a worn enamel desk with a rolled front lip and louvred
 * cabinet doors, a sloped key deck with four numbered channel keys under amber lamps, a speaker grille and a knob
 * plate, a bolted CRT bezel around the tower's own screen, a hood with a cool tube, and a steel mug on the ledge.
 *
 * It is built around the tower's `termScreen` (its centre is `SCREEN`), which stays the tower's, as does the desk's
 * collider (`stairwell:desk`). The selected channel's key lights warm through `findDeskConsole(root).setChannel`.
 */

/** The tower's screen centre (level space). The console faces +Z into the lobby from it. */
export const SCREEN = { x: -4.34, y: 1.48, z: -5.47 } as const;
export const DESK_BOX = { min: [-5.25, 0, -6], max: [-3.43, 2.06, -5.13] } as const;

/** Stand square to the monitor, close enough to read the feed and see the selectors. */
export const OPERATOR_VIEW = {
  stand: { x: SCREEN.x, y: 0, z: -4.43 },
  zoom: 1.19,
} as const;

export interface ConsoleFinishes {
  enamel: THREE.MeshStandardMaterial;
  ivory: THREE.MeshStandardMaterial;
  steel: THREE.Material;
  dark: THREE.Material;
  own: (mat: THREE.Material) => THREE.Material;
  texture: (w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => THREE.Texture;
  sign: (title: string, line: string, accent?: string) => THREE.Material;
}

export interface DeskConsole {
  /** Light the key (and its lamp) of `channel`; `null` leaves every key dark. */
  setChannel(channel: number | null): void;
  /** The lit channel key, or `null`. */
  readonly lit: number | null;
}

const consoles = new WeakMap<THREE.Object3D, DeskConsole>();

/** The console built under `root`, or `null` when it has none. */
export function findDeskConsole(root: THREE.Object3D): DeskConsole | null {
  let found: DeskConsole | null = null;
  root.traverse((o) => {
    found ??= consoles.get(o) ?? null;
  });
  return found;
}

// Console space: x across (to the operator's right, level +X), y up, z toward the operator (level +Z); the screen
// plane is z = 0. The sloped key deck runs from its front edge up and back to the bezel's chin.
const DECK_FRONT = { y: 1.0, z: 0.3 } as const;
const DECK_RISE = 0.11;
const DECK_RUN = 0.245;
const SLOPE = Math.atan2(DECK_RISE, DECK_RUN);
const DECK_LEN = Math.hypot(DECK_RISE, DECK_RUN);
const SIN = Math.sin(SLOPE);
const COS = Math.cos(SLOPE);
/** Across positions of the four channel keys (01 at the operator's left). */
const KEY_X = [-0.17, -0.03, 0.11, 0.25] as const;
const KEY_T = 0.105;
const LAMP_T = 0.19;
const KEY_DIP = 0.005;

/** Place geometry built flat (its +y the deck's normal, its -z up the slope) at `x`, `t` metres up the deck, `h` above it. */
function onDeck(g: THREE.BufferGeometry, x: number, t: number, h: number): THREE.BufferGeometry {
  return g.rotateX(SLOPE).translate(x, DECK_FRONT.y + t * SIN + h * COS, DECK_FRONT.z - t * COS + h * SIN);
}

function roundRect(p: THREE.Path, cx: number, cy: number, w: number, h: number, r: number, hole = false): void {
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  const x1 = cx + w / 2;
  const y1 = cy + h / 2;
  if (!hole) {
    p.moveTo(x0 + r, y0);
    p.lineTo(x1 - r, y0);
    p.quadraticCurveTo(x1, y0, x1, y0 + r);
    p.lineTo(x1, y1 - r);
    p.quadraticCurveTo(x1, y1, x1 - r, y1);
    p.lineTo(x0 + r, y1);
    p.quadraticCurveTo(x0, y1, x0, y1 - r);
    p.lineTo(x0, y0 + r);
    p.quadraticCurveTo(x0, y0, x0 + r, y0);
  } else {
    // Holes wind the other way.
    p.moveTo(x0 + r, y0);
    p.quadraticCurveTo(x0, y0, x0, y0 + r);
    p.lineTo(x0, y1 - r);
    p.quadraticCurveTo(x0, y1, x0 + r, y1);
    p.lineTo(x1 - r, y1);
    p.quadraticCurveTo(x1, y1, x1, y1 - r);
    p.lineTo(x1, y0 + r);
    p.quadraticCurveTo(x1, y0, x1 - r, y0);
    p.lineTo(x0 + r, y0);
  }
}

/** A bevelled trim frame (outer `w` x `h`, a hole `hw` x `hh` offset `hy`), extruded along +z from 0 to `depth`. */
function trimFrame(w: number, h: number, hw: number, hh: number, depth: number, r: number, hr: number, bevel: number, hy = 0): THREE.BufferGeometry {
  const s = new THREE.Shape();
  roundRect(s, 0, 0, w, h, r);
  const hole = new THREE.Path();
  roundRect(hole, 0, hy, hw, hh, hr, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  return g.translate(0, 0, bevel);
}

/** A trim frame lying on the deck (centre `x`, `t`). */
function deckFrame(x: number, t: number, w: number, len: number, rim: number, depth: number): THREE.BufferGeometry {
  return onDeck(trimFrame(w, len, w - rim * 2, len - rim * 2, depth, 0.018, 0.01, 0.003).rotateX(-Math.PI / 2), x, t, 0);
}

/** A box whose top face is drawn in to `taper` of its size: a sloped key or button cap. */
function cap(w: number, h: number, d: number, taper: number): THREE.BufferGeometry {
  const g = slab(w, h, d);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * taper, p.getY(i), p.getZ(i) * taper);
  }
  g.computeVertexNormals();
  return g;
}

/** Hex bolt head, its axis along +y. */
function boltHead(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.0078, 0.0086, 0.0065, 6).rotateY(Math.PI / 6);
}

/** Small deterministic noise for the canvas wear. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function glowCard(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(w / 2, h / 2);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function buildStairwellConsole(root: THREE.Object3D, m: ConsoleFinishes): DeskConsole {
  const own = <T extends THREE.Material>(mat: T): T => {
    m.own(mat);
    return mat;
  };
  const group = new THREE.Group();
  group.name = 'stair_desk_console';
  group.position.set(SCREEN.x, 0, SCREEN.z);
  root.add(group);

  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (mat: THREE.Material, g: THREE.BufferGeometry): void => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    const list = batches.get(mat) ?? [];
    list.push(flat);
    batches.set(mat, list);
  };
  const box = (mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0): void =>
    add(mat, slab(w, h, d).rotateX(tilt).translate(x, y, z));
  /** A bolt on a face looking toward the operator (+z). */
  const boltFront = (x: number, y: number, z: number): void => add(m.steel, boltHead().rotateX(Math.PI / 2).translate(x, y, z + 0.003));
  const boltDeck = (x: number, t: number, h: number): void => add(m.steel, onDeck(boltHead().translate(0, 0.003, 0), x, t, h));

  // ---------------------------------------------------------------- desk and cabinet
  // Top, the rolled front lip it ends in, and the cabinet below with its kick plinth.
  box(m.enamel, 0, 0.9625, -0.09, 1.8, 0.035, 0.78);
  add(m.enamel, new THREE.CylinderGeometry(0.035, 0.035, 1.8, 18, 1).rotateZ(Math.PI / 2).translate(0, 0.945, 0.3));
  box(m.enamel, 0, 0.5125, -0.115, 1.76, 0.865, 0.73);
  box(m.dark, 0, 0.04, -0.125, 1.72, 0.08, 0.67);
  // Two louvred service doors (the cabinet vents), each with a latch and corner bolts; hinges on the outer edges.
  for (const side of [-1, 1]) {
    const x = side * 0.42;
    box(m.enamel, x, 0.52, 0.258, 0.78, 0.74, 0.016);
    box(m.dark, side * 0.83, 0.52, 0.262, 0.022, 0.66, 0.012);
    for (const [vy, vh, slats] of [[0.34, 0.22, 6], [0.79, 0.075, 2]] as const) {
      box(m.dark, x, vy, 0.267, 0.54, vh, 0.004);
      for (let j = 0; j < slats; j++) {
        box(m.enamel, x, vy - vh / 2 + (j + 0.5) * (vh / slats), 0.272, 0.52, 0.011, 0.03, -0.62);
      }
      box(m.steel, x, vy + vh / 2 + 0.006, 0.268, 0.56, 0.012, 0.008);
      box(m.steel, x, vy - vh / 2 - 0.006, 0.268, 0.56, 0.012, 0.008);
    }
    box(m.steel, side * 0.075, 0.6, 0.286, 0.022, 0.13, 0.016);
    for (const hy of [0.55, 0.65]) box(m.dark, side * 0.075, hy, 0.274, 0.03, 0.022, 0.022);
    for (const bx of [x - 0.35, x + 0.35]) for (const by of [0.19, 0.85]) boltFront(bx, by, 0.266);
    // The approach from the stairs sees the cabinet in profile. Bent cooling louvres
    // and rolled trim pick out its depth before the lit face comes into view.
    box(m.dark, side * 0.885, 0.62, -0.125, 0.012, 0.327, 0.458);
    for (let j = 0; j < 7; j++) add(m.enamel, slab(0.037, 0.014, 0.47)
      .rotateZ(-side * 0.63).translate(side * 0.893, 0.496 + 0.044 * j, -0.125));
    add(m.steel, new THREE.CylinderGeometry(0.013, 0.013, 0.78, 10)
      .rotateX(Math.PI / 2).translate(side * 0.898, 0.949, -0.09));
  }

  // ---------------------------------------------------------------- housing, cheeks and bezel
  box(m.enamel, 0, 1.57, -0.25, 1.4, 0.98, 0.46);
  // Side cheeks: from the desk top, along the key deck, up the bezel and out under the hood.
  const cheek = new THREE.Shape();
  cheek.moveTo(-0.48, 0.98);
  cheek.lineTo(0.3, 0.98);
  cheek.lineTo(0.318, 1.012);
  cheek.lineTo(0.318, 1.034);
  cheek.lineTo(0.07, 1.155);
  cheek.lineTo(0.07, 1.84);
  cheek.quadraticCurveTo(0.09, 2.0, 0.37, 2.025);
  cheek.lineTo(0.37, 2.1);
  cheek.lineTo(-0.48, 2.1);
  cheek.lineTo(-0.48, 0.98);
  for (const side of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(cheek, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, 0.006).rotateY(-Math.PI / 2).translate(side > 0 ? 0.74 : -0.7, 0, 0);
    add(m.enamel, g);
    const ox = side * 0.7435;
    for (const [bz, by] of [[0.035, 1.24], [0.035, 1.52], [0.035, 1.8], [0.25, 2.06], [-0.2, 2.06]] as const) {
      add(m.steel, boltHead().rotateZ(-side * Math.PI / 2).translate(ox, by, bz));
    }
  }
  // The bezel, deep enough to set the screen back like a tube, with a dark liner round the glass.
  add(m.enamel, trimFrame(1.4, 0.84, 1.13, 0.66, 0.07, 0.09, 0.07, 0.014, -0.04).translate(0, 1.52, -0.02));
  add(m.dark, trimFrame(1.13, 0.66, 1.066, 0.588, 0.024, 0.07, 0.04, 0.004).translate(0, SCREEN.y, 0.006));
  for (const [bx, by] of [[-0.645, 1.15], [0.645, 1.15], [-0.645, 1.885], [0.645, 1.885], [-0.665, 1.48], [0.665, 1.48], [-0.3, 1.905], [0.3, 1.905], [0, 1.905]] as const) {
    boltFront(bx, by, 0.05);
  }

  // ---------------------------------------------------------------- hood and tube
  box(m.enamel, 0, 2.075, -0.06, 1.52, 0.03, 0.84);
  box(m.enamel, 0, 2.035, 0.345, 1.52, 0.11, 0.03);
  add(m.enamel, new THREE.CylinderGeometry(0.027, 0.027, 1.523, 12)
    .rotateZ(Math.PI / 2).translate(0, 2.084, 0.351));
  // Lifting eye on the removable hood.
  add(m.steel, new THREE.TorusGeometry(0.093, 0.013, 6, 16, Math.PI).translate(0, 2.104, 0.02));
  for (const side of [-1, 1]) box(m.dark, side * 0.093, 2.102, 0.02, 0.07, 0.029, 0.072);
  box(m.steel, 0, 2.055, 0.2, 1.2, 0.008, 0.12);
  for (const tx of [-0.585, 0.585]) box(m.dark, tx, 2.03, 0.22, 0.035, 0.04, 0.045);
  for (const bx of [-0.62, -0.31, 0, 0.31, 0.62]) boltFront(bx, 2.035, 0.36);
  const tubeMat = own(new THREE.MeshStandardMaterial({ color: 0xe6fff4, emissive: 0xc8f7e6, emissiveIntensity: 2.4, roughness: 0.25 }));
  add(tubeMat, new THREE.CylinderGeometry(0.017, 0.017, 1.13, 12, 1).rotateZ(Math.PI / 2).translate(0, 2.018, 0.22));
  const glowTex = m.texture(128, 128, (ctx) => glowCard(ctx, 128, 128));
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.26).rotateX(Math.PI / 2),
    own(new THREE.MeshBasicMaterial({ map: glowTex, color: 0x9fe8d2, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })),
  );
  halo.position.set(0, 1.996, 0.22);
  // The tube's wash down the bezel's top and across the glass, as in the painting.
  const washTex = m.texture(16, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.25)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.clearRect(0, 0, 16, 128);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 128);
  });
  const wash = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.3),
    own(new THREE.MeshBasicMaterial({ map: washTex, color: 0x8fd8c2, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })),
  );
  wash.position.set(0, 1.79, 0.066);

  // The glass: dark corners and a faint sheen from the tube, over whatever the screen shows.
  const glassTex = m.texture(256, 144, (ctx) => {
    ctx.clearRect(0, 0, 256, 144);
    ctx.save();
    ctx.translate(128, 72);
    ctx.scale(1.25, 0.72);
    const v = ctx.createRadialGradient(0, 0, 40, 0, 0, 128);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(0.7, 'rgba(0,8,6,0.18)');
    v.addColorStop(1, 'rgba(0,6,4,0.62)');
    ctx.fillStyle = v;
    ctx.fillRect(-128, -128, 256, 256);
    ctx.restore();
    const s = ctx.createLinearGradient(0, 0, 0, 40);
    s.addColorStop(0, 'rgba(200,255,236,0.14)');
    s.addColorStop(1, 'rgba(200,255,236,0)');
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, 256, 40);
  });
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.066, 0.588),
    own(new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, depthWrite: false })),
  );
  glass.position.set(0, SCREEN.y, 0.009);
  glass.renderOrder = 1;

  // ---------------------------------------------------------------- key deck
  add(m.enamel, onDeck(slab(1.4, 0.035, DECK_LEN), 0, DECK_LEN / 2, -0.0175));
  add(m.enamel, new THREE.CylinderGeometry(0.018, 0.018, 1.4, 14, 1).rotateZ(Math.PI / 2).translate(0, DECK_FRONT.y - 0.0175, DECK_FRONT.z));
  // Speaker grille at the operator's left.
  add(m.enamel, deckFrame(-0.48, 0.14, 0.24, 0.16, 0.012, 0.01));
  add(m.dark, onDeck(slab(0.22, 0.004, 0.14), -0.48, 0.14, 0.002));
  for (let j = 0; j < 6; j++) add(m.enamel, onDeck(slab(0.208, 0.008, 0.011), -0.48, 0.083 + j * 0.0225, 0.006));
  for (const bx of [-0.588, -0.372]) for (const bt of [0.07, 0.21]) boltDeck(bx, bt, 0.01);
  // The channel key plate.
  const plate = { x: 0.04, t: 0.1325, w: 0.64, len: 0.205 };
  add(m.enamel, deckFrame(plate.x, plate.t, plate.w, plate.len, 0.02, 0.012));
  add(m.steel, onDeck(slab(plate.w - 0.03, 0.004, plate.len - 0.03), plate.x, plate.t, 0.002));
  for (const bx of [plate.x - 0.31, plate.x, plate.x + 0.31]) for (const bt of [plate.t - 0.0925, plate.t + 0.0925]) boltDeck(bx, bt, 0.012);
  // The knob plate at the right: a gain knob, two channel step buttons and their legend.
  const knob = { x: 0.54, t: 0.1325, w: 0.28, len: 0.205 };
  add(m.enamel, deckFrame(knob.x, knob.t, knob.w, knob.len, 0.02, 0.012));
  add(m.steel, onDeck(slab(knob.w - 0.03, 0.004, knob.len - 0.03), knob.x, knob.t, 0.002));
  for (const bx of [knob.x - 0.13, knob.x + 0.13]) for (const bt of [knob.t - 0.0925, knob.t + 0.0925]) boltDeck(bx, bt, 0.012);
  add(m.steel, onDeck(new THREE.CylinderGeometry(0.042, 0.042, 0.003, 24).translate(0, 0.0055, 0), 0.545, 0.165, 0));
  add(m.dark, onDeck(new THREE.CylinderGeometry(0.03, 0.034, 0.028, 20).translate(0, 0.021, 0), 0.545, 0.165, 0));
  add(m.dark, onDeck(new THREE.CylinderGeometry(0.022, 0.026, 0.01, 20).translate(0, 0.04, 0), 0.545, 0.165, 0));
  add(m.ivory, onDeck(slab(0.005, 0.003, 0.02).translate(0, 0.0455, -0.011), 0.545, 0.165, 0));
  for (const bx of [0.475, 0.615]) {
    add(m.steel, onDeck(slab(0.058, 0.006, 0.058).translate(0, 0.007, 0), bx, 0.08, 0));
    add(m.dark, onDeck(cap(0.044, 0.016, 0.044, 0.84).translate(0, 0.018, 0), bx, 0.08, 0));
  }
  const legendTex = m.texture(256, 176, (ctx) => {
    ctx.clearRect(0, 0, 256, 176);
    ctx.strokeStyle = 'rgba(226,220,196,0.85)';
    ctx.fillStyle = 'rgba(226,220,196,0.85)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (0.75 + (1.5 * i) / 10);
      const r0 = i % 5 ? 46 : 42;
      ctx.beginPath();
      ctx.moveTo(133 + Math.cos(a) * r0, 53 + Math.sin(a) * r0);
      ctx.lineTo(133 + Math.cos(a) * 54, 53 + Math.sin(a) * 54);
      ctx.stroke();
    }
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAIN', 50, 30);
    ctx.fillText('CH -', 58, 100);
    ctx.fillText('CH +', 208, 100);
  });
  const legend = new THREE.Mesh(
    onDeck(new THREE.PlaneGeometry(knob.w - 0.04, knob.len - 0.04).rotateX(-Math.PI / 2), knob.x, knob.t, 0.0045),
    own(new THREE.MeshStandardMaterial({ map: legendTex, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 })),
  );

  // Channel keys: ivory caps with stencilled numbers; the selected one sinks a little and glows warm.
  const atlas = m.texture(512, 128, (ctx) => {
    const rand = rng(0x5ca1ab1e);
    for (let i = 0; i < 4; i++) {
      const x0 = i * 128;
      const g = ctx.createLinearGradient(x0, 0, x0, 128);
      g.addColorStop(0, '#ddd4bb');
      g.addColorStop(1, '#b8ad91');
      ctx.fillStyle = g;
      ctx.fillRect(x0, 0, 128, 128);
      for (let k = 0; k < 220; k++) {
        ctx.fillStyle = `rgba(${70 + rand() * 40},${55 + rand() * 30},${30 + rand() * 20},${0.05 + rand() * 0.12})`;
        const s = 1 + rand() * 3;
        ctx.fillRect(x0 + rand() * 128, rand() * 128, s, s);
      }
      ctx.strokeStyle = 'rgba(70,56,34,0.45)';
      ctx.lineWidth = 10;
      ctx.strokeRect(x0 + 5, 5, 118, 118);
      ctx.fillStyle = '#2a251e';
      ctx.font = 'bold 66px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('0' + (i + 1), x0 + 64, 68);
      ctx.strokeStyle = 'rgba(230,224,206,0.35)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        const sx = x0 + rand() * 128;
        const sy = rand() * 128;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (rand() - 0.5) * 50, sy + (rand() - 0.5) * 20);
        ctx.stroke();
      }
    }
  });
  const faceMat = own(new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.62 }));
  const litBody = own(new THREE.MeshStandardMaterial({ color: 0xd88a34, emissive: 0xff7414, emissiveIntensity: 0.85, roughness: 0.45 }));
  const litFace = own(new THREE.MeshStandardMaterial({ map: atlas, emissive: 0xffa650, emissiveMap: atlas, emissiveIntensity: 1.7, roughness: 0.4 }));
  const idle: THREE.Material[] = [m.ivory, faceMat];
  const lit: THREE.Material[] = [litBody, litFace];
  const normal = new THREE.Vector3(0, COS, SIN);
  const keys = KEY_X.map((x, i) => {
    const body = cap(0.105, 0.03, 0.095, 0.84).translate(0, 0.019, 0);
    const face = new THREE.PlaneGeometry(0.084, 0.076).rotateX(-Math.PI / 2).translate(0, 0.0343, 0);
    const uv = face.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 4);
    const parts = [body.toNonIndexed(), face.toNonIndexed()];
    body.dispose();
    face.dispose();
    const geo = onDeck(mergeGeometries(parts, true), x, KEY_T, 0);
    for (const p of parts) p.dispose();
    const key = new THREE.Mesh(geo, idle);
    key.name = `stair_desk_key_0${i + 1}`;
    key.castShadow = true;
    key.receiveShadow = true;
    return key;
  });
  // Amber lamps over the keys: all faintly on, the selected one bright with a warm spill on the plate.
  const lampDim = own(new THREE.MeshStandardMaterial({ color: 0x6a3a10, emissive: 0xff8a20, emissiveIntensity: 0.45, roughness: 0.3 }));
  for (const x of KEY_X) {
    add(m.dark, onDeck(new THREE.CylinderGeometry(0.017, 0.019, 0.008, 14).translate(0, 0.004, 0), x, LAMP_T, 0.004));
    add(lampDim, onDeck(new THREE.SphereGeometry(0.012, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.008, 0), x, LAMP_T, 0.004));
  }
  const litLamp = new THREE.Mesh(
    onDeck(new THREE.SphereGeometry(0.0128, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.008, 0), 0, LAMP_T, 0.004),
    own(new THREE.MeshStandardMaterial({ color: 0xffc070, emissive: 0xffb050, emissiveIntensity: 3.6, roughness: 0.25 })),
  );
  const spill = new THREE.Mesh(
    onDeck(new THREE.PlaneGeometry(0.26, 0.26).rotateX(-Math.PI / 2), 0, 0.15, 0.037),
    own(new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff8c30, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })),
  );
  litLamp.visible = spill.visible = false;

  // ---------------------------------------------------------------- the mug on the left ledge
  const mug = { x: -0.818, y: 0.98, z: 0.207 };
  const mugProfile: Array<[number, number]> = [
    [0, 0.002], [0.034, 0], [0.038, 0.004], [0.038, 0.097], [0.0398, 0.1], [0.0398, 0.127], [0.0378, 0.131], [0.0346, 0.131], [0.0346, 0.03], [0, 0.03],
  ];
  add(m.steel, new THREE.LatheGeometry(mugProfile.map(([r, y]) => new THREE.Vector2(r, y)), 22).translate(mug.x, mug.y, mug.z));
  add(m.dark, new THREE.CircleGeometry(0.0345, 18).rotateX(-Math.PI / 2).translate(mug.x, mug.y + 0.112, mug.z));
  add(m.dark, new THREE.CylinderGeometry(0.0402, 0.0402, 0.012, 22, 1, true).translate(mug.x, mug.y + 0.108, mug.z));
  add(m.dark, new THREE.TorusGeometry(0.03, 0.0065, 6, 14, Math.PI).rotateZ(-Math.PI / 2).translate(0.037, 0.064, 0).rotateY(-2.85).translate(mug.x, mug.y, mug.z));

  // The desk's label stays readable from the lobby, on the wall above the hood.
  const placard = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.25), m.sign('SURVEILLANCE', 'LIFT 01   /   CONCOURSE'));
  placard.position.set(0, 2.35, -0.412);

  for (const [mat, parts] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), mat);
    const glowing = mat === tubeMat || mat === lampDim;
    mesh.castShadow = !glowing;
    mesh.receiveShadow = !glowing;
    group.add(mesh);
    for (const p of parts) p.dispose();
  }
  group.add(...keys, litLamp, spill, halo, wash, glass, legend, placard);

  let current: number | null = null;
  const desk: DeskConsole = {
    get lit() {
      return current;
    },
    setChannel(channel) {
      current = channel !== null && channel >= 1 && channel <= KEY_X.length ? channel : null;
      keys.forEach((key, i) => {
        const on = current === i + 1;
        key.material = on ? lit : idle;
        key.position.copy(normal).multiplyScalar(on ? -KEY_DIP : 0);
      });
      litLamp.visible = spill.visible = current !== null;
      if (current !== null) litLamp.position.x = spill.position.x = KEY_X[current - 1]!;
    },
  };
  consoles.set(group, desk);
  return desk;
}
