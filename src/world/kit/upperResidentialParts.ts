import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import type { PieceBuilder, Vec3 } from './types.ts';
import { canvasTexture, lcg } from './upperIndustryShared.ts';

/**
 * Shared parts of the Upper Deck's residential kit (`upperResidential.ts`): its finishes, the fixture registry the
 * crew-quarters scene drives, and the moving parts (curtains, lamps, the CRT, drawers, locker doors).
 */

const PI = Math.PI;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------ fixtures

export type ResidentialFixtureKind = 'lamp' | 'tv' | 'curtain' | 'shower' | 'locker' | 'drawer';

/** One reversible fixture: 0 is closed or off, 1 open or on. */
export interface ResidentialFixture {
  readonly id: string;
  readonly kind: ResidentialFixtureKind;
  /** Unmerged marker at the handle, switch or moving curtain edge. */
  readonly node: THREE.Object3D;
  /** The authored starting value. */
  readonly initial: number;
  /** The value last applied (the target, even while the part is still moving). */
  value(): number;
  /** Move toward `value` (0..1). `instant`: snap, with no motion (restores, changes made out of sight). */
  apply(value: number, instant?: boolean): void;
}

const FIXTURE_KEY = 'udFixture';

/** Every residential fixture under `root` (a room group, or the level root), in tree order. */
export function residentialFixtures(root: THREE.Object3D): ResidentialFixture[] {
  const out: ResidentialFixture[] = [];
  root.traverse((o) => {
    const f = o.userData[FIXTURE_KEY] as ResidentialFixture | undefined;
    if (f) out.push(f);
  });
  return out;
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const smooth = (v: number): number => v * v * (3 - 2 * v);

/**
 * Register a fixture. `pose(v)` lays the moving parts out for a value; the piece eases toward the target at `speed`
 * (units per second). `onSet` runs at once on every apply (switches flip immediately).
 */
export function registerFixture(
  pb: PieceBuilder,
  id: string,
  kind: ResidentialFixtureKind,
  node: THREE.Object3D,
  initial: number,
  pose: (v: number) => void,
  speed = 2,
  onSet?: (target: number) => void,
): ResidentialFixture {
  let target = clamp01(initial);
  let cur = target;
  pose(smooth(cur));
  onSet?.(target);
  const rec: ResidentialFixture = {
    id,
    kind,
    node,
    initial: target,
    value: () => target,
    apply(v: number, instant = false) {
      target = clamp01(v);
      onSet?.(target);
      if (instant) {
        cur = target;
        pose(smooth(cur));
      }
    },
  };
  node.name = `fixture:${id}`;
  node.userData[FIXTURE_KEY] = rec;
  pb.tick((_t, dt) => {
    if (cur === target) return;
    const step = speed * Math.min(Math.max(dt, 0), 0.1);
    cur = cur < target ? Math.min(target, cur + step) : Math.max(target, cur - step);
    pose(smooth(cur));
  });
  return rec;
}

/** An unmerged group at the piece origin that holds moving parts and fixture markers. */
export function liveGroup(pb: PieceBuilder, name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return pb.dynamic(g);
}

export function marker(parent: THREE.Object3D, x: number, y: number, z: number): THREE.Object3D {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

// ------------------------------------------------------------------ finishes

function flat(name: string, color: number, roughness = 0.6, metalness = 0, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ name: `ud-${name}`, color, roughness, metalness, side });
  mat.userData.flat = true;
  return mat;
}

function tint(src: THREE.MeshStandardMaterial, name: string, color: number, roughness: number, metalness = 0, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  const mat = src.clone();
  mat.name = `ud-${name}`;
  mat.color.setHex(color);
  mat.roughness = roughness;
  mat.metalnessMap = null;
  mat.metalness = metalness;
  mat.side = side;
  return mat;
}

function glow(name: string, color: number, intensity: number): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ name: `ud-${name}`, color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
  mat.userData.glow = true;
  return mat;
}

/** Small alternating twill ribs. Mipmaps average the warp and weft into a soft mottling across the room. */
function fabricWeave(): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ridge = (x + y) % 8 < 4 ? x % 4 : y % 4;
      const fleck = Math.sin((x + 7) * (y + 1) * 19.9) * 9;
      const fiber = 229 + fleck - 15 * Math.cos(ridge * PI / 2) + 7 * Math.cos((x + y) * PI / 16);
      data.set([fiber, fiber, fiber, 255], 4 * (y * size + x));
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function cabinCloth(m: Materials, weave: THREE.Texture, name: string, dye: number): THREE.MeshStandardMaterial {
  const mat = tint(m.carpet, name, dye, 0.91, 0, THREE.DoubleSide);
  mat.map = weave;
  mat.normalScale.setScalar(0.52);
  return mat;
}

function showerFabric(): THREE.MeshStandardMaterial {
  // Two narrow woven ivory bands along the weighted hem, on both sides of the folds.
  const bands = new Uint8Array(256 * 4);
  for (let y = 0; y < 256; y++) {
    const trim = (y >= 14 && y < 17) || (y >= 20 && y < 25);
    bands.set(trim ? [225, 218, 186, 255] : [100, 139, 128, 255], 4 * y);
  }
  const map = new THREE.DataTexture(bands, 1, 256);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ name: 'ud-shower-curtain', map, roughness: 0.39, side: THREE.DoubleSide });
}

