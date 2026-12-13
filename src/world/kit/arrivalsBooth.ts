import * as THREE from 'three';
import { paintedDecal } from '../../render/decals.ts';
import { fixtureMaterial, type Materials } from '../../render/materials.ts';
import { at, rounded } from './geom.ts';
import { lathe, slab } from './shapes.ts';
import type { PieceBuilder } from './types.ts';

const PI = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Painted and turned parts share the room's vertex-colour and emission buckets.
function enamel(color: number, metalness = 0, roughness = 0.35) {
  const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness });
  mat.userData.flat = true;
  return mat;
}

function lit(color: number, intensity = 1.4) {
  const mat = fixtureMaterial(color, intensity);
  mat.userData.glow = true;
  return mat;
}

function tube(points: THREE.Vector3[], radius: number, steps = 24) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, radius, 8);
}

/** A continuous bent cap, fascia and toe kick around the corner of the booth. */
function bend(half: number, depth: number, bevel: number) {
  const s = new THREE.Shape();
  const r = 0.39;
  s.moveTo(-half, -3.91);
  s.lineTo(-half, -r);
  s.absarc(r, -r, r + half, PI, PI / 2, true);
  s.lineTo(3.08, half);
  s.lineTo(3.08, -half);
  s.lineTo(r, -half);
  s.absarc(r, -r, r - half, PI / 2, PI, false);
  s.lineTo(half, -3.91);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, curveSegments: 8, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).rotateX(-PI / 2);
}

export function arrivalsBooth(pb: PieceBuilder, m: Materials): void {
  const green = m.cleanWall.clone();
  green.color.setHex(0x285043);
  green.roughness = 0.46;
  green.name = 'arrivals-enamel';
  const brass = enamel(0xb67b40, 0.5);
  pb.add(bend(0.094, 1, 0.005), green, at(0, 0.018, 0));
  pb.add(bend(0.102, 0.125, 0.006), m.steelDark, at(0, 0.008, 0));
  pb.add(bend(0.109, 0.012, 0.003), m.steelBrushed, at(0, 0.134, 0));
  pb.add(bend(0.112, 0.042, 0.012), m.steelBrushed, at(0, 1.026, 0));
  pb.add(bend(0.104, 0.016, 0.004), brass, at(0, 0.985, 0));
  // The original split stays closed up to the slimmer detector foot.
  pb.solid(-0.1, 0, -0.13, 3.08, 1.08, 0.13, 'metal');
  pb.solid(-0.13, 0, -0.095, 0.13, 1.08, 3.91, 'metal');

  for (const side of [false, true]) {
    const frame = at(0, 0, 0, 0, side ? -PI / 2 : 0);
    const n = side ? 4 : 3;
    const w = (side ? 3.50 : 2.65) / n;
    for (let i = 0; i < n; i++) {
      const x = 0.4 + w * (i + 0.5);
      for (const s of [-1, 1]) {
        const place = (u: number, y: number, d: number) => frame.clone().multiply(at(x + u, y, d * s));
        pb.add(rounded(w - 0.03, 0.792, 0.018, 0.008, 1), green, place(0, 0.566, 0.103));
        for (const dx of [-1, 1]) for (const y of [0.214, 0.915]) {
          pb.add(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 6).rotateX(PI / 2), m.steelBrushed, place(dx * (w / 2 - 0.055), y, 0.114));
        }
        if (i === n - 1) for (let j = 0; j < 6; j++) {
          pb.add(slab(0.42, 0.014, 0.009), m.steelDark, place(0, 0.29 + j * 0.038, 0.115));
        }
      }
    }
  }

  // The worktop sits lower than the passenger ledge. The east side is open.
  pb.add(rounded(1.84, 0.07, 0.89, 0.026), m.steelBrushed, at(1.03, 0.895, 0.553));
  pb.add(rounded(1.79, 0.038, 0.86, 0.014), m.steelDark, at(1.03, 0.848, 0.551));
  for (const x of [0.41, 1.70]) {
    pb.add(rounded(0.47, 0.84, 0.79, 0.022), green, at(x, 0.42, 0.52));
    for (const y of [0.24, 0.47, 0.70]) {
      pb.add(rounded(0.426, 0.214, 0.035, 0.01, 1), m.steelDark, at(x, y, 0.917));
      pb.add(rounded(0.18, 0.032, 0.028, 0.01, 1), m.steelBrushed, at(x, y + 0.046, 0.944));
    }
  }
  pb.solid(0.11, 0, 0.11, 1.95, 0.93, 1, 'metal');
  deskEquipment(pb, m, brass);
}

