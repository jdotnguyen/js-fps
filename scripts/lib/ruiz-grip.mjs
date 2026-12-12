// Local repairs for restore50's Blue Overalls Technician. All coordinates are in the baked scan frame.
import { Vector3 } from 'three';
import { smooth } from './scan-body.mjs';

const point = (p, v) => new Vector3().fromArray(p, 3 * v);

// At the base of the fingers one scan edge meets two half edges across a UV seam.
// Split it at the existing midpoint so straightening the wrist cannot open a crack.
export function stitchPalm({ P, tris }) {
  const target = new Vector3(-0.275051, 0.846523, -0.090006);
  let mid;
  for (let i = 0; i < P.length; i += 3) {
    if (Math.abs(P[i] - target.x) < 1e-6 && point(P, i / 3).distanceTo(target) < 1e-6) mid = i / 3;
  }
  if (mid === undefined) throw new Error('Missing palm seam in Ruiz scan');
  for (let t = 0; t < tris.length; t += 3) {
    if (Math.abs(P[3 * tris[t]] - target.x) > 0.01) continue;
    for (let i = 0; i < 3; i++) {
      const a = tris[t + i], b = tris[t + (i + 1) % 3], c = tris[t + (i + 2) % 3];
      if (point(P, a).lerp(point(P, b), 0.5).distanceTo(target) >= 1e-6) continue;
      tris[t + (i + 1) % 3] = mid;
      tris.push(mid, b, c);
      return;
    }
  }
}

// Build concentric rings from each cut edge down into the crease between the folded fingers
// and thumb. Parameterising the rim by distance keeps the UVs ordered even on the concave side.
export function closeGrip(mesh, rim, centre) {
  const { P, N, UV, tris } = mesh;
  const side = centre[2] > -0.09 ? 1 : -1;
  const edge = rim.map((v) => point(P, v));
  const length = [0];
  for (let i = 0; i < edge.length; i++) {
    length.push(length[i] + edge[i].distanceTo(edge[(i + 1) % edge.length]));
  }
  const origin = new Vector3(...centre);
  const vertex = (p, u, v) => {
    const id = P.length / 3;
    P.push(...p.toArray());
    N.push(0, 0, side);
    UV.push(((side > 0 ? 164 : 210) + u * 17.5) / 1024, (806 + v * 17) / 1024);
    return id;
  };
  const centreId = vertex(origin.clone().add(new Vector3(0, 0, -0.006 * side)), 0, 0);
  const start = Math.atan2(edge[0].y - origin.y, edge[0].x - origin.x);
  let inner = rim.map(() => centreId);
  for (let k = 1; k <= 6; k++) {
    const r = k / 6;
    const outer = edge.map((p, i) => {
      const a = start - side * 2 * Math.PI * length[i] / length.at(-1);
      const q = origin.clone().lerp(p, r);
      // Shallow pads around a deeper central fold with a slight slant towards the palm.
      const crease = r * (Math.cos(a) + 0.28 * Math.sin(a)) / 0.27;
      q.z += side * (1 - r * r) * (0.004 - 0.010 * Math.exp(-crease * crease));
      return vertex(q, r * Math.cos(a), r * Math.sin(a));
    });
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      tris.push(outer[j], outer[i], inner[i]);
      if (k > 1) tris.push(outer[j], inner[i], inner[j]);
    }
    inner = outer;
  }
}

// Reuse a vacant part of the toolbox UV island for two recessed grip ends and
// inner sleeve cloth. Pixels and tangent-space normals come from the scan itself.
export function paintRepairs(tex, normal) {
  if ([tex, normal].some((map) => map.w !== 1024 || map.h !== 1024)) throw new Error('Expected the 1024px technician maps');
  for (let y = 784; y < 880; y++) for (let x = 140; x < 236; x++) {
    const hand = y < 830;
    const u = (x - (x < 187 ? 164 : 210)) / 17, v = (y - 806) / 17;
    const groove = u + 0.28 * v;
    const depth = Math.exp(-18 * groove ** 2 - 0.9 * v ** 2);
    const s = hand ? 679 + Math.round(u * 6) : 873 + (x % 11) - 5;
    const t = hand ? 554 + Math.round(v * 7) : 274 + (y % 13) - 6;
    const src = (t * tex.w + s) * 3, dst = (y * tex.w + x) * 3;
    const shade = hand ? (x < 187 ? 0.94 : 0.73) - 0.27 * depth : 0.94;
    for (let k = 0; k < 3; k++) {
      tex.data[dst + k] = Math.round(tex.data[src + k] * shade);
      normal.data[dst + k] = normal.data[src + k];
    }
  }
}

// The handle casts a dark grey stripe across the underside of the fingers in the source
// albedo. Rebalance those texels towards the nearby skin, retaining the knuckle highlights.
export function liftGripShadow({ P, UV }, tex) {
  const mask = new Float32Array(tex.w * tex.h);
  for (let v = 0; v < P.length / 3; v++) {
    const [x, y, z] = P.slice(v * 3, v * 3 + 3);
    if (x < -0.342 || x > -0.234 || y < 0.79 || y > 0.872 || z < -0.15 || z > -0.041) continue;
    const u = UV[2 * v] * tex.w, w = UV[2 * v + 1] * tex.h;
    for (let i = Math.floor(u) - 3; i <= u + 3; i++) for (let j = Math.floor(w) - 3; j <= w + 3; j++) {
      const t = j * tex.w + i;
      mask[t] = Math.max(mask[t], smooth(3.4, 1.2, Math.hypot(i + 0.5 - u, j + 0.5 - w)));
    }
  }
  const d = tex.data;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const r = d[3 * i], b = d[3 * i + 2];
    const blend = mask[i] * Math.max(smooth(46, 20, r - b), smooth(139, 49, r));
    const light = 0.68 + r / 480;
    for (let k = 0; k < 3; k++) {
      const t = 3 * i + k;
      d[t] += ([189, 132, 111][k] * light - d[t]) * blend;
    }
  }
}