function finishes(m: Materials) {
  const weave = fabricWeave();
  return {
    /** Cream enamel over riveted steel: berth frames, partitions, cabinets. */
    cream: tint(m.cleanWall, 'cream', 0xe6d9b8, 0.5),
    creamWorn: tint(m.paintBone, 'cream-worn', 0xe4d5ae, 0.62, 0.15),
    lockerOlive: tint(m.paintBone, 'locker-olive', 0x737a4c, 0.48, 0.25),
    lockerGrey: tint(m.paintBone, 'locker-grey', 0x8d9493, 0.46, 0.3),
    lockerInside: flat('locker-inside', 0x3c4130, 0.7, 0.5),
    curtain: cabinCloth(m, weave, 'curtain-olive', 0x85804c),
    curtainDark: tint(m.carpet, 'curtain-olive-dark', 0x91864a, 0.96, 0, THREE.DoubleSide),
    showerCurtain: showerFabric(),
    petrol: tint(m.cleanWall, 'cabin-green', 0x486959, 0.44),
    greenTile: tint(m.tileWall, 'wet-tile', 0x467768, 0.23),
    quilt: cabinCloth(m, weave, 'quilt', 0x93945d),
    duvet: cabinCloth(m, weave, 'duvet', 0x8094ae),
    wood: tint(m.woodPanel, 'berth-wood', 0xcc8f55, 0.55),
    woodDark: tint(m.woodPanel, 'slat-wood', 0x8c5530, 0.45),
    walnut: tint(m.woodPanel, 'walnut', 0x6a3f22, 0.4),
    sheet: cabinCloth(m, weave, 'sheet', 0xeee9dc),
    pillow: cabinCloth(m, weave, 'pillow', 0xf8f2e5),
    mattress: flat('mattress', 0xd8d3c4, 0.85),
    ticking: flat('ticking', 0x9aa4b0, 0.85),
    mustard: cabinCloth(m, weave, 'blanket-mustard', 0xc18a3c),
    greyWool: cabinCloth(m, weave, 'blanket-grey', 0x78848b),
    navyWool: tint(m.carpet, 'blanket-navy', 0x2f3a52, 1, 0, THREE.DoubleSide),
    stain: flat('stain', 0x3b1611, 0.55),
    stainFresh: flat('stain-fresh', 0x4a0f0b, 0.3),
    brass: flat('brass', 0xb48c4c, 0.35, 0.5),
    chrome: (() => {
      const c = new THREE.MeshStandardMaterial({ name: 'ud-chrome', color: 0xd9dde0, roughness: 0.16, metalness: 1 });
      return c;
    })(),
    mirror: new THREE.MeshStandardMaterial({ name: 'ud-mirror', color: 0xb9c2c6, roughness: 0.03, metalness: 1 }),
    shadeOut: flat('shade-olive', 0x56603f, 0.4, 0.5),
    shadeIn: flat('shade-inner', 0xeee2c4, 0.6, 0, THREE.BackSide),
    ceramic: flat('ceramic', 0xf2f0ea, 0.2),
    plastic: flat('plastic-dark', 0x2a2723, 0.55),
    plasticTan: flat('plastic-tan', 0x8a7a62, 0.5),
    rubber: flat('rubber', 0x141414, 0.85),
    paper: flat('paper', 0xeee8d6, 0.9, 0, THREE.DoubleSide),
    slipper: tint(m.carpet, 'slipper', 0x8c7a62, 1),
    sockPink: flat('sock-pink', 0xe2557e, 0.95),
    sockYellow: flat('sock-yellow', 0xf1c232, 0.95),
    sockTeal: flat('sock-teal', 0x2aa39a, 0.95),
    felt: tint(m.carpet, 'felt', 0x2e6a46, 0.95),
    slate: flat('chalk-slate', 0x26302b, 0.85),
    chalk: flat('chalk', 0xe4e6de, 0.95),
    coverall: tint(m.carpet, 'coverall', 0x3a4f6a, 1),
    redCross: flat('red-pouch', 0xa82b24, 0.7),
    counter: flat('counter', 0xcfc8b4, 0.3),
    ration: flat('ration', 0x8d7a3c, 0.6),
    // Waxed vinyl: glossy enough to carry the CRT's blue and the lamps across it; worn squares duller.
    vinylLight: flat('vinyl-cream', 0xa99e7b, 0.17),
    vinylLight2: flat('vinyl-cream-2', 0x998e6c, 0.3),
    vinylDark: flat('vinyl-olive', 0x5a6340, 0.17),
    vinylDark2: flat('vinyl-olive-2', 0x4e5637, 0.3),
    grout: flat('vinyl-grout', 0x24251d, 0.8),
    photo: [0x6b7f8f, 0x9b7a5a, 0x5d7350, 0xb59a74, 0x7e6a8a, 0x8a5c4a].map((c, i) => flat(`photo-${i}`, c, 0.4)),
    photoBorder: flat('photo-border', 0xf3efe3, 0.5),
    tape: flat('tape', 0xd9d2b8, 0.8),
    // What the pinned snapshots show, and the papers beside them.
    pics: {
      sky: flat('pic-sky', 0x9dbbd2, 0.4),
      sea: flat('pic-sea', 0x355f7c, 0.4),
      sand: flat('pic-sand', 0xcdb38a, 0.4),
      rock: flat('pic-rock', 0x4a4a44, 0.4),
      skin: flat('pic-skin', 0xc89a78, 0.4),
      skinDark: flat('pic-skin-dark', 0x8a5c40, 0.4),
      hair: flat('pic-hair', 0x2a1d15, 0.4),
      red: flat('pic-red', 0xa8433a, 0.4),
      blue: flat('pic-blue', 0x3f5f8e, 0.4),
      warm: flat('pic-warm', 0xb08a62, 0.4),
    },
    ink: flat('ink', 0x2e3a5c, 0.7),
    noteYellow: flat('note-yellow', 0xe6d690, 0.9, 0, THREE.DoubleSide),
    pin: flat('pin-red', 0xc0392b, 0.3),
    leather: flat('boot-leather', 0x4a3322, 0.62),
    amberGlow: glow('amber-glow', 0xffb04a, 1.6),
    redGlow: glow('red-glow', 0xff2a1a, 1.8),
    greenGlow: glow('green-glow', 0x3cff7a, 1.4),
  };
}

export type ResidentialFinish = ReturnType<typeof finishes>;
const cache = new WeakMap<Materials, ResidentialFinish>();
export function residentialFinish(m: Materials): ResidentialFinish {
  let set = cache.get(m);
  if (!set) cache.set(m, (set = finishes(m)));
  return set;
}

// Three screen prints from the same run. The narrow ink breaks and the
// interrupted reflections read as texture at the far end of the bunk room.
export function coastPrint(pb: PieceBuilder, f: ResidentialFinish, place: THREE.Matrix4, width: number, scene: 'headland' | 'night' | 'steamer') {
  const map = canvasTexture(960, 480, c => {
    const night = scene === 'night';
    const ship = scene === 'steamer';
    const rand = lcg(night ? 44 : ship ? 62 : 87);
    const ink = '#132e3b', ivory = '#ffebbe', rust = '#b84827';
    const sky = c.createLinearGradient(0, 0, 0, 295);
    sky.addColorStop(0, night ? '#162b51' : ship ? '#4c8992' : '#e07148');
    sky.addColorStop(1, night ? '#68abb5' : '#ffdf9a');
    c.fillStyle = sky;
    c.fillRect(0, 0, 960, 480);
    c.fillStyle = ivory;
    const sun = night ? 690 : 256;
    c.beginPath();
    c.arc(sun, 180, night ? 63 : 102, 0, 2 * PI);
    c.fill();
    for (let i = 0; i < 58; i++) c.fillRect(rand() * 960, rand() * 210, night ? 2 : rand() * 113, night ? 2 : 3);
    for (const [i, color] of ['#608993', '#376471', '#184659'].entries()) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, 302);
      for (let x = 0; x <= 980; x += 14) {
        const ridge = 26 * Math.sin(x * 0.011 + i * 3) + 17 * Math.cos(x * 0.042 + 2 * i);
        c.lineTo(x, 207 + i * 36 + ridge + rand() * 23);
      }
      c.lineTo(960, 302);
      c.fill();
    }
    c.fillStyle = night ? '#1d435f' : '#256775';
    c.fillRect(0, 296, 960, 184);
    for (let i = 0; i < 670; i++) {
      const x = rand() * 960;
      const z = rand();
      c.fillStyle = Math.abs(x - sun) < rand() * (55 + z * 146) ? ivory : i % 2 ? '#83b3ad' : '#123c52';
      c.fillRect(x, 296 + z * 188, (4 + 57 * z) * rand(), 1 + z * 3);
    }
    if (ship) {
      c.fillStyle = ink;
      c.fill(new Path2D('M143 286 L466 286 L504 268 L829 256 L761 334 L211 334 Z'));
      c.fillRect(309, 222, 356, 67);
      c.fillRect(387, 190, 174, 42);
      for (const x of [274, 682]) {
        c.fillRect(x, 105, 6, 190);
        c.fillRect(x - 37, 147, 80, 6);
        c.fillStyle = rust;
        c.fillRect(x + 6, 105, 41, 20);
        c.fillStyle = ink;
      }
      c.fillRect(419, 137, 62, 60);
      c.fillStyle = rust;
      c.fillRect(419, 147, 62, 32);
      c.fillRect(205, 323, 562, 11);
      c.fillStyle = ivory;
      for (let j = 0; j < 14; j++) c.fillRect(325 + 24 * j, 235, 14, 17);
      for (let j = 0; j < 21; j++) c.fillRect(223 + 26 * j, 296, 9, 9);
    } else {
      if (night) { c.translate(960, 0); c.scale(-1, 1); }
      c.fillStyle = ink;
      c.fill(new Path2D('M960 182 L840 243 L737 234 L688 281 L584 309 L566 357 L393 417 L294 480 L960 480 Z'));
      c.fillStyle = ivory;
      c.fill(new Path2D('M734 239 L753 103 L792 103 L808 239 Z'));
      c.fillStyle = rust;
      c.fillRect(749, 128, 47, 30);
      c.fillRect(741, 188, 60, 29);
      c.fillStyle = ink;
      c.fillRect(735, 100, 76, 10);
      c.fillRect(749, 64, 48, 40);
      c.fill(new Path2D('M739 65 L773 39 L808 65 Z'));
      c.fillStyle = ivory;
      c.fillRect(756, 69, 32, 25);
      c.fillStyle = '#ffefbb66';
      c.fill(new Path2D('M759 71 L31 29 L756 93 Z'));
    }
    c.fillStyle = '#fcdfad44';
    for (let i = 0; i < 4500; i++) c.fillRect(rand() * 960, rand() * 480, 1 + rand() * 3, 1);
  });
  const ink = new THREE.MeshStandardMaterial({ map, roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.095, emissiveMap: map });
  pb.add(rounded(width, width * 0.56, 0.052, 0.016, 1), f.walnut, place);
  pb.add(slab(width * 0.957, width * 0.519, 0.008), f.cream, place.clone().multiply(at(0, 0, -0.029)));
  pb.add(new THREE.PlaneGeometry(width * 0.884, width * 0.442).rotateY(PI), ink, place.clone().multiply(at(0, 0, -0.037)));
}

