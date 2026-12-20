import * as THREE from 'three';
import type { Humanoid } from '../../../actors/humanoid.ts';
import { WaterRagdoll, type WaterCurrent } from '../../../physics/waterRagdoll.ts';
import { solveTwoBone } from '../../../actors/ik.ts';
import { createFloodWake } from './relayFloodWake.ts';
import { FLOOD_DURATION, HALE_RELEASE as RELEASE } from '../../../world/setpieces/relayClimax.ts';
import type { SessionHooks, SessionServices } from '../../episodeSession.ts';

const { smoothstep, lerp, DEG2RAD } = THREE.MathUtils;
const { sin, cos } = Math;
const exhaustion = (t: number) => smoothstep(t, 6.86, RELEASE);

// Pelvis in booth space (world X/Z, height above deck), pitch, yaw away
// from the pane, roll. Stay in the clear bay between the desk and the seal.
// The first hit drives the shoulder into the glass. The legs trail the hips.
const motion = [
  [0,    6.76, 0.98, -103.05,   0,   0,   0],
  [0.18, 6.76, 0.98, -103.05,   0,   0,   0],
  [0.33, 6.54, 1.11, -103.16, -12,  28,  26],
  [0.67, 6.91, 1.18, -103.24,  16,  55,  40],
  [1.16, 7.18, 1.01, -103.17,   5, -18, -32],
  [1.65, 6.83, 1.31, -103.24, -18, -26, -18],
  [2.05, 6.55, 1.29, -103.35,  -4,   5,   9],
  [2.67, 6.81, 1.22, -103.32,  10,  14, -24],
  [3.21, 6.91, 1.36, -103.53,  -6, -24, -36],
  [3.71, 6.54, 1.37, -103.58,  -6,  -7,  -4],
  [4.36, 6.78, 1.43, -103.51,   6,  16,  12],
  [5.05, 6.82, 1.47, -103.65,   2,  -7, -23],
  [5.43, 6.54, 1.34, -103.61,  -4,   3,  -8],
  [5.93, 6.69, 1.16, -103.62,  -7,   6, -16],
  [6.26, 6.83, 1.31, -103.66,  11, -25, -28],
  [6.58, 6.52, 1.36, -103.57,  -8,   9,   4],
  [6.97, 6.56, 1.32, -103.55,  -4,   6,  -7],
  [7.45, 6.79, 1.19, -103.66,   6,  22, -24],
  [7.92, 6.71, 1.31, -103.67,  -4, -12, -14],
  [8.43, 6.57, 1.36, -103.64,  -6,   2,  -7],
  [9.49, 6.78, 1.32, -103.63,  -1,   2, -28],
  [10.77, 6.86, 1.61, -103.73,   5,  -6, -54],
  [FLOOD_DURATION, 6.89, 1.66, -103.78, 6, -9, -62],
] as const;

const target = new THREE.Vector3(), pole = new THREE.Vector3();
const rotation = new THREE.Quaternion(), euler = new THREE.Euler();

/** Hale's GLB pins the lip seam to the skull even when the chin drops.
 * Transfer the lower rim to the jaw on this actor's private mesh. The crease
 * curves up at the corners, where both lips should follow the jaw partway. */
function freeLowerLip(body: Humanoid) {
  const restore: (() => void)[] = [];
  body.group.traverse(mesh => {
    if (!(mesh instanceof THREE.SkinnedMesh) || mesh.material.name !== 'humanoid-surface:AvatarHead') return;
    const head = mesh.skeleton.bones.indexOf(body.bones.head);
    const jaw = mesh.skeleton.bones.indexOf(body.bones.jaw);
    if (head < 0 || jaw < 0) return;
    const g = mesh.geometry;
    const pos = g.getAttribute('position'), normal = g.getAttribute('normal');
    const indices = g.getAttribute('skinIndex'), weights = g.getAttribute('skinWeight');
    const saved: [number, number, number, number][] = [];
    for (let i = 0; i < pos.count; i++) {
      if (indices.getX(i) !== head) continue;
      const p = target.fromBufferAttribute(pos, i).applyMatrix4(mesh.skeleton.boneInverses[head]!);
      const x = Math.abs(p.x);
      if (x > 0.04 || p.y > -0.007 || p.y < -0.05 || p.z > -0.09) continue;
      const lower = p.y < -0.0187 + 0.0035 * Math.min(1, x / 0.023) || (p.y < -0.013 && normal.getY(i) > 0.15);
      const corner = 0.38 * smoothstep(x, 0.008, 0.026) * (1 - smoothstep(p.y, -0.015, -0.007));
      const weight = (lower ? 1 : corner) * (1 - smoothstep(x, 0.012, 0.039));
      if (weight <= weights.getY(i) || weights.getZ(i) > 0) continue;
      saved.push([i, indices.getY(i), weights.getX(i), weights.getY(i)]);
      indices.setY(i, jaw);
      weights.setXY(i, 1 - weight, weight);
    }
    indices.needsUpdate = weights.needsUpdate = true;
    restore.push(() => {
      for (const [i, index, a, b] of saved) {
        indices.setY(i, index);
        weights.setXY(i, a, b);
      }
      indices.needsUpdate = weights.needsUpdate = true;
    });
  });
  return () => restore.forEach(reset => reset());
}

