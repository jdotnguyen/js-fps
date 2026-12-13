import * as THREE from 'three';
import { CABIN_PORTHOLES, CABIN_VIEWPORT, SUB_VOLUME } from '../../../../render/fx/personnelSub.ts';
import { at, pipe, rounded } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { plate } from '../../shapes.ts';
import type { Rng } from '../../../../core/rng.ts';
import { batchFittings } from './batch.ts';

const tau = Math.PI * 2;
const half = Math.PI / 2;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const trim = new THREE.MeshStandardMaterial({ color: 0x716754, metalness: 0.53, roughness: 0.45 });
const zinc = new THREE.MeshStandardMaterial({ color: 0xbdb7a5, metalness: 0.57, roughness: 0.33 });
const boot = new THREE.MeshStandardMaterial({ color: 0x242727, roughness: 0.46, metalness: 0.27 });
const safety = new THREE.MeshStandardMaterial({ color: 0xc28224, metalness: 0.14, roughness: 0.5 });
const glass = new THREE.MeshStandardMaterial({ color: 0x10181a, metalness: 0.18, roughness: 0.17 });
const brass = new THREE.MeshStandardMaterial({ color: 0x9e642b, metalness: 0.53, roughness: 0.36 });
const lamp = new THREE.MeshStandardMaterial({ color: 0x150b00, emissive: 0xffc77f, emissiveIntensity: 0.92 });
const viewport = new THREE.MeshStandardMaterial({
  color: 0x121917, transparent: true, opacity: 0.67, metalness: 0.1, roughness: 0.24, depthWrite: false,
});

// A single continuous paint job around the hull. The two sides have their own
// lettering orientation. Rust tears run down from the actual rivet stations.
const seams = [-2.02, -1.35, -0.3, 0.85, 1.72, 2.16];
const u = (x: number) => (x + 2.8) / 5.4;
function paint(rng: Rng) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfff7e6, metalness: 0.08, roughness: 0.53, emissive: 0x241f19,
  });
  if (typeof document === 'undefined') return mat;
  const canvas = document.createElement('canvas');
  const w = canvas.width = 1536;
  const h = canvas.height = 2048;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#d3c8b3';
  c.fillRect(0, 0, w, h);
  // Rolled paint, wet wipes and salt pitting have different grain sizes.
  for (let i = 0; i < 26000; i++) {
    c.fillStyle = rng.pick(['#82503218', '#fff2ce2c', '#53433413', '#83634915']);
    c.fillRect(rng.range(0, w), rng.range(0, h), rng.range(1, 17), rng.range(0.6, 5));
  }
  for (const x of seams) {
    const sx = u(x) * w;
    c.fillStyle = '#553d2e99';
    c.fillRect(sx - 2, 0, 4, h);
    c.fillStyle = '#f2e4d1';
    c.fillRect(sx + 2, 0, 2, h);
    for (let j = 0; j < 280; j++) {
      const y = rng.range(0, h);
      const t = rng.range(-1, 1);
      const dx = sx + t * t * t * 28;
      c.fillStyle = rng.pick(['#784c2e40', '#65391a4c', '#6736162c']);
      c.fillRect(dx, y, rng.range(0.5, 5), Math.sign(y - h / 2) * rng.range(2, 32));
    }
  }
  for (const side of [-1, 1]) {
    c.save();
    c.translate(u(-1.68) * w, h * (0.5 - side * 0.207));
    // The wrap climbs the port side on its way over the roof, then
    // descends the starboard side. Keep both registrations upright.
    c.scale(side, -side);
    c.fillStyle = c.strokeStyle = '#282520';
    c.textAlign = 'center';
    c.font = 'bold 76px Arial';
    c.fillText('PS-3', 0, 53, 175);
    c.font = '900 40px Arial';
    c.fillText('TAG', 0, -23);
    c.lineWidth = 5;
    for (const a of [0, Math.PI]) {
      c.beginPath(); c.ellipse(0, -38, 63, 30, -0.24, a - 0.18, a + 2.1); c.stroke();
    }
    c.restore();
  }
  for (let i = 0; i < 2600; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    c.fillStyle = rng.pick(['#60342088', '#f7f1d980', '#63472f44']);
    c.fillRect(x, y, rng.range(0.5, 3.5), rng.range(1, 5));
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  mat.map = mat.emissiveMap = map;
  mat.bumpMap = map;
  mat.bumpScale = 0.009;
  return mat;
}

