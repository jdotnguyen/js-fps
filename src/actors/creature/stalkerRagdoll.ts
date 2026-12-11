/**
 * The Stalker's ragdoll (ep03-conservatory-blackout D18): fourteen bodies over its rig. Ball-joint limits are turns about
 * its own axes at rest, in degrees (x right, y up, z ahead): +x bends the trunk forward and swings a hanging limb back,
 * -x raises it ahead; +z lifts a left limb out to the side, -z a right one. Knees and elbows are the rig's own hinges.
 * Its neck, collarbones, hands, fingers and toes hold their rest pose inside the body they belong to. Dead, its elbows and
 * knees fold less far than the rig lets them; its knees are bent at rest, so straight is the low end of their range.
 *
 * The shapes are fitted to the mesh at rest (metres at its 2.35 m height): it is hunched, so its chest, guts and face sit
 * well ahead of its spine bones, its head with the hair is about 0.7 m across, and the right claw spreads 0.57 m.
 */
import type { CreatureRagdollSpec, RagdollStart } from '../../physics/creatureRagdoll.ts';

const SPINE = { kind: 'ball', x: [-25, 35], y: [-30, 30], z: [-25, 25] } as const;

export const STALKER_RAGDOLL: CreatureRagdollSpec = {
  parts: [
    {
      joint: 'Bone_SM_Pelvis_1',
      parent: null,
      shapes: [
        { kind: 'capsule', from: 'Bone_SM_Thigh_L_2', to: 'Bone_SM_Thigh_R_7', radius: 0.26, offset: [0, -0.02, 0.06] },
        // The guts hang below and ahead of the hips.
        { kind: 'ball', at: 'Bone_SM_Pelvis_1', radius: 0.26, offset: [0.06, -0.15, 0.14] },
      ],
    },
    {
      joint: 'Bone_SM_Spine1_14',
      parent: 'Bone_SM_Pelvis_1',
      shapes: [{ kind: 'capsule', to: 'Bone_SM_Spine2_15', radius: 0.31, offset: [0, 0, -0.02] }],
      link: SPINE,
    },
    {
      joint: 'Bone_SM_Spine2_15',
      parent: 'Bone_SM_Spine1_14',
      shapes: [
        { kind: 'capsule', to: 'Bone_SM_Neck_16', radius: 0.33, offset: [-0.06, 0.04, 0.02] },
        { kind: 'capsule', from: '_guideBn_UpperArm_L_19', to: '_guideBn_UpperArm_R_41', radius: 0.2, offset: [0, 0.04, 0] },
      ],
      link: SPINE,
    },
    {
      joint: 'Bone_SM_Head_17',
      parent: 'Bone_SM_Spine2_15',
      shapes: [{ kind: 'ball', at: 'Bone_SM_Head_17', radius: 0.29, offset: [0.01, 0.03, 0.04] }],
      link: { kind: 'ball', x: [-35, 40], y: [-50, 50], z: [-30, 30] },
    },
    {
      joint: '_guideBn_UpperArm_L_19',
      parent: 'Bone_SM_Spine2_15',
      shapes: [{ kind: 'capsule', to: '_guideBn_ForeArm_L_20', radius: 0.17, offset: [-0.02, 0, -0.06] }],
      link: { kind: 'ball', x: [-150, 50], y: [-70, 70], z: [-20, 120] },
    },
    {
      joint: '_guideBn_ForeArm_L_20',
      parent: '_guideBn_UpperArm_L_19',
      shapes: [
        { kind: 'capsule', to: 'Bone_SM_Hand_L_21', radius: 0.13 },
        { kind: 'capsule', from: 'Bone_SM_Hand_L_21', to: 'Bone_SM_Fing_Middle3_L_30', radius: 0.1, extend: 0.28 },
        { kind: 'capsule', from: 'Bone_SM_Hand_L_21', to: 'Bone_SM_Fing_Pinky3_L_24', radius: 0.09, extend: 0.24 },
      ],
      link: { kind: 'hinge', range: [-56, 40] },
    },
    {
      joint: '_guideBn_UpperArm_R_41',
      parent: 'Bone_SM_Spine2_15',
      shapes: [{ kind: 'capsule', to: '_guideBn_ForeArm_R_42', radius: 0.19 }],
      link: { kind: 'ball', x: [-150, 50], y: [-70, 70], z: [-120, 20] },
    },
    {
      joint: '_guideBn_ForeArm_R_42',
      parent: '_guideBn_UpperArm_R_41',
      shapes: [
        { kind: 'capsule', to: 'Bone_SM_Hand_R_43', radius: 0.18, offset: [-0.04, 0, -0.06] },
        { kind: 'capsule', from: 'Bone_SM_Hand_R_43', to: 'Bone_SM_Fing_Middle3_R_52', radius: 0.13, extend: 0.34 },
        { kind: 'capsule', from: 'Bone_SM_Hand_R_43', to: 'Bone_SM_Fing_Index3_R_46', radius: 0.14, extend: 0.38 },
        { kind: 'capsule', from: 'Bone_SM_Hand_R_43', to: 'Bone_SM_Fing_Thumb3_R_49', radius: 0.09, extend: 0.16 },
      ],
      link: { kind: 'hinge', range: [-43, 45] },
    },
    {
      joint: 'Bone_SM_Thigh_L_2',
      parent: 'Bone_SM_Pelvis_1',
      shapes: [{ kind: 'capsule', to: 'Bone_SM_Calf_L_3', radius: 0.17 }],
      link: { kind: 'ball', x: [-110, 30], y: [-35, 35], z: [-15, 45] },
    },
    { joint: 'Bone_SM_Calf_L_3', parent: 'Bone_SM_Thigh_L_2', shapes: [{ kind: 'capsule', to: 'Bone_SM_Ankle_L_4', radius: 0.15, offset: [0, 0, -0.04] }], link: { kind: 'hinge', range: [-48, 25] } },
    {
      joint: 'Bone_SM_Ankle_L_4',
      parent: 'Bone_SM_Calf_L_3',
      shapes: [{ kind: 'capsule', to: 'Bone_SM_Toes_L_5', radius: 0.09, extend: 0.1 }],
      link: { kind: 'ball', x: [-50, 40], y: [-20, 20], z: [-20, 20] },
    },
    {
      joint: 'Bone_SM_Thigh_R_7',
      parent: 'Bone_SM_Pelvis_1',
      shapes: [{ kind: 'capsule', to: 'Bone_SM_Calf_R_8', radius: 0.17 }],
      link: { kind: 'ball', x: [-110, 30], y: [-35, 35], z: [-45, 15] },
    },
    { joint: 'Bone_SM_Calf_R_8', parent: 'Bone_SM_Thigh_R_7', shapes: [{ kind: 'capsule', to: 'Bone_SM_Ankle_R_9', radius: 0.15, offset: [0, 0, -0.04] }], link: { kind: 'hinge', range: [-82, -10] } },
    {
      joint: 'Bone_SM_Ankle_R_9',
      parent: 'Bone_SM_Calf_R_8',
      shapes: [{ kind: 'capsule', to: 'Bone_SM_Toes_R_10', radius: 0.09, extend: 0.1 }],
      link: { kind: 'ball', x: [-50, 40], y: [-20, 20], z: [-20, 20] },
    },
  ],
  density: 1000,
  friction: 0.8,
  group: 14,
  linearDamping: 0.1,
  angularDamping: 0.8,
  maxSeconds: 5,
};

