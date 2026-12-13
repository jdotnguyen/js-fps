import * as THREE from 'three';
import { fittings, piece } from '../../researchBay.ts';
import { at, boxUv, rounded, pipe } from '../../geom.ts';
import { batchFittings } from './batch.ts';

// W1 security desk: a bank of four analog CRT monitors on a steel tray over a binder shelf, with the
// officer's bankers lamp, intercom and chair back. Front is local -Z, +X is the viewer's left, the wall
// face is at z = +0.05. Visual only: no lights, colliders or events. The live camera:feed CCTV in this
// room is a separate system. These screens show stills from one 1024 x 256 atlas, painted once.
type PB = Parameters<typeof fittings>[0];
type M = Parameters<typeof fittings>[1];
type R = Parameters<Parameters<typeof piece>[1]>[3];
type Put = (g: THREE.BufferGeometry, mt: THREE.Material, x: number, y: number, z: number, rx?: number, ry?: number, rz?: number) => void;
type Quad = [number, number, number, number];
const half = Math.PI / 2;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mat = (name: string, color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ name, color, roughness, metalness, ...extra });
const housing = mat('crtHousing', 0x2b2c29, 0.56, 0.14);
const led = mat('crtLed', 0x0b180c, 0.3, 0, { emissive: 0x63ff74, emissiveIntensity: 1.5 });
const brass = mat('deskBrass', 0xa8763a, 0.3, 0.85);
const shade = mat('lampShade', 0x1d5a30, 0.14, 0.1, { emissive: 0x0c2e14, emissiveIntensity: 0.5, side: THREE.DoubleSide });
const bulb = mat('lampBulb', 0x000000, 0.4, 0, { emissive: 0xffd49a, emissiveIntensity: 2.2 });
const leather = mat('chairLeather', 0x5b3922, 0.6);
const shell = mat('intercomShell', 0x8a8370, 0.5, 0.08);
const paper = mat('binderLabel', 0xdcd3bc, 0.9);
const binders = [mat('binderNavy', 0x27324a, 0.55), mat('binderOlive', 0x4a4a2c, 0.6)];

/** Places parts in a local frame (a tilted shade, a turned intercom). */
const place = (pb: PB, base: THREE.Matrix4): Put => (g, mt, x, y, z, rx = 0, ry = 0, rz = 0) =>
  pb.add(g, mt, base.clone().multiply(at(x, y, z, rx, ry, rz)));

function roundRect(w: number, h: number, r: number) {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, -y, r, -half, 0, false);
  s.absarc(x, y, r, 0, half, false);
  s.absarc(-x, y, r, half, Math.PI, false);
  s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI, false);
  return s;
}
const ring = roundRect(0.585, 0.445, 0.05);
ring.holes.push(roundRect(0.5, 0.372, 0.034));
const ringDepth = { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 3 };
const wedge = new THREE.Shape([new THREE.Vector2(-0.075, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0.075, 0.1), new THREE.Vector2(-0.075, 0.055)]);

