// Prepares the Sketchfab "Blue Overalls Technician" GLB (restore50, CC-BY 4.0) as Ines Ruiz's body for bodyModel.ts (ADR-0026).
//   node scripts/fix-ruiz-glb.mjs <source.glb> [public/assets/models/squad/ruiz.glb]
// The source is an unrigged 26 MB scan from restore50's exporter: 4 mesh chunks (~385k triangles) fused into one shell, 5 identical UV
// sets under a KHR_texture_transform, 4 PNG textures. A woman with long curly hair in navy coveralls and a tool belt, caught mid-stride
// (left leg forward on its heel, right leg trailing on its toes), carrying an ~80 cm metal toolbox in her right hand.
//   node scripts/fix-ruiz-glb.mjs previews/sources/blue_overalls_technician.glb
// What it does (26 MB -> ~0.8 MB), on top of scripts/lib/scan-body.mjs:
//   - bakes the transforms (Y-up metres, feet on y = 0, facing +Z) and welds the chunks;
//   - cuts out the toolbox, rebuilds the two grip ends and separates the tool pouches from the sleeves;
//   - decimates by region (tight error on face and hands, looser on hair and cloth), skins to the Mixamo-named skeleton in J (measured off the scan) with a jaw mask;
//     bodyModel.ts straightens the stride and the arms from those bones like any rigged model;
//   - keeps only baseColor (1024 px) and normal (512 px) textures, as WebP; meshopt-compressed and quantized like the other bodies.
import { readGlb, smooth, bakeScan, decodeImage, vertexColors, removeTriangles, dropIslands, capHoles, decimate, labelArms, splitArms, skinScan, packBody, encodeWebp } from './lib/scan-body.mjs';
import { closeGrip, dressSeams, finishSeams, liftGripShadow, paintRepairs, stitchPalm } from './lib/ruiz-grip.mjs';

const [src, dst = 'public/assets/models/squad/ruiz.glb'] = process.argv.slice(2);
if (!src) throw new Error('usage: node scripts/fix-ruiz-glb.mjs <source.glb> [out.glb]');

const glb = readGlb(src);
const mat = glb.j.materials[0];
const colorPng = glb.imageBytes(mat.pbrMetallicRoughness.baseColorTexture.index);
const normalPng = glb.imageBytes(mat.normalTexture.index);
const tex = decodeImage(colorPng);
const normal = decodeImage(normalPng);
const mesh = bakeScan(glb);
stitchPalm(mesh);

// ------------------------------------------------------------------ toolbox
{
  const col = vertexColors(tex, mesh.UV);
  const P = mesh.P;
  const tri = (a, b, c) => {
    const k = [0, 1, 2].map((i) => (P[a * 3 + i] + P[b * 3 + i] + P[c * 3 + i]) / 3);
    const rgb = [0, 1, 2].map((i) => (col[a * 3 + i] + col[b * 3 + i] + col[c * 3 + i]) / 3);
    return { x: k[0], y: k[1], z: k[2], r: rgb[0], g: rgb[1], b: rgb[2], mean: (rgb[0] + rgb[1] + rgb[2]) / 3, spread: Math.max(...rgb) - Math.min(...rgb) };
  };
  const cut = removeTriangles(mesh, (a, b, c) => {
    const t = tri(a, b, c);
    // The underside of the curled fingers is in deep shadow from the grip. Preserve it
    // even where it is as dark as the handle. Cut across the handle only at its exits.
    if (t.x < -0.222 && t.y > 0.775 && t.y < 0.877) {
      const outside = Math.abs(t.z + 0.094) - 0.036;
      return outside > 0 && (outside > 0.056 || Math.hypot(t.x + 0.286, t.y - 0.842 + 0.48 * outside) < 0.016 + 0.23 * outside);
    }
    // The box: everything well outside her right hip below the hand, and grey metal anywhere next to it.
    if (t.x < -0.2 && t.y > 0.44 && t.y < 0.775) return true;
    if (t.x < -0.14 && t.y > 0.44 && t.y < 0.8 && t.mean > 0.3 && t.spread < 0.14) return true;
    // ...including the shadowed lid edge where it meets her hip (neutral grey; the navy cloth is bluer).
    if (t.x < -0.14 && t.y > 0.7 && t.y < 0.8 && t.mean > 0.2 && Math.abs(t.b - t.r) < 0.04 && t.spread < 0.1) return true;
    return false;
  }, 'toolbox cut');
  dropIslands(mesh, (s) => s.max[1] < 0.86 && s.min[0] < -0.14 && s.count < 20000, 'toolbox remnants');
  liftGripShadow(mesh, tex);
  // Collect the two grip openings before filling the slit where the lid met the hip.
  const grip = [];
  const near = (v, c) => Math.hypot(P[v * 3] - c[0], P[v * 3 + 1] - c[1], P[v * 3 + 2] - c[2]);
  const isNavyV = (v) => col[v * 3 + 2] > col[v * 3] && (col[v * 3] + col[v * 3 + 1] + col[v * 3 + 2]) / 3 < 0.3;
  capHoles(mesh, cut, {
    maxLoop: 0.8,
    label: 'hip capped (grip openings reserved for reconstruction)',
    pick: (rim, c) => {
      const inHand = c[0] < -0.22 && c[1] > 0.78 && c[1] < 0.9;
      if (inHand) { grip.push([rim, c]); return undefined; }
      const ok = rim.filter((v) => v < col.length / 3 && isNavyV(v));
      return (ok.length ? ok : rim).sort((a, b) => near(a, c) - near(b, c))[0];
    },
  });
  if (grip.length !== 2) throw new Error('Expected one opening at each end of the toolbox grip');
  for (const [rim, c] of grip) closeGrip(mesh, rim, c);
  console.log('reconstructed both grip openings');
}

