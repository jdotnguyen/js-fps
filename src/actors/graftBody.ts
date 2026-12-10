import * as THREE from 'three';
import type { ModelPart, PreparedBodyModel } from './bodyModel.ts';
import { WHITE_EYE } from './bodyMaterial.ts';
import { bleed, openChest, type OpeningDef } from './chestOpening.ts';
import { coverSeam, type SleeveDef } from './graftSeam.ts';
import { stretchFingers, type LongFingers } from './longFingers.ts';
import { stabBody, type StabsDef } from './stabWounds.ts';
import { JOINT_INDEX, JOINTS, type CapsuleDef, type JointName, type Side, type Vec3T } from './skeleton.ts';

/**
 * Join pieces of two prepared bodies into a third (openspec ep04-priya-blade-arm, design D1): every piece and surface of the
 * base but the taken joints', and those joints' from the donor. Both bodies are cut into pieces in their joints' rest space at
 * the same reference height, so a piece only has to hang from the other body's joint. The result is an ordinary prepared body:
 * severing, wounds, hit shapes and materials work on it unchanged. The inputs are shared by other bodies and never written to;
 * pieces that do not change are shared with them too. The base may be a joined body itself (openspec ep04-priya-torn-chest, D2).
 */

export interface BodyGraft {
  /** The joints whose pieces come from the donor; a taken joint's children are taken with it. May be none. */
  joints: readonly JointName[];
  /** Tear the base's sleeve over the join and cover it with flesh (design D3); without it the two are only put together. */
  sleeve?: SleeveDef;
  /** Turn this eye the clouded white of the infected (design D8). */
  whiteEye?: Side;
  /** Stretch one hand's fingers (D8). */
  fingers?: LongFingers;
  /** Stab wounds through the trunk, and the blood from them (D8). */
  wounds?: StabsDef;
  /** The shirt torn open over the left chest, with the donor's ribs inside (ep04-priya-torn-chest D3). */
  opening?: OpeningDef;
}