// Section order runs from the bow opening to the stern. Squared cheeks
// transition to the round pressure shell, with the UV join under the keel.
type Section = [x: number, width: number, height: number, centre: number, exponent: number];
const profile: Section[] = [
  [-2.59, 0.84, 0.487, CABIN_VIEWPORT.y, 0.49],
  [-2.61, 1.012, 0.658, 1.32, 0.58], [-2.51, 1.16, 0.98, 1.15, 0.72],
  [-2.31, 1.32, 1.19, 1.05, 0.79], [-2.02, 1.458, 1.386, 1, 0.86],
  [-1.7, 1.53, 1.478, 0.965, 0.89], [-1.35, 1.55, 1.5, 0.95, 0.91],
  [-0.3, 1.55, 1.5, 0.95, 0.91], [0.85, 1.55, 1.5, 0.95, 0.91],
  [1.72, 1.55, 1.5, 0.95, 0.91], [2.16, 1.4, 1.37, 0.95, 0.94],
  [2.37, 1.22, 1.19, 0.95, 1], [2.42, 1.07, 1.05, 0.95, 1], [2.42, 0.02, 0.02, 0.95, 1],
];
const curve = (n: number, exp: number) => Math.sign(n) * Math.pow(Math.abs(n), exp);
function point([x, width, height, centre, exp]: Section, a: number, r = 0) {
  return V(x, centre + (height + r) * curve(Math.sin(a), exp), (width + r) * curve(Math.cos(a), exp));
}

function loft(rings: Section[], start = -half, sweep = tau, lip = 0) {
  const g = new THREE.PlaneGeometry(1, 1, rings.length - 1, 64);
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let j = 0; j <= 64; j++) {
    const a = start + j / 64 * sweep;
    for (let i = 0; i < rings.length; i++) {
      const p = point(rings[i]!, a, lip);
      const k = j * rings.length + i;
      pos.setXYZ(k, p.x, p.y, p.z);
      uv.setXY(k, u(p.x), 1 - j / 64);
    }
  }
  // PlaneGeometry orders triangles top to bottom. Reverse them for +X along the hull.
  const idx = g.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    idx.setX(i, idx.getX(i + 1));
    idx.setX(i + 1, a);
  }
  g.computeVertexNormals();
  return g;
}

