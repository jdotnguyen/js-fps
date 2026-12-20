import * as THREE from 'three';

const smooth = THREE.MathUtils.smoothstep;

/** The scans face -Z. Keep the eyelid rims and the lip seam together while
 * lifting the inner brow and drawing the mouth down at the corners. */
export function sculptFace(g: THREE.BufferGeometry, trench: boolean): void {
  const pos = g.getAttribute('position');
  const color = g.getAttribute('color');
  const eye = trench ? 0.073 : 0.063;
  const mouth = trench ? 0.004 : -0.004;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.abs(x);
    if (z > -0.077 || a > 0.078 || y > 0.145) continue;
    const front = smooth(-z, 0.077, 0.116);
    const bump = (cx: number, cy: number, w: number, h: number) =>
      front * Math.exp(-(((a - cx) / w) ** 2 + ((y - cy) / h) ** 2));
    const inner = bump(0.017, eye + 0.018, 0.018, 0.013);
    const temple = bump(0.048, eye + 0.019, 0.019, 0.016);
    const cheek = bump(0.043, eye - 0.029, 0.023, 0.017);
    const hollow = bump(0.048, mouth + 0.009, 0.019, 0.022);
    const lip = bump(0, mouth, 0.019, 0.009);
    const corner = bump(0.025, mouth, 0.012, 0.012);
    const jaw = bump(0.029, mouth - 0.02, 0.024, 0.019);
    const bridge = bump(0.006, eye - 0.013, 0.009, 0.027);
    const furrow = bump(0.005, eye + 0.026, 0.0025, 0.012);
    const lift = trench ? 0.0045 : 0.002;
    const lid = bump(0.032, eye + 0.003, 0.016, 0.004);
    const browY = lift * inner - 0.0015 * temple;
    const browZ = -0.003 * inner - 0.002 * temple + 0.0013 * furrow;
    if (trench) {
      // Keep Mina's original face below the eyes, including her lip seam.
      const eyes = smooth(y, 0.05, 0.067);
      pos.setXYZ(i, x, y + eyes * (browY + 0.0006 * lid), z + eyes * browZ);
    } else {
      pos.setXYZ(i,
        x + Math.sign(x) * (0.002 * cheek + 0.002 * jaw - 0.002 * hollow),
        y + browY - 0.004 * corner - 0.0015 * jaw - 0.001 * lid,
        z + browZ - 0.003 * cheek + 0.005 * hollow - 0.0018 * lip + 0.002 * corner - 0.001 * bridge);
    }
    const trough = bump(0.033, eye - 0.015, 0.022, 0.005);
    const crease = bump(0.018 + (0.027 - y) * 0.46, 0.012, 0.004, 0.019);
    const shade = 1 - 0.18 * trough - 0.24 * furrow - (trench ? 0 : 0.14 * crease + 0.1 * hollow);
    const stubble = trench ? 0 : smooth(0.013 - y, 0, 0.04) * front * (1 - lip) * 0.28;
    color.setXYZ(i, color.getX(i) * (shade - stubble),
      color.getY(i) * (shade - 0.19 * lip - 0.78 * stubble),
      color.getZ(i) * (shade - 0.12 * lip - 0.6 * stubble));
  }
  if (!trench) blendNormals(g, 0.35);
}