// ------------------------------------------------------------------ small shapes

/** Square-cornered fillet that rounds an opening's corner: the square [0, r]^2 minus the quarter disc centred at (r, r). */
export function filletGeometry(r: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(r, 0);
  s.absarc(r, r, r, -PI / 2, -PI, true);
  s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/**
 * Round the four corners of a rectangular opening (x0..x1, y0..y1) in a fascia whose front face is at z.
 */
export function roundOpening(pb: PieceBuilder, mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z: number, r: number, depth: number): void {
  const g = filletGeometry(r, depth);
  pb.add(g, mat, at(x0, y0, z, 0, 0, 0));
  pb.add(g, mat, at(x1, y0, z, 0, 0, PI / 2));
  pb.add(g, mat, at(x1, y1, z, 0, 0, PI));
  pb.add(g, mat, at(x0, y1, z, 0, 0, -PI / 2));
}

/** A row of dome-head rivets along x at height y on a face at z (facing -Z). */
export function rivets(pb: PieceBuilder, mat: THREE.Material, x0: number, x1: number, y: number, z: number, pitch = 0.14): void {
  const head = new THREE.SphereGeometry(0.009, 6, 2, 0, PI * 2, 0, PI / 2).rotateX(-PI / 2);
  if (x1 - x0 < 0.01) {
    pb.add(head, mat, at(x0, y, z));
    return;
  }
  const n = Math.max(1, Math.floor((x1 - x0) / pitch));
  for (let i = 0; i <= n; i++) pb.add(head, mat, at(x0 + ((x1 - x0) * i) / n, y, z));
}

const gauss = (d: number, wdt: number): number => Math.exp(-(d * d) / (wdt * wdt));

/**
 * A sheet lying on a mattress, rumpled into soft creases, with its front edge carried `lip` metres forward (over a
 * bunk's front lip) and falling `drape` metres in loose vertical folds. Width along x, depth along z, centred on the
 * mattress top. `flat` ([x, z, r]) smooths the creases around a spot something rests on (a book).
 */
export function rumpledSheet(w: number, d: number, amp: number, rng: Rng, drape = 0.1, lip = 0, flat?: readonly [number, number, number]): THREE.BufferGeometry {
  const total = d + lip + drape;
  const g = new THREE.PlaneGeometry(w, total, flat ? 78 : 40, flat ? 46 : 26).rotateX(-PI / 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const k = [rng.range(0, 6), rng.range(0, 6), rng.range(0, 6), rng.range(0, 6)];
  // A handful of long soft creases: each a ridge along a direction, fading toward its ends.
  const creases = Array.from({ length: flat ? 12 : 6 }, () => {
    const a = rng.range(-0.9, 0.9) + (rng.chance(0.5) ? PI / 2 : 0);
    return { c: Math.cos(a), s: Math.sin(a), off: rng.range(-0.3, 0.3), wd: rng.range(0.025, 0.06), ht: rng.range(0.8, 2.2), cx: rng.range(-w / 3, w / 3), cz: rng.range(-d / 3, d / 3), len: rng.range(0.25, 0.6) };
  });
  const roll = 0.025;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const s = total / 2 - p.getZ(i); // 0 at the back edge, `total` at the hem
    let y: number;
    let z: number;
    const edge = Math.min(1, (w / 2 - Math.abs(x)) / 0.06);
    if (s <= d) {
      z = d / 2 - s;
      let h = 0.35 * (Math.sin(x * 7.1 + k[0]!) * Math.cos(z * 9.3 + k[1]!) * 0.6 + Math.sin(x * 15.7 + z * 4.1 + k[2]!) * 0.3 + Math.cos(x * 3.3 - z * 11 + k[3]!) * 0.4);
      for (const c of creases) {
        const dx = x - c.cx;
        const dz = z - c.cz;
        const across = dx * c.c + dz * c.s - c.off * 0.2;
        const along = -dx * c.s + dz * c.c;
        h += c.ht * gauss(across, c.wd) * gauss(along, c.len);
      }
      if (flat) {
        const r = Math.hypot(x - flat[0], z - flat[1]);
        h = 1.45 * Math.tanh(h / 1.45) * THREE.MathUtils.smoothstep(r, flat[2], flat[2] + 0.12);
        h += 0.1 * Math.sin(x * 52 + Math.sin(z * 11) * 2 + z * 18) * gauss(r - 0.35, 0.12);
      }
      y = amp * h * edge - (1 - edge) * 0.022;
      // Loosen toward the front so it rolls over smoothly.
      if (lip > 0 || drape > 0) y *= Math.min(1, (d - s) / 0.08 + 0.15);
    } else if (s <= d + lip) {
      const t = (s - d) / Math.max(lip, 1e-4);
      z = -d / 2 - (s - d);
      y = -0.012 * t * t + 0.006 * Math.sin(x * 13 + k[2]!) * t - (1 - edge) * 0.01;
    } else {
      const q = s - d - lip;
      const arc = roll * (PI / 2);
      const y0 = -0.012;
      const fold = (0.5 + 0.5 * Math.sin(x * 17 + k[1]!)) * 0.6 + (0.5 + 0.5 * Math.sin(x * 7.3 + k[3]!)) * 0.4;
      if (q < arc) {
        const a = q / roll;
        z = -d / 2 - lip - Math.sin(a) * roll;
        y = y0 - (1 - Math.cos(a)) * roll;
      } else {
        const down = q - arc;
        z = -d / 2 - lip - roll - fold * Math.min(1, down * 8) * (0.012 + down * 0.12);
        // An uneven hem: the folds hang a little shorter between them.
        y = y0 - roll - down * (1 - 0.18 * fold * Math.min(1, down / Math.max(drape, 1e-3)));
      }
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * A heavy knit blanket bunched over the foot of a bunk, carried `reach` metres forward over its lip and hanging down its
 * front to `hang` metres below the top in deep folds.
 */
export function drapedBlanket(w: number, onTop: number, hang: number, rng: Rng, reach = 0.05): THREE.BufferGeometry {
  const r = 0.04;
  const arc = r * (PI / 2);
  const len = onTop + reach + arc + hang;
  const g = new THREE.PlaneGeometry(w, len, 36, 54);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const ph = rng.range(0, 6);
  const ph2 = rng.range(0, 6);
  const heapAt = rng.range(0.3, 0.5) * onTop;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const s = len / 2 - p.getY(i); // 0 at the back of the bed, `len` at the hem
    let y: number;
    let z: number;
    let xs = x;
    const ripple = 0.5 + 0.5 * Math.sin(x * 9 + ph);
    if (s <= onTop + reach) {
      // Bunched on the mattress: a loose heap of folds across it, settling flat toward the front.
      const settle = Math.min(1, (onTop + reach - s) / 0.08);
      const fold = 0.016 * Math.sin(x * 21 + ph + s * 4) + 0.012 * Math.sin(x * 8 + s * 7 + ph2);
      const heap = 0.105 * gauss(s - heapAt, 0.13) * (0.55 + 0.45 * Math.sin(x * 5.5 + ph2));
      y = 0.035 + (fold + 0.012 * Math.sin(s * 11 + ph)) * settle + heap - 0.012 * Math.max(0, (s - onTop) / reach);
      z = -s;
      xs = x * (1 - 0.06 * gauss(s - heapAt, 0.15));
    } else if (s <= onTop + reach + arc) {
      const a = (s - onTop - reach) / r;
      const y0 = 0.035 - 0.012;
      y = y0 - (1 - Math.cos(a)) * r;
      z = -onTop - reach - Math.sin(a) * r;
    } else {
      const down = s - onTop - reach - arc;
      const t = Math.min(1, down / Math.max(hang, 1e-3));
      const deep = 0.5 + 0.5 * Math.sin(x * 12 + ph + down * 2.5);
      y = 0.023 - r - down * (1 - 0.14 * ripple * t);
      z = -onTop - reach - r - (0.01 + 0.06 * t) * deep - 0.015 * t;
      xs = x * (1 + 0.1 * t);
    }
    p.setXYZ(i, xs, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * A soft pillow `w` x `h` x `d`, thinning to a seam at its rim, with a dent where a head lay (`dent`, 0..1) and a few
 * creases. Lies flat on its base at y = -h/2 .. h/2 around the origin.
 */
export function pillowGeometry(w: number, h: number, d: number, rng: Rng, dent = 0.3): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 24, 4, 18);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const k1 = rng.range(0, 6);
  const k2 = rng.range(0, 6);
  const dx = rng.range(-0.25, 0.25);
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) / w) * 2;
    const v = (p.getY(i) / h) * 2;
    const s = (p.getZ(i) / d) * 2;
    const puff = Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - s ** 4)));
    let y = v * (h / 2) * (0.06 + 0.94 * puff);
    if (v > 0) {
      y -= dent * h * 0.45 * Math.exp(-((u - dx) ** 2) * 2.2 - s * s * 2.6);
      y += 0.006 * Math.sin(u * 9 + k1) * Math.cos(s * 7 + k2) * puff;
      // Narrow tension creases fan away from the pillowcase seam.
      const edge = Math.max(Math.abs(s), Math.abs(u));
      const wave = Math.abs(s) > Math.abs(u) ? u * 18 + s * 5 + k1 : s * 13 - u * 6 + k2;
      y -= 0.014 * gauss(edge - 0.84, 0.23) * Math.sin(wave) ** 6 * puff;
    }
    // Corners pull in a little, as a stuffed case does.
    p.setXYZ(i, p.getX(i) * (1 - 0.05 * s * s), y, p.getZ(i) * (1 - 0.07 * u * u));
  }
  g.computeVertexNormals();
  return g;
}