// Share the radio scale and the two ruled leaves on a single opaque texture.
function printStock() {
  const mat = paintedDecal((ctx) => {
    ctx.fillStyle = '#f1d7a1';
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.strokeStyle = '#967957';
    ctx.lineWidth = 2;
    for (const x of [0, 512]) {
      ctx.fillStyle = '#743e28';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(x ? 'WATCH   /   B' : 'ARRIVALS   /   01', x + 42, 62);
      for (const u of [36, 138, 389, 476]) ctx.fillRect(x + u, 93, 2, 615);
      for (let i = 0; i <= 16; i++) {
        const y = 93 + i * 38;
        ctx.fillRect(x + 36, y, 440, 1);
        if (i >= (x ? 6 : 16)) continue;
        ctx.save();
        ctx.fillStyle = '#203e52';
        ctx.font = 'italic 23px cursive';
        ctx.fillText((x ? '06:' : '05:') + String(i * 3).padStart(2, '0'), x + 43, y + 27);
        ctx.translate(x + 151, y + 29);
        ctx.rotate(-0.025 * (i % 3));
        ctx.fillText(['Bay clear', 'Press. check', 'Transfer', 'Watch relief', 'All sealed'][i % 5]!, 0, 0);
        ctx.fillText('✓', 264, 0);
        ctx.restore();
      }
    }
    ctx.fillStyle = '#ffb342';
    ctx.fillRect(0, 768, 1024, 256);
    ctx.fillStyle = '#462b17';
    ctx.font = 'bold 70px monospace';
    for (let i = 0; i < 45; i++) {
      ctx.fillRect(25 + i * 22, 808, 5, i % 5 ? 38 : 76);
      if (i % 5 === 0) ctx.fillText(String(10 + i), 8 + i * 22, 967);
    }
    ctx.fillStyle = '#ac2716';
    ctx.fillRect(638, 777, 12, 240);
  }, 1024, 1024, 'arrivals-log', false);
  mat.transparent = false;
  mat.depthWrite = true;
  mat.polygonOffset = false;
  return mat;
}