// Use the imported hands' calibrated axes. Leave the smaller fingers curled
// a little longer as the grip fails, then hold a loose resting hand.
function fingers(body: Humanoid, t: number) {
  if (t < 5.8 || !body.handBones) return;
  const blend = smoothstep(t, 5.8, 6.22);
  for (const bone of body.handBones) {
    if (bone.kind !== 'finger') continue;
    const hand = body.bones[`hand_${bone.side}`];
    const joint = hand.getObjectByName(bone.name);
    if (!joint) continue;
    const delay = bone.finger === 'pinky' ? 0.16 : bone.finger === 'ring' ? 0.1 : 0;
    const claw = 0.36 + 0.24 * sin(11 * t + (bone.side === 'L' ? 1.9 : 0));
    const grip = lerp(claw, bone.side === 'R' ? 0.43 : 0.19, smoothstep(t, 7.45, 8.25));
    const curl = lerp(grip, 0.08 + delay * 0.36, smoothstep(t - delay, 8.46, 9.23));
    const angle = curl * (bone.finger === 'thumb' ? 0.55 : 1) - bone.restCurl * 0.65;
    joint.quaternion.slerp(rotation.setFromAxisAngle(target.fromArray(bone.curlAxis), angle), blend);
  }
}

/** Override the cast animation after locomotion. Keep the NPC on the glass
 * mark so the director never walks him through furniture or out of view. */
