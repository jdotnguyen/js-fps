import * as THREE from 'three';
import type { ModelPart, PreparedBodyModel } from './bodyModel.ts';
import type { FingerBoneDef } from './handPhysics.ts';
import { JOINTS, type Side, type Vec3T } from './skeleton.ts';

/**
 * Stretch one hand's fingers (openspec ep04-priya-blade-arm, design D8): each phalanx grows along itself, and its skin, nails
 * included, grows with it and thins toward the tip. Bones keep their names, order and bend axes, so hand motion still drives
 * them. Nothing given is written to.
 */

export interface LongFingers {
  side: Side;
  /** How many times their own length the fingers are. */
  length: number;
  /** How wide a fingertip is left, as a share of what it was. */
  tip: number;
}

/** The last phalanx, nail and all, grows this much more than the others; the thumb grows less. */
const TIP_GROWTH = 1.2;
const THUMB_GROWTH = 0.6;

interface Phalanx {
  /** Where the bone was and is, in the hand's rest space. */
  from: THREE.Vector3;
  to: THREE.Vector3;
  along: THREE.Vector3;
  length: number;
  width: number;
}

export function stretchFingers(parts: readonly ModelPart[], handBones: PreparedBodyModel['handBones'], def: LongFingers): { parts: ModelPart[]; handBones: PreparedBodyModel['handBones'] } {
  const bones = handBones.map((b) => ({ ...b })) as PreparedBodyModel['handBones'];
  const byName = new Map(handBones.map((b, i) => [b.name as string, i]));
  /** By skin index: the detail bones follow the joints. */
  const phalanges = new Map<number, Phalanx>();
  const fingers = handBones.filter((b): b is FingerBoneDef => b.kind === 'finger' && b.side === def.side).sort((a, b) => a.phalanx - b.phalanx);
  for (const b of fingers) {
    const i = byName.get(b.name)!;
    const parent = phalanges.get(JOINTS.length + (byName.get(b.parent) ?? -1000));
    const offset = new THREE.Vector3(...b.offset);
    const from = parent ? parent.from.clone().add(offset) : offset.clone();
    const next = handBones.find((c): c is FingerBoneDef => c.kind === 'finger' && c.parent === b.name);
    const grown = b.finger === 'thumb' ? 1 + (def.length - 1) * THUMB_GROWTH : def.length;
    // A bone lies on the one before it, so it moves exactly as far as that one's skin was drawn out.
    const to = parent ? offset.clone().multiplyScalar(parent.length).add(parent.to) : from.clone();
    const reach = (parent ? offset.clone().multiplyScalar(parent.length) : offset).toArray() as Vec3T;
    (bones[i] as { offset: Vec3T }).offset = reach;
    phalanges.set(JOINTS.length + i, {
      from,
      to,
      along: next ? new THREE.Vector3(...next.offset).normalize() : offset.clone().normalize(),
      length: next ? grown : grown * TIP_GROWTH,
      width: 1 - (1 - def.tip) * (b.phalanx / 3),
    });
  }

  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  const sum = new THREE.Vector3();
  const out = parts.map((part) => {
    if (part.joint !== `hand_${def.side}`) return part;
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(part.geometry.attributes)) g.setAttribute(name, name === 'position' ? a.clone() : a);
    g.setIndex(part.geometry.getIndex());
    const pos = g.getAttribute('position');
    const si = g.getAttribute('skinIndex');
    const sw = g.getAttribute('skinWeight');
    for (let v = 0; v < pos.count; v++) {
      p.fromBufferAttribute(pos, v);
      sum.set(0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(v, k);
        if (w <= 0) continue;
        const slot = si.getComponent(v, k);
        const b = slot >= JOINTS.length ? phalanges.get(slot) : undefined;
        if (!b) {
          sum.addScaledVector(p, w);
          continue;
        }
        d.copy(p).sub(b.from);
        const t = d.dot(b.along);
        d.addScaledVector(b.along, -t).multiplyScalar(b.width).addScaledVector(b.along, t * b.length).add(b.to);
        sum.addScaledVector(d, w);
      }
      pos.setXYZ(v, sum.x, sum.y, sum.z);
    }
    return { ...part, geometry: g };
  });
  return { parts: out, handBones: bones };
}