/** A flat card facing -Z (w x h) at (x, y) on a picture, `z` in front of it. */
function card(w: number, h: number): THREE.BufferGeometry {
  return new THREE.PlaneGeometry(w, h).rotateY(PI);
}
function dot(r: number): THREE.BufferGeometry {
  return new THREE.CircleGeometry(r, 12).rotateY(PI);
}

/**
 * A pinned snapshot: a white-bordered print and a strip of tape, on a wall facing -Z. Tones 0-2 show a picture built
 * from flat shapes (0 a parent and child on a beach, 1 a lighthouse over the sea, 2 a child's school portrait); other
 * tones are a plain coloured print.
 */
export function snapshot(pb: PieceBuilder, f: ResidentialFinish, x: number, y: number, z: number, w: number, h: number, tilt: number, tone: number): void {
  const place = at(x, y, z, 0, 0, tilt);
  const iw = w - 0.014;
  const ih = h - 0.03;
  const icy = 0.006;
  pb.add(slab(w, h, 0.002), f.photoBorder, place);
  const c = f.pics;
  const bg = tone === 0 || tone === 1 ? c.sky : tone === 2 ? c.blue : f.photo[tone % f.photo.length]!;
  pb.add(slab(iw, ih, 0.002), bg, place.clone().multiply(at(0, icy, -0.0012)));
  const put = (g: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, layer = 0): void => {
    pb.add(g, mat, place.clone().multiply(at(px * iw, icy + py * ih, -0.0028 - layer * 0.0006)));
  };
  if (tone === 0) {
    put(card(iw, ih * 0.16), c.sea, 0, -0.02);
    put(card(iw, ih * 0.4), c.sand, 0, -0.3);
    // The parent, and the child against them.
    put(card(iw * 0.3, ih * 0.5), c.red, -0.14, -0.24, 1);
    put(dot(iw * 0.11), c.skin, -0.14, 0.12, 1);
    put(card(iw * 0.24, ih * 0.06), c.hair, -0.14, 0.2, 2);
    put(card(iw * 0.24, ih * 0.34), c.blue, 0.2, -0.33, 1);
    put(dot(iw * 0.085), c.skinDark, 0.2, -0.04, 1);
    put(card(iw * 0.18, ih * 0.045), c.hair, 0.2, 0.03, 2);
  } else if (tone === 1) {
    put(card(iw, ih * 0.34), c.sea, 0, -0.33);
    put(card(iw * 0.5, ih * 0.2), c.rock, 0.12, -0.2, 1);
    put(card(iw * 0.12, ih * 0.42), f.photoBorder, 0.12, 0.08, 2);
    put(card(iw * 0.125, ih * 0.07), c.red, 0.12, 0.12, 3);
    put(card(iw * 0.16, ih * 0.06), c.rock, 0.12, 0.31, 3);
  } else if (tone === 2) {
    put(card(iw * 0.66, ih * 0.36), c.red, 0, -0.32, 1);
    put(dot(iw * 0.24), c.skin, 0, 0.06, 1);
    put(card(iw * 0.46, ih * 0.12), c.hair, 0, 0.26, 2);
  }
  pb.add(slab(0.035, 0.012, 0.001), f.tape, place.clone().multiply(at(0, h / 2 - 0.002, -0.0055, 0, 0, 0.2)));
}

/**
 * A paper pinned to a wall facing -Z: `kind` 'note' (handwritten lines on yellow), 'drawing' (a child's crayon sun and
 * house) or 'list' (a typed duty roster). Pinned at its top with a red pin.
 */
export function pinnedPaper(pb: PieceBuilder, f: ResidentialFinish, x: number, y: number, z: number, w: number, h: number, tilt: number, kind: 'note' | 'drawing' | 'list'): void {
  const place = at(x, y, z, 0, 0, tilt);
  const paper = kind === 'note' ? f.noteYellow : f.paper;
  // The lower corner curls off the wall a little.
  pb.add(card(w, h * 0.8), paper, place.clone().multiply(at(0, h * 0.1, -0.001)));
  pb.add(card(w, h * 0.2), paper, place.clone().multiply(at(0, -h * 0.4, -0.001 - h * 0.025, 0.25, 0, 0)));
  const put = (g: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number): void => {
    pb.add(g, mat, place.clone().multiply(at(px * w, py * h, -0.0022)));
  };
  if (kind === 'drawing') {
    put(dot(w * 0.12), f.sockYellow, 0.28, 0.32);
    put(card(w * 0.42, h * 0.26), f.redCross, -0.1, -0.12);
    put(card(w * 0.24, h * 0.04), f.sockTeal, -0.1, 0.05);
    put(card(w * 0.9, h * 0.035), f.pics.sea, 0, -0.27);
  } else {
    const rows = kind === 'note' ? 6 : 8;
    for (let i = 0; i < rows; i++) {
      const len = kind === 'note' ? 0.55 + 0.3 * Math.abs(Math.sin(i * 2.7 + x * 31)) : i === 0 ? 0.5 : 0.78;
      put(card(w * len, h * 0.012), f.ink, (len - 0.9) / 2 + 0.03, 0.32 - i * (0.62 / rows));
    }
  }
  pb.add(new THREE.SphereGeometry(0.006, 8, 6), f.pin, place.clone().multiply(at(0, h * 0.42, -0.006)));
}

