import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Materials } from '../../render/materials.ts';
import { at, cylinderBetween, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, WALL_T, numParam, type PieceDef } from './types.ts';
import { canvasTexture, glow, solidUnder, std } from './upperIndustryShared.ts';

const pi = Math.PI;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

function enamel(color: number, metalness = 0.18) {
  const mat = std(color, 0.39, metalness);
  mat.userData.flat = true;
  return mat;
}

const petrol = enamel(0x244e49);
const bronze = enamel(0xbf8747, 0.6);
const ivory = enamel(0xe6d5b1);
const ochre = enamel(0xd49739);
const amber = glow(0xffb553, 1.3);
const pearl = glow(0xffd293, 1.05);

/** Enamel station signs. The plate and the four screw heads stand proud of the wall. */
function sign(b: PieceBuilder, place: THREE.Matrix4, w: number, h: number, title: string, sub?: string) {
  const map = canvasTexture(1024, 256, ctx => {
    ctx.fillStyle = '#ebddbf';
    ctx.fillRect(0, 0, 1024, 256);
    ctx.fillStyle = '#181d20';
    ctx.textAlign = 'center';
    ctx.font = 'bold 146px Arial';
    ctx.fillText(title, 512, sub ? 139 : 178, 910);
    if (sub) {
      ctx.font = 'bold 58px monospace';
      ctx.fillText(sub, 512, 219, 920);
    }
  });
  b.add(rounded(w, h, 0.06, 0.03, 1), bronze, place);
  const face = std(0xffffff, 0.4, 0, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.24 });
  b.add(new THREE.PlaneGeometry(w - 0.046, h - 0.04), face, place.clone().multiply(at(0, 0, 0.032)));
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.01, 6), bronze,
      place.clone().multiply(at(x * (w / 2 - 0.05), y * (h / 2 - 0.05), 0.036, pi / 2)));
  }
}

/** Full-height sealed safety glazing. The south return has a solid jamb behind the call station. */
const railWindow: PieceDef = {
  id: 'wall_rail_window', family: 'structure', footprint: [1, 1],
  generate(p, _rng, m) {
    const b = new PieceBuilder();
    const h = numParam(p, 'height', 3.2);
    const jamb = numParam(p, 'jamb', 0);
    const face = -2 + WALL_T;
    const sill = h > 3.5 ? 0.55 : 0.28;
    const top = h - 0.28;
    const w = 4 - jamb;
    const cx = -jamb / 2;
    if (jamb) b.add(slab(jamb, h, WALL_T), m.cleanWall, at(2 - jamb / 2, h / 2, face - WALL_T / 2));
    b.add(slab(w, sill, WALL_T), petrol, at(cx, sill / 2, face - WALL_T / 2));
    b.add(slab(w, h - top, WALL_T), m.cleanWall, at(cx, (h + top) / 2, face - WALL_T / 2));
    b.add(slab(w, 0.21, 0.025), m.steelBrushed, at(cx, 0.105, face + 0.01));
    const glass = b.dynamic(new THREE.Mesh(new THREE.PlaneGeometry(w, top - sill), m.antiGlareGlass));
    glass.position.set(cx, (sill + top) / 2, face - 0.1);
    glass.renderOrder = 3;
    for (const side of [-1, 1]) {
      const x = cx + side * (w / 2 - 0.048);
      b.add(box(0.096, h, 0.25), petrol, at(x, h / 2, face - 0.095));
      b.add(box(0.018, h, 0.045), bronze, at(x, h / 2, face + 0.025));
      if (h > 3.5) {
        for (const y of [sill, top]) {
          b.add(box(0.36, 0.21, 0.22), petrol, at(x - side * 0.09, y, face - 0.09, 0, 0, side * (y === top ? 0.79 : -0.79)));
        }
      }
      const y = side > 0 ? top : sill;
      b.add(box(w - 0.19, 0.1, 0.24), petrol, at(cx, y, face - 0.105));
      b.add(box(w - 0.2, 0.02, 0.025), m.rubber, at(cx, y - side * 0.055, face - 0.054));
      b.add(cylinderBetween(V(x, 1.01, face), V(x, 1.01, face + 0.17), 0.022, 8), bronze);
    }
    b.add(cylinderBetween(V(-2, 1.01, face + 0.17), V(2 - jamb, 1.01, face + 0.17), 0.04, 14), m.steelBrushed);
    b.solid(-2, 0, -2, 2, h, face, undefined, 'glass');
    b.solid(-2, 0.96, face, 2 - jamb, 1.06, face + 0.21, 'metal');
    return b.build();
  },
};