export function graftBody(base: PreparedBodyModel, donor: PreparedBodyModel, graft: BodyGraft): PreparedBodyModel {
  const taken = new Set<JointName>(graft.joints);
  const parts: ModelPart[] = base.parts.filter((p) => !taken.has(p.joint));
  const surfaces = { ...base.surfaces };
  const surfaceSick = { ...base.surfaceSick };
  const keys = new Map<string, string>();
  /** The joined body's key for one of the donor's surfaces; a base joined from the same donor has it already. */
  const donorKey = (surface: string): string => {
    let key = keys.get(surface);
    if (key === undefined) {
      key = surface;
      for (let k = 2; key in base.surfaces && base.surfaces[key] !== donor.surfaces[surface]; k++) key = `${surface}_${k}`;
      keys.set(surface, key);
      surfaces[key] = donor.surfaces[surface]!;
      surfaceSick[key] = donor.surfaceSick[surface] ?? 0;
    }
    return key;
  };
  for (const p of donor.parts) {
    if (!taken.has(p.joint)) continue;
    checkBones(p);
    parts.push({ joint: p.joint, surface: donorKey(p.surface), geometry: p.geometry });
  }

  // The joint the graft hangs from keeps the base's place; below it the donor's bones are as long as the donor's skin.
  const jointOffsets: Record<JointName, Vec3T> = { ...base.jointOffsets };
  const stumpRadius = { ...base.stumpRadius };
  const capsules: Partial<Record<JointName, CapsuleDef>> = { ...base.capsules };
  const bladeTips: Partial<Record<Side, Vec3T>> = { ...base.bladeTips };
  for (const j of taken) {
    const parent = JOINTS[JOINT_INDEX[j]]!.parent;
    const root = parent === null || !taken.has(parent);
    if (!root) jointOffsets[j] = donor.jointOffsets[j];
    const own = base.stumpRadius[j];
    const theirs = donor.stumpRadius[j];
    // A cap at the join closes both the base's hole and the graft's end.
    const radius = root && own !== undefined && theirs !== undefined ? Math.max(own, theirs) : (theirs ?? own);
    if (radius !== undefined) stumpRadius[j] = radius;
    const cap = donor.capsules?.[j];
    if (cap) capsules[j] = cap;
    else delete capsules[j];
    if (j !== 'hand_L' && j !== 'hand_R') continue;
    const side: Side = j === 'hand_L' ? 'L' : 'R';
    const tip = donor.bladeTips?.[side];
    if (tip) bladeTips[side] = tip;
    else delete bladeTips[side];
  }

  let pieces = parts;
  let flesh = base.flesh;
  const root = graft.joints.find((j) => !taken.has(JOINTS[JOINT_INDEX[j]]!.parent!));
  if (graft.sleeve && root) {
    const at = restPositions(jointOffsets);
    const seam = coverSeam({
      root,
      originOf: (j) => [at[j][0] - at[root][0], at[j][1] - at[root][1], at[j][2] - at[root][2]],
      sleeve: base.parts.filter((p) => p.joint === root),
      body: parts.filter((p) => !taken.has(p.joint)),
      limb: parts.filter((p) => taken.has(p.joint)),
    }, graft.sleeve);
    pieces = [...seam.body, ...seam.cuff, ...seam.limb];
    flesh = [...(flesh ?? []), ...seam.flesh];
  }

  let handBones = base.handBones;
  if (graft.fingers) ({ parts: pieces, handBones } = stretchFingers(pieces, handBones, graft.fingers));
  if (graft.wounds) {
    const own = new Set(Object.keys(base.surfaces));
    const stabbed = stabBody(pieces.filter((p) => own.has(p.surface)), surfaces, restPositions(jointOffsets), graft.wounds);
    Object.assign(surfaces, stabbed.surfaces);
    flesh = [...(flesh ?? []), ...stabbed.flesh];
  }
  if (graft.opening) {
    const slots = JOINTS.length + donor.handBones.length;
    const at = restPositions(jointOffsets);
    Object.assign(surfaces, bleed(pieces, surfaces, at, graft.opening));
    const opened = openChest({
      parts: pieces,
      at,
      donor: {
        parts: donor.parts,
        at: restPositions(donor.jointOffsets),
        segmentOf: (slot) => {
          const bone = donor.creatureBones[slot - slots];
          return bone?.kind === 'segment' ? bone.joint : null;
        },
      },
    }, graft.opening);
    pieces = [...opened.parts, ...opened.ribs.map((p) => ({ ...p, surface: donorKey(p.surface) }))];
    flesh = [...(flesh ?? []), ...opened.flesh];
  }
  if (graft.whiteEye) {
    for (const [key, s] of Object.entries(surfaces)) {
      if (!new RegExp(`eye.*_${graft.whiteEye}$`, 'i').test(key) || /lash|brow|lid/i.test(key)) continue;
      surfaces[key] = { ...s, map: null, color: new THREE.Color(...WHITE_EYE.color), roughness: WHITE_EYE.roughness };
    }
  }

  return {
    ...base,
    parts: pieces,
    handBones,
    ...(flesh ? { flesh } : {}),
    surfaces,
    surfaceSick,
    jointOffsets,
    stumpRadius,
    ...(Object.keys(capsules).length > 0 ? { capsules } : {}),
    ...(Object.keys(bladeTips).length > 0 ? { bladeTips } : {}),
    triangles: [...pieces, ...(flesh ?? [])].reduce((n, p) => n + (p.geometry.getIndex()?.count ?? 0) / 3, 0),
  };
}

/** Each joint's rest position in body space. */
function restPositions(offsets: Record<JointName, Vec3T>): Record<JointName, Vec3T> {
  const at = {} as Record<JointName, Vec3T>;
  for (const j of JOINTS) {
    const o = offsets[j.name];
    const p: Vec3T = j.parent ? at[j.parent] : [0, 0, 0];
    at[j.name] = [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
  }
  return at;
}

/** A donor piece may only follow the shared joints: its detail bones (fingers, belly arms) are not in the base's skeleton. */
function checkBones(p: ModelPart): void {
  const si = p.geometry.getAttribute('skinIndex');
  const sw = p.geometry.getAttribute('skinWeight');
  for (let v = 0; v < si.count; v++) {
    for (let k = 0; k < 4; k++) {
      if (sw.getComponent(v, k) > 0 && si.getComponent(v, k) >= JOINTS.length) throw new Error(`body graft: the donor's ${p.joint} piece follows a detail bone (slot ${si.getComponent(v, k)}) the joined body does not have`);
    }
  }
}