paintRepairs(tex, normal);
const body = await decimate(mesh, [
  { name: 'grip', test: (x, y) => x < -0.222 && y > 0.78 && y < 0.88, error: 0.00012 },
  { name: 'face', test: (x, y, z) => y > 1.5 && z > -0.02 && Math.abs(x - 0.05) < 0.09, error: 0.00045 },
  { name: 'hands', test: (x, y) => Math.abs(x) > 0.22 && y > 0.74 && y < 0.95, error: 0.0009 },
  { name: 'sleeves', test: (x, y) => Math.abs(x) > 0.14 && y > 0.94 && y < 1.39, error: 0.0012 },
  { name: 'boots', test: (x, y) => y < 0.14, error: 0.0018 },
  { name: 'rest', test: () => true, error: 0.00165 },
]);

// ------------------------------------------------------------------ skeleton (metres, Y up, facing +Z; left is +X)
// Measured off the scan (1.90 m including hair). Hips are level in Z so bodyModel's yaw is 0. Her face is frontal (no head turn).
const J = {
  Hips: [0.005, 0.92, -0.01],
  Spine: [0.01, 1.08, -0.01],
  Spine1: [0.02, 1.28, -0.01],
  Neck: [0.04, 1.53, 0.0],
  Head: [0.05, 1.63, 0.01],
  HeadTop: [0.05, 1.895, 0.0],
  // Jaw hinge ahead of the ear and the chin tip (mouth line y 1.68, chin y 1.635, chin front z 0.09; the ear sits near z 0).
  Jaw: [0.05, 1.695, 0.0],
  JawEnd: [0.05, 1.637, 0.085],
  LeftShoulder: [0.06, 1.49, -0.01],
  // The shoulder joints sit on each upper-arm sleeve's axis, at the top of the arm (the sleeves hang straight, about 21 cm either
  // side of her centre line at x 0.03). At x 0.17 / y 1.46 the left one pivoted 7 cm inside her torso and too low, so every swing
  // of the upper arm curved the sleeve like a noodle.
  LeftArm: [0.24, 1.49, 0.0],
  LeftForeArm: [0.255, 1.17, -0.01],
  LeftHand: [0.29, 0.905, -0.045],
  LeftHandMiddle1: [0.285, 0.835, -0.065],
  RightShoulder: [-0.04, 1.49, -0.01],
  RightArm: [-0.18, 1.49, -0.03],
  RightForeArm: [-0.215, 1.17, -0.06],
  RightHand: [-0.285, 0.905, -0.08],
  RightHandMiddle1: [-0.29, 0.835, -0.1],
  // Mid-stride: the left leg leads (heel down, toes up), the right trails (heel up, toes on the floor).
  LeftUpLeg: [0.085, 0.9, -0.02],
  LeftLeg: [0.085, 0.52, 0.19],
  LeftFoot: [0.035, 0.1, 0.3],
  LeftToeBase: [0.05, 0.045, 0.4],
  LeftToeEnd: [0.06, 0.04, 0.47],
  RightUpLeg: [-0.075, 0.9, -0.02],
  RightLeg: [-0.03, 0.5, -0.235],
  // Ankle placed along the shin so both legs measure 0.871 m: the feet land level once bodyModel straightens them.
  RightFoot: [0.065, 0.152, -0.44],
  RightToeBase: [0.045, 0.04, -0.33],
  RightToeEnd: [0.05, 0.02, -0.24],
};
// name: [parent, segment end (null: short stub), radius in metres]; *End names are segment ends only.
const BONES = {
  Hips: [null, 'Spine', 0.18],
  Spine: ['Hips', 'Spine1', 0.18],
  Spine1: ['Spine', 'Neck', 0.18],
  Neck: ['Spine1', 'Head', 0.07],
  Head: ['Neck', 'HeadTop', 0.15],
  Jaw: ['Head', 'JawEnd', 0.045],
  JawEnd: ['Jaw', null, 0.03],
  LeftShoulder: ['Spine1', 'LeftArm', 0.075],
  LeftArm: ['LeftShoulder', 'LeftForeArm', 0.08],
  LeftForeArm: ['LeftArm', 'LeftHand', 0.07],
  LeftHand: ['LeftForeArm', 'LeftHandMiddle1', 0.065],
  LeftHandMiddle1: ['LeftHand', null, 0.05],
  RightShoulder: ['Spine1', 'RightArm', 0.075],
  RightArm: ['RightShoulder', 'RightForeArm', 0.08],
  RightForeArm: ['RightArm', 'RightHand', 0.07],
  RightHand: ['RightForeArm', 'RightHandMiddle1', 0.065],
  RightHandMiddle1: ['RightHand', null, 0.05],
  LeftUpLeg: ['Hips', 'LeftLeg', 0.11],
  LeftLeg: ['LeftUpLeg', 'LeftFoot', 0.085],
  LeftFoot: ['LeftLeg', 'LeftToeBase', 0.07],
  LeftToeBase: ['LeftFoot', 'LeftToeEnd', 0.06],
  LeftToeEnd: ['LeftToeBase', null, 0.04],
  RightUpLeg: ['Hips', 'RightLeg', 0.11],
  RightLeg: ['RightUpLeg', 'RightFoot', 0.085],
  RightFoot: ['RightLeg', 'RightToeBase', 0.07],
  RightToeBase: ['RightFoot', 'RightToeEnd', 0.06],
  RightToeEnd: ['RightToeBase', null, 0.04],
};
const ARM = /^(Left|Right)(ForeArm|Hand)/;
const isNavy = (c) => c[2] > c[0] + 0.02 && (c[0] + c[1] + c[2]) / 3 < 0.35;
const TORSO_LEG = /^(Hips|Spine|(Left|Right)UpLeg)/;
const isSkin = (c) => c[0] > 0.35 && c[0] > c[2] + 0.12;
const adjust = (x, y, z, b, rgb) => {
  let s = 0;
  // Hands and cuffs hang beside the tool belt pouches: the belt and hips stay on the body, sleeves and skin on the arm.
  if (y < 1.2 && Math.abs(x) < 0.225 && ARM.test(b)) s += 2;
  if (y < 1.2 && Math.abs(x) > 0.25 && TORSO_LEG.test(b)) s += 2;
  if (rgb && isSkin(rgb) && y < 1.0 && !/Hand/.test(b)) s += 4;
  // The stride angled both thighs; below the hip joint the cloth follows the thighs, so straightening them leaves no bulge.
  if (b === 'Hips') s += Math.max(0, 0.87 - y) * 12;
  return s;
};