// Both sets of windows need the same view even during a capture, before the story
// controller starts. Share the buffers, never a parented scene node, between rooms.
const bores = new WeakMap<Materials, THREE.Mesh>();
function railBore(m: Materials) {
  const template = bores.get(m);
  if (template) return template.clone();
  // Bake work light into the distant steelwork, keeping it out of the shadow atlas.
  const parts: THREE.BufferGeometry[] = [];
  const tint = new THREE.Color();
  function put(g: THREE.BufferGeometry, color: number, power = 0) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const rgb = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3);
    tint.setHex(color);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const z = p.getZ(i);
      const pool = 0.5 + 0.5 * Math.cos(z * pi / 4);
      const light = (0.32 + 0.68 * pool ** 3) * (0.85 + n.getY(i) * 0.39 - n.getX(i) * 0.18)
        * THREE.MathUtils.clamp(1 + y * 0.09, 0.12, 1.05);
      rgb.setXYZ(i, tint.r * (power || 0.77 * light), tint.g * (power || 0.95 * light), tint.b * (power || 1.1 * light));
    }
    g.setAttribute('color', rgb);
    parts.push(g);
  }
  function beam(x: number, y: number, z: number, w: number, h: number, d: number, color: number, power = 0, tilt = 0) {
    put(box(w, h, d).rotateZ(tilt).translate(x, y, z), color, power);
  }
  function rod(a: THREE.Vector3, c: THREE.Vector3, radius: number, color: number) {
    put(cylinderBetween(a, c, radius, 6), color);
  }
  const iron = 0x384650;
  const pale = 0x79868a;
  const dark = 0x17232c;
  const yellow = 0xffac45;
  const white = 0xbde5ff;
  const from = -56;
  const to = 96;
  const spring = 4.25;
  // Cut through concrete, with the whole lower volume falling away into darkness.
  beam(12, -10, 20, 20.3, 0.4, 152, dark);
  beam(22.1, (spring - 10) / 2, 20, 0.3, spring + 10.2, 152, iron);
  beam(1.9, -5, 20, 0.2, 10, 152, iron);
  beam(1.9, spring / 2, -38, 0.2, spring + 0.1, 36, dark);
  beam(1.9, spring / 2, 62, 0.2, spring + 0.1, 68, dark);
  // Back of the bridge as seen through the hall's north return. Single-sided so
  // it never fills a pane when viewed from the walkway.
  put(new THREE.PlaneGeometry(40, 3.2).rotateY(pi / 2).translate(2.018, 1.6, 0), dark);
  for (let z = -18; z <= 18; z += 4) {
    put(new THREE.PlaneGeometry(3.67, 2.52).rotateY(pi / 2).translate(2.027, 1.6, z), 0x755739, 0.48);
  }
  for (const z of [from, to]) beam(12, 1, z, 20.2, 24, 0.3, dark);

  // Segmental vault, curved lattice trusses and the suspended contact wire.
  // The landing wraps around the near side of the bore. Its 4 m ceiling
  // must clear the longitudinal rib all the way to the lift face.
  const arch = (r: number, t: number, z: number) =>
    V(12 + r * Math.cos(t), spring + r * Math.sin(t), z);
  const step = pi / 16;
  for (let i = 0; i < 16; i++) {
    const t = (i + 0.5) * step;
    const a = arch(10, t, 20);
    beam(a.x, a.y, a.z, 0.28, 2.04, 152, 0x53606a, 0, t);
    rod(arch(9.8, i * step, from), arch(9.8, i * step, to), 0.06, dark);
  }
  const bend = (z: number) => 0.00095 * Math.max(0, z - 26) ** 2;
  for (let z = from + 4; z < to; z += 8) {
    for (let i = 0; i < 16; i++) {
      for (const r of [8.95, 9.75]) {
        const t = (i + 0.5) * step;
        const a = arch(r, t, z);
        beam(a.x, a.y, z, 0.15, r * step + 0.04, 0.28, iron, 0, t);
      }
      rod(arch(8.95, i * step, z), arch(9.75, (i + 1) * step, z), 0.074, iron);
      rod(arch(9.75, i * step, z), arch(8.95, (i + 1) * step, z), 0.06, dark);
    }
    beam(21.3, -2.7, z, 0.95, 14.1, 0.58, dark);
    beam(8.9 + bend(z), 8, z, 0.11, 7.6, 0.11, dark);
    beam(8.9 + bend(z), 4.23, z, 4.5, 0.12, 0.11, iron);
    for (const x of [7.65, 10.15]) beam(x + bend(z), 4.04, z, 0.18, 0.36, 0.18, dark);
    beam(14, 8.6, z + 4, 0.07, 6.2, 0.07, dark);
    beam(14, 5.58, z + 4, 1.25, 0.24, 0.63, iron);
    beam(14, 5.41, z + 4, 1.05, 0.1, 0.46, white, 4);
  }
  // Parallel rails sweep away from the viewer beyond the landing.
  for (let z = from; z < to; z += 2) {
    const a = bend(z), c = bend(z + 2);
    const pitch = Math.atan2(c - a, 2);
    const span = Math.hypot(2, c - a);
    const track = (x: number, y: number, w: number, h: number, color: number) =>
      put(box(w, h, span + 0.01).rotateY(pitch).translate(x + (a + c) / 2, y, z + 1), color);
    track(8.9, -1.16, 4.35, 0.48, iron);
    for (const dz of [0, 1]) beam(8.9 + bend(z + dz), -0.85, z + dz, 3.85, 0.16, 0.32, 0x53606a);
    for (const x of [7.65, 10.15]) {
      track(x, -0.68, 0.11, 0.19, iron);
      track(x, -0.565, 0.17, 0.055, 0xc2cdd1);
      track(x, 3.87, 0.032, 0.032, dark);
    }
    track(11.4, -0.97, 0.8, 0.14, pale);
    beam(11.78 + a, -0.36, z, 0.046, 1.1, 0.046, yellow);
    for (const y of [-0.47, 0.16]) track(11.78, y, 0.05, 0.048, yellow);
    if (z % 8 === 0) {
      beam(8.9 + a, -5.65, z, 1.65, 8.6, 1.25, iron);
      beam(11.78 + a, 0.25, z, 0.11, 0.1, 0.12, yellow, 2.2);
    }
  }
  // Staggered machine galleries, pane mullions and stair flights on the far side.
  for (let z = from; z < to; z += 8) {
    for (const y of [-6.4, -2.6, 1.2, 5]) {
      beam(19.7, y, z + 4, 3.1, 0.28, 8, pale);
      beam(18.14, y + 1.16, z + 4, 0.05, 0.055, 8, yellow);
      beam(18.14, y + 0.67, z + 4, 0.04, 0.04, 8, yellow);
      for (let k = 0; k < 4; k++) beam(18.14, y + 0.64, z + k * 2, 0.057, 1.07, 0.057, yellow);
      beam(20.08, y + 1.65, z + 4, 0.45, 3.24, 7.8, iron);
      const lit = Math.cos(z * 1.3 + y) > 0.06;
      for (let k = 0; k < 5; k++) {
        beam(19.83, y + 1.68, z + 1.65 + k * 0.78, 0.07, 1.2, 0.69, lit ? 0xffbf74 : dark, lit ? 0.78 : 0);
      }
      beam(19.68, y + 1.67, z + 3.2, 0.09, 0.06, 4.1, iron);
      beam(19.45, y + 2.99, z + 6.62, 0.28, 0.11, 0.73, white, 0.86);
      if (z % 32 === 0 && y < 5) {
        for (let j = 0; j < 19; j++) beam(17.47, y + 0.2 * j, z + 1.2 + 0.3 * j, 1.35, 0.12, 0.32, iron);
        for (const dy of [0, 1.12]) rod(V(16.85, y + dy, z + 1.2), V(16.85, y + dy + 3.8, z + 6.9), 0.046, yellow);
        for (let j = 0; j <= 19; j += 3) beam(16.85, y + 0.2 * j + 0.54, z + 1.2 + 0.3 * j, 0.042, 1.11, 0.042, yellow);
      }
    }
    beam(18.38, -1.5, z, 0.6, 16.2, 0.66, iron);
    rod(V(18.4, 5.6, z), V(20.6, 8, z), 0.2, iron);
  }
  for (const z of [-10, 13, 35]) {
    beam(6.4, 0.4, z, 0.09, 3.5, 0.09, pale);
    beam(6.4, 1.74, z, 0.46, 0.79, 0.33, dark);
    for (const s of [-1, 1]) {
      for (const y of [1.57, 1.9]) {
        put(new THREE.CylinderGeometry(0.155, 0.155, 0.15, 16).rotateX(pi / 2)
          .translate(6.4, y, z + s * 0.22), iron);
        put(new THREE.CylinderGeometry(0.114, 0.114, 0.018, 16).rotateX(pi / 2)
          .translate(6.4, y, z + s * 0.3), y > 1.8 ? 0xff301a : dark, y > 1.8 ? 1.6 : 0);
      }
    }
  }
  const geo = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  // Equal depths can coincide across the open threshold. Shade only the first surface.
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, depthFunc: THREE.LessDepth }));
  mesh.name = 'ud_rail_bore';
  mesh.userData.noShadow = true;
  bores.set(m, mesh);
  return mesh.clone();
}