const UPPER_L = '_guideBn_UpperArm_L_19';
const UPPER_R = '_guideBn_UpperArm_R_41';
const FORE_L = '_guideBn_ForeArm_L_20';
const FORE_R = '_guideBn_ForeArm_R_42';

/**
 * How the burning Stalker goes down out of its run, `yaw` the way it runs (D18). It pitches forward at 3 m/s with its arms
 * flung ahead, and its shoulders hold them raised past its head until it has landed (2.5 s), so it lies reaching for the
 * way it ran; its hips are guided face down along the run for the first 0.8 s, then it falls as it will. Tuned headless on
 * the stairwell's forest floor over runs of 4-15 m: face down, both hands level with its head or ahead of it.
 */
export function stalkerFall(yaw: number): RagdollStart {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  const arm = { x: fx * 2, y: 2, z: fz * 2 };
  const shoulder = { x: fx, y: 1, z: fz };
  return {
    linvel: { x: fx * 3, y: 0.3, z: fz * 3 },
    // Pitching forward: a spin about its right-hand side.
    angvel: { x: Math.cos(yaw) * 2.5, y: 0, z: -Math.sin(yaw) * 2.5 },
    push: { [FORE_L]: arm, [FORE_R]: arm, [UPPER_L]: shoulder, [UPPER_R]: shoulder },
    reach: {
      joints: { [UPPER_L]: { x: -160, y: 0, z: 20 }, [UPPER_R]: { x: -160, y: 0, z: -20 }, [FORE_L]: { x: 10 }, [FORE_R]: { x: 10 } },
      seconds: 2.5,
      stiffness: 500,
      damping: 50,
    },
    steer: { bodies: ['Bone_SM_Pelvis_1'], face: { x: 0, y: -1, z: 0 }, head: { x: fx, y: 0, z: fz }, seconds: 0.8, rate: 3 },
  };
}