// ------------------------------------------------------------------ arms off the torso (openspec fix-scan-body-skinning)
// Her sleeves lie against the coverall sides and the tool-belt pouches from the armpit to the wrists: cut them apart below the
// armpit and cap both sides, navy cloth on the caps (skin where a cap closes off a hand).
const colors = vertexColors(tex, body.uv);
// Follow the narrow contact between the sleeve and leather on each side. The left
// pouch runs diagonally across the inner cuff, the right holds tools up to the elbow.
const pouch = (x, y, z, rgb) => {
  if (y < 0.74 || y > 1.38) return undefined;
  if (x > 0) {
    if (y < 0.88) return x > 0.22 && z < 0.035 ? 1 : 0;
    if (y > 1.08) return x > 0.213 - (y - 1.08) * 0.081 + z * 0.055 && z > -0.124 && z < 0.053 ? 1 : 0;
    if (x < 0.221 || z > 0.022 || (z > -0.076 && x < 0.29 && rgb[2] < rgb[0] + 0.006)) return 0;
    return x > 0.262 + (z + 0.026) * 0.48 ? 1 : 0;
  }
  if (y < 0.9) return x < -0.21 ? 2 : 0;
  if (y > 1.145) return -x > 0.164 + (z + 0.095) * 0.39 && z < -0.02 && z > -0.188 ? 2 : 0;
  if (z > -0.084 && x > -0.226 && rgb[2] < rgb[0] + 0.004) return 0;
  return -x > 0.227 - (y - 0.92) * 0.19 + (z + 0.10) * 0.24 && z < -0.029 && z > -0.19 ? 2 : 0;
};
const armLabels = labelArms(body, { J, BONES, color: colors, adjust, override: pouch });
const texelColor = (v) => colors.subarray(v * 3, v * 3 + 3);
const pickTexel = (rim, c) => {
  const near = (v) => Math.hypot(body.pos[v * 3] - c[0], body.pos[v * 3 + 1] - c[1], body.pos[v * 3 + 2] - c[2]);
  const navy = rim.filter((v) => isNavy(texelColor(v)));
  const skin = rim.filter((v) => isSkin(texelColor(v)));
  const from = navy.length >= rim.length * 0.3 ? navy : skin.length ? skin : rim;
  return from.reduce((best, v) => (near(v) < near(best) ? v : best), from[0]);
};
// Close the sleeves with curved panels around their own axes. Folding them to the
// centre bone would pull the cloth inward as the elbow bends.
const arms = splitArms(body, armLabels, {
  armpitY: { Left: 1.37, Right: 1.37 }, torsoAxis: [J.Spine1[0], J.Spine1[2]], pick: pickTexel,
  sleeveAxis: { Left: [0.27, -0.042], Right: [-0.242, -0.108] }, blend: 0.068, band: 0, bulge: 0.06,
});

