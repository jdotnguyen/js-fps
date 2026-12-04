/**
 * Bakes the blueprint drawings the research wing's specimen screens show (spec research-wing "Specimen screens"):
 * each creature's model, headless, in its bind pose at game scale, drawn side-on and head-on as an outline and a few
 * depth contours, the way a survey plate draws a body. Writes `src/data/creatures/<id>/blueprint.json`.
 *
 *   node --experimental-strip-types --no-warnings scripts/bake-creature-blueprints.ts
 *
 * Run it again only when a creature's model changes. Lines are polylines in 0..1000 across the view's box, which is
 * `size` metres wide and tall (the figure keeps its proportions), y up.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { loadWithoutTextures } from '../src/actors/castModelTestKit.ts';

interface Creature {
  id: string;
  /** Model file, under `public/`. */
  model: string;
  /** Height in metres at game scale. */
  height: number;
  /** The way the model faces (its +Z by default). */
  forward: [number, number, number];
}

const ROOT = new URL('../', import.meta.url);
const GRID = 260;
const CONTOURS = 5;

function creature(id: string): Creature {
  const def = JSON.parse(readFileSync(new URL(`src/data/creatures/${id}/creature.json`, ROOT), 'utf8')) as Partial<Creature> & { model: string; height: number };
  return { id, model: def.model, height: def.height, forward: def.forward ?? [0, 0, 1] };
}

/** World triangles of every mesh in the scene, scaled so the figure stands `height` metres tall on y = 0. */
async function triangles(c: Creature): Promise<Float32Array> {
  const scene = await loadWithoutTextures(new URL(`public/${c.model}`, ROOT));
  scene.updateMatrixWorld(true);
  // Nothing has rendered, so pose the skins once by hand.
  scene.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) o.skeleton.update();
  });
  const tris: number[] = [];
  const v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const pos = g.attributes['position']!;
    const index = g.index;
    const n = index ? index.count : pos.count;
    for (let i = 0; i < n; i++) {
      const k = index ? index.getX(i) : i;
      if (o instanceof THREE.SkinnedMesh) o.getVertexPosition(k, v);
      else v.fromBufferAttribute(pos, k);
      v.applyMatrix4(o.matrixWorld);
      tris.push(v.x, v.y, v.z);
    }
  });
  const out = Float32Array.from(tris);
  // Face +Z, stand on y = 0 at the given height, centred on x and z.
  const yaw = Math.atan2(c.forward[0], c.forward[2]);
  const box = new THREE.Box3();
  for (let i = 0; i < out.length; i += 3) {
    v.set(out[i]!, out[i + 1]!, out[i + 2]!).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
    out[i] = v.x;
    out[i + 1] = v.y;
    out[i + 2] = v.z;
    box.expandByPoint(v);
  }
  const s = c.height / (box.max.y - box.min.y);
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  for (let i = 0; i < out.length; i += 3) {
    out[i] = (out[i]! - cx) * s;
    out[i + 1] = (out[i + 1]! - box.min.y) * s;
    out[i + 2] = (out[i + 2]! - cz) * s;
  }
  return out;
}

/** A depth raster of the figure seen along one axis: `u` across, `v` up, nearest depth (NaN where empty). */
function raster(tris: Float32Array, u: number, d: number, size: number, half: number): Float32Array {
  const depth = new Float32Array(GRID * GRID).fill(Number.NaN);
  const px = (val: number): number => ((val + half) / size) * (GRID - 1);
  const py = (val: number): number => (val / size) * (GRID - 1);
  for (let i = 0; i < tris.length; i += 9) {
    const ax = px(tris[i + u]!), ay = py(tris[i + 1]!), ad = tris[i + d]!;
    const bx = px(tris[i + 3 + u]!), by = py(tris[i + 4]!), bd = tris[i + 3 + d]!;
    const cx = px(tris[i + 6 + u]!), cy = py(tris[i + 7]!), cd = tris[i + 6 + d]!;
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(GRID - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(GRID - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const w0 = ((bx - x) * (cy - y) - (cx - x) * (by - y)) / area;
        const w1 = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < -0.02 || w1 < -0.02 || w2 < -0.02) continue;
        const z = w0 * ad + w1 * bd + w2 * cd;
        const k = y * GRID + x;
        const was = depth[k]!;
        if (Number.isNaN(was) || z > was) depth[k] = z;
      }
    }
  }
  return depth;
}