function deskEquipment(pb: PieceBuilder, m: Materials, brass: THREE.Material): void {
  const paper = enamel(0xe1cb9c, 0, 0.8);
  const ink = enamel(0x26302e);
  const print = typeof document === 'undefined' ? paper : printStock();
  const glow = lit(0xffb343);
  const radio = at(1.27, 0.93, 0.285, 0, 0.23);
  const face = (x: number, y: number, z: number) => radio.clone().multiply(at(x, y, z));
  pb.add(rounded(0.54, 0.274, 0.242, 0.024), m.steelDark, face(0, 0.137, 0));
  pb.add(rounded(0.512, 0.25, 0.017, 0.008), ink, face(0, 0.138, 0.123));
  pb.add(slab(0.19, 0.176, 0.011), m.black, face(-0.137, 0.151, 0.134));
  for (let i = 0; i < 10; i++) pb.add(slab(0.19, 0.005, 0.006), m.steelBrushed, face(-0.137, 0.069 + 0.018 * i, 0.141));
  for (let i = 0; i < 7; i++) pb.add(slab(0.003, 0.176, 0.006), m.steelDark, face(-0.222 + 0.028 * i, 0.151, 0.146));
  pb.add(rounded(0.254, 0.094, 0.02, 0.008), brass, face(0.105, 0.19, 0.14));
  const scale = new THREE.PlaneGeometry(0.232, 0.069);
  const uv = scale.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.249);
  pb.add(scale, print, face(0.105, 0.19, 0.154));
  for (let i = 0; i < 4; i++) {
    const r = i === 3 ? 0.036 : 0.019;
    const x = 0.003 + i * 0.061;
    pb.add(new THREE.CylinderGeometry(r, r + 0.006, 0.034, 14).rotateX(PI / 2), m.black, face(x, 0.076, 0.147));
    pb.add(slab(0.005, r, 0.005), paper, face(x, 0.076 + r / 2, 0.165));
    pb.add(slab(0.012, 0.008, 0.009), i === 2 ? glow : brass, face(-0.176 + 0.036 * i, 0.038, 0.138));
  }
  const cord = [V(-0.219, 0.04, 0.13)];
  for (let i = 0; i <= 144; i++) {
    const t = i / 144;
    cord.push(V(-0.22 + t * 0.443, 0.019 + 0.011 * Math.sin(t * 36 * PI), 0.183 + Math.sin(PI * t) * 0.062 + 0.011 * Math.cos(t * 36 * PI)));
  }
  cord.push(V(0.229, 0.052, 0.128));
  pb.add(tube(cord, 0.005, 160), m.black, radio);

  // Bronze gooseneck and spun shade. Its low rim clears the view of arrivals.
  pb.add(lathe([[0, 0], [0.125, 0], [0.125, 0.019], [0.106, 0.035], [0.04, 0.05], [0.028, 0.08], [0, 0.08]]), brass, at(0.532, 0.93, 0.65));
  pb.add(tube([V(0.532, 0.98, 0.65), V(0.532, 1.28, 0.65), V(0.59, 1.428, 0.65), V(0.79, 1.44, 0.65), V(0.86, 1.355, 0.65)], 0.014), brass);
  const shade = at(0.86, 1.229, 0.65, -0.15, 0, 0.13);
  pb.add(lathe([[0.165, 0], [0.165, 0.014], [0.148, 0.052], [0.119, 0.085], [0.076, 0.109], [0.033, 0.118], [0.032, 0.15], [0, 0.15]], 32), brass, shade);
  pb.add(new THREE.CylinderGeometry(0.158, 0.153, 0.012, 32), lit(0xffbc64, 2.4), shade);
  for (let i = 0; i < 3; i++) {
    const x = 0.669 + i * 0.085;
    pb.add(rounded(0.081, 0.296, 0.244, 0.009, 1), i === 1 ? paper : ink, at(x, 1.078, 0.27));
    pb.add(slab(0.05, 0.083, 0.005), i === 1 ? ink : paper, at(x, 1.132, 0.394));
    pb.add(new THREE.CylinderGeometry(0.013, 0.013, 0.01, 12).rotateX(PI / 2), m.black, at(x, 0.983, 0.394));
  }
  const book = at(1.174, 0.93, 0.778, 0, -0.123);
  pb.add(rounded(0.507, 0.018, 0.346, 0.009, 1), ink, book.clone().multiply(at(0, 0.009, 0)));
  for (const s of [-1, 1]) {
    pb.add(rounded(0.239, 0.023, 0.321, 0.006, 1), paper, book.clone().multiply(at(0.122 * s, 0.028, 0)));
    const leaf = new THREE.PlaneGeometry(0.242, 0.322, 12, 1).rotateX(-PI / 2);
    const pos = leaf.getAttribute('position');
    const uv = leaf.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      pos.setY(i, 0.044 + Math.sin(u * PI) * 0.017);
      uv.setXY(i, (s === 1 ? 0.5 : 0) + u * 0.5, 0.252 + uv.getY(i) * 0.748);
    }
    leaf.computeVertexNormals();
    pb.add(leaf, print, book.clone().multiply(at(0.121 * s, 0, 0)));
  }
  pb.add(new THREE.CylinderGeometry(0.006, 0.007, 0.171, 10), brass, at(1.504, 0.938, 0.796, 1.57, -0.18));
  const ceramic = enamel(0x387673);
  pb.add(lathe([[0, 0], [0.049, 0], [0.058, 0.016], [0.06, 0.142], [0.053, 0.142], [0.052, 0.02], [0, 0.02]]), ceramic, at(1.659, 0.93, 0.706));
  pb.add(new THREE.TorusGeometry(0.056, 0.003, 6, 24), paper, at(1.659, 1.072, 0.706, PI / 2));
  pb.add(new THREE.TorusGeometry(0.039, 0.009, 8, 16, PI), ceramic, at(1.713, 1.004, 0.706, 0, 0, -PI / 2));
  pb.add(new THREE.CircleGeometry(0.055, 24), enamel(0x341709), at(1.659, 1.054, 0.706, -PI / 2));
}