export const sub = piece('arrival_ps3', (pb, m, _p, rng) => {
  const { box, rod } = fittings(pb, m);
  const ivory = paint(rng);
  const ring = (r: number, t: number, segments = 36) => new THREE.TorusGeometry(r, t, 6, segments);
  const axial = (r: number, d: number, open = false) => new THREE.CylinderGeometry(r, r, d, 32, 1, open).rotateZ(half);
  pb.add(loft(profile), ivory);
  // Tarred lower casing and a reinforced rubbing strake just above the water.
  const lower = profile.slice(2, -1);
  pb.add(loft(lower, Math.PI + 0.35, Math.PI - 0.7, 0.022), boot);
  for (const s of [-1, 1]) {
    const pts = lower.map(section => point(section, s > 0 ? -0.35 : Math.PI + 0.35, 0.036));
    pb.add(pipe(pts, 0.043), trim);
    pb.add(pipe(pts.map(p => p.clone().add(V(0, 0.051, 0))), 0.017), safety);
  }
  for (const section of profile.filter(s => seams.includes(s[0]))) {
    const radii = [section, [...section] as Section];
    radii[1]![0] += 0.011;
    pb.add(loft(radii, -0.33, Math.PI + 0.66, 0.007), trim);
    for (let i = 0; i <= 25; i++) {
      const a = -0.3 + i * 0.149;
      const p = point(section, a, 0.005);
      for (const sign of [-1, 1]) {
        pb.add(new THREE.CylinderGeometry(0.016, 0.022, 0.022, 6), trim, at(p.x + sign * 0.039, p.y, p.z, half - a));
      }
    }
  }

  // Bow glazing is a curved aperture with a dark cabin, instruments and
  // seatbacks behind it. Three stepped mouldings follow its real opening.
  const rim: Section[] = [
    [-2.592, 0.931, 0.56, 1.32, 0.48], [-2.65, 0.913, 0.548, 1.32, 0.48],
    [-2.678, 0.86, 0.49, 1.32, 0.46], [-2.673, 0.795, 0.435, 1.32, 0.46],
    [-2.58, 0.754, 0.408, 1.32, 0.46],
  ];
  // Work from centre to perimeter as on the bow itself. Reversing
  // the order would cull the forward face of both seal and glass.
  pb.add(loft(rim.slice(0, 3).reverse()), zinc);
  pb.add(loft(rim.slice(2).reverse()), boot);
  pb.add(loft([[-2.74, 0, 0, 1.32, 1], [-2.736, 0.14, 0.097, 1.32, 0.6], [-2.69, 0.61, 0.331, 1.32, 0.46], rim[4]!]), viewport);
  for (const s of [-1, 1]) {
    box(boot, 1.22, 1.014, 0.054, -1.824, 1.32, 0.815 * s);
    box(boot, 1.22, 0.048, 1.634, -1.824, 1.32 + s * 0.495, 0);
  }
  pb.add(plate(2.074, 0.56, 0.376, 0.205, 0.031), boot, at(-2.378, 0.256, 0, 0, -half));
  pb.add(pipe([V(-2.29, 0.504, -1.26), V(-2.58, 0.548, -0.826), V(-2.614, 0.548, 0),
    V(-2.58, 0.548, 0.826), V(-2.29, 0.504, 1.26)], 0.04), trim);
  for (let i = 0; i < 30; i++) {
    const p = point(rim[1]!, tau * (i + 0.5) / 30, -0.023);
    pb.add(axial(0.017, 0.024), boot, at(-2.668, p.y, p.z));
  }
  box(boot, 0.05, 1.26, 2.2, -1.19, 1.25, 0);
  box(boot, 1.21, 0.19, 1.81, -1.98, 0.96, 0);
  for (const s of [-1, 1]) {
    pb.add(rounded(0.3, 0.68, 0.42, 0.085), trim, at(-1.71, 1.28, 0.35 * s, 0, 0, 0.14));
    pb.add(rounded(0.18, 0.23, 0.37, 0.065), boot, at(-1.66, 1.6, 0.35 * s));
    rod(-2.12, 1, s * 0.59, -2.12, 1.77, s * 0.59, 0.022, zinc);
    for (let k = 0; k < 4; k++) box(k === 0 ? lamp : trim, 0.035, 0.015, 0.04, -2.41, 1.057, s * (0.19 + k * 0.09));
  }
  for (const z of [-0.39, 0, 0.39]) {
    const y = 2.098 - Math.abs(z) * 0.11;
    pb.add(axial(0.17, 0.317), trim, at(-2.49, y, z));
    pb.add(ring(0.145, 0.028), brass, at(-2.65, y, z, 0, half));
    pb.add(ring(0.119, 0.012), boot, at(-2.66, y, z, 0, half));
    pb.add(new THREE.SphereGeometry(0.12, 20, 12).scale(0.43, 1, 1), lamp, at(-2.666, y, z));
    for (let i = -2; i <= 2; i++) box(zinc, 0.008, 0.2, 0.003, -2.71, y, z + i * 0.03);
  }

  for (const s of [-1, 1]) {
    const ports = s > 0 ? CABIN_PORTHOLES : [{ x: -0.84, y: 1.21 }, { x: 0.21, y: 1.21 }, { x: 1.24, y: 1.21 }];
    for (const { x, y } of ports) {
      const roll = s * 1.44;
      pb.add(new THREE.CylinderGeometry(0.225, 0.252, 0.143, 32), trim, at(x, y, 1.525 * s, roll));
      pb.add(new THREE.CylinderGeometry(0.175, 0.193, 0.032, 32), glass, at(x, y + 0.01, 1.597 * s, roll));
      pb.add(ring(0.184, 0.015), zinc, at(x, y + 0.014, 1.615 * s, roll - half));
      for (let j = 0; j < 10; j++) {
        const a = tau * j / 10;
        pb.add(new THREE.CylinderGeometry(0.013, 0.017, 0.017, 6), zinc,
          at(x + 0.21 * Math.cos(a), y + 0.009 + 0.21 * Math.sin(a), (1.598 - 0.027 * Math.sin(a)) * s, roll));
      }
    }

    // Pipe guards curl down onto bolt plates. Hydraulic hoses return to
    // the two ducted thrusters outside the hatch swing.
    const z = s * 0.723;
    pb.add(pipe([V(-1.8, 2.11, z), V(-1.8, 2.54, z), V(-1.67, 2.636, z),
      V(-0.58, 2.636, z), V(-0.49, 2.53, z), V(-0.49, 2.18, z)], 0.029), safety);
    for (const x of [-1.8, -0.49, 0.47, 1.73]) box(trim, 0.19, 0.158, 0.15, x, 2.24, z);
    rod(0.47, 2.22, z, 0.47, 2.58, z, 0.027, safety);
    rod(1.73, 2.22, z, 1.73, 2.58, z, 0.027, safety);
    rod(0.47, 2.58, z, 1.73, 2.58, z, 0.026, safety);
    for (let i = 0; i < 2; i++) {
      pb.add(pipe([V(1.56, 1.82 - i * 0.08, 1.30 * s), V(2.06, 1.64 - i * 0.08, 1.32 * s),
        V(2.42, 1.16, 1.22 * s), V(3.54, 1.17, s * (1.06 + 0.16 * i)), V(3.77, 0.96, 1.1 * s)], 0.039), i ? safety : boot);
    }
    const pod = s * 1.13;
    pb.add(axial(0.502, 1.35, true), boot, at(3.86, 0.59, pod));
    for (let i = 0; i < 6; i++) pb.add(ring(0.502, i === 5 ? 0.047 : 0.023), i === 5 ? safety : trim,
      at(3.19 + i * 0.26, 0.59, pod, 0, half));
    pb.add(axial(0.142, 1.34), trim, at(3.86, 0.59, pod));
    for (let i = 0; i < 7; i++) {
      const a = i * tau / 7;
      pb.add(rounded(0.12, 0.355, 0.11, 0.028, 1), zinc,
        at(4.398, 0.59 + 0.316 * Math.cos(a), pod + 0.316 * Math.sin(a), a, 0.35));
    }
    pb.add(rounded(1.49, 0.58, 0.8, 0.21), trim, at(2.86, 0.55, pod));
    pb.add(rounded(6.25, 0.17, 0.24, 0.075), boot, at(0.81, -0.66, 1.08 * s));
    rod(-1.4, -0.62, 1.08 * s, -1.4, 0.18, 1.38 * s, 0.066, trim);
    rod(1.4, -0.62, 1.08 * s, 1.4, 0.18, 1.38 * s, 0.066, trim);
    pb.solid(2.7, 0.07, pod - 0.54, SUB_VOLUME.to, 1.13, pod + 0.54, 'metal');
  }
  for (const [x, z] of [[-1.11, 0], [0.77, 0]] as const) {
    pb.add(new THREE.CylinderGeometry(0.358, 0.42, 0.11, 32), trim, at(x, 2.45, z));
    pb.add(new THREE.CylinderGeometry(0.3, 0.33, 0.054, 32), zinc, at(x, 2.526, z));
    box(boot, 0.21, 0.061, 0.045, x, 2.58, z);
  }
  pb.add(axial(0.62, 0.14), trim, at(2.408, 0.98, 0));
  pb.add(ring(0.54, 0.037), zinc, at(2.482, 0.98, 0, 0, half));
  pb.add(ring(0.214, 0.022), safety, at(2.554, 0.98, 0, 0, half));
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3;
    rod(2.554, 0.98 - Math.cos(a) * 0.21, -Math.sin(a) * 0.21, 2.554, 0.98 + Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.014, safety);
  }
  // Keep the campaign collision proxy and the hatch sound anchor on the
  // same station as the descent cabin, independent of decorative detail.
  pb.solid(-2.34, -0.66, -1.61, 2.4, 2.56, 1.61, 'metal');
  pb.solid(SUB_VOLUME.from, 0.01, -1.03, -2.34, 2.01, 1.03, 'metal');
  batchFittings(pb, 'arrival_ps3');
});