export function poseFloodedHale(body: Humanoid, t: number) {
  const b = body.bones;
  let i = 1;
  while (i < motion.length - 1 && t > motion[i]![0]) i++;
  const a = motion[i - 1]!, c = motion[i]!;
  const u = smoothstep(t, a[0], c[0]);
  const key = (n: number) => lerp(a[n]!, c[n]!, u);
  const hit = smoothstep(t, 0.17, 0.34);
  const limp = exhaustion(t);
  const fight = hit * (1 - limp);
  const last = Math.exp(-(((t - 8.16) / 0.16) ** 2));
  const surge = smoothstep(t, 5.83, 6.34) * (1 - smoothstep(t, 6.86, 7.49));
  const phase = t * 7.6 + sin(t * 4.2) + 2.6 * smoothstep(t, 5.95, 7.22);
  const drift = smoothstep(t, RELEASE - 0.3, FLOOD_DURATION);
  const x = key(1) + drift * 0.062 * sin(t * 0.68);
  const y = 32 + key(2) + drift * 0.054 * cos(t * 0.91);
  const z = key(3) + drift * 0.093 * sin(t * 0.56);
  b.root.worldToLocal(b.pelvis.position.set(x, y, z));
  b.root.getWorldQuaternion(rotation).invert();
  b.pelvis.quaternion.setFromEuler(euler.set(
    key(4) * DEG2RAD, (90 + key(5)) * DEG2RAD,
    (key(6) + drift * 4 * sin(t * 0.76)) * DEG2RAD, 'YXZ',
  )).premultiply(rotation);
  b.spine.rotation.set(-0.16 + 0.19 * fight * sin(phase), 0.19 * fight * cos(phase), 0);
  b.chest.rotation.set(-0.08 + 0.15 * fight * cos(phase), 0, 0.12 * fight * sin(phase));
  b.neck.rotation.set(0.32 * fight - limp * 0.19, fight * 0.28 * sin(phase * 0.79), limp * 0.21);
  b.head.rotation.set(-0.04 + fight * 0.26 * sin(phase - 1) - limp * 0.23 + last * 0.15, 0, limp * 0.23);
  const cry = smoothstep(t, 1.06, 1.27) * (1 - smoothstep(t, 2.05, 2.65));
  b.jaw.rotation.x = -lerp(0.02 + fight * (0.08 + 0.05 * cos(phase)) + 0.048 * limp, 0.27 + 0.014 * sin(t * 43), cry);
  for (const side of ['L', 'R'] as const) {
    const r = side === 'R', sign = r ? 1 : -1;
    const stroke = phase + (r ? 0 : 2.68) + (r ? 1 : -1) * limp * 2.2;
    const kick = fight * (1 + 0.34 * surge) * (0.5 + 0.5 * sin(stroke * 1.27 + (r ? 0 : 0.87 * surge)));
    const sway = sin(t * 0.78 + sign) * drift;
    b[`thigh_${side}`].rotation.set(0.81 * kick + 0.12 * limp, 0, sign * (0.13 * hit + 0.21 * kick));
    b[`shin_${side}`].rotation.x = -hit * 0.28 - 1.24 * kick - limp * (r ? 0.37 : 0.12);
    b[`foot_${side}`].rotation.x = -0.24 * hit + 0.29 * kick + 0.09 * sway;
    b[`shoulder_${side}`].rotation.set(0, 0, sign * fight * 0.12);
    const upper = b[`upperArm_${side}`], fore = b[`foreArm_${side}`], hand = b[`hand_${side}`];
    upper.rotation.set(
      lerp(r ? 2.01 : 1.22, 1.02 + 0.94 * sin(stroke), hit) * (1 - limp) + (r ? 0.48 : 0.21) * limp + last * 0.26,
      0.2 * sign * fight, sign * (0.16 + fight * (0.66 + 0.49 * cos(stroke))) + limp * (-0.19 + 0.08 * sway),
    );
    fore.rotation.set(lerp(r ? 0.17 : 0.7, 0.78 + 0.64 * cos(stroke - 1), hit) * (1 - limp) + (r ? 0.32 : 0.54) * limp, 0, 0);
    hand.rotation.set(1.16 * (1 - hit) + 0.39 * fight * cos(stroke) - 0.25 * limp, 0, 0.11 * sway);
    // Separate slaps and a final long slide. Solve from the animated shoulder
    // so a wrist cannot travel through the partition on the follow-through.
    const finalReach = r && t > 7.4;
    const strike = finalReach ? 8.43 : r ? (t < 3.1 ? 2.05 : 5.43) : t < 5 ? 3.71 : 6.58;
    const slide = smoothstep(t, strike, strike + (finalReach ? 1 : strike > 5 ? 0.8 : 0.54));
    const reach = smoothstep(t, strike - (finalReach ? 0.65 : 0.28), strike) * (1 - smoothstep(slide, 0.65, 1));
    hand.getWorldPosition(target);
    if (reach > 0 || target.x < 6.32 || target.z > -102.5) {
      const height = finalReach ? 33.74 : strike === 6.58 ? 34.19 : 33.89;
      target.lerp(pole.set(6.16 - 0.04 * slide, height - 0.64 * slide, z - sign * 0.32), reach);
      target.x = Math.max(target.x, 6.29 - reach * (0.13 + 0.04 * slide));
      target.z = Math.min(target.z, -102.5);
      pole.set(x, y - 0.18, z - sign * 0.74);
      solveTwoBone(upper, fore, hand, target, pole);
      fore.getWorldQuaternion(rotation).invert();
      hand.quaternion.slerp(rotation.multiply(turnPalm), Math.max(reach, smoothstep(6.42 - target.x, 0, 0.1)));
    }
  }
  fingers(body, t);
  b.pelvis.updateMatrixWorld(true);
}

const turnPalm = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, Math.PI / 2, 0, 'YXZ'));

// The returning eddy runs along the window, with upward flow low down
// and a slow return below the ceiling. Each link samples it independently.
export const boothCurrent: WaterCurrent = (p, time, out) => {
  const surge = Math.exp(-Math.max(0, time - RELEASE) * 0.86);
  out.set(
    0.063 * sin(time * 0.68 + p.z) - 0.092 * (p.x - 6.87),
    0.18 * (33.62 - p.y) + 0.042 * cos(time * 0.95 + p.x) + 0.16 * surge,
    0.073 * sin(time * 0.61 + p.y) - (p.y - 33.5) * (0.058 + 0.67 * surge) - 0.083 * (p.z + 103.73),
  );
};