export function detectorCase(pb: PieceBuilder, m: Materials, h: number, pw: number, depth: number, px: number): void {
  const ivory = enamel(0xe1d4bc, 0, 0.5);
  pb.add(rounded(px * 2, 0.18, depth, 0.02), ivory, at(0, h + 0.09, 0));
  pb.add(rounded(0.62, 0.093, depth + 0.013, 0.016), m.black, at(0, h + 0.09, 0));
  for (const s of [-1, 1]) {
    const x = s * px;
    pb.add(rounded(pw, h, depth, 0.022), ivory, at(x, h / 2, 0));
    pb.add(rounded(pw + 0.008, 0.18, depth + 0.016, 0.014), m.steelDark, at(x, 0.09, 0));
    pb.add(rounded(pw + 0.012, 0.024, depth + 0.055, 0.008), m.black, at(x, 0.012, 0));
    pb.add(rounded(pw + 0.006, 0.201, depth + 0.008, 0.026), m.steelDark, at(x, h + 0.079, 0));
    pb.add(slab(0.009, h - 0.29, 0.025), m.steelDark, at(x - s * pw / 2, 1.18, 0));
    pb.add(rounded(0.067, 0.112, depth + 0.008, 0.009), m.black, at(x, 1.32, 0));
    pb.add(slab(0.032, 0.021, depth + 0.014), lit(0xffae49), at(x, 1.34, 0));
    for (const z of [-0.054, 0.054]) {
      pb.add(slab(0.006, 2.012, 0.007), m.steelBrushed, at(x + s * pw / 2, 1.188, z));
    }
    for (const y of [0.24, 1.22, 2.12]) {
      pb.add(new THREE.CylinderGeometry(0.01, 0.01, pw + 0.009, 8), m.steelDark, at(x, y, 0.035, 0, 0, PI / 2));
    }
    for (let i = 0; i < 5; i++) pb.add(slab(0.008, 0.038, depth + 0.008), m.steelDark, at(s * (0.412 + i * 0.026), h + 0.09, 0));
  }
}

export function arrivalsRail(pb: PieceBuilder, m: Materials, width: number, gate: boolean): void {
  const a = width / 2 - (gate ? 0.065 : 0.04);
  const steel = m.steelBrushed;
  const r = Math.min(0.094, a * 0.6);
  const bottom = gate ? 0.235 : 0.025;
  pb.add(tube([
    V(-a, bottom, 0), V(-a, 0.8, 0), V(-a, 1 - r, 0), V(-a + 0.28 * r, 1 - 0.28 * r, 0),
    V(-a + r, 1, 0), V(0, 1, 0), V(a - r, 1, 0), V(a - 0.28 * r, 1 - 0.28 * r, 0),
    V(a, 1 - r, 0), V(a, 0.8, 0), V(a, bottom, 0),
  ], 0.029, 48), steel);
  if (gate) {
    pb.add(new THREE.CylinderGeometry(0.022, 0.022, 2 * a, 12), steel, at(0, bottom, 0, 0, 0, PI / 2));
    for (const x of [-0.34, 0, 0.34]) pb.add(new THREE.CylinderGeometry(0.014, 0.014, 0.75, 10), steel, at(x, 0.615, 0));
    for (const y of [0.336, 0.799]) {
      pb.add(rounded(0.138, 0.083, 0.069, 0.012), m.steelDark, at(-a - 0.052, y, 0));
      pb.add(new THREE.CylinderGeometry(0.039, 0.039, 0.129, 12), steel, at(-a - 0.055, y, 0));
    }
    pb.add(rounded(0.198, 0.105, 0.093), m.steelDark, at(a + 0.035, 0.823, 0));
    pb.add(rounded(0.186, 0.026, 0.119, 0.009), steel, at(a - 0.037, 0.824, 0));
    pb.add(rounded(0.49, 0.14, 0.05, 0.015), m.steelDark, at(0, 0.69, 0));
    for (let i = -3; i <= 3; i++) pb.add(slab(0.035, 0.103, 0.059), enamel(0xe8b658), at(i * 0.058, 0.69, 0, 0, 0, -0.43));
  } else for (const x of [-a, a]) {
    pb.add(lathe([[0, 0], [0.085, 0], [0.085, 0.018], [0.05, 0.026], [0.041, 0.052], [0, 0.052]], 16), steel, at(x, 0, 0));
  }
  pb.solid(-width / 2, 0, -0.06, width / 2, 1.03, 0.06, 'metal');
}