/** Backlit glass number windows. Each live pane uses its portion of one shared lit strip. */
function counter(b: PieceBuilder, m: Materials, place: THREE.Matrix4, prefix: string, scale = 1) {
  const frame = place.clone().scale(V(scale, scale, scale));
  const local = (x: number, y: number, z: number) => frame.clone().multiply(at(x, y, z));
  b.add(rounded(2.53, 0.405, 0.135, 0.06, 1), m.steelBrushed, frame);
  b.add(rounded(2.45, 0.34, 0.035, 0.03, 1), bronze, local(0, 0, 0.073));
  const strip = canvasTexture(1536, 384, ctx => {
    ctx.fillStyle = '#151716';
    ctx.fillRect(0, 0, 1536, 384);
    ctx.font = 'bold 99px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < 8; i++) {
      const x = i * 192 + 96;
      for (const on of [0, 1]) {
        const y = 96 + on * 192;
        ctx.beginPath();
        ctx.arc(x, y, 84, 0, 2 * pi);
        ctx.fillStyle = on ? '#ffae32' : '#141310';
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = on ? '#ffe6a1' : '#a7895e';
        ctx.stroke();
        ctx.fillStyle = on ? '#251707' : '#d3c9ae';
        ctx.fillText('0' + (9 - i), x, y + 34);
        ctx.beginPath();
        ctx.arc(x, y, 71, pi * 1.08, pi * 1.43);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255,250,220,0.4)';
        ctx.stroke();
      }
    }
  });
  const dark = std(0xffffff, 0.23, 0, { map: strip, emissiveMap: strip, emissive: 0xffffff, emissiveIntensity: 0.42 });
  const lit = new THREE.MeshBasicMaterial({ map: strip });
  const face = new THREE.PlaneGeometry(2.36, 0.295);
  const uv = face.getAttribute('uv');
  for (let j = 0; j < uv.count; j++) uv.setY(j, 0.5 + uv.getY(j) * 0.5);
  b.add(face, dark, local(0, 0, 0.095));
  for (let i = 0; i < 8; i++) {
    const glass = new THREE.CircleGeometry(0.132, 32);
    const u = glass.getAttribute('uv');
    for (let j = 0; j < u.count; j++) u.setXY(j, (i + 0.5 + (u.getX(j) - 0.5) * 0.895) / 8, 0.25 + (u.getY(j) - 0.5) * 0.4475);
    const lamp = b.dynamic(new THREE.Mesh(glass, lit));
    lamp.applyMatrix4(local((i - 3.5) * 0.295, 0, 0.099));
    lamp.name = prefix + (9 - i);
    lamp.visible = i === 0;
    lamp.userData.noShadow = true;
  }
}