// ------------------------------------------------------------------ footwear

/** One felt slipper, toe toward +x, sole on y = 0: an open heel and a domed toe cap. */
export function slipperGeometry(rng: Rng): THREE.BufferGeometry {
  const L = 0.26;
  const g = new THREE.BoxGeometry(L, 1, 0.1, 12, 2, 6);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const squash = rng.range(0.85, 1.05);
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / L + 0.5; // 0 heel, 1 toe
    const zn = p.getZ(i) / 0.05; // -1..1
    const v = p.getY(i) + 0.5; // 0 sole, 1 top
    const toe = t > 0.82 ? Math.sqrt(Math.max(0.05, 1 - ((t - 0.82) / 0.18) ** 2)) : 1;
    const heel = t < 0.1 ? Math.sqrt(Math.max(0.2, 1 - ((0.1 - t) / 0.1) ** 2)) : 1;
    const half = 0.045 * (0.82 + 0.18 * Math.sin(PI * Math.min(1, t * 1.15))) * toe * heel;
    const cap = Math.max(0, Math.min(1, (t - 0.36) / 0.16));
    const top = 0.022 + 0.05 * squash * cap * Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.36) ** 2)) * (1 - 0.55 * zn * zn);
    p.setXYZ(i, p.getX(i), v * top, zn * half);
  }
  g.computeVertexNormals();
  return g;
}

/** A pair of slippers kicked off side by side, at (x, z) on the floor, turned `ry`. */
export function slippers(pb: PieceBuilder, f: ResidentialFinish, rng: Rng, x: number, z: number, ry: number): void {
  for (const [dz, dr, dx] of [[-0.065, -0.12, 0.02], [0.07, 0.1, -0.03]] as const) {
    const place = at(x, 0, z, 0, ry, 0).multiply(at(dx, 0, dz, 0, dr + rng.range(-0.08, 0.08), 0));
    pb.add(slipperGeometry(rng), f.slipper, place.clone().multiply(at(0, 0.008, 0)));
    pb.add(rounded(0.255, 0.01, 0.085, 0.004, 1), f.rubber, place.clone().multiply(at(0, 0.005, 0)));
  }
}

/** A pair of work boots standing at (x, z), toes along +x turned `ry`; one slumped over. */
export function workBoots(pb: PieceBuilder, f: ResidentialFinish, x: number, z: number, ry: number): void {
  for (const [dz, slump] of [[-0.07, 0], [0.075, 0.5]] as const) {
    const place = at(x, 0, z, 0, ry, 0).multiply(at(0, 0, dz, 0, slump * 0.2, 0));
    pb.add(rounded(0.3, 0.03, 0.105, 0.01, 2), f.rubber, place.clone().multiply(at(0.01, 0.015, 0)));
    pb.add(rounded(0.24, 0.08, 0.1, 0.035, 3), f.leather, place.clone().multiply(at(0.03, 0.065, 0)));
    // The shaft, with its padded collar; the second boot's flops sideways.
    const shaft = place.clone().multiply(at(-0.07, 0.03, 0, slump * 0.75, 0, -0.06)).multiply(at(0, 0.1, 0));
    pb.add(rounded(0.12, 0.2, 0.1, 0.04, 3), f.leather, shaft);
    pb.add(rounded(0.125, 0.03, 0.105, 0.014, 2), f.rubber, shaft.clone().multiply(at(0, 0.095, 0)));
  }
}

// ------------------------------------------------------------------ curtains

export interface CurtainOptions {
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  z: number;
  /** Which end the pleats gather at when open. */
  gatherAt: -1 | 1;
  material: THREE.Material;
  /** 0 closed, 1 drawn open. */
  initial: number;
  fixture?: { id: string; kind: 'curtain' | 'shower' };
  rail?: THREE.Material;
  /** Pleat depth (m). */
  amp?: number;
  name?: string;
}

/** A hanging curtain of pleats on rings along a rail; it gathers at one end. Returns its fixture when named. */
export function curtain(pb: PieceBuilder, rng: Rng, o: CurtainOptions): ResidentialFixture | null {
  const width = o.x1 - o.x0;
  const n = Math.max(4, Math.round(width / 0.15));
  const height = o.top - o.bottom - 0.024;
  const gathered = Math.max(0.16, width * 0.17);
  const fabric = new THREE.PlaneGeometry(1, 1, n * 10, height > 1 ? 24 : 12);
  const points = fabric.getAttribute('position');
  const uv = fabric.getAttribute('uv');
  const phase = rng.range(0, PI * 2);
  const amplitude = o.amp ?? 0.042;
  // A single unbroken panel. At either extreme the rail fixes the heading,
  // but gravity pulls the loose hem out and down. Interpolate only on travel.
  const rest = new Float32Array(points.count * 3);
  const travel = new Float32Array(rest.length);
  for (let i = 0; i < points.count; i++) {
    const u = uv.getX(i);
    const t = 1 - uv.getY(i);
    const fold = u * n;
    const ripple = Math.sin(fold * 2.4 + phase);
    const a = PI * 2 * fold + t * (ripple * 0.55 + 0.2 * Math.sin(t * 9 + phase));
    const pleat = Math.sin(a) * (1 + 0.24 * Math.cos(a));
    const depth = amplitude * pleat * (1 + 0.2 * ripple) * (0.68 + 0.32 * Math.min(t * height * 10, 1));
    const hem = t * t * (0.011 * ripple + 0.006 * Math.sin(a + phase));
    rest[3 * i] = o.x0 + u * width;
    rest[3 * i + 1] = o.top - 0.024 - t * height + hem;
    rest[3 * i + 2] = o.z + depth - 0.009 * t * Math.cos(t * 6 + phase);
    travel[3 * i] = (width - gathered) * ((o.gatherAt > 0 ? 1 : 0) - u)
      - o.gatherAt * t ** 2 * 0.06 * Math.sin(u * PI);
    travel[3 * i + 1] = t * 0.008 * ripple;
    travel[3 * i + 2] = depth * 0.35 - 0.032 * t;
    if (o.material.name !== 'ud-shower-curtain') uv.setXY(i, u * width * 2, (1 - t) * height * 2);
  }
  const group = o.fixture ? liveGroup(pb, o.name ?? `curtain:${o.fixture.id}`) : null;
  if (group) group.add(new THREE.Mesh(fabric, o.material));
  else pb.add(fabric, o.material);

  // Thread one ring per pleat over the rod, in one draw for a moving curtain.
  let rings: THREE.InstancedMesh | undefined;
  const shift = new THREE.Matrix4();
  if (o.rail) {
    pb.add(cylinderBetween(V(o.x0 - 0.02, o.top, o.z), V(o.x1 + 0.02, o.top, o.z), 0.009, 10), o.rail);
    const ring = new THREE.TorusGeometry(0.021, 0.0035, 5, 12).rotateY(PI / 2);
    if (group) {
      rings = new THREE.InstancedMesh(ring, o.rail, n);
      group.add(rings);
    } else {
      const span = width - (width - gathered) * smooth(clamp01(o.initial));
      const x = o.gatherAt > 0 ? o.x1 - span : o.x0;
      for (let i = 0; i < n; i++) pb.add(ring, o.rail, at(x + (i + 0.5) * span / n, o.top - 0.007, o.z));
    }
  }
  const node = group && marker(group, 0, (o.top + o.bottom) / 2, o.z);
  const pose = (v: number): void => {
    const span = width - (width - gathered) * v;
    const x = o.gatherAt > 0 ? o.x1 - span : o.x0;
    if (node) node.position.x = x + span / 2;
    if (rings) {
      for (let i = 0; i < n; i++) rings.setMatrixAt(i, shift.makeTranslation(x + (i + 0.5) * span / n, o.top - 0.007, o.z));
      rings.instanceMatrix.needsUpdate = true;
      rings.boundingSphere = null;
    }
    for (let i = 0; i < rest.length; i++) points.array[i] = rest[i]! + v * travel[i]!;
    points.needsUpdate = true;
    fabric.computeVertexNormals();
    fabric.computeBoundingSphere();
  };
  if (node && o.fixture) return registerFixture(pb, o.fixture.id, o.fixture.kind, node, o.initial, pose, 1.6);
  pose(smooth(clamp01(o.initial)));
  return null;
}