/** Marching squares on `field` at `level` (cells where `field` is NaN count as below it): chained polylines in grid units. */
function isolines(field: Float32Array, level: number): number[][] {
  const at = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return -Infinity;
    const f = field[y * GRID + x]!;
    return Number.isNaN(f) ? -Infinity : f;
  };
  const key = (x: number, y: number): string => `${x.toFixed(3)},${y.toFixed(3)}`;
  const edges: Array<[number, number, number, number]> = [];
  const lerp = (a: number, b: number): number => (a === -Infinity ? 0.5 : b === -Infinity ? 0.5 : Math.min(1, Math.max(0, (level - a) / (b - a))));
  for (let y = -1; y < GRID; y++) {
    for (let x = -1; x < GRID; x++) {
      const a = at(x, y), b = at(x + 1, y), c = at(x + 1, y + 1), d = at(x, y + 1);
      const idx = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      const top: [number, number] = [x + lerp(a, b), y];
      const right: [number, number] = [x + 1, y + lerp(b, c)];
      const bottom: [number, number] = [x + lerp(d, c), y + 1];
      const left: [number, number] = [x, y + lerp(a, d)];
      const seg = (p: [number, number], q: [number, number]): void => void edges.push([p[0], p[1], q[0], q[1]]);
      switch (idx) {
        case 1: case 14: seg(left, top); break;
        case 2: case 13: seg(top, right); break;
        case 3: case 12: seg(left, right); break;
        case 4: case 11: seg(right, bottom); break;
        case 6: case 9: seg(top, bottom); break;
        case 7: case 8: seg(left, bottom); break;
        case 5: seg(left, top); seg(right, bottom); break;
        case 10: seg(top, right); seg(left, bottom); break;
      }
    }
  }
  // Chain segments end to end.
  const byEnd = new Map<string, number[]>();
  edges.forEach((e, i) => {
    for (const k of [key(e[0], e[1]), key(e[2], e[3])]) byEnd.set(k, [...(byEnd.get(k) ?? []), i]);
  });
  const used = new Set<number>();
  const lines: number[][] = [];
  for (let i = 0; i < edges.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    const e = edges[i]!;
    const line = [e[0], e[1], e[2], e[3]];
    for (const forward of [true, false]) {
      for (;;) {
        const ex = forward ? line[line.length - 2]! : line[0]!;
        const ey = forward ? line[line.length - 1]! : line[1]!;
        const next = (byEnd.get(key(ex, ey)) ?? []).find((j) => !used.has(j));
        if (next === undefined) break;
        used.add(next);
        const n = edges[next]!;
        const same = key(n[0], n[1]) === key(ex, ey);
        const px = same ? n[2] : n[0], py = same ? n[3] : n[1];
        if (forward) line.push(px, py);
        else line.unshift(px, py);
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Ramer-Douglas-Peucker on a flat [x, y, ...] polyline. */
function simplify(pts: number[], eps: number): number[] {
  const n = pts.length / 2;
  if (n < 3) return pts;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: Array<[number, number]> = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = pts[a * 2]!, ay = pts[a * 2 + 1]!, bx = pts[b * 2]!, by = pts[b * 2 + 1]!;
    const len = Math.hypot(bx - ax, by - ay);
    let best = -1, far = eps;
    for (let i = a + 1; i < b; i++) {
      // A closed loop's ends meet: measure from that point instead of a line.
      const d = len < 1e-6
        ? Math.hypot(pts[i * 2]! - ax, pts[i * 2 + 1]! - ay)
        : Math.abs((bx - ax) * (ay - pts[i * 2 + 1]!) - (ax - pts[i * 2]!) * (by - ay)) / len;
      if (d > far) { far = d; best = i; }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2]!, pts[i * 2 + 1]!);
  return out;
}

function view(tris: Float32Array, u: number, d: number, size: number): { outline: number[][]; contours: number[][] } {
  const depth = raster(tris, u, d, size, size / 2);
  let lo = Infinity, hi = -Infinity;
  for (const z of depth) if (!Number.isNaN(z)) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
  const toUnits = (line: number[]): number[] => line.map((g) => Math.round((g / (GRID - 1)) * 1000));
  const keep = (lines: number[][], min: number): number[][] =>
    lines.filter((l) => l.length >= min * 2).map((l) => toUnits(simplify(l, 0.6))).filter((l) => l.length >= 4);
  const mask = Float32Array.from(depth, (z) => (Number.isNaN(z) ? Number.NaN : 1));
  const outline = keep(isolines(mask, 0.5), 12);
  const contours: number[][] = [];
  for (let i = 1; i <= CONTOURS; i++) contours.push(...keep(isolines(depth, lo + ((hi - lo) * i) / (CONTOURS + 1)), 10));
  return { outline, contours };
}

for (const id of ['juggernaut', 'stalker']) {
  const c = creature(id);
  const tris = await triangles(c);
  let w = 0, depthM = 0;
  for (let i = 0; i < tris.length; i += 3) {
    w = Math.max(w, Math.abs(tris[i]!));
    depthM = Math.max(depthM, Math.abs(tris[i + 2]!));
  }
  const size = Math.max(c.height, 2 * w, 2 * depthM) * 1.04;
  const out = {
    creature: id,
    height: +c.height.toFixed(2),
    width: +(2 * w).toFixed(2),
    length: +(2 * depthM).toFixed(2),
    size: +size.toFixed(3),
    // Side: across = z (forward to the right), depth = x. Front: across = x, depth = z.
    side: view(tris, 2, 0, size),
    front: view(tris, 0, 2, size),
  };
  const file = new URL(`src/data/creatures/${id}/blueprint.json`, ROOT);
  writeFileSync(file, JSON.stringify(out) + '\n');
  const pts = (v: { outline: number[][]; contours: number[][] }): number => [...v.outline, ...v.contours].reduce((n, l) => n + l.length / 2, 0);
  console.log(`[blueprint] ${id}: ${out.height} m tall, ${out.width} m wide, ${out.length} m long; side ${pts(out.side)} points, front ${pts(out.front)} points`);
}