/** Caged lamp in a bronze swan-neck bracket. Local +Z projects into the room. */
function sconce(b: PieceBuilder, m: Materials, place: THREE.Matrix4) {
  const local = (x: number, y: number, z: number, rx = 0) => place.clone().multiply(at(x, y, z, rx));
  b.add(new THREE.CylinderGeometry(0.108, 0.108, 0.08, 12), bronze, local(0, 0.22, 0.034, pi / 2));
  b.add(new THREE.CylinderGeometry(0.032, 0.032, 0.22, 10), bronze, local(0, 0.22, 0.15, pi / 2));
  b.add(new THREE.CylinderGeometry(0.067, 0.134, 0.12, 16), bronze, local(0, 0.17, 0.24));
  b.add(new THREE.CylinderGeometry(0.081, 0.078, 0.252, 16), pearl, local(0, -0.015, 0.24));
  for (const y of [0.1, -0.06, -0.15]) b.add(new THREE.TorusGeometry(0.107, 0.008, 5, 14), m.steelDark, local(0, y, 0.24, pi / 2));
  for (let i = 0; i < 8; i++) {
    const t = i * pi / 4;
    b.add(new THREE.CylinderGeometry(0.008, 0.008, 0.27, 5), m.steelDark, local(0.104 * Math.cos(t), -0.02, 0.24 + 0.104 * Math.sin(t)));
  }
  b.add(new THREE.CylinderGeometry(0.109, 0.055, 0.046, 12), bronze, local(0, -0.175, 0.24));
}

