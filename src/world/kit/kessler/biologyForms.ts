import * as THREE from 'three';

/** Shapes and mesh baking for the Kessler biology set pieces. */

export type V3 = THREE.Vector3;
export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const hue = (hex: number) => new THREE.Color(hex);
export const blend = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ivory, violet and blue taken from the Shepherd studies. */
export const IVORY = hue(0xded7c4);
export const PEARL = hue(0xaeb0bd);
export const VIOLET = hue(0x805797);
export const PLUM = hue(0x3d2852);
export const VEIN = hue(0x4f94d8);
export const FILAMENT = hue(0xb8daf2);

/** Deterministic value noise, 0 to 1. */
export function noise(x: number, y: number) {
  const hash = (i: number, j: number) => {
    const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const i = Math.floor(x);
  const j = Math.floor(y);
  const a = smoothstep(0, 1, x - i);
  const b = smoothstep(0, 1, y - j);
  const low = hash(i, j) * (1 - a) + hash(i + 1, j) * a;
  const high = hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a;
  return low * (1 - b) + high * b;
}

/** Writes a vertex colour, either flat or sampled from each vertex position. */
export function colored(g: THREE.BufferGeometry, color: THREE.Color | ((x: number, y: number, z: number) => THREE.Color)) {
  const position = g.getAttribute('position');
  const data = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const c = typeof color === 'function' ? color(position.getX(i), position.getY(i), position.getZ(i)) : color;
    data.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return g;
}

export type Shade = (p: V3, n: V3, c: THREE.Color) => void;

function shadeGeometry(g: THREE.BufferGeometry, shade: Shade) {
  const position = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const color = g.getAttribute('color');
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    p.set(position.getX(i), position.getY(i), position.getZ(i));
    n.set(normal.getX(i), normal.getY(i), normal.getZ(i));
    c.setRGB(color.getX(i), color.getY(i), color.getZ(i));
    shade(p, n, c);
    color.setXYZ(i, c.r, c.g, c.b);
  }
}

