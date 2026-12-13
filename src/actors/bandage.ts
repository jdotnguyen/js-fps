import * as THREE from 'three';

/**
 * A gauze dressing round one upper arm (ep03-rootworks-to-relay, plate 08). It is fitted to the body it goes on: each ring
 * is sliced out of that body's own sleeve in bind pose and pushed just clear of it, and every vertex takes the skin weights
 * of the sleeve under it, so it moves with the sleeve through any pose.
 */

/** Stretch of the upper arm the gauze covers, shoulder (0) to elbow (1): above the elbow's bend, below the armpit. */
const FROM = 0.44;
const TO = 0.74;
const RINGS = 14;
const SECTORS = 32;
/** Clear of the sleeve (m), and how much each turn of the wrap stands proud of the one under it. */
const LIFT = 0.005;
const LAYER = 0.0016;
/** Turns of the strip from one end to the other. */
const TURNS = 4;
/** Nothing further than this from the bone is arm (m). */
const REACH = 0.12;

/**
 * The dressing's geometry in the body's bind space, or null if no sleeve is found. `joint` is the upper arm's skin index,
 * `shoulder` and `elbow` its bind-pose ends, `outward` the way away from the torso (where the stain shows).
 */
export function bandageGeometry(
  surfaces: readonly THREE.BufferGeometry[],
  joint: number,
  shoulder: THREE.Vector3,
  elbow: THREE.Vector3,
  outward: THREE.Vector3,
): THREE.BufferGeometry | null {
  const axis = elbow.clone().sub(shoulder);
  const length = axis.length();
  if (length < 1e-3) return null;
  axis.divideScalar(length);
  const u = outward.clone().addScaledVector(axis, -outward.dot(axis)).normalize();
  const v = axis.clone().cross(u);

  /** Sleeve vertices as (along the arm, across, across), with what skins them; and the triangles between them. */
  const points: { s: number; x: number; y: number; bones: number[]; weights: number[] }[] = [];
  const triangles: [number, number, number][] = [];
  const p = new THREE.Vector3();
  for (const g of surfaces) {
    const position = g.getAttribute('position');
    const skinIndex = g.getAttribute('skinIndex');
    const skinWeight = g.getAttribute('skinWeight');
    if (!position || !skinIndex || !skinWeight) continue;
    const mapped = new Int32Array(position.count).fill(-1);
    for (let i = 0; i < position.count; i++) {
      const bones = [0, 1, 2, 3].map((k) => skinIndex.getComponent(i, k));
      const weights = [0, 1, 2, 3].map((k) => skinWeight.getComponent(i, k));
      if (bones.reduce((sum, b, k) => sum + (b === joint ? weights[k]! : 0), 0) < 0.5) continue;
      p.fromBufferAttribute(position, i).sub(shoulder);
      const x = p.dot(u);
      const y = p.dot(v);
      if (Math.hypot(x, y) > REACH) continue;
      mapped[i] = points.push({ s: p.dot(axis), x, y, bones, weights }) - 1;
    }
    const index = g.getIndex();
    const count = index ? index.count : position.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a = mapped[index ? index.getX(i) : i]!;
      const b = mapped[index ? index.getX(i + 1) : i + 1]!;
      const c = mapped[index ? index.getX(i + 2) : i + 2]!;
      if (a >= 0 && b >= 0 && c >= 0) triangles.push([a, b, c]);
    }
  }

  const radii: number[][] = [];
  for (let j = 0; j <= RINGS; j++) {
    const at = (FROM + ((TO - FROM) * j) / RINGS) * length;
    // Where this ring's plane cuts the sleeve: one segment per triangle it crosses.
    const cuts: [number, number, number, number][] = [];
    for (const t of triangles) {
      const hits: number[] = [];
      for (let e = 0; e < 3; e++) {
        const a = points[t[e]!]!;
        const b = points[t[(e + 1) % 3]!]!;
        if (a.s < at === b.s < at) continue;
        const f = (at - a.s) / (b.s - a.s);
        hits.push(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
      }
      if (hits.length === 4) cuts.push(hits as [number, number, number, number]);
    }
    const ring: number[] = [];
    for (let i = 0; i < SECTORS; i++) {
      const angle = (i / SECTORS) * Math.PI * 2;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      let far = 0;
      for (const [ax, ay, bx, by] of cuts) {
        const ex = bx - ax;
        const ey = by - ay;
        const den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-12) continue;
        const r = (ax * ey - ay * ex) / den;
        const f = (ax * dy - ay * dx) / den;
        if (r > far && f >= -1e-6 && f <= 1 + 1e-6) far = r;
      }
      ring.push(far);
    }
    if (ring.every((r) => r === 0)) return null;
    // A gap in an open sleeve takes its neighbours' girth, and no sector dips inside the line between them.
    for (let pass = 0; pass < SECTORS && ring.includes(0); pass++) {
      ring.forEach((r, i) => {
        if (r === 0) ring[i] = Math.max(ring[(i + 1) % SECTORS]!, ring[(i + SECTORS - 1) % SECTORS]!);
      });
    }
    radii.push(ring.map((r, i) => Math.max(r, (ring[(i + 1) % SECTORS]! + ring[(i + SECTORS - 1) % SECTORS]!) / 2)));
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  for (let j = 0; j <= RINGS; j++) {
    const s = (FROM + ((TO - FROM) * j) / RINGS) * length;
    // The two end rings turn in to the sleeve, so no gap shows under the edge.
    const lip = j === 0 || j === RINGS;
    for (let i = 0; i <= SECTORS; i++) {
      const k = i % SECTORS;
      const angle = (k / SECTORS) * Math.PI * 2;
      const turn = (j / RINGS) * TURNS + k / SECTORS;
      const r = radii[j]![k]! + (lip ? 0.001 : LIFT + LAYER * (turn - Math.floor(turn)));
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      p.copy(shoulder).addScaledVector(axis, s).addScaledVector(u, x).addScaledVector(v, y);
      positions.push(p.x, p.y, p.z);
      uvs.push(i / SECTORS, j / RINGS);
      let near = points[0]!;
      let best = Infinity;
      for (const q of points) {
        const d = (q.s - s) ** 2 + (q.x - x) ** 2 + (q.y - y) ** 2;
        if (d < best) [near, best] = [q, d];
      }
      skinIndices.push(...near.bones);
      skinWeights.push(...near.weights);
    }
  }
  const indices: number[] = [];
  const row = SECTORS + 1;
  for (let j = 0; j < RINGS; j++) {
    for (let i = 0; i < SECTORS; i++) {
      const a = j * row + i;
      indices.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  out.setIndex(indices);
  out.computeVertexNormals();
  return out;
}

/** The gauze: the strip's overlapping edges, its weave, and (unless gore is reduced) where the wound has come through. */
export function bandageMaterial(stained: boolean): THREE.MeshStandardMaterial {
  const w = 128;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const turn = (y / h) * TURNS + x / w;
      const edge = turn - Math.floor(turn);
      const weave = ((x * 7 + y * 13) % 5) * 3 + ((x + y) % 2) * 6;
      const shade = (edge < 0.08 ? 0.72 : edge > 0.9 ? 1.06 : 1) * (1 - weave / 255);
      // The stain faces away from her side (u = 0), a ragged oval.
      const du = Math.min(x / w, 1 - x / w) / 0.13;
      const dv = (y / h - 0.56) / 0.2;
      const ragged = du * du + dv * dv + (((x * 31 + y * 17) % 11) / 11 - 0.5) * 0.35;
      const blood = stained ? THREE.MathUtils.clamp((1.1 - ragged) * 1.4, 0, 0.95) : 0;
      const at = (y * w + x) * 4;
      [206, 199, 182].forEach((c, k) => {
        data[at + k] = Math.min(255, THREE.MathUtils.lerp(c * shade, [96, 14, 12][k]!, blood));
      });
      data[at + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(data, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.94, metalness: 0, side: THREE.DoubleSide });
}