export function wire(services: SessionServices): SessionHooks {
  const { level, events, npcBody } = services;
  const water = level.water.room('H02_hale_booth');
  const booth = level.roomGroup('H02_hale_booth');
  if (!booth || !water) return {};
  let doll: WaterRagdoll | undefined;
  let owner: Humanoid | undefined;
  let resetLip: (() => void) | undefined;
  const wake = createFloodWake(booth, water, boothCurrent, events, services.audio);
  let hushed = false;
  const restoreAmbience = () => {
    if (hushed) services.audio.hush([], 0.8);
    hushed = false;
  };
  let age = -1;
  // Cool light scattered back from the air caught at the observation pane.
  // These imported skin materials belong to this actor alone.
  const bounce = new THREE.Color(0x84cce8);
  let surfaces: { mat: THREE.MeshStandardMaterial; tint: THREE.Color; map: THREE.Texture | null }[] = [];
  const release = () => {
    for (const { mat, tint, map } of surfaces) {
      mat.emissive.copy(tint);
      mat.emissiveMap = map;
      mat.needsUpdate = true;
    }
    surfaces = [];
  };
  let litBody: Humanoid | null = null;
  const prepare = (body: Humanoid | null) => {
    if (litBody === body) return;
    release();
    litBody = body;
    if (!body) return;
    surfaces = body.surfaceMaterials().filter(mat => mat.map).map(mat => {
      const saved = { mat, map: mat.emissiveMap, tint: mat.emissive.clone() };
      // Keep the same program on dry and wet takes. Only the colour changes.
      mat.emissiveMap = mat.map;
      mat.needsUpdate = true;
      return saved;
    });
  };
  const clear = () => {
    resetLip?.();
    resetLip = undefined;
    restoreAmbience();
    for (const { mat, tint } of surfaces) mat.emissive.copy(tint);
    doll?.dispose();
    doll = owner = undefined;
    age = -1;
    wake.clear();
  };
  const off = [
    events.on('relay:clear', clear),
    events.on('level:reset', clear),
    events.on('relay:shake', ({ view, duration }) => {
      if (view) services.player.rumble(view, duration);
    }),
    events.on('relay:hale', ({ beat, instant }) => {
      if (beat === 'swept') {
        clear();
        age = 0;
      }
      if (beat === 'floating') {
        restoreAmbience();
        wake.clear();
        age = instant ? FLOOD_DURATION : Math.max(age, FLOOD_DURATION);
      }
      if (beat === 'intercom') clear();
    }),
  ];
  return {
    async preload() {
      prepare(npcBody('hale'));
    },
    physics(dt) {
      doll?.beforeStep(water, boothCurrent, age, dt);
    },
    update(dt) {
      if (age < 0) return;
      age += dt;
      if (age >= 5.8 && age < FLOOD_DURATION && !hushed && services.audio) {
        services.audio.hush(['ambience'], 0.65, 0.5);
        hushed = true;
      }
      const body = npcBody('hale');
      if (!body) {
        wake.clear();
        return;
      }
      prepare(body);
      const scatter = smoothstep(age, 0.75, 1.31) * (0.33 + 0.028 * sin(age * 2.15));
      for (const { mat, tint } of surfaces) mat.emissive.copy(tint).lerp(bounce, scatter);
      if (doll && (!doll.valid || body !== owner)) {
        doll.dispose();
        doll = undefined;
      }
      if (owner !== body) {
        resetLip?.();
        resetLip = freeLowerLip(body);
        owner = body;
      }
      if (!doll) {
        poseFloodedHale(body, age);
        const world = services.ragdollWorld;
        if (age >= RELEASE && world && !world.resetting) {
          const velocity = age < FLOOD_DURATION ? { x: 0.08, y: 0.13, z: -0.12 } : { x: 0, y: 0, z: 0 };
          doll = new WaterRagdoll(world, body, velocity, 14);
        }
      } else {
        fingers(body, age);
        doll.writeBones();
      }
      if (age < FLOOD_DURATION) wake.update(body, age, dt, 1 - exhaustion(age));
    },
    dispose() {
      clear();
      prepare(null);
      off.forEach(remove => remove());
      wake.dispose();
    },
  };
}