// ------------------------------------------------------------------ lamps

export interface LampOptions {
  /** Mount point on the wall plane (back at z), facing -Z. */
  x: number;
  y: number;
  z: number;
  fixture?: string;
  on: boolean;
  /** Reach out from the wall (m). */
  reach?: number;
  /** Desk lamp on a weighted base instead of a wall plate. */
  desk?: boolean;
  /** Horizontal swing toward the cutting mat for the miniature workbench. */
  swing?: number;
  /**
   * The piece's own materials that the lamp warms while it is on (an alcove's wood and bedding: the bounce a small box
   * full of lamplight has), each with its emissive strength when lit.
   */
  warms?: ReadonlyArray<readonly [THREE.MeshStandardMaterial, number]>;
}

/** Simulated daylight from the U08 court slot. Project onto the actual folds and
 * checks in world metres so the strip stays aligned at every graphics setting. */
export function courtDaylight(mat: THREE.MeshStandardMaterial): void {
  mat.customProgramCacheKey = () => 'ud-court-daylight';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying float courtOffset;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec3 courtPoint = (modelMatrix * vec4(transformed, 1.0)).xyz - vec3(32.0, 4.0, -2.35);
      courtOffset = dot(courtPoint, vec3(0.44, -0.22, 1.0));`,
    );
    shader.fragmentShader = 'varying float courtOffset;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float sun = 1.0 - smoothstep(0.11, 0.18, abs(courtOffset));
      float bounce = 0.16 * (1.0 - smoothstep(0.1, 0.72, abs(courtOffset)));
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.79, 0.94, 1.08) * (sun + bounce + 0.045);`,
    );
  };
}

/**
 * A clone of `src` that a lamp can warm (`LampOptions.warms`), starting dark. The clone belongs to the piece's meshes,
 * so the level frees it with them; its textures stay the shared material's.
 */
export function lampWarmed(src: THREE.MeshStandardMaterial, name: string): THREE.MeshStandardMaterial {
  const mat = src.clone();
  mat.name = `ud-${name}-lamplit`;
  mat.emissiveMap = src.map;
  mat.emissive.setHex(0xff9a48);
  mat.emissiveIntensity = 0;
  return mat;
}

function bulbMaterial(on: boolean): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ name: 'ud-bulb', color: 0x2a2620, emissive: 0xffc27a, emissiveIntensity: on ? 3 : 0, roughness: 0.3 });
}

/**
 * A gooseneck reading lamp with an olive enamel shade. Its light is a gated wall slot the room claims; the bulb
 * glows with it. A named lamp is a fixture whose switch flips the gate.
 */
export function readingLamp(pb: PieceBuilder, _m: Materials, f: ResidentialFinish, o: LampOptions): ResidentialFixture | null {
  const reach = o.reach ?? 0.24;
  const tiltX = o.desk ? 0.25 : 0.52;
  let shadeAt: THREE.Vector3;
  if (o.desk) {
    // Weighted base, a short post, a two-bar arm and the shade over the desk.
    pb.add(lathe([[0, 0], [0.085, 0], [0.09, 0.012], [0.07, 0.03], [0.02, 0.036], [0, 0.036]], 20), f.shadeOut, at(o.x, o.y, o.z));
    const elbow = V(o.x, o.y + 0.34, o.z - 0.05);
    pb.add(cylinderBetween(V(o.x, o.y + 0.03, o.z), elbow, 0.008, 8), f.chrome);
    pb.add(cylinderBetween(V(o.x + 0.02, o.y + 0.03, o.z), V(o.x + 0.02, o.y + 0.33, o.z - 0.05), 0.003, 6), f.chrome);
    pb.add(new THREE.SphereGeometry(0.016, 10, 8), f.shadeOut, at(elbow.x, elbow.y, elbow.z));
    shadeAt = V(o.x + (o.swing ?? 0), o.y + (o.swing ? 0.5 : 0.42), o.z - 0.05 - reach);
    const joint = V(shadeAt.x, shadeAt.y + (o.swing ? 0.166 : 0.102), shadeAt.z + 0.032);
    pb.add(cylinderBetween(elbow, joint, 0.008, 8), f.chrome);
    if (o.swing) {
      pb.add(cylinderBetween(elbow.clone().add(V(0, 0.026, 0)), joint.clone().add(V(0, 0.026, 0)), 0.006, 8), f.brass);
      for (const v of [elbow, joint]) pb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.034, 16), f.shadeOut, at(v.x, v.y + 0.01, v.z, PI / 2));
    }
    // A spring along the arm.
    pb.add(cylinderBetween(V(o.x + 0.015, o.y + 0.08, o.z - 0.012), V(o.x + 0.015, o.y + 0.3, o.z - 0.045), 0.004, 5), f.brass);
  } else {
    pb.add(rounded(0.075, 0.13, 0.022, 0.008), f.shadeOut, at(o.x, o.y, o.z - 0.011));
    for (const dy of [-0.045, 0.045]) pb.add(new THREE.CylinderGeometry(0.006, 0.006, 0.006, 8), f.brass, at(o.x, o.y + dy, o.z - 0.024, PI / 2));
    const curve = [V(o.x, o.y + 0.03, o.z - 0.02), V(o.x, o.y + 0.11, o.z - 0.07), V(o.x, o.y + 0.15, o.z - reach * 0.6), V(o.x, o.y + 0.12, o.z - reach)];
    pb.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve), 20, 0.007, 7), f.chrome);
    shadeAt = V(o.x, o.y + 0.07, o.z - reach - 0.02);
  }
  const profile: Array<[number, number]> = [[0.012, 0.11], [0.022, 0.1], [0.034, 0.08], [0.06, 0.03], [0.072, 0.0], [0.074, -0.004]];
  const shade = lathe(profile.reverse(), 24);
  const place = at(shadeAt.x, shadeAt.y, shadeAt.z, tiltX, 0, 0);
  if (o.swing) place.scale(V(1.62, 1.5, 1.62));
  pb.add(shade, o.desk ? f.shadeOut : f.brass, place);
  pb.add(new THREE.TorusGeometry(0.073, 0.003, 6, 24).rotateX(PI / 2), f.brass, place);
  pb.add(shade, f.shadeIn, place);
  pb.add(new THREE.CylinderGeometry(0.014, 0.016, 0.03, 10), f.brass, place.clone().multiply(at(0, 0.11, 0)));
  // The axis the mouth points along: -Y turned by the tilt.
  const axis = V(0, -Math.cos(tiltX), -Math.sin(tiltX));
  const mouth = shadeAt.clone().addScaledVector(axis, 0.01);
  const gate = { on: o.on };
  const bulbMat = bulbMaterial(o.on);
  const live = liveGroup(pb, `lamp:${o.fixture ?? 'static'}`);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), bulbMat);
  bulb.position.copy(shadeAt).addScaledVector(axis, -0.035);
  bulb.userData['noShadow'] = true;
  live.add(bulb);
  // Rocker switch on the plate (or the base): it tips with the lamp.
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.012), f.plastic);
  const switchAt = o.desk ? V(o.x + 0.05, o.y + 0.03, o.z - 0.03) : V(o.x, o.y - 0.035, o.z - 0.026);
  rocker.position.copy(switchAt);
  live.add(rocker);
  pb.light([mouth.x + axis.x * 0.04, mouth.y + axis.y * 0.04, mouth.z + axis.z * 0.04], 'wall', 0, undefined, {
    embedded: true,
    aim: [axis.x, axis.y, axis.z],
    gate,
    emissive: bulbMat,
    cone: 66,
    // A gentler falloff than a ceiling fitting: the pool spreads over the whole bunk instead of a hot spot on the pillow.
    optics: { near: 0.04, penumbra: 0.85, decay: 1.3 },
  });
  const setOn = (v: number): void => {
    gate.on = v >= 0.5;
    bulbMat.emissiveIntensity = gate.on ? 3 : 0;
    rocker.rotation.x = gate.on ? -0.35 : 0.35;
    if (o.warms) for (const [mat, k] of o.warms) mat.emissiveIntensity = gate.on ? k : 0;
  };
  if (!o.fixture) {
    setOn(o.on ? 1 : 0);
    return null;
  }
  const node = marker(live, switchAt.x, switchAt.y, switchAt.z);
  return registerFixture(pb, o.fixture, 'lamp', node, o.on ? 1 : 0, () => {}, 8, setOn);
}