export function arrivalsTrays(pb: PieceBuilder, m: Materials): void {
  for (const x of [-0.39, 0.39]) for (const z of [-0.2, 0.2]) {
    pb.add(new THREE.CylinderGeometry(0.021, 0.021, 0.8, 12), m.steelBrushed, at(x, 0.4, z));
    pb.add(new THREE.CylinderGeometry(0.032, 0.035, 0.041, 12), m.black, at(x, 0.021, z));
  }
  pb.add(rounded(0.9, 0.045, 0.5, 0.018), m.steelBrushed, at(0, 0.7975, 0));
  pb.add(rounded(0.87, 0.025, 0.47, 0.012), m.steelDark, at(0, 0.192, 0));
  const plastic = enamel(0x859699, 0, 0.5);
  for (const x of [-0.209, 0.209]) for (let i = 0; i < (x < 0 ? 3 : 1); i++) {
    const y = 0.827 + i * 0.041;
    pb.add(rounded(0.382, 0.014, 0.362, 0.006, 1), plastic, at(x, y, 0));
    for (const s of [-1, 1]) {
      pb.add(rounded(0.015, 0.055, 0.372, 0.007, 1), plastic, at(x + s * 0.189, y + 0.025, 0, 0, 0, -s * 0.14));
      pb.add(rounded(0.374, 0.055, 0.015, 0.007, 1), plastic, at(x, y + 0.025, s * 0.181, s * 0.14));
    }
  }
  pb.solid(-0.45, 0, -0.25, 0.45, 0.96, 0.25, 'metal');
}

export function arrivalsConsole(pb: PieceBuilder, m: Materials): void {
  const key = enamel(0x8b918c);
  pb.add(rounded(1.794, 0.04, 0.035, 0.012), m.steelBrushed, at(0, 0.746, -0.403));
  for (const x of [-0.50, 0.50]) {
    for (let i = -7; i <= 7; i++) for (let j = 0; j < 4; j++) {
      pb.add(slab(0.023, 0.009, 0.022), key, at(x + i * 0.027, 0.794, -0.16 + j * 0.028));
    }
    pb.add(rounded(0.352, 0.065, 0.153, 0.012), m.steelDark, at(x, 0.808, 0.279));
    for (let i = -3; i <= 3; i++) {
      pb.add(slab(0.032, 0.015, 0.038), i === 0 ? lit(0x88d8bb) : key, at(x + i * 0.042, 0.845, 0.25));
      pb.add(slab(0.022, 0.009, 0.009), lit(0xffb85c), at(x + i * 0.042, 0.844, 0.309));
    }
  }
}

export function arrivalsFrame(pb: PieceBuilder, m: Materials, w: number, h: number, y: number): void {
  for (const s of [-1, 1]) {
    pb.add(rounded(0.074, h + 0.024, 0.15, 0.015), m.steelBrushed, at(s * (w / 2 + 0.025), y + h / 2, -0.069));
    pb.add(rounded(w + 0.129, 0.058, 0.187, 0.012), m.steelBrushed, at(0, y + h / 2 + s * (h / 2 + 0.032), -0.085));
    pb.add(rounded(0.138, y - 0.81, 0.061, 0.012), m.steelDark, at(s * 0.684, (y + 0.75) / 2, -0.038));
    for (let i = 0; i < 7; i++) {
      pb.add(slab(0.074, 0.012, 0.012), m.black, at(s * 0.684, y - 0.132 - i * 0.03, -0.072));
    }
  }
  pb.add(rounded(w - 0.05, 0.119, 0.108, 0.014), m.steelDark, at(0, y - 0.119, -0.06));
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.268;
    pb.add(slab(0.175, 0.044, 0.016), m.black, at(x, y - 0.12, -0.12));
    pb.add(slab(0.023, 0.018, 0.009), lit(i === 1 ? 0x8deea7 : 0xfdbc63), at(x + 0.056, y - 0.12, -0.13));
    for (let k = 0; k < 3; k++) pb.add(slab(0.025, 0.018, 0.012), m.steelBrushed, at(x - 0.061 + 0.032 * k, y - 0.12, -0.13));
  }
}