/** Bulging tube face; corners sit flat under the ring. u runs right to left so the image reads correctly from -Z. */
function glass(tile: number) {
  const nx = 14, ny = 10, w = 0.53, h = 0.4, bulge = 0.028;
  const u0 = (tile * 256 + 3) / 1024, u1 = ((tile + 1) * 256 - 3) / 1024;
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const s = i / nx, t = j / ny;
    pos.push(w / 2 - s * w, t * h - h / 2, -bulge * (1 - (2 * s - 1) ** 2) * (1 - (2 * t - 1) ** 2));
    uv.push(u0 + (u1 - u0) * s, 0.012 + 0.976 * t);
    if (i < nx && j < ny) {
      const k = j * (nx + 1) + i;
      index.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const tone = (l: number, a = 1) => `rgba(${l | 0},${l | 0},${l | 0},${a})`;

// Four 256 px tiles: corridor, pump hall, snow, dock. Draw calls only; pixels are never read back.
function paintFeeds(g: CanvasRenderingContext2D) {
  let seed = 48271, ox = 0;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const fill = (style: number | CanvasGradient, pts: number[]) => {
    g.fillStyle = typeof style === 'number' ? tone(Math.min(255, style)) : style;
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) g.lineTo(ox + pts[i]!, pts[i + 1]!);
    g.fill();
  };
  const line = (l: number, w: number, pts: number[]) => {
    g.strokeStyle = tone(l);
    g.lineWidth = w;
    g.beginPath();
    for (let i = 0; i < pts.length; i += 2) g.lineTo(ox + pts[i]!, pts[i + 1]!);
    g.stroke();
  };
  const oval = (l: number, cx: number, cy: number, rx: number, ry: number) => {
    const pts: number[] = [];
    for (let k = 0; k < 24; k++) pts.push(cx + rx * Math.cos(k * Math.PI / 12), cy + ry * Math.sin(k * Math.PI / 12));
    fill(l, pts);
  };
  // A box room from a high corner camera: F is the far wall, N the off-screen near frame, depth 1..D.
  const room = (F: Quad, N: Quad, D: number, [ceil, left, right, floor, far]: [number, number, number, number, number]) => {
    const q = (d: number) => {
      const f = (1 / d - 1 / D) / (1 - 1 / D);
      return [0, 1, 2, 3].map((i) => F[i]! + (N[i]! - F[i]!) * f) as Quad;
    };
    for (let d = 1; d < D; d += 0.5) {
      const a = q(d), b = q(d + 0.5);
      const lit = (0.72 + 0.4 * Math.cos(d * Math.PI / 1.5) ** 2) * (1.1 - d / D * 0.35);
      fill(ceil * lit, [a[0], a[1], a[2], a[1], b[2], b[1], b[0], b[1]]);
      fill(left * lit, [a[0], a[1], b[0], b[1], b[0], b[3], a[0], a[3]]);
      fill(right * lit, [a[2], a[1], b[2], b[1], b[2], b[3], a[2], a[3]]);
      fill(floor * lit, [a[0], a[3], a[2], a[3], b[2], b[3], b[0], b[3]]);
      line(22, 1, [a[0], a[1], a[0], a[3], a[2], a[3], a[2], a[1]]);
    }
    const e = q(D);
    fill(far, [e[0], e[1], e[2], e[1], e[2], e[3], e[0], e[3]]);
    return q;
  };
  // A patch on one surface: sides 0/2 are walls (k = height fraction), 1/3 ceiling/floor (k = width fraction).
  const patch = (q: (d: number) => Quad, side: number, d0: number, d1: number, k0: number, k1: number, l: number) => {
    const p = (d: number, k: number) => {
      const r = q(d);
      return side % 2 ? [r[0] + (r[2] - r[0]) * k, r[side]!] : [r[side]!, r[1] + (r[3] - r[1]) * k];
    };
    fill(l, [...p(d0, k0), ...p(d1, k0), ...p(d1, k1), ...p(d0, k1)]);
  };
  const crate = (x: number, y: number, s: number, l: number) => {
    fill(l + 40, [x, y - s, x + s, y - s, x + s * 1.3, y - s * 1.22, x + s * 0.3, y - s * 1.22]);
    fill(l - 28, [x + s, y, x + s * 1.3, y - s * 0.22, x + s * 1.3, y - s * 1.22, x + s, y - s]);
    fill(l, [x, y, x + s, y, x + s, y - s, x, y - s]);
    line(l + 50, 1, [x + 2, y - 2, x + s - 2, y - s + 2]);
    line(l - 40, 1, [x + 2, y - s / 2, x + s - 2, y - s / 2]);
  };
  const tank = (cx: number, top: number, bottom: number, r: number) => {
    const body = g.createLinearGradient(ox + cx - r, 0, ox + cx + r, 0);
    for (const [at, l] of [[0, 26], [0.35, 176], [0.6, 118], [1, 20]] as const) body.addColorStop(at, tone(l));
    fill(body, [cx - r, top, cx + r, top, cx + r, bottom, cx - r, bottom]);
    oval(150, cx, top, r, r * 0.28);
    for (const k of [0.3, 0.68]) line(40, 2, [cx - r, top + (bottom - top) * k, cx + r, top + (bottom - top) * k]);
    for (const k of [0.55, 0.8]) line(60, 2, [cx + r * k, top + 8, cx + r * k, bottom]);
  };
  const overlay = (cam: string, stamp: string) => {
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = tone(rand() * 255, 0.2);
      g.fillRect(ox + rand() * 256, rand() * 256, 1 + rand() * 2, 1);
    }
    for (let i = 0; i < 5; i++) {
      g.fillStyle = tone(235, 0.08 + rand() * 0.14);
      g.fillRect(ox + rand() * 90, rand() * 256, 90 + rand() * 166, 1);
    }
    const y = 30 + rand() * 170, bar = g.createLinearGradient(0, y, 0, y + 50);
    bar.addColorStop(0, tone(255, 0));
    bar.addColorStop(0.5, tone(255, 0.08));
    bar.addColorStop(1, tone(255, 0));
    g.fillStyle = bar;
    g.fillRect(ox, y, 256, 50);
    g.fillStyle = tone(0, 0.17);
    for (let s = 0; s < 256; s += 2) g.fillRect(ox, s, 256, 1);
    for (const [x0, y0, x1, y1] of [[0, 0, 46, 0], [256, 0, 210, 0], [0, 0, 0, 38], [0, 256, 0, 214]] as const) {
      const fade = g.createLinearGradient(ox + x0, y0, ox + x1, y1);
      fade.addColorStop(0, tone(0, 0.7));
      fade.addColorStop(1, tone(0, 0));
      g.fillStyle = fade;
      g.fillRect(ox, 0, 256, 256);
    }
    g.font = 'bold 15px monospace';
    for (const [d, l] of [[1, 0], [0, 236]] as const) {
      g.fillStyle = tone(l, 0.9);
      g.fillText(cam, ox + 14 + d, 24 + d);
      g.fillText(stamp, ox + 14 + d, 240 + d);
    }
  };

  const tile = (offset: number) => {
    ox = offset;
    g.save();
    g.beginPath();
    g.rect(ox, 0, 256, 256);
    g.clip();
  };
  tile(0);
  // CAM 01: a service corridor, lights receding to a shut bulkhead.
  const c = room([110, 56, 166, 116], [-120, -90, 370, 350], 7, [44, 96, 72, 108, 138]);
  for (const d of [1.5, 3, 4.5, 6]) patch(c, 1, d - 0.12, d + 0.12, 0.38, 0.62, 236);
  for (const [k, w, l] of [[0.08, 0.05, 150], [0.16, 0.035, 118], [0.22, 0.025, 170]] as const) patch(c, 2, 1, 7, k, k + w, l);
  for (const d of [2.1, 4.3]) {
    patch(c, 0, d, d + 0.6, 0.3, 1, 34);
    patch(c, 0, d + 0.08, d + 0.5, 0.38, 0.55, 124);
  }
  for (let d = 1.2; d < 7; d += 0.7) patch(c, 3, d, d + 0.3, 0.48, 0.52, 190);
  fill(40, [124, 66, 152, 66, 152, 116, 124, 116]);
  fill(150, [131, 74, 145, 74, 145, 86, 131, 86]);
  line(200, 2, [120, 64, 156, 64, 156, 116]);
  crate(186, 228, 34, 92);
  overlay('CAM 01  CORR W-1', '02:14:37  REC');

  // CAM 03: the pump hall seen from the catwalk, ballast tanks under an overhead main.
  g.restore();
  tile(256);
  const h = room([24, 40, 150, 132], [-220, -120, 330, 380], 5, [36, 70, 100, 86, 112]);
  for (const d of [1.5, 3, 4.5]) patch(h, 1, d - 0.1, d + 0.1, 0.2, 0.8, 228);
  for (let k = 0.1; k < 0.95; k += 0.18) patch(h, 3, 1, 5, k, k + 0.012, 50);
  tank(172, 52, 196, 40);
  tank(232, 30, 230, 30);
  line(140, 7, [0, 26, 256, 44]);
  line(200, 2, [0, 23, 256, 41]);
  line(110, 4, [70, 33, 70, 118]);
  oval(150, 70, 96, 9, 12);
  oval(40, 70, 96, 6, 8);
  fill(46, [0, 206, 256, 176, 256, 256, 0, 256]);
  for (let x = -40; x < 300; x += 14) line(30, 1, [x, 256, x + 30, 176]);
  line(196, 3, [0, 178, 256, 146]);
  line(150, 2, [0, 194, 256, 162]);
  for (const x of [20, 96, 172, 248]) line(170, 3, [x, 206 - x * 0.117, x, 178 - x * 0.125]);
  overlay('CAM 03  PUMP HALL', '02:14:38  REC');

  // CAM 04: the dock lock from above the crates, hatch dogged shut.
  g.restore();
  tile(512);
  const k = room([64, 44, 200, 146], [-160, -100, 410, 370], 4, [34, 74, 64, 112, 92]);
  patch(k, 3, 3.1, 3.5, 0, 1, 34);
  for (let i = 0; i < 12; i++) patch(k, 3, 3.1, 3.5, i / 12, i / 12 + 0.04, 206);
  patch(k, 1, 2.2, 2.45, 0, 1, 18);
  for (const [rx, ry, l] of [[36, 48, 150], [31, 42, 62], [27, 36, 118], [9, 12, 40]] as const) oval(l, 132, 95, rx, ry);
  for (let i = 0; i < 12; i++) {
    g.fillStyle = tone(210);
    g.fillRect(ox + 131 + 33 * Math.cos(i * Math.PI / 6), 94 + 45 * Math.sin(i * Math.PI / 6), 3, 3);
  }
  line(30, 2, [112, 95, 152, 95]);
  line(30, 2, [132, 68, 132, 122]);
  crate(14, 236, 52, 92);
  crate(20, 184, 44, 108);
  crate(78, 240, 38, 80);
  line(80, 2, [176, 30, 176, 96]);
  fill(60, [170, 96, 182, 96, 182, 104, 170, 104]);
  overlay('CAM 04  DOCK LOCK', '02:14:38  REC');

  // CAM 05: no signal.
  g.restore();
  tile(768);
  fill(84, [0, 0, 256, 0, 256, 256, 0, 256]);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = tone(rand() * 255, 0.85);
    g.fillRect(ox + rand() * 256, rand() * 256, 1 + rand() * 2, 1);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = tone(240, 0.25);
    g.fillRect(ox + rand() * 256, rand() * 256, 20 + rand() * 90, 1);
  }
  overlay('CAM 05', 'NO SIGNAL');
  g.restore();
}