function merge(parts: THREE.BufferGeometry[]) {
  let vertices = 0;
  let indices = 0;
  for (const g of parts) {
    const count = g.getAttribute('position').count;
    vertices += count;
    indices += g.index ? g.index.count : count;
  }
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const uv = new Float32Array(vertices * 2);
  const color = new Float32Array(vertices * 3);
  const index = new Uint32Array(indices);
  let base = 0;
  let at = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const c = g.getAttribute('color');
    const t = g.hasAttribute('uv') ? g.getAttribute('uv') : null;
    for (let i = 0; i < p.count; i++) {
      position.set([p.getX(i), p.getY(i), p.getZ(i)], (base + i) * 3);
      normal.set([n.getX(i), n.getY(i), n.getZ(i)], (base + i) * 3);
      color.set([c.getX(i), c.getY(i), c.getZ(i)], (base + i) * 3);
      if (t) uv.set([t.getX(i), t.getY(i)], (base + i) * 2);
    }
    const count = g.index ? g.index.count : p.count;
    for (let i = 0; i < count; i++) index[at++] = base + (g.index ? g.index.getX(i) : i);
    base += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

/**
 * Merges a group's own meshes into one mesh per material. Child groups stay separate.
 * Every mesh must own its geometry. Meshes marked `userData.glow` take `glowShade`.
 * `origin` is subtracted so the group can be positioned there and scaled about it.
 */
export function consolidate(group: THREE.Group, shade?: Shade, glowShade?: Shade, origin?: V3) {
  const buckets = new Map<THREE.Material, { parts: THREE.BufferGeometry[]; order: number }>();
  for (const child of [...group.children]) {
    if (!(child instanceof THREE.Mesh)) continue;
    const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    mesh.updateMatrix();
    const g = mesh.geometry;
    g.applyMatrix4(mesh.matrix);
    if (!g.hasAttribute('color')) colored(g, new THREE.Color(1, 1, 1));
    const apply = mesh.userData['glow'] ? glowShade : shade;
    if (apply) shadeGeometry(g, apply);
    if (origin) g.translate(-origin.x, -origin.y, -origin.z);
    let bucket = buckets.get(mesh.material);
    if (!bucket) {
      bucket = { parts: [], order: mesh.renderOrder };
      buckets.set(mesh.material, bucket);
    }
    bucket.parts.push(g);
    group.remove(mesh);
  }
  for (const [material, bucket] of buckets) {
    const mesh = new THREE.Mesh(merge(bucket.parts), material);
    mesh.renderOrder = bucket.order;
    group.add(mesh);
  }
  if (origin) group.position.copy(origin);
  return group;
}

export const smooth = (points: V3[], segments: number) => new THREE.CatmullRomCurve3(points).getPoints(segments);

/** A capped tube with a varying radius. `flatten` squashes the second cross-section axis. */
export function tube(
  points: V3[],
  radius: number | ((t: number) => number),
  sides = 6,
  color?: (t: number) => THREE.Color,
  flatten = 1,
) {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const white = new THREE.Color(1, 1, 1);
  const side = new THREE.Vector3(1, 0, 0);
  const last = points.length - 1;
  const frames: { c: V3; t: V3; n: V3; b: V3; r: number; k: number }[] = [];
  let travelled = 0;
  for (let i = 0; i <= last; i++) {
    const c = points[i]!;
    const t = points[Math.min(last, i + 1)]!.clone().sub(points[Math.max(0, i - 1)]!).normalize();
    const n = side.clone().addScaledVector(t, -side.dot(t));
    if (n.lengthSq() < 0.04) n.set(0, 1, 0).addScaledVector(t, -t.y);
    n.normalize();
    side.copy(n);
    if (i > 0) travelled += c.distanceTo(points[i - 1]!);
    const k = i / last;
    frames.push({ c, t, n, b: t.clone().cross(n), r: typeof radius === 'number' ? radius : radius(k), k });
  }
  function vertex(p: V3, n: V3, u: number, w: number, c: THREE.Color) {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    uv.push(u, w);
    colors.push(c.r, c.g, c.b);
    return position.length / 3 - 1;
  }
  const around = (f: (typeof frames)[number], j: number) => {
    const a = (j / sides) * Math.PI * 2;
    const p = f.c.clone().addScaledVector(f.n, Math.cos(a) * f.r).addScaledVector(f.b, Math.sin(a) * f.r * flatten);
    const n = f.n.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.b, Math.sin(a) / flatten).normalize();
    return { p, n };
  };
  let length = 0;
  frames.forEach((f, i) => {
    if (i > 0) length += f.c.distanceTo(frames[i - 1]!.c);
    const c = color ? color(f.k) : white;
    for (let j = 0; j <= sides; j++) {
      const { p, n } = around(f, j);
      vertex(p, n, j / sides, length, c);
    }
  });
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const c = a + sides + 1;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  for (const end of [0, last]) {
    const f = frames[end]!;
    const n = f.t.clone().multiplyScalar(end === 0 ? -1 : 1);
    const c = color ? color(f.k) : white;
    const centre = vertex(f.c, n, 0.5, travelled, c);
    for (let j = 0; j < sides; j++) {
      const a = vertex(around(f, j).p, n, 0, 0, c);
      const b = vertex(around(f, j + 1).p, n, 1, 0, c);
      if (end === 0) index.push(centre, b, a);
      else index.push(centre, a, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  return g;
}

/** A parametric sheet over u,v in 0 to 1. */
export function surface(
  nu: number,
  nv: number,
  point: (u: number, w: number) => V3,
  color: (u: number, w: number) => THREE.Color,
) {
  const position: number[] = [];
  const uv: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const p = point(i / nu, j / nv);
      const c = color(i / nu, j / nv);
      position.push(p.x, p.y, p.z);
      uv.push(i / nu, j / nv);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A faceted unit boulder with strata. Scale it at the mesh. */
export function rock(seed: number, base: THREE.Color, band: THREE.Color) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const position = g.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const k = 0.68 + 0.4 * noise(x * 2.1 + seed, y * 2.1 - z * 1.7) + 0.22 * noise(z * 4 + seed * 3, x * 4 + y * 3);
    position.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return colored(g, (x, y, z) => blend(base, band, Math.sin(y * 11 + noise(x * 3 + seed, z * 3) * 5) * 0.8));
}

/** A folded lobe of growth, ivory on the crests and violet in the creases. Unit sized. */
export function mound(seed: number, crest: THREE.Color = IVORY, crease: THREE.Color = VIOLET) {
  const g = new THREE.SphereGeometry(1, 30, 20);
  const position = g.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const n = noise(x * 2.2 + z * 1.3 + seed, y * 2.2 - z * 1.1 + seed * 0.7);
    const fold = Math.sin(n * 19);
    const k = 0.94 + 0.09 * fold + 0.16 * (noise(y * 3 + seed, x * 3 + z * 2) - 0.5);
    position.setXYZ(i, x * k, y * k, z * k);
    const c = blend(crease, crest, smoothstep(-0.95, 0.15, fold));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function triangles(points: V3[], color: THREE.Color) {
  const g = new THREE.BufferGeometry().setFromPoints(points);
  g.computeVertexNormals();
  return colored(g, color);
}

/** A feathered sensory filament: a fine spine with paired barbs. */
export function plume(points: V3[], radius: number, barb: number, color: THREE.Color = FILAMENT) {
  const line = smooth(points, 18);
  const barbs: V3[] = [];
  for (let i = 1; i < line.length - 1; i++) {
    const here = line[i]!;
    const along = line[i + 1]!.clone().sub(line[i - 1]!).normalize();
    const across = along.clone().cross(v(0, 0, 1));
    if (across.lengthSq() < 0.04) across.set(1, 0, 0);
    across.normalize();
    const reach = barb * Math.sin((i / line.length) * Math.PI);
    for (const sign of [-1, 1]) {
      const tip = here.clone().addScaledVector(across, sign * reach).addScaledVector(along, reach * 0.8);
      tip.z += reach * 0.25 * sign;
      barbs.push(
        here.clone().addScaledVector(along, -radius * 1.4),
        tip,
        here.clone().addScaledVector(along, radius * 1.4),
      );
    }
  }
  const spine = colored(tube(line, (t) => radius * (1 - 0.7 * t), 4), color);
  return [spine, triangles(barbs, color)];
}

/**
 * One of the overlapping hood plates from the Shepherd studies: translucent ivory,
 * a violet margin and a blue branching structure showing through.
 */
export function hoodPlate(base: V3, tip: V3, width: number, bulge: number, face: V3, seed: number) {
  const along = tip.clone().sub(base);
  const dir = along.clone().normalize();
  const out = face.clone().addScaledVector(dir, -face.dot(dir)).normalize();
  const across = dir.clone().cross(out).normalize();
  const point = (u: number, s: number, lift = 0) => {
    const half = width * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(0.985, u * 0.93 + 0.045)), 0.65);
    const swell = bulge * (1 - s * s * 0.85) * Math.sin(Math.PI * (u * 0.86 + 0.07));
    return base
      .clone()
      .addScaledVector(along, u)
      .addScaledVector(across, s * half)
      .addScaledVector(out, swell + lift);
  };
  const edge = (j: number) => Math.sin((j - 0.5) * Math.PI);
  const sheet = surface(
    18,
    14,
    (u, w) => point(u, edge(w)),
    (u, w) => {
      const s = Math.abs(edge(w));
      const mottled = blend(IVORY, PEARL, noise(u * 7 + seed, w * 7) * 0.9 + (1 - u) * 0.25);
      return blend(mottled, VIOLET, Math.max(smoothstep(0.72, 0.96, s), smoothstep(0.84, 0.98, u)));
    },
  );
  const thick = width * 0.009;
  const margins = [-1, 1].map((s) =>
    colored(tube(Array.from({ length: 17 }, (_, i) => point(i / 16, s)), thick * 1.3, 5), VIOLET),
  );
  const lift = width * 0.012;
  const vein = (from: [number, number], to: [number, number], r: number) => {
    const line: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const wobble = (noise(t * 6 + seed, from[0] * 9 + to[1] * 5) - 0.5) * 0.11 * Math.sin(t * Math.PI);
      line.push(point(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + wobble, lift));
    }
    return colored(tube(line, (t) => r * (1 - 0.65 * t), 4), VEIN);
  };
  const veins = [vein([0.08, 0], [0.72, 0.04], thick)];
  for (const [u, s] of [[0.2, 1], [0.3, -1], [0.43, 1], [0.54, -1]] as const) {
    veins.push(vein([u, 0.02], [u + 0.2, s * 0.62], thick * 0.6));
    veins.push(vein([u + 0.1, s * 0.3], [u + 0.14, s * 0.68], thick * 0.35));
  }
  return { sheet, margins, veins };
}

export function painted(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** A plane showing one cell of an evenly divided label texture, row 0 at the top. */
export function atlasPlane(w: number, h: number, col: number, row: number, cols: number, rows: number) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (col + uv.getX(i)) / cols, 1 - (row + 1 - uv.getY(i)) / rows);
  }
  return g;
}
