// node scripts/import-npc-pack.mjs <20_npc_characters_pack_-_lowpoly.glb>
// Only the selected T-poses from the Sketchfab pack. Keep each mesh and its own diffuse map together.
import { bakeScan, encodeWebp, packBody, readGlb, skinScan } from './lib/scan-body.mjs';

const pack = readGlb(process.argv[2]);
const { j } = pack;
// Bind landmarks in metres, measured in each model's local frame after standing it upright.
// ID    hip Y, ankle X, shoulder X/Y, elbow X/Y, wrist X/Y, chin Y, head Z, optional arm depths at shoulder/elbow/wrist
// The seated models' T-poses have a slight yaw baked into the vertices. Offset each side's pivots along
// the sleeve centreline so rotating a palm down doesn't twist the sleeve around an off-centre elbow.
const fits = {
  '01': [0.94, 0.147, 0.19, 1.45, 0.47, 1.44, 0.68, 1.44, 1.565, 0.01, [-0.03, -0.035, 0.005]],
  '02': [0.93, 0.096, 0.20, 1.43, 0.50, 1.43, 0.735, 1.43, 1.58, 0.01, [-0.035, -0.04, -0.035]],
  '03': [0.93, 0.092, 0.21, 1.43, 0.50, 1.43, 0.735, 1.43, 1.58, 0.01],
  '04': [0.95, 0.10, 0.20, 1.46, 0.50, 1.45, 0.735, 1.45, 1.59, 0.03],
  '05': [0.92, 0.09, 0.19, 1.43, 0.48, 1.42, 0.71, 1.42, 1.54, 0.01, [-0.035, -0.035, -0.03]],
  '06': [0.90, 0.11, 0.16, 1.38, 0.42, 1.375, 0.61, 1.36, 1.49, 0.01, [-0.045, -0.035, -0.03]],
  '08': [0.90, 0.12, 0.16, 1.38, 0.42, 1.38, 0.61, 1.36, 1.49, -0.02, [-0.055, -0.055, -0.05]],
  '13': [0.93, 0.14, 0.19, 1.42, 0.45, 1.35, 0.66, 1.33, 1.55, 0.01],
  '15': [0.93, 0.14, 0.21, 1.44, 0.47, 1.37, 0.70, 1.35, 1.56, 0.025],
};

for (const [id, fit] of Object.entries(fits)) {
  const name = 'NPC ' + id;
  const mesh = j.meshes.findIndex((m) => m.name.startsWith(name + '_'));
  if (mesh < 0) throw new Error('Missing ' + name);
  // Discard the lineup's offsets and individual yaw, preserving the Z-up to Y-up rotation.
  const nodes = [{ mesh, rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2] }];
  const { P: pos, N: nor, UV: uv, tris: indices } = bakeScan({ j: { ...j, nodes }, read: pack.read });
  const body = { pos, nor, uv, indices };
  const [hip, ankle, sx, sy, ex, ey, wx, wy, chin, z, depths] = fit;
  const J = {
    Hips: [0, hip, -0.02],
    Spine: [0, hip + 0.15, -0.025],
    Spine1: [0, sy - 0.18, -0.035],
    Neck: [0, sy + 0.045, -0.02],
    Head: [0, chin + 0.035, z],
    HeadTop: [0, chin + 0.23, z],
    Jaw: [0, chin + 0.06, z],
    JawEnd: [0, chin, z + 0.10],
  };
  const BONES = {
    Hips: [null, 'Spine', 0.18],
    Spine: ['Hips', 'Spine1', 0.17],
    Spine1: ['Spine', 'Neck', 0.17],
    Neck: ['Spine1', 'Head', 0.075],
    Head: ['Neck', 'HeadTop', 0.14],
    Jaw: ['Head', 'JawEnd', 0.04],
  };
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Left' ? 1 : -1;
    const joint = (key, parent, end, radius, x, y, depth) => {
      J[side + key] = [sign * x, y, depth];
      BONES[side + key] = [parent, end && side + end, radius];
    };
    joint('Shoulder', 'Spine1', 'Arm', 0.08, 0.045, sy, -0.04);
    const skew = depths ? sign * 0.08 : 0;
    const [sz, ez, wz] = depths ?? [-0.04, -0.05, -0.035];
    joint('Arm', side + 'Shoulder', 'ForeArm', 0.082, sx, sy, sz - skew * sx);
    joint('ForeArm', side + 'Arm', 'Hand', 0.065, ex, ey, ez - skew * ex);
    joint('Hand', side + 'ForeArm', 'HandMiddle1', 0.055, wx, wy, wz - skew * wx);
    joint('HandMiddle1', side + 'Hand', null, 0.05, wx + 0.09, wy - 0.01, wz + 0.02 - skew * (wx + 0.09));
    joint('UpLeg', 'Hips', 'Leg', 0.11, 0.095, hip, -0.02);
    joint('Leg', side + 'UpLeg', 'Foot', 0.085, (ankle + 0.095) / 2, hip * 0.55, -0.005);
    joint('Foot', side + 'Leg', 'ToeBase', 0.075, ankle, 0.085, -0.04);
    joint('ToeBase', side + 'Foot', 'ToeEnd', 0.055, ankle, 0.035, 0.09);
    J[side + 'ToeEnd'] = [sign * ankle, 0.03, 0.17];
  }

  const skin = skinScan({
    ...body, J, BONES, iterations: 2,
    adjust(x, y, depth, bone) {
      // Keep sleeves off the trunk and the two trouser legs independent below the crotch.
      const arm = /Arm|Hand/.test(bone);
      if (arm && (Math.abs(x) < sx - 0.025 || y < sy - 0.16)) return 6;
      if (!arm && Math.abs(x) > sx + 0.055 && y > sy - 0.19) return 6;
      if (y < hip - 0.09 && !bone.startsWith(x > 0 ? 'Left' : 'Right')) return 6;
      if (bone === 'Jaw' || (y > chin && bone !== 'Head')) return 6;
      return 0;
    },
    neck: { collarY: sy + 0.045, jawLineY: chin, axis: [0, -0.02], radius: 0.07, faceRadius: 0.16 },
    jaw: { mouthY: chin + 0.042, chinY: chin, hingeZ: z, cx: 0 },
  });
  const material = j.materials[j.meshes[mesh].primitives[0].material];
  const texture = material.pbrMetallicRoughness.baseColorTexture.index;
  await packBody({
    dst: 'public/assets/models/crew/npc/npc_' + id + '.glb',
    meshName: name, materialName: material.name, generator: 'scripts/import-npc-pack.mjs',
    extras: j.asset.extras, body, skin, J, doubleSided: material.doubleSided,
    color: encodeWebp(pack.imageBytes(texture), 1024, 90),
  });
}