function railTunnel(m: Materials) {
  const b = new PieceBuilder();
  b.dynamic(railBore(m));
  // The first west bay belongs to the door from Operations.
  for (let z = -14; z <= 18; z += 4) {
    b.add(slab(0.075, 0.72, 3.99), petrol, at(-1.633, 0.59, z));
    b.add(box(0.08, 0.037, 3.99), bronze, at(-1.624, 0.94, z));
    b.add(slab(0.06, 0.24, 3.99), m.steelBrushed, at(-1.64, 0.12, z));
  }
  b.add(slab(0.092, 0.006, 39.24), ochre, at(-0.87, 0.006, 0));
  for (const x of [-1.41, 1.39]) {
    b.add(box(0.052, 0.007, 39.24), m.steelDark, at(x, 0.006, 0));
    for (let z = -19; z < 20; z += 2) b.add(box(0.04, 0.01, 0.114), amber, at(x, 0.012, z));
  }
  for (let z = -16; z <= 16; z += 4) {
    b.add(slab(3.26, 0.14, 0.16), ivory, at(0, 3.07, z));
    for (const s of [-1, 1]) {
      b.add(slab(0.15, 3.05, 0.165), s > 0 ? petrol : ivory, at(1.615 * s, 1.525, z));
      // Rounded shoulders formed from short tangent sections.
      for (let j = 0; j < 5; j++) {
        const t = (j + 0.5) * pi / 10;
        b.add(box(0.17, 0.202, 0.17), ivory, at(s * (1.047 + 0.563 * Math.cos(t)), 2.5 + 0.563 * Math.sin(t), z, 0, 0, s * t));
      }
      for (let y = 0.19; y < 2.66; y += 0.29) {
        b.add(new THREE.CylinderGeometry(0.021, 0.021, 0.023, 6), bronze, at(1.61 * s, y, z - 0.087, pi / 2));
      }
    }
    b.add(box(0.57, 0.041, 0.072), m.steelDark, at(-0.99, 2.735, z));
  }
  for (let i = 0; i < 4; i++) {
    const x = -1.21 + i * 0.135;
    b.add(cylinderBetween(V(x, 2.84, -19.65), V(x, 2.84, 19.62), 0.053, 10), i % 2 ? m.steelBrushed : m.steelDark);
  }
  for (const z of [-18, -13, -5, 3, 11, 17]) {
    if (z > -18) sconce(b, m, at(-1.693, 2.12, z, 0, pi / 2));
    const x = z === -18 ? 0 : -1.18;
    b.add(rounded(0.29, 0.085, 1.16, 0.026, 1), m.steelDark, at(0, 2.948, z));
    b.add(box(0.223, 0.043, 1.02), pearl, at(0, 2.883, z));
    b.light([x, z === -18 ? 2.82 : 2.1, z], 'wall', 0, undefined,
      { embedded: true, aim: [-x * 0.38, -1, 0], cone: 72, fill: { ahead: 0.16, share: 0.48 } });
  }
  for (const [z, meters] of [[-13.4, '2 180'], [13, '12']] as const) {
    sign(b, at(-1.636, 1.56, z, 0, pi / 2), 1.58, 0.335, 'LIFT 01   /   ' + meters + ' m');
  }
  for (const [z, prefix] of [[-1, 'ud_return_'], [15, 'ud_far_']] as const) {
    for (const x of [-0.56, 0.56]) b.add(box(0.036, 0.41, 0.05), m.steelDark, at(x, 2.87, z));
    counter(b, m, at(0, 2.49, z, 0, pi), prefix, 0.66);
    sign(b, at(0, 2.75, z - 0.029, 0, pi), 1.17, 0.24, 'LIFT 01');
  }
  return b.build();
}

/** Cast figures with an open counter, a bevel and four exposed studs above the bench. */
function deckNumber(b: PieceBuilder, m: Materials) {
  const zero = new THREE.Shape();
  zero.absellipse(0, 0, 0.192, 0.363, 0, 2 * pi, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, 0.104, 0.289, 0, 2 * pi, true, 0);
  zero.holes.push(hole);
  const two = new THREE.Shape();
  two.moveTo(-0.195, 0.162);
  two.bezierCurveTo(-0.19, 0.455, 0.187, 0.426, 0.187, 0.178);
  two.bezierCurveTo(0.187, 0.02, 0.011, -0.093, -0.095, -0.275);
  two.lineTo(0.195, -0.275);
  two.lineTo(0.195, -0.355);
  two.lineTo(-0.2, -0.355);
  two.lineTo(-0.2, -0.285);
  two.bezierCurveTo(-0.09, -0.081, 0.1, 0.043, 0.1, 0.18);
  two.bezierCurveTo(0.1, 0.334, -0.113, 0.323, -0.113, 0.162);
  two.closePath();
  for (const [x, shape] of [[-2.12, zero], [-2.6, two]] as const) {
    b.add(new THREE.ExtrudeGeometry(shape, { depth: 0.041, bevelSegments: 2, bevelSize: 0.006, bevelThickness: 0.007 }),
      bronze, at(x, 2.02, 0.076, 0, pi));
    for (const y of [1.7, 2.335]) b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.015, 6), m.steelDark, at(x, y, 0.025, pi / 2));
  }
}