let feeds: THREE.MeshStandardMaterial | undefined;
function feedMaterial() {
  if (feeds) return feeds;
  feeds = mat('crtFeeds', 0x0a0c0b, 0.32, 0, { emissive: 0x1a1d1b });
  if (typeof document === 'undefined') return feeds;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  if (!g) return feeds;
  paintFeeds(g);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  feeds.emissive.setHex(0xffffff);
  feeds.emissiveMap = map;
  feeds.emissiveIntensity = 0.8;
  return feeds;
}

/** One set: raised housing and tube hood, bezel, metal ring, curved glass, then grille, dials, toggles and LED below. */
function monitor(pb: PB, m: M, cx: number, tile: number, rng: R) {
  const f = fittings(pb, m);
  const y = 2.06, cy = 1.765;
  pb.add(rounded(0.75, 0.64, 0.24, 0.035, 3), housing, at(cx, 2, -0.21));
  pb.add(rounded(0.56, 0.5, 0.12, 0.06, 2), housing, at(cx, 2.02, -0.07));
  pb.add(rounded(0.62, 0.48, 0.03, 0.02, 2), m.black, at(cx, y, -0.335));
  pb.add(new THREE.ExtrudeGeometry(ring, ringDepth), m.steelBrushed, at(cx, y, -0.368));
  pb.add(glass(tile), feedMaterial(), at(cx, y, -0.352));
  f.box(m.steelDark, 0.7, 0.11, 0.006, cx, cy, -0.332);
  for (let i = 0; i < 9; i++) f.box(m.black, 0.007, 0.074, 0.004, cx + 0.33 - i * 0.015, cy, -0.336);
  for (const dx of [0.12, 0.04]) {
    const a = rng.range(-2.4, 2.4);
    pb.add(new THREE.CylinderGeometry(0.027, 0.027, 0.004, 20), m.steelBrushed, at(cx + dx, cy, -0.337, half));
    pb.add(new THREE.CylinderGeometry(0.021, 0.018, 0.026, 18), m.black, at(cx + dx, cy, -0.35, half));
    f.box(m.steelBrushed, 0.003, 0.012, 0.003, cx + dx - Math.sin(a) * 0.011, cy + Math.cos(a) * 0.011, -0.3635, a);
  }
  for (const dx of [-0.07, -0.12]) {
    const s = rng.chance(0.5) ? 1 : -1;
    f.box(m.steelBrushed, 0.024, 0.036, 0.006, cx + dx, cy, -0.337);
    pb.add(new THREE.CylinderGeometry(0.0028, 0.0035, 0.03, 8), m.steelBrushed, at(cx + dx, cy + s * 0.007, -0.353, s > 0 ? -1.1 : -2.04));
    pb.add(new THREE.SphereGeometry(0.0055, 8, 6), m.black, at(cx + dx, cy + s * 0.0135, -0.367));
  }
  f.box(m.steelBrushed, 0.07, 0.014, 0.003, cx - 0.2, cy, -0.336);
  pb.add(new THREE.TorusGeometry(0.011, 0.0025, 6, 16), m.steelBrushed, at(cx - 0.27, cy, -0.337));
  pb.add(new THREE.SphereGeometry(0.0075, 10, 8), tile === 3 ? m.black : led, at(cx - 0.27, cy, -0.338));
  for (const dx of [-0.29, 0.29]) f.box(m.rubber, 0.09, 0.02, 0.18, cx + dx, 1.67, -0.21);
}