// ------------------------------------------------------------------ CRT

const STATIC_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const STATIC_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOn;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 c = vUv - 0.5;
  float frame = floor(uTime * 30.0);
  float n = h(floor(vUv * vec2(170.0, 128.0)) + vec2(frame * 7.13, frame * 3.71));
  float scan = 0.8 + 0.2 * sin(vUv.y * 430.0 + uTime * 11.0);
  float roll = 0.85 + 0.15 * smoothstep(0.0, 0.12, fract(vUv.y + uTime * 0.23));
  float vig = clamp(1.0 - dot(c, c) * 1.9, 0.0, 1.0);
  vec3 col = vec3(0.6, 0.72, 0.88) * (0.22 + 0.78 * n) * scan * roll * vig * 1.7;
  // Switching off squeezes the picture to a bright line, then a dot.
  float s = max(uOn, 0.0);
  float band = step(abs(c.y), 0.5 * max(s * s, 0.003)) * step(abs(c.x), 0.5 * min(1.0, s * 5.0 + 0.015));
  col *= band * (1.0 + (1.0 - s) * 2.5);
  col = mix(vec3(0.012, 0.016, 0.018), col, step(0.001, s));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function staticScreenMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    name: 'ud-crt-static',
    uniforms: { uTime: { value: 0 }, uOn: { value: 1 } },
    vertexShader: STATIC_VERT,
    fragmentShader: STATIC_FRAG,
  });
  return mat;
}

/** A slightly bulged screen plane (w x h) facing -Z. */
export function bulgedScreen(w: number, h: number, bulge: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 10, 8).rotateY(PI);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = (p.getX(i) / w) * 2;
    const y = (p.getY(i) / h) * 2;
    p.setZ(i, -bulge * (1 - 0.5 * (x * x + y * y)));
  }
  g.computeVertexNormals();
  return g;
}

export interface CrtOptions {
  /** Bottom of the set (m above the floor). */
  y: number;
  /** Mounted on a wall bracket shelf. */
  bracket: boolean;
  fixture?: string;
  on: boolean;
}

/**
 * A small CRT set, on a wall bracket or a shelf, showing a dead channel. Its blue spill is a gated wall slot the room
 * claims, and its hiss a positional loop that plays while it is on.
 */
export function crt(pb: PieceBuilder, m: Materials, f: ResidentialFinish, o: CrtOptions): ResidentialFixture | null {
  const y = o.y;
  const cz = -0.25;
  if (o.bracket) {
    pb.add(rounded(0.2, 0.26, 0.02, 0.006), m.steelDark, at(0, y - 0.1, -0.01));
    pb.add(slab(0.52, 0.025, 0.46), f.wood, at(0, y - 0.0125, -0.24));
    pb.add(slab(0.52, 0.03, 0.012), m.steelDark, at(0, y - 0.03, -0.466));
    for (const s of [-1, 1]) {
      pb.add(cylinderBetween(V(s * 0.17, y - 0.28, -0.02), V(s * 0.17, y - 0.03, -0.4), 0.011, 8), m.steelDark);
      pb.add(slab(0.02, 0.03, 0.42), m.steelDark, at(s * 0.17, y - 0.04, -0.23));
    }
    pb.solid(-0.26, y - 0.3, -0.48, 0.26, y + 0.5, 0);
  }
  // Casing, bezel and the control strip.
  pb.add(rounded(0.47, 0.38, 0.36, 0.035, 3), f.plastic, at(0, y + 0.19, cz + 0.02));
  pb.add(rounded(0.34, 0.3, 0.12, 0.05, 3), f.plastic, at(0, y + 0.19, cz + 0.22));
  pb.add(rounded(0.47, 0.38, 0.03, 0.02), f.plasticTan, at(0, y + 0.19, cz - 0.17));
  pb.add(slab(0.36, 0.29, 0.01), m.black, at(-0.045, y + 0.195, cz - 0.183));
  for (let i = 0; i < 2; i++) {
    pb.add(new THREE.CylinderGeometry(0.018, 0.02, 0.022, 14), f.plastic, at(0.18, y + 0.27 - i * 0.07, cz - 0.195, PI / 2));
    pb.add(slab(0.004, 0.02, 0.004), f.photoBorder, at(0.18, y + 0.28 - i * 0.07, cz - 0.208));
  }
  for (let i = 0; i < 6; i++) pb.add(slab(0.06, 0.004, 0.004), m.black, at(0.18, y + 0.06 + i * 0.014, cz - 0.188));
  // Rabbit ears.
  pb.add(new THREE.SphereGeometry(0.028, 12, 6, 0, PI * 2, 0, PI / 2), f.plastic, at(0.03, y + 0.38, cz + 0.08));
  pb.add(cylinderBetween(V(0.03, y + 0.39, cz + 0.08), V(-0.17, y + 0.72, cz + 0.16), 0.003, 5), f.chrome);
  pb.add(cylinderBetween(V(0.03, y + 0.39, cz + 0.08), V(0.24, y + 0.68, cz + 0.02), 0.003, 5), f.chrome);
  for (const s of [-1, 1]) pb.add(slab(0.05, 0.012, 0.3), m.black, at(s * 0.19, y + 0.006, cz + 0.02));

  const live = liveGroup(pb, `crt:${o.fixture ?? 'static'}`);
  const screenMat = staticScreenMaterial();
  const screen = new THREE.Mesh(bulgedScreen(0.33, 0.255, 0.018), screenMat);
  screen.position.set(-0.045, y + 0.195, cz - 0.19);
  screen.userData['noShadow'] = true;
  live.add(screen);
  const gate = { on: o.on };
  let shown = o.on ? 1 : 0;
  pb.tick((t, dt) => {
    screenMat.uniforms['uTime']!.value = t;
    const target = gate.on ? 1 : 0;
    const rate = gate.on ? 2.5 : 3.5;
    shown = shown < target ? Math.min(target, shown + rate * Math.min(dt, 0.1)) : Math.max(target, shown - rate * Math.min(dt, 0.1));
    screenMat.uniforms['uOn']!.value = shown;
  });
  pb.light([-0.045, y + 0.2, cz - 0.45], 'wall', 0, undefined, { embedded: true, aim: [0, -0.22, -1], gate, cone: 70, optics: { near: 0.05, penumbra: 0.9 } });
  pb.soundLoop({ sound: 'coldOpenStatic', pos: [-0.045, y + 0.2, cz - 0.2], gain: 0.16, maxDist: 10, rate: 1.15, cutoff: 5200, reverb: 0.3, active: () => gate.on });
  const setOn = (v: number): void => {
    gate.on = v >= 0.5;
  };
  setOn(o.on ? 1 : 0);
  shown = o.on ? 1 : 0;
  screenMat.uniforms['uOn']!.value = shown;
  if (!o.fixture) return null;
  const node = marker(live, 0.18, y + 0.27, cz - 0.2);
  return registerFixture(
    pb,
    o.fixture,
    'tv',
    node,
    o.on ? 1 : 0,
    () => {},
    8,
    (v) => {
      setOn(v);
    },
  );
}