function stationBench(b: PieceBuilder, m: Materials, place: THREE.Matrix4, width: number) {
  const local = (x: number, y: number, z: number, tilt = 0) => place.clone().multiply(at(x, y, z, tilt));
  const wood = m.woodPanel.clone();
  wood.color.setHex(0xffcc92);
  wood.emissive.setHex(0x351806);
  wood.roughness = 0.5;
  for (let i = 0; i < 5; i++) {
    b.add(rounded(width, 0.042, 0.079, 0.009, 1), wood, local(0, 0.449, -0.083 - i * 0.086));
    b.add(rounded(width, 0.074, 0.042, 0.009, 1), wood, local(0, 0.551 + i * 0.087, -0.043 + i * 0.009));
  }
  for (const s of [-1, 1]) {
    const x = s * (width / 2 - 0.2);
    b.add(box(0.07, 0.81, 0.05), m.steelDark, local(x, 0.51, 0.033));
    b.add(box(0.06, 0.055, 0.5), m.steelDark, local(x, 0.4, -0.207));
    b.add(box(0.044, 0.048, 0.45), m.steelBrushed, local(x, 0.256, -0.15, 0.62));
    for (let i = 0; i < 5; i++) b.add(new THREE.CylinderGeometry(0.011, 0.011, 0.009, 6),
      bronze, local(x, 0.551 + i * 0.087, -0.064 + i * 0.009, pi / 2));
    const end = s * (width / 2 - 0.045);
    b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 10), bronze, local(end, 0.552, -0.39));
    b.add(rounded(0.058, 0.048, 0.44, 0.02, 1), bronze, local(end, 0.694, -0.204));
  }
  solidUnder(b, place, -width / 2, 0, -0.47, width / 2, 0.47, 0.08, 'metal');
  solidUnder(b, place, -width / 2, 0.47, -0.07, width / 2, 0.94, 0.08, 'metal');
}