// Keep the original smoothing at UV seams and the sharp edges of the lapel.
function blendNormals(g: THREE.BufferGeometry, amount: number) {
  const old = g.getAttribute('normal').clone();
  g.computeVertexNormals();
  const normal = g.getAttribute('normal'), n = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < normal.count; i++) {
    n.fromBufferAttribute(old, i).lerp(v.fromBufferAttribute(normal, i), amount).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

/** Split long interior edges. Open edges belong to a cut, a material seam
 * or the next bone's piece and must keep their original vertices. */
function refineCloth(g: THREE.BufferGeometry, limit: number, skirtOnly = false): Set<number> {
  const pos = g.getAttribute('position'), index = g.index!;
  const edge = (a: number, b: number) => Math.min(a, b) * pos.count + Math.max(a, b);
  const shared = new Map<number, number>();
  for (let i = 0; i < index.count; i++) {
    const a = index.getX(i), b = index.getX(i % 3 === 2 ? i - 2 : i + 1);
    const key = edge(a, b);
    if (shared.has(key)) shared.set(key, 1);
    else shared.set(key, 0);
  }
  const mid = new Map<number, number>();
  const boundary = new Set<number>();
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (const [key, twice] of shared) {
    const a = Math.floor(key / pos.count), b = key % pos.count;
    if (!twice) {
      boundary.add(a).add(b);
      continue;
    }
    if (skirtOnly && g.getAttribute('uv').getY(a) > 0.25) continue;
    if (p.fromBufferAttribute(pos, a).distanceToSquared(q.fromBufferAttribute(pos, b)) > limit ** 2) {
      mid.set(key, pos.count + mid.size);
    }
  }
  if (!mid.size) return boundary;
  const triangles: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    const ab = mid.get(edge(a, b)), bc = mid.get(edge(b, c)), ca = mid.get(edge(c, a));
    if (ab && bc && ca) triangles.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    else if (ab && bc) triangles.push(a, ab, c, ab, b, bc, ab, bc, c);
    else if (bc && ca) triangles.push(b, bc, a, bc, c, ca, bc, ca, a);
    else if (ca && ab) triangles.push(c, ca, b, ca, a, ab, ca, ab, b);
    else if (ab) triangles.push(a, ab, c, ab, b, c);
    else if (bc) triangles.push(b, bc, a, bc, c, a);
    else if (ca) triangles.push(c, ca, b, ca, a, b);
    else triangles.push(a, b, c);
  }
  const count = pos.count + mid.size;
  for (const [name, source] of Object.entries(g.attributes)) {
    if (name === 'skinIndex' || name === 'skinWeight') continue;
    const size = source.itemSize, data = new Float32Array(count * size);
    data.set(source.array);
    for (const [key, id] of mid) {
      const a = Math.floor(key / pos.count), b = key % pos.count;
      for (let k = 0; k < size; k++) data[id * size + k] = (source.getComponent(a, k) + source.getComponent(b, k)) / 2;
    }
    g.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  // The same joint can be in different slots at the two ends of a crease.
  const joints = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
  joints.set(g.getAttribute('skinIndex').array);
  weights.set(g.getAttribute('skinWeight').array);
  for (const [key, id] of mid) {
    const sums = new Map<number, number>();
    for (const v of [Math.floor(key / pos.count), key % pos.count]) {
      for (let i = v * 4; i < v * 4 + 4; i++) {
        const j = joints[i]!;
        if (weights[i]) sums.set(j, (sums.get(j) ?? 0) + weights[i]!);
      }
    }
    const top = [...sums].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((sum, pair) => sum + pair[1], 0);
    top.forEach(([j, w], k) => {
      joints[id * 4 + k] = j;
      weights[id * 4 + k] = w / total;
    });
  }
  g.setIndex(triangles);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  return boundary;
}

/** Folds follow the sleeve and trouser bones in their own bind space. Fade
 * them out at the joints so they don't pull across the sleeve or trouser cuts. */
export function foldCloth(g: THREE.BufferGeometry, bone: string, trench: boolean): void {
  const arm = bone.startsWith('foreArm'), thigh = bone.startsWith('thigh');
  if (!arm && !thigh && bone !== 'chest' && bone !== 'spine' && !bone.startsWith('upperArm')) return;
  const sleeve = arm || bone.startsWith('upperArm');
  const skirt = trench && thigh;
  if (thigh || sleeve) refineCloth(g, 0.028, skirt);
  const boundary = refineCloth(g, sleeve || skirt ? 0.013 : 0.019, skirt);
  const pos = g.getAttribute('position'), normal = g.getAttribute('normal'), color = g.getAttribute('color');
  const n = new THREE.Vector3(), p = new THREE.Vector3();
  const sign = bone.endsWith('_L') ? -1 : 1;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(normal, i).normalize();
    const { x, y, z } = p;
    // The trench and bare legs share a surface. Only the skirt UV island
    // belongs to the fabric, including its folded-under hem.
    if (skirt && g.getAttribute('uv').getY(i) > 0.25) continue;
    let t: number, strength: number;
    if (bone === 'chest' || bone === 'spine') {
      // Tension at the belt fans out towards the side seams. Keep the lapels clear.
      const h = y - (bone === 'spine' ? (trench ? 0.117 : 0.184) : 0);
      t = (h - Math.abs(x) * 0.52 + x * 0.13 + z * 0.23) * 87 + Math.sin(42 * x + h * 11);
      strength = 0.008 * (1 - smooth(Math.abs(h), 0.05, 0.14)) * smooth(Math.abs(x), 0.02, 0.09);
    } else if (thigh) {
      t = trench ? 78 * (x + sign * (0.18 * y + 0.13 * z)) : (y + 0.34 * sign * x - 0.2 * z) * 88;
      strength = (trench ? 0.006 : 0.007) * smooth(-y, 0.05, 0.16) * (1 - smooth(-y, 0.31, 0.4));
    } else {
      const elbow = arm ? -y : y + (trench ? 0.26 : 0.286);
      // Long tension folds from the shoulder taper into the compressed sleeve.
      t = arm ? (elbow + x * 0.28 * sign + z * 0.48) * 116 + Math.sin(z * 34 + elbow * 18)
        : (x * 0.8 * sign + z + elbow * 0.24) * 101 + 0.8 * Math.sin(x * 36 + elbow * 17);
      strength = (trench ? 0.004 : 0.0055) * smooth(elbow, 0.006, 0.044) * (1 - smooth(elbow, 0.18, 0.25));
    }
    const wave = Math.sin(t) + 0.29 * Math.sin(2 * t + 0.9);
    if (!boundary.has(i)) p.addScaledVector(n, strength * wave);
    pos.setXYZ(i, p.x, p.y, p.z);
    const shade = 1 + strength * (wave * (skirt ? 54 : 44) - 15);
    color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade);
  }
  blendNormals(g, 0.56);
}