/** Binders on the shelf, y 1.0..1.58: upright runs, an occasional leaner and a flat stack. */
function shelf(pb: PB, m: M, rng: R) {
  const f = fittings(pb, m), floor = 1.025;
  for (const side of [1, -1]) {
    let x = 0.03;
    while (x < 1.42) {
      const t = rng.range(0.045, 0.075), h = rng.range(0.29, 0.36), b = rng.pick(binders);
      if (x < 1.15 && rng.chance(0.1)) {
        for (let k = rng.int(2, 4); k > 0; k--) {
          f.box(rng.pick(binders), 0.29, 0.05, 0.24, side * (x + 0.15), floor + 0.025 + (k - 1) * 0.051, -0.15 + rng.range(-0.01, 0.01));
        }
        x += 0.33;
      } else if (x < 1.25 && rng.chance(0.12)) {
        const s = Math.sin(0.3), c = Math.cos(0.3);
        pb.add(boxUv(t, h, 0.24), b, at(side * (x + h * s / 2 + t * c / 2), floor + h * c / 2 + t * s / 2, -0.14, 0, 0, side * 0.3));
        x += h * s + t + 0.02;
      } else {
        const cx = side * (x + t / 2);
        pb.add(boxUv(t, h, 0.24), b, at(cx, floor + h / 2, -0.14));
        f.box(paper, t * 0.66, 0.08, 0.003, cx, floor + h * 0.7, -0.2615);
        pb.add(new THREE.CylinderGeometry(0.01, 0.01, 0.003, 10), m.black, at(cx, floor + h * 0.24, -0.2615, half));
        x += t + rng.range(0.001, 0.006);
      }
    }
  }
}