function waitingBay(b: PieceBuilder, m: Materials) {
  stationBench(b, m, at(-2.4, 0, 0), 1.58);
  stationBench(b, m, at(-3.12, 0, -2.07, 0, -pi / 2), 2.32);
  // The flask rests between the front and rear battens.
  b.add(new THREE.CylinderGeometry(0.061, 0.061, 0.265, 20), m.steelBrushed, at(-2.75, 0.603, -0.23));
  b.add(new THREE.CylinderGeometry(0.053, 0.061, 0.025, 20), m.rubber, at(-2.75, 0.744, -0.23));
  b.add(new THREE.CylinderGeometry(0.05, 0.056, 0.067, 20), bronze, at(-2.75, 0.789, -0.23));
  deckNumber(b, m);
  // The return wall carries a glazed line diagram and analogue station clock.
  const map = canvasTexture(1024, 512, ctx => {
    ctx.fillStyle = '#102f32';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.fillStyle = '#eadebf';
    ctx.font = 'bold 42px Arial';
    ctx.fillText('NORTH  LINE', 54, 85);
    ctx.font = '26px monospace';
    ctx.fillText('DECK  02', 814, 85);
    ctx.strokeStyle = '#9fb9ad';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 976, 464);
    ctx.fillRect(54, 115, 916, 2);
    ctx.fillRect(145, 283, 710, 7);
    for (const [x, label] of [[145, 'OPERATIONS'], [855, 'LIFT 01']] as const) {
      ctx.beginPath();
      ctx.arc(x, 286, 23, 0, 2 * pi);
      ctx.fillStyle = x === 145 ? '#eadebf' : '#ffb14e';
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.font = 'bold 27px Arial';
      ctx.fillText(label, x, 364);
    }
    ctx.font = '24px monospace';
    ctx.fillText('2 180 m', 501, 253);
    for (let x = 207; x <= 812; x += 29) ctx.fillRect(x, 300, 12, 3);
    ctx.fillText('YOU ARE HERE', 855, 218);
  });
  b.add(rounded(0.12, 0.93, 1.8, 0.03, 1), bronze, at(-3.2, 1.78, -1.93));
  const panel = std(0xffffff, 0.34, 0, { map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.38 });
  b.add(new THREE.PlaneGeometry(1.74, 0.87), panel, at(-3.134, 1.78, -1.93, 0, pi / 2));
  b.add(rounded(0.2, 0.072, 1.86, 0.017, 1), m.steelDark, at(-3.139, 2.28, -1.93));
  b.add(box(0.083, 0.016, 1.68), pearl, at(-3.093, 2.239, -1.93));
  const clock = canvasTexture(256, 256, ctx => {
    ctx.fillStyle = '#e7d9ba';
    ctx.fillRect(0, 0, 256, 256);
    ctx.translate(128, 128);
    ctx.fillStyle = '#1f2623';
    for (let i = 0; i < 60; i++) {
      ctx.fillRect(-2, -116, i % 5 ? 3 : 7, i % 5 ? 8 : 21);
      ctx.rotate(pi / 30);
    }
    ctx.rotate(-0.68);
    ctx.fillRect(-6, -69, 12, 82);
    ctx.rotate(2.11);
    ctx.fillRect(-4, -96, 8, 109);
    ctx.fillStyle = '#aa4927';
    ctx.fillRect(-7, -7, 14, 14);
  });
  b.add(new THREE.CylinderGeometry(0.297, 0.297, 0.17, 36), bronze, at(-3.19, 1.84, -3.35, 0, 0, -pi / 2));
  b.add(new THREE.CircleGeometry(0.263, 36), std(0xffffff, 0.38, 0, {
    map: clock, emissive: 0xffffff, emissiveMap: clock, emissiveIntensity: 0.29,
  }), at(-3.098, 1.84, -3.35, 0, pi / 2));
  for (const z of [-0.63, -3.83, -6.65]) {
    b.add(box(0.14, 3.88, 0.143), ivory, at(-3.178, 1.94, z));
    for (let y = 0.22; y < 3.85; y += 0.31) {
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.021, 6), bronze, at(-3.105, y, z, 0, 0, pi / 2));
    }
  }
  sconce(b, m, at(-3.107, 2.03, -3.83, 0, pi / 2));
  b.light([-2.71, 1.99, -3.83], 'wall', 0, undefined,
    { embedded: true, aim: [0.12, -1, 0.87], cone: 67, fill: { ahead: 0.15, share: 0.48 } });
}