// ------------------------------------------------------------------ drawers

export interface DrawerOptions {
  /** Centre of the drawer front (piece space; the front faces -Z). */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** Depth of the drawer box behind its front. */
  depth: number;
  /** How far it pulls out when open. */
  travel: number;
  front: THREE.Material;
  inside: THREE.Material;
  handle: THREE.Material;
  fixture?: string;
  initial?: number;
  /** Draw contents in the box. */
  fill?: (g: THREE.Group, w: number, depth: number, floorY: number) => void;
}

/** A drawer that slides out along -Z. Unnamed drawers stay shut and are only a front. */
export function drawer(pb: PieceBuilder, o: DrawerOptions): ResidentialFixture | null {
  const front = rounded(o.w, o.h, 0.022, 0.008);
  const pull = new THREE.BoxGeometry(o.w * 0.34, 0.018, 0.02);
  if (!o.fixture) {
    pb.add(front, o.front, at(o.x, o.y, o.z + 0.011));
    pb.add(pull, o.handle, at(o.x, o.y + o.h * 0.22, o.z - 0.006));
    return null;
  }
  const live = liveGroup(pb, `drawer:${o.fixture}`);
  const box = new THREE.Group();
  live.add(box);
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): void => {
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    box.add(mesh);
  };
  add(front, o.front, o.x, o.y, o.z + 0.011);
  add(pull, o.handle, o.x, o.y + o.h * 0.22, o.z - 0.006);
  const inH = o.h * 0.8;
  const floorY = o.y - o.h / 2 + 0.02;
  add(new THREE.BoxGeometry(o.w - 0.04, 0.012, o.depth), o.inside, o.x, floorY, o.z + 0.022 + o.depth / 2);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.012, inH, o.depth), o.inside, o.x + s * (o.w / 2 - 0.026), floorY + inH / 2, o.z + 0.022 + o.depth / 2);
  add(new THREE.BoxGeometry(o.w - 0.04, inH, 0.012), o.inside, o.x, floorY + inH / 2, o.z + 0.022 + o.depth);
  if (o.fill) {
    const contents = new THREE.Group();
    contents.name = 'supplies:' + o.fixture;
    contents.position.set(o.x, floorY + 0.006, o.z + 0.022 + o.depth / 2);
    o.fill(contents, o.w - 0.06, o.depth - 0.03, 0);
    box.add(contents);
  }
  const node = marker(live, o.x, o.y + o.h * 0.22, o.z - 0.02);
  return registerFixture(pb, o.fixture, 'drawer', node, o.initial ?? 0, (v) => {
    box.position.z = -o.travel * v;
  }, 2.2);
}

/** Supplies in a drawer: a med pouch, ration bars, batteries and a torch, centred on the group's origin. */
export function fillSupplies(m: Materials, f: ResidentialFinish): (g: THREE.Group, w: number, d: number) => void {
  return (g, w, d) => {
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0): void => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      g.add(mesh);
    };
    // A red first-aid pouch with a white cross, ration bars, loose cells and a torch.
    put(rounded(Math.min(0.22, w * 0.4), 0.07, 0.15, 0.02), f.redCross, -w * 0.25, 0.035, -d * 0.15, 0.1);
    put(slab(0.06, 0.004, 0.018), f.photoBorder, -w * 0.25, 0.072, -d * 0.15, 0.1);
    put(slab(0.018, 0.004, 0.06), f.photoBorder, -w * 0.25, 0.072, -d * 0.15, 0.1);
    for (let i = 0; i < 3; i++) put(rounded(0.13, 0.022, 0.045, 0.006), f.ration, w * 0.12, 0.012 + i * 0.023, d * 0.1 + i * 0.008, 0.05 * i);
    for (let i = 0; i < 4; i++) put(new THREE.CylinderGeometry(0.0085, 0.0085, 0.05, 10).rotateX(PI / 2), i % 2 ? m.steelBrushed : f.plastic, w * 0.32 + i * 0.02, 0.0085, -d * 0.25);
    put(new THREE.CylinderGeometry(0.016, 0.019, 0.16, 12).rotateZ(PI / 2), f.plastic, w * 0.05, 0.02, -d * 0.3, 0.4);
  };
}

// ------------------------------------------------------------------ floors

/**
 * Worn checkered vinyl tiles over the deck, as in the bunk-room painting: `w` x `d` metres centred on the origin, in
 * `tile` squares, laid 4 mm proud of the floor with a dark grout under them. No collider: the floor beneath carries it.
 */
export function checkerVinyl(pb: PieceBuilder, f: ResidentialFinish, w: number, d: number, tile: number, rng: Rng, daylight = false): void {
  pb.add(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), f.grout, at(0, 0.0015, 0));
  const nx = Math.floor(w / tile);
  const nz = Math.floor(d / tile);
  const ox = -(nx * tile) / 2;
  const oz = -(nz * tile) / 2;
  const sets: THREE.BufferGeometry[][] = [[], [], [], []];
  const s = tile - 0.004;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const dark = (i + j) % 2 === 1;
      const worn = rng.chance(0.22);
      const g = new THREE.PlaneGeometry(s, s).rotateX(-PI / 2);
      g.translate(ox + (i + 0.5) * tile + rng.range(-0.0008, 0.0008), 0.004, oz + (j + 0.5) * tile + rng.range(-0.0008, 0.0008));
      sets[(dark ? 2 : 0) + (worn ? 1 : 0)]!.push(g);
    }
  }
  const mats = [f.vinylLight, f.vinylLight2, f.vinylDark, f.vinylDark2];
  sets.forEach((list, k) => {
    if (!list.length) return;
    const merged = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    if (!merged) return;
    if (daylight) {
      const mat = mats[k]!.clone();
      courtDaylight(mat);
      pb.dynamic(new THREE.Mesh(merged, mat));
    } else pb.add(merged, mats[k]!);
  });
  // Edge strip against the walls.
  for (const sz of [-1, 1]) pb.add(slab(w, 0.006, 0.05), f.grout, at(0, 0.003, sz * (d / 2 - 0.025)));
  for (const sx of [-1, 1]) pb.add(slab(0.05, 0.006, d), f.grout, at(sx * (w / 2 - 0.025), 0.003, 0));
}

export const vec = (v: THREE.Vector3): Vec3 => [v.x, v.y, v.z];