function lamp(pb: PB, m: M) {
  const l = place(pb, at(0.6, 0.94, -0.72));
  l(rounded(0.22, 0.026, 0.13, 0.012, 2), brass, 0, 0.013, 0);
  l(rounded(0.17, 0.012, 0.09, 0.005, 1), brass, 0, 0.031, -0.01);
  l(boxUv(0.018, 0.008, 0.012), m.black, -0.075, 0.03, 0.035);
  l(new THREE.CylinderGeometry(0.009, 0.012, 0.2, 12), brass, 0, 0.135, -0.04);
  l(pipe([v(0, 0.23, -0.04), v(0, 0.29, -0.035), v(0, 0.315, -0.005), v(0, 0.32, 0.01)], 0.007, 1, 8), brass, 0, 0, 0);
  pb.add(pipe([v(0.6, 0.928, -0.655), v(0.56, 0.925, -0.58), v(0.5, 0.926, -0.52), v(0.48, 0.88, -0.49)], 0.0035, 1, 6), m.rubber);
  const s = place(pb, at(0.6, 1.26, -0.71, -0.3));
  s(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 24, 1, true, 0, Math.PI), shade, 0, 0, 0, 0, 0, half);
  for (const x of [-0.15, 0.15]) s(new THREE.CircleGeometry(0.075, 16, 0, Math.PI), shade, x, 0, 0, 0, half);
  for (const z of [-0.075, 0.075]) s(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 6), brass, 0, 0, z, 0, 0, half);
  s(new THREE.CylinderGeometry(0.013, 0.013, 0.045, 10), brass, 0, -0.005, 0);
  s(new THREE.CylinderGeometry(0.011, 0.011, 0.24, 10), bulb, 0, 0.022, 0, 0, 0, half);
  s(new THREE.CylinderGeometry(0.0015, 0.0015, 0.08, 4), brass, 0.09, -0.04, -0.06);
  s(new THREE.SphereGeometry(0.006, 8, 6), brass, 0.09, -0.08, -0.06);
}

