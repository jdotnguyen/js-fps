import * as THREE from 'three';
import type { FingerBoneDef, FingerName } from './handPhysics.ts';
import type { Humanoid } from './humanoid.ts';
import { markSleeves, tailorSleeves } from './minaSleeves.ts';

// The exporter duplicates vertices at UV seams. Give both sides precisely
// the same tangent plane so rounding the edge cannot open a hairline gap.
function smoothSeams(g: THREE.BufferGeometry, selected: Uint8Array) {
  const pos = g.getAttribute('position'), normal = g.getAttribute('normal');
  const p = new THREE.Vector3(), n = new THREE.Vector3(), sum = new THREE.Vector3();
  const groups = new Map<string, number[]>();
  for (let i = 0; i < selected.length; i++) {
    if (!selected[i]) continue;
    p.fromBufferAttribute(pos,i).multiplyScalar(1e5).round();
    const key = `${p.x}/${p.y}/${p.z}`;
    const group = groups.get(key);
    if (group) group.push(i);
    else groups.set(key,[i]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    p.fromBufferAttribute(pos,group[0]!);
    sum.setScalar(0);
    for (const i of group) sum.add(n.fromBufferAttribute(normal,i));
    sum.normalize();
    for (const i of group) {
      pos.setXYZ(i,p.x,p.y,p.z);
      normal.setXYZ(i,sum.x,sum.y,sum.z);
    }
  }
}

// Subdivide the forearms and hands. Share midpoints with the transition
// triangles where the extra resolution stops, including across UV seams.
function refine(g: THREE.BufferGeometry, selected: Uint8Array, pass: 'arms' | 'cuffs' | 'nails') {
  const index = g.getIndex()!;
  const count = selected.length;
  const edges = new Map<number, number>();
  const triangles: number[] = [];
  const points = g.getAttribute('position');
  const sleeve = g.getAttribute('aSleeve');
  const start = new THREE.Vector3(), end = new THREE.Vector3();
  function split(a: number, b: number) {
    if (pass === 'arms' ? !selected[a] || !selected[b] : !selected[a] && !selected[b]) return -1;
    // Spend the extra triangles along the opening. The scan already has
    // short edges in the bunched fabric and on the buckle.
    const jacket = sleeve.getW(a) > 0 && sleeve.getW(b) > 0;
    const elbow = jacket && Math.min(sleeve.getY(a), sleeve.getY(b)) > 145;
    const minLength = pass === 'nails' ? .0014 : pass === 'cuffs' ? .009 : elbow ? .014 : jacket ? .005 : 0;
    if (minLength && start.fromBufferAttribute(points,a).distanceToSquared(end.fromBufferAttribute(points,b)) < minLength ** 2) return -1;
    const key = Math.min(a,b) * count + Math.max(a,b);
    let mid = edges.get(key);
    if (mid === undefined) {
      mid = count + edges.size;
      edges.set(key, mid);
    }
    return mid;
  }
  function partial(a: number, b: number, c: number, ab: number, bc: number) {
    if (bc === -1) triangles.push(a,ab,c, ab,b,c);
    else triangles.push(a,ab,c, ab,b,bc, ab,bc,c);
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
    const ab = split(a,b), bc = split(b,c), ca = split(c,a);
    if (ab >= 0 && bc >= 0 && ca >= 0) triangles.push(a,ab,ca, ab,b,bc, ca,bc,c, ab,bc,ca);
    else if (ab >= 0 && ca < 0) partial(a,b,c,ab,bc);
    else if (bc >= 0 && ab < 0) partial(b,c,a,bc,ca);
    else if (ca >= 0 && bc < 0) partial(c,a,b,ca,ab);
    else triangles.push(a,b,c);
  }
  if (!edges.size) return;
  g.setIndex(triangles);
  function expand(source: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, interpolate = true) {
    const ArrayType = source.array.constructor as THREE.TypedArrayConstructor;
    const attr = new THREE.BufferAttribute(new ArrayType((count + edges.size) * source.itemSize),
      source.itemSize, source.normalized);
    attr.name = source.name;
    attr.array.set(source.array);
    if (interpolate) {
      for (const [key, mid] of edges) {
        const a = Math.floor(key / count), b = key % count;
        for (let k = 0; k < attr.itemSize; k++) {
          attr.setComponent(mid,k,(attr.getComponent(a,k) + attr.getComponent(b,k)) * .5);
        }
      }
    }
    return attr;
  }
  for (const [name, source] of Object.entries(g.attributes)) {
    g.setAttribute(name, expand(source, name !== 'skinIndex' && name !== 'skinWeight'));
  }
  // WorkwearMotion has already bound the sleeve and expression morphs.
  // Extend their deltas without replacing its live influence array.
  for (const list of Object.values(g.morphAttributes)) {
    list?.forEach((source,i) => { list[i] = expand(source); });
  }
  const pos = g.getAttribute('position'), normal = g.getAttribute('normal');
  const joints = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight');
  const mix = new Map<number, number>();
  const p = new THREE.Vector3(), edge = new THREE.Vector3(), n = new THREE.Vector3(), delta = new THREE.Vector3();
  for (const [key, mid] of edges) {
    const a = Math.floor(key / count), b = key % count;
    // Interpolate influences by bone, never by the slot they occupy.
    mix.clear();
    for (const end of [a,b]) for (let k = 0; k < 4; k++) {
      const joint = joints.getComponent(end,k), w = weights.getComponent(end,k);
      if (w) mix.set(joint, (mix.get(joint) ?? 0) + w);
    }
    const top = [...mix].sort((x,y) => y[1] - x[1]).slice(0,4);
    const sum = top.reduce((s,v) => s + v[1], 0);
    top.forEach(([joint,w],k) => {
      joints.setComponent(mid,k,joint);
      weights.setComponent(mid,k,w / sum);
    });
    // Cubic midpoint from the endpoint tangent planes. Limit displacement
    // at folds so the pads stay on the surfaces the grip was fitted to.
    edge.fromBufferAttribute(pos,b).sub(p.fromBufferAttribute(pos,a));
    delta.fromBufferAttribute(normal,b).sub(n.fromBufferAttribute(normal,a));
    n.fromBufferAttribute(normal,mid).normalize();
    const cloth = sleeve.getW(a) > 0 && sleeve.getW(b) > 0;
    const lift = edge.dot(delta) / 8;
    p.fromBufferAttribute(pos,mid).addScaledVector(n, cloth
      ? THREE.MathUtils.clamp(lift, -.0012, .0022)
      : THREE.MathUtils.clamp(lift, -.0003, .00045));
    pos.setXYZ(mid,p.x,p.y,p.z);
    normal.setXYZ(mid,n.x,n.y,n.z);
  }
}

// Nail centre along the last phalanx, lateral offset on left and right,
// half length and half width in millimetres on Mina's assistant model.
const nails: Record<FingerName, [number, number, number, number, number]> = {
  thumb: [23, 1.6, -1.8, 7.5, 5.6],
  index: [21.5, 1, -.6, 6.4, 4.6],
  middle: [23, 1, 1, 6.8, 4.8],
  ring: [21.5, -2.4, 1.6, 6, 4.4],
  pinky: [18, 2, 2, 5, 3.6],
};

function fingerFrame(bone: FingerBoneDef, inverse: THREE.Matrix4) {
  const along = new THREE.Vector3(...bone.offset).normalize();
  const back = along.clone().cross(new THREE.Vector3(...bone.curlAxis)).normalize();
  const across = along.clone().cross(back);
  const [centre, left, right, length, width] = nails[bone.finger];
  return { bone, inverse, along, back, across, centre, lateral: bone.side === 'L' ? left : right, length, width };
}

const { smoothstep } = THREE.MathUtils;

// Work on the player's own merged bind mesh, before the first upload. The
// cast library, other assistants and all animation/contact bones stay intact.
export function detailMinaArms(body: Humanoid) {
  if (!body.handBones?.length) return;
  for (const mesh of body.group.children) {
    if (!(mesh instanceof THREE.SkinnedMesh)) continue;
    const g = mesh.geometry;
    if (!g.index) continue;
    const bones = mesh.skeleton.bones;
    const frames = bones.map((joint, i) => {
      const def = body.handBones?.find(b => b.name === joint.name);
      if (def?.kind === 'finger') return fingerFrame(def,mesh.skeleton.boneInverses[i]!);
      return undefined;
    });
    const skin = g.getAttribute('skinIndex');
    const arms = new Uint8Array(skin.count);
    for (let i = 0; i < skin.count; i++) {
      const k = skin.getX(i);
      if (frames[k] || bones[k] === body.bones.hand_R || bones[k] === body.bones.hand_L) arms[i] = 1;
    }
    if (!arms.includes(1)) continue;
    markSleeves(mesh, arms);
    smoothSeams(g,arms);
    refine(g,arms,'arms');
    const sleeve = g.getAttribute('aSleeve');
    const cuffs = new Uint8Array(sleeve.count);
    for (let i = 0; i < cuffs.length; i++) {
      if (sleeve.getW(i) === 1 && sleeve.getY(i) < 120) cuffs[i] = 1;
    }
    refine(g,cuffs,'cuffs');
    tailorSleeves(mesh);
    const local = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3();
    // Two finer passes only on the backs of the fingertips. The nail and
    // cuticle are part of the continuous skin, so neither can lift off.
    for (let pass = 0; pass <= 2; pass++) {
      const pos = g.getAttribute('position'), normal = g.getAttribute('normal');
      const color = g.getAttribute('color'), joints = g.getAttribute('skinIndex');
      const tips = new Uint8Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        const f = frames[joints.getX(i)];
        if (!f) continue;
        p.fromBufferAttribute(pos,i);
        local.copy(p).applyMatrix4(f.inverse).multiplyScalar(1000);
        const along = local.dot(f.along), back = local.dot(f.back);
        const x = (along - f.centre) / f.length, y = (local.dot(f.across) - f.lateral) / f.width;
        const tip = f.bone.phalanx === 3 && back > 1 && Math.abs(x) < 1.35 && Math.abs(y) < 1.35;
        if (pass < 2) {
          if (tip) tips[i] = 1;
          continue;
        }
        // Give each knuckle a low crown and two soft folds, leaving the
        // contact side of the fingers at the fitted distance from the prop.
        const flush = Math.exp(-along * along / 48);
        const dorsal = smoothstep(back, 1, 6);
        const fold = (1 - dorsal) * .16 * Math.exp(-along * along / 3)
          + dorsal * .1 * Math.exp(-((Math.abs(along) - 3) ** 2) / 2);
        let r = 1 - fold, green = 1 - .115 * flush - fold, blue = 1 - .1 * flush - fold;
        n.fromBufferAttribute(normal,i);
        p.addScaledVector(n, .00055 * dorsal * flush);
        n.addScaledVector(f.along,.025 * along * dorsal * flush).normalize();
        if (tip) {
          const radius = Math.pow(x ** 4 + y ** 4, .25);
          const bed = 1 - smoothstep(radius,.81,1.08);
          const rim = Math.exp(-(((radius - 1.06) / .13) ** 2));
          const edge = bed * smoothstep(x,.57,.84);
          r += .07 * bed + .15 * edge - .17 * rim;
          green += -.18 * bed + .55 * edge - .25 * rim;
          blue += -.09 * bed + .46 * edge - .22 * rim;
          p.addScaledVector(n,.00042 * bed - .0001 * rim);
          n.lerp(f.back,.42 * bed).addScaledVector(f.across,.19 * y * bed).normalize();
        }
        pos.setXYZ(i,p.x,p.y,p.z);
        normal.setXYZ(i,n.x,n.y,n.z);
        color.setXYZ(i,color.getX(i)*r,color.getY(i)*green,color.getZ(i)*blue);
      }
      if (pass < 2) refine(g,tips,'nails');
    }
  }
}