// Work on welded positions within one surface. At UV seams all copies must move together.
// Keep the two pieces of each separated seam independent, including their vertex normals.
export function finishSeams(body, arms) {
  const { pos, indices, nor } = body;
  const groups = new Map();
  const points = Array.from(arms.labelOf, (label, v) => {
    const p = point(pos, v);
    if (p.y > 1.37 || p.y < 0.60 || Math.abs(p.x) < 0.10) return null;
    const key = [label, ...p.toArray()].join(',');
    if (!groups.has(key)) groups.set(key, { p, n: new Vector3(), neighbours: new Set(), blend: 0 });
    return groups.get(key);
  });
  for (let t = 0; t < indices.length; t += 3) {
    const tri = indices.slice(t, t + 3);
    const corners = tri.map((v) => points[v]);
    if (corners.includes(null)) continue;
    for (let i = 0; i < 3; i++) {
      const g = corners[i];
      g.neighbours.add(corners[(i + 1) % 3]).add(corners[(i + 2) % 3]);
      if (t >= arms.capStart * 3 || hipPatch(body, tri)) g.blend = 1;
      const { x, y, z } = g.p;
      if (x < -0.22 && y < 0.88) {
        const d = Math.hypot(x + 0.287, y - 0.842, Math.abs(z + 0.094) - 0.038);
        g.blend = smooth(0.031, 0.018, d) * smooth(0.005, 0.016, d);
      }
    }
  }
  // Ease the transition out of the old contact crease over the adjacent row of cloth.
  for (const g of groups.values()) {
    if (g.blend === 1 && g.p.y > 0.9) {
      for (const h of g.neighbours) h.blend = Math.max(h.blend, 0.32);
    }
  }
  const patch = [...groups.values()].filter((g) => g.blend && g.neighbours.size);
  for (let step = 0; step < 6; step++) {
    for (const g of patch) {
      g.next = new Vector3();
      for (const h of g.neighbours) g.next.add(h.p);
      g.next.divideScalar(g.neighbours.size);
    }
    for (const g of patch) g.p.lerp(g.next, 0.45 * g.blend);
  }
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = indices.slice(t, t + 3).map((v) => points[v]);
    if (!a || !b || !c) continue;
    const n = b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p));
    for (const g of [a, b, c]) g.n.add(n);
  }
  points.forEach((g, v) => {
    if (!g || !g.n.lengthSq()) return;
    const u = body.uv[2 * v] * 1024, w = body.uv[2 * v + 1] * 1024;
    const grip = u > 140 && u < 236 && w > 784 && w < 830;
    if (!g.blend && !grip) return;
    g.p.toArray(pos, 3 * v);
    point(nor, v).lerp(g.n.clone().normalize(), grip ? 1 : g.blend).normalize().toArray(nor, 3 * v);
  });
}

function hipPatch({ pos, uv }, [a, b, c]) {
  return pos[3 * a] < -0.14 && pos[3 * a + 1] < 0.79 && [b, c].every((v) =>
    uv[2 * v] === uv[2 * a] && uv[2 * v + 1] === uv[2 * a + 1]);
}

// The pouch and metal highlights in the scan continue a few pixels onto the adjacent
// fabric. Extend the cloth over these triangles too, preserving all original UV seams.
export function dressSeams(body, arms, colors, tex) {
  const { pos, nor, indices, uv } = body;
  const labels = [...arms.labelOf], pieces = [...arms.pieceOf];
  const copies = new Map();
  for (let t = 0; t < indices.length; t += 3) {
    const tri = indices.slice(t, t + 3);
    const [a] = tri;
    const cap = t >= 3 * arms.capStart;
    // A simplified triangle can span the skin island even with all three corners on navy.
    const mid = (axis) => Math.floor(tri.reduce((s, v) => s + uv[v * 2 + axis], 0) * 1024 / 3);
    const trim = labels[a] && tri.every((v) => pos[3 * v + 1] > 0.90 && pos[3 * v + 1] < 1.365)
      && (tex.data[3 * (mid(0) + tex.w * mid(1))] > 56 ||
        tri.some((v) => colors[3 * v] > 0.20 || colors[3 * v + 2] < colors[3 * v] + 0.012));
    if (!cap && !hipPatch(body, tri) && !trim) continue;
    for (let i = 0; i < 3; i++) {
      const v = tri[i];
      if (!copies.has(v)) {
        copies.set(v, pos.length / 3);
        const [x, y, z] = pos.slice(3 * v, 3 * v + 3);
        pos.push(x, y, z);
        nor.push(...nor.slice(3 * v, 3 * v + 3));
        uv.push((186 + (z + 0.06) * 158 + x * 12) / 1024, (855 + (y - 1.04) * 48) / 1024);
        labels.push(labels[v]);
        pieces.push(pieces[v]);
      }
      indices[t + i] = copies.get(v);
    }
  }
  arms.labelOf = Int8Array.from(labels);
  arms.pieceOf = Int8Array.from(pieces);
}