finishSeams(body, arms);
dressSeams(body, arms, colors, tex);

// Across the shoulder, the dense new rim would otherwise change weights in just a few
// millimetres. Distribute the transition over the width of the deltoid on each side.
function blendShoulders({ W, wPos, nW, NB, boneIndex }) {
  for (let i = 0; i < nW; i++) {
    const x = wPos[3 * i], y = wPos[3 * i + 1];
    const side = x > 0 ? 'Left' : 'Right';
    const d = Math.abs(x);
    const gain = smooth(1.29, 1.325, y) * smooth(1.54, 1.46, y) * smooth(0.055, 0.105, d);
    if (!gain || d < 0.08) continue;
    const arm = boneIndex.get(side + 'Arm');
    const shoulder = boneIndex.get(side + 'Shoulder');
    const share = x > 0 ? smooth(0.145, 0.214, d) : smooth(0.112, 0.186, d);
    const offset = i * NB;
    for (let b = 0; b < NB; b++) W[offset + b] *= 1 - gain;
    W[offset + arm] += gain * share;
    W[offset + shoulder] += gain * (1 - share);
  }
}
const skin = skinScan({
  pos: body.pos,
  nor: body.nor,
  uv: body.uv,
  indices: body.indices,
  J,
  BONES,
  color: vertexColors(tex, body.uv),
  adjust,
  arms,
  post: blendShoulders,
  // Neck column measured off the scan: her hair wraps the neck from y 1.5 up, with a strip of throat skin in front; skin and the
  // hair next to it turn with the head, the coverall collar (navy) stays on the chest.
  neck: { collarY: 1.52, jawLineY: 1.635, axis: [0.045, -0.005], radius: 0.065, margin: 0.015, faceRadius: 0.17, include: (c) => !isNavy(c) },
  jaw: { mouthY: 1.68, chinY: 1.635, hingeZ: J.Jaw[2], cx: J.Jaw[0] },
  // Keep the original fused finger groups on the hand joints (per-character-motion design, task 5.5).
  hands: false,
});

await packBody({
  dst,
  meshName: 'Ruiz',
  materialName: 'technician',
  generator: 'scripts/fix-ruiz-glb.mjs',
  extras: glb.j.asset.extras,
  body,
  skin,
  J,
  color: encodeWebp(Buffer.concat([Buffer.from('P6\n1024 1024\n255\n'), tex.data]), 1024, 86),
  normal: encodeWebp(Buffer.concat([Buffer.from('P6\n1024 1024\n255\n'), normal.data]), 512, 90),
});