function liftFace(m: Materials) {
  const b = new PieceBuilder();
  // Same world origin as the bridge's view, relative to the lift face.
  b.dynamic(railBore(m)).position.set(-1.6, 0, -27.55);
  // The hall extends from x=-3.6 to +4.4, z=-7.55 to +0.45 in this frame.
  b.add(slab(5.3, 3.95, 0.065), m.cleanWall, at(-0.65, 1.975, 0.11));
  b.add(slab(5.3, 0.82, 0.036), petrol, at(-0.65, 0.635, 0.055));
  b.add(slab(5.3, 0.23, 0.038), m.steelBrushed, at(-0.65, 0.115, 0.052));
  b.add(slab(0.08, 0.81, 7.12), petrol, at(-3.236, 0.627, -3.55));
  b.add(slab(0.08, 0.225, 7.12), m.steelBrushed, at(-3.231, 0.112, -3.55));
  b.add(slab(0.095, 0.006, 7.03), ochre, at(0, 0.006, -3.785));
  b.add(slab(2.31, 0.018, 0.23), m.diamond, at(0, 0.01, -0.33));
  for (const x of [-3.18, -1.48, 1.77]) {
    b.add(slab(0.16, 3.98, 0.155), ivory, at(x, 1.99, -0.015));
    for (let y = 0.16; y < 3.95; y += 0.26) {
      b.add(new THREE.CylinderGeometry(0.021, 0.021, 0.02, 6), bronze, at(x, y, -0.098, pi / 2));
    }
  }
  for (const x of [-1.48, 1.77]) {
    sconce(b, m, at(x, 2.22, -0.098, 0, pi));
    b.add(cylinderBetween(V(x, 2.5, -0.142), V(x, 3.8, -0.142), 0.022), bronze);
  }
  for (let i = 0; i < 3; i++) {
    b.add(cylinderBetween(V(-3.27, 3.65 + i * 0.078, -0.154), V(1.88, 3.65 + i * 0.078, -0.154), 0.029), m.steelDark);
    b.add(cylinderBetween(V(-3 + i * 0.097, 3.575, -7.3), V(-3 + i * 0.097, 3.575, -0.155), 0.043), m.steelBrushed);
  }
  b.add(slab(2.69, 2.97, 0.14), m.steelDark, at(0, 1.485, -0.025));
  b.add(slab(2.13, 2.5, 0.05), m.black, at(0, 1.25, -0.106));
  for (const s of [-1, 1]) {
    b.add(slab(1.008, 2.434, 0.052), m.steelBrushed, at(0.514 * s, 1.248, -0.142));
    b.add(box(1.008, 0.133, 0.009), petrol, at(0.514 * s, 1.38, -0.174));
    b.add(box(0.013, 2.42, 0.018), m.rubber, at(0.012 * s, 1.25, -0.169));
    b.add(rounded(0.196, 2.535, 0.263, 0.021, 1), m.steelDark, at(1.147 * s, 1.268, -0.105));
    b.add(slab(0.04, 2.46, 0.05), bronze, at(1.036 * s, 1.23, -0.186));
    for (let y = 0.13; y < 2.46; y += 0.37) {
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.019, 6), m.steelBrushed, at(1.147 * s, y, -0.24, pi / 2));
    }
  }
  b.solid(-1.34, 0, -0.25, 1.56, 2.97, 0.12, 'metal');
  b.add(box(2.09, 0.062, 0.14), m.steelDark, at(0, 2.494, -0.189));
  b.add(box(2.02, 0.014, 0.085), pearl, at(0, 2.46, -0.175));
  b.light([0, 2.46, -0.362], 'wall', 0, undefined,
    { embedded: true, aim: [0, -1, -0.49], cone: 69, fill: { ahead: 0.15, share: 0.47 } });
  counter(b, m, at(0, 2.737, -0.167, 0, pi), 'ud_deck_');
  sign(b, at(0, 3.304, -0.016, 0, pi), 2.17, 0.571, 'LIFT 01', 'DECK 02  /  NORTH');

  // Slotted intercom and call plate on Jay's left.
  b.add(rounded(0.32, 0.82, 0.296, 0.023, 1), m.steelDark, at(1.4, 1.46, -0.089));
  b.add(rounded(0.267, 0.72, 0.047, 0.015, 1), m.steelBrushed, at(1.4, 1.46, -0.255));
  for (let i = 0; i < 6; i++) b.add(box(0.174, 0.016, 0.009), m.black, at(1.4, 1.535 + i * 0.033, -0.281));
  b.add(new THREE.CylinderGeometry(0.101, 0.101, 0.049, 16), bronze, at(1.4, 1.32, -0.302, pi / 2));
  const ring = b.dynamic(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 6, 32), amber));
  ring.name = 'ud_lift_call';
  ring.position.set(1.4, 1.32, -0.324);
  for (const s of [-1, 1]) b.add(box(0.062, 0.012, 0.012), m.black, at(1.4 + 0.022 * s, 1.32, -0.331, 0, 0, s * 0.69));
  const seam = b.dynamic(new THREE.Mesh(box(0.009, 2.41, 0.017), pearl));
  seam.name = 'ud_lift_seam';
  seam.position.set(0, 1.25, -0.177);
  seam.visible = false;

  waitingBay(b, m);
  for (const [x, z] of [[-1.4, -2.16], [2.58, -2.16], [0.5, -5.54]] as const) {
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.26, 10), bronze, at(x, 3.866, z));
    b.add(new THREE.CylinderGeometry(0.22, 0.35, 0.14, 24), bronze, at(x, 3.701, z));
    b.add(new THREE.SphereGeometry(0.302, 24, 8).scale(1, 0.44, 1), pearl, at(x, 3.602, z));
    b.add(new THREE.TorusGeometry(0.3, 0.018, 5, 24), m.steelDark, at(x, 3.582, z, pi / 2));
    b.light([x, 3.43, z], 'pendant', 0, undefined,
      { embedded: true, aim: [0, -1, 0.37], cone: 71, fill: { ahead: 0.24, share: 0.6 } });
  }
  return b.build();
}

export const UPPER_ENDING_PIECES: readonly PieceDef[] = [
  railWindow,
  { id: 'ud_rail_tunnel', family: 'prop', footprint: [0, 0], generate: (_p, _rng, m) => railTunnel(m) },
  { id: 'ud_lift_face', family: 'prop', footprint: [0, 0], generate: (_p, _rng, m) => liftFace(m) },
];