function intercom(pb: PB, m: M) {
  const base = at(1.18, 0.94, -0.72, 0, 0.3);
  const ic = place(pb, base);
  const top = place(pb, base.clone().multiply(at(0, 0.085, 0, -0.2915)));
  ic(new THREE.ExtrudeGeometry(wedge, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }), shell, 0.1, 0.004, 0, 0, -half);
  ic(boxUv(0.07, 0.014, 0.002), m.steelBrushed, 0, 0.03, -0.08);
  for (let i = 0; i < 6; i++) top(boxUv(0.07, 0.003, 0.005), m.black, 0.045, 0, -0.055 + i * 0.012);
  for (const x of [-0.03, -0.055]) for (const z of [-0.04, -0.012]) top(rounded(0.02, 0.012, 0.018, 0.003, 1), m.black, x, 0.004, z);
  top(rounded(0.08, 0.012, 0.022, 0.004, 1), m.steelBrushed, -0.045, 0.005, 0.03);
  top(new THREE.SphereGeometry(0.004, 8, 6), led, -0.085, 0.002, -0.05);
  top(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 14), m.black, -0.085, 0.006, 0.02);
  ic(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6), m.steelBrushed, 0.08, 0.106, 0.06);
  ic(new THREE.CylinderGeometry(0.003, 0.005, 0.16, 8), m.rubber, 0.08, 0.18, 0.06, 0, 0, 0.12);
  ic(rounded(0.038, 0.07, 0.026, 0.01, 2), m.black, -0.128, 0.05, -0.01, 0, 0, 0.12);
  ic(boxUv(0.006, 0.03, 0.02), m.steelBrushed, -0.106, 0.065, -0.01);
  ic(pipe([v(-0.13, 0.014, -0.01), v(-0.14, 0.004, 0.03), v(-0.12, 0.004, 0.07), v(-0.09, 0.02, 0.075)], 0.003, 1, 6), m.rubber, 0, 0, 0);
}

/** Only the backrest shows above the desk, y 0.93..1.28, leaning back from the counter. */
function chair(pb: PB, m: M) {
  const c = place(pb, at(-0.3, 0.93, -0.4, 0.1));
  c(rounded(0.42, 0.27, 0.07, 0.03, 3), leather, 0, 0.175, 0);
  c(new THREE.CylinderGeometry(0.034, 0.034, 0.4, 14), leather, 0, 0.31, 0.004, 0, 0, half);
  c(boxUv(0.36, 0.004, 0.004), m.rubber, 0, 0.17, -0.036);
  for (const x of [-0.1, 0.1]) for (const y of [0.11, 0.23]) c(new THREE.SphereGeometry(0.008, 8, 6), m.rubber, x, y, -0.034);
  c(boxUv(0.06, 0.12, 0.014), m.steelDark, 0, 0.08, 0.042);
}

export const station = piece('arrival_crt_station', (pb, m, _p, rng) => {
  const f = fittings(pb, m);
  f.box(m.steelDark, 3.1, 0.06, 0.3, 0, 1.63, -0.15); // tray the bank stands on
  f.box(m.steelBrushed, 3.1, 0.014, 0.014, 0, 1.652, -0.3);
  f.box(m.steelDark, 3.1, 0.06, 0.28, 0, 2.35, -0.17); // cap rail joining the four sets
  f.box(m.steelBrushed, 3.1, 0.012, 0.29, 0, 2.386, -0.17);
  for (const sx of [-1, 1]) f.box(m.steelDark, 0.012, 1.4, 0.3, sx * 1.544, 1.69, -0.15);
  f.box(m.steelDark, 3.08, 0.025, 0.28, 0, 1.0125, -0.14); // binder shelf
  f.box(m.steelBrushed, 3.08, 0.03, 0.01, 0, 1.03, -0.275);
  f.box(m.steelDark, 3.08, 0.6, 0.01, 0, 1.31, -0.005);
  f.box(m.steelDark, 0.016, 0.58, 0.27, 0, 1.31, -0.14);
  for (const x of [-0.775, 0, 0.775]) {
    f.box(m.steelDark, 0.03, 0.62, 0.012, x, 2, -0.334);
    for (const y of [1.76, 2.24]) pb.add(new THREE.CylinderGeometry(0.006, 0.006, 0.005, 8), m.steelBrushed, at(x, y, -0.342, half));
  }
  [1.1625, 0.3875, -0.3875, -1.1625].forEach((cx, i) => monitor(pb, m, cx, i, rng));
  shelf(pb, m, rng);
  lamp(pb, m);
  intercom(pb, m);
  chair(pb, m);
  batchFittings(pb, 'arrival_crt_station');
});
