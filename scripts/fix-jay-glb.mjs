// Prepares the Sketchfab "Black Squad Soldier Character" GLB (goaldam.ron, Sketchfab Standard licence; the page is in CREDITS.md) as
// Jay's body for bodyModel.ts (ADR-0026): first seen as the body under the first-person camera (sandbox/body-awareness.html).
//   node scripts/fix-jay-glb.mjs <black_squad_soldier_character.glb> [public/assets/models/squad/jay.glb]
// The source is an unrigged, hand-modelled soldier in a T-pose (no skin in the GLB or in the download's FBX): 4 meshes and 4
// materials (arms with the shirt, body with the plate carrier and legs, head with the neck gaiter, helmet), ~25k triangles, a colour
// and a normal PNG per material (two at 1024 px, two at 512 px). The arm and helmet textures repeat (their UVs run to u = 2).
// 1.99 m to the top of the helmet, eyes at 1.83 m, facing +Z once the Z-up wrapper is baked. What it does, on top of
// scripts/lib/scan-body.mjs (whose pipeline takes one material):
//   - packs the four colour maps into one 2048 px atlas and the four normal maps into a matching one, remapping each mesh's UVs
//     into its cell; a repeating texture gets a cell twice its width holding the image twice, so u in [0, 2) stays continuous;
//   - bakes the transforms (Y-up metres, feet on y = 0, facing +Z) and welds the meshes;
//   - simplifies only where the surface moves less than 0.4 mm (meshopt error 0.0002 of the model's size): about half the source's
//     triangles lie on flat panels of cloth and plate, so ~25k -> ~12.4k with no visible change;
//   - skins to the Mixamo-named skeleton in J (measured off the model: front and side renders on a 10 cm grid) with the neck rule,
//     a jaw mask under the gaiter, and no hand rig yet (see `hands` below);
//     bodyModel.ts lowers the T-pose arms to the rest pose from those bones like any rigged model. The arms stand clear of the
//     torso, so no arm/torso split is needed;
//   - keeps the colour atlas at 2048 px (every source texel: the body is seen from a few centimetres in first person) and the
//     normal atlas at 1024 px, as WebP; meshopt-compressed and quantized like the other bodies.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readGlb, bakeScan, decodeImage, vertexColors, decimate, skinScan, packBody, encodeWebp } from './lib/scan-body.mjs';

const [src, dst = 'public/assets/models/squad/jay.glb'] = process.argv.slice(2);
if (!src) throw new Error('usage: node scripts/fix-jay-glb.mjs <source.glb> [out.glb]');

// ------------------------------------------------------------------ atlas
const pngSize = (b) => [b.readUInt32BE(16), b.readUInt32BE(20)];

function atlasGlb(glb) {
  const { j, read, imageBytes } = glb;
  const mats = j.materials.map((m, mi) => {
    const color = Buffer.from(imageBytes(m.pbrMetallicRoughness.baseColorTexture.index));
    const normal = Buffer.from(imageBytes(m.normalTexture.index));
    let umax = 0, vmax = 0;
    for (const mesh of j.meshes) for (const p of mesh.primitives) {
      if (p.material !== mi) continue;
      const uv = read(p.attributes.TEXCOORD_0);
      for (let i = 0; i < uv.length; i += 2) { umax = Math.max(umax, uv[i]); vmax = Math.max(vmax, uv[i + 1]); }
    }
    if (vmax > 1.001 || umax > 2) throw new Error(`atlas: material ${m.name} UVs run to ${umax.toFixed(2)}, ${vmax.toFixed(2)}`);
    const [w, h] = pngSize(color);
    return { name: m.name, color, normal, w, h, repeats: umax > 1.001 ? 2 : 1 };
  });
  // Skyline packing on a grid of the narrowest cell, widest cells first, into a square as wide as the widest cell.
  const order = mats.map((_, i) => i).sort((a, b) => mats[b].w * mats[b].repeats - mats[a].w * mats[a].repeats || mats[b].h - mats[a].h);
  const SIZE = Math.max(...mats.map((m) => m.w * m.repeats));
  const G = Math.min(...mats.map((m) => m.w));
  const sky = new Array(SIZE / G).fill(0);
  for (const i of order) {
    const m = mats[i];
    const span = (m.w * m.repeats) / G;
    let best = -1, bestY = Infinity;
    for (let c = 0; c + span <= sky.length; c++) {
      const top = Math.max(...sky.slice(c, c + span));
      if (top < bestY) { bestY = top; best = c; }
    }
    m.cell = [best * G, bestY];
    for (let c = best; c < best + span; c++) sky[c] = bestY + m.h;
  }
  if (Math.max(...sky) > SIZE) throw new Error(`atlas: the cells do not fit ${SIZE} px square`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jay-atlas-'));
  const compose = (key, background) => {
    const args = ['-size', `${SIZE}x${SIZE}`, `xc:${background}`];
    mats.forEach((m, i) => {
      const file = path.join(tmp, `${key}${i}.png`);
      fs.writeFileSync(file, m[key]);
      for (let r = 0; r < m.repeats; r++) args.push(file, '-geometry', `+${m.cell[0] + r * m.w}+${m.cell[1]}`, '-composite');
    });
    args.push('png:-');
    return execFileSync('magick', args, { maxBuffer: 1 << 29 });
  };
  const colorPng = compose('color', '#000000');
  const normalPng = compose('normal', '#8080ff');
  fs.rmSync(tmp, { recursive: true, force: true });
  const remapped = new Map();
  for (const mesh of j.meshes) for (const p of mesh.primitives) {
    const m = mats[p.material];
    const uv = read(p.attributes.TEXCOORD_0);
    const out = new Float32Array(uv.length);
    for (let i = 0; i < uv.length; i += 2) {
      out[i] = (m.cell[0] + uv[i] * m.w) / SIZE;
      out[i + 1] = (m.cell[1] + uv[i + 1] * m.h) / SIZE;
    }
    remapped.set(p.attributes.TEXCOORD_0, out);
  }
  console.log(`atlas: ${SIZE} px, ${mats.map((m) => `${m.name} ${m.w * m.repeats}x${m.h} at ${m.cell}`).join(', ')}`);
  return {
    ...glb,
    j: { ...j, materials: [{ name: 'atlas', pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }] },
    read: (ai) => remapped.get(ai) ?? read(ai),
    colorPng,
    normalPng,
  };
}

const glb = atlasGlb(readGlb(src));
const mesh = bakeScan(glb);
const tex = decodeImage(glb.colorPng);
const body = await decimate(mesh, [{ name: 'all', test: () => true, error: 0.0002 }]);

// ------------------------------------------------------------------ skeleton (metres, Y up, facing +Z; left is +X)
// Measured off front and side renders of the baked model. T-pose: the arms run level at y 1.59 along z -0.035; the legs hang straight.
const J = {
  Hips: [0.0, 0.95, -0.02],
  Spine: [0.0, 1.12, -0.03],
  Spine1: [0.0, 1.33, -0.03],
  Neck: [0.0, 1.62, -0.01],
  Head: [-0.005, 1.715, 0.0],
  HeadTop: [-0.005, 1.99, 0.0],
  // Under the gaiter: mouth line y 1.748, chin y 1.712 with its front near z 0.12.
  Jaw: [-0.005, 1.763, 0.0],
  JawEnd: [-0.005, 1.712, 0.115],
  LeftShoulder: [0.04, 1.59, -0.035],
  LeftArm: [0.19, 1.59, -0.035],
  LeftForeArm: [0.5, 1.585, -0.035],
  LeftHand: [0.765, 1.578, -0.035],
  LeftHandMiddle1: [0.87, 1.575, -0.03],
  RightShoulder: [-0.04, 1.59, -0.035],
  RightArm: [-0.19, 1.59, -0.035],
  RightForeArm: [-0.5, 1.585, -0.035],
  RightHand: [-0.77, 1.578, -0.035],
  RightHandMiddle1: [-0.875, 1.575, -0.03],
  LeftUpLeg: [0.105, 0.94, -0.02],
  LeftLeg: [0.115, 0.53, -0.01],
  LeftFoot: [0.115, 0.095, -0.02],
  LeftToeBase: [0.115, 0.035, 0.11],
  LeftToeEnd: [0.115, 0.03, 0.19],
  RightUpLeg: [-0.105, 0.94, -0.02],
  RightLeg: [-0.11, 0.53, -0.01],
  RightFoot: [-0.11, 0.095, -0.02],
  RightToeBase: [-0.11, 0.035, 0.11],
  RightToeEnd: [-0.11, 0.03, 0.19],
};
// name: [parent, segment end (null: short stub), radius in metres]; *End names are segment ends only.
const BONES = {
  Hips: [null, 'Spine', 0.2],
  Spine: ['Hips', 'Spine1', 0.2],
  Spine1: ['Spine', 'Neck', 0.21],
  Neck: ['Spine1', 'Head', 0.08],
  Head: ['Neck', 'HeadTop', 0.16],
  Jaw: ['Head', 'JawEnd', 0.045],
  JawEnd: ['Jaw', null, 0.03],
  LeftShoulder: ['Spine1', 'LeftArm', 0.08],
  LeftArm: ['LeftShoulder', 'LeftForeArm', 0.085],
  LeftForeArm: ['LeftArm', 'LeftHand', 0.07],
  LeftHand: ['LeftForeArm', 'LeftHandMiddle1', 0.06],
  LeftHandMiddle1: ['LeftHand', null, 0.05],
  RightShoulder: ['Spine1', 'RightArm', 0.08],
  RightArm: ['RightShoulder', 'RightForeArm', 0.085],
  RightForeArm: ['RightArm', 'RightHand', 0.07],
  RightHand: ['RightForeArm', 'RightHandMiddle1', 0.06],
  RightHandMiddle1: ['RightHand', null, 0.05],
  LeftUpLeg: ['Hips', 'LeftLeg', 0.12],
  LeftLeg: ['LeftUpLeg', 'LeftFoot', 0.09],
  LeftFoot: ['LeftLeg', 'LeftToeBase', 0.07],
  LeftToeBase: ['LeftFoot', 'LeftToeEnd', 0.06],
  LeftToeEnd: ['LeftToeBase', null, 0.04],
  RightUpLeg: ['Hips', 'RightLeg', 0.12],
  RightLeg: ['RightUpLeg', 'RightFoot', 0.09],
  RightFoot: ['RightLeg', 'RightToeBase', 0.07],
  RightToeBase: ['RightFoot', 'RightToeEnd', 0.06],
  RightToeEnd: ['RightToeBase', null, 0.04],
};
const ARM = /^(Left|Right)(Arm|ForeArm|Hand)/;
// The plate carrier's shoulder straps and the pouches on its sides stay on the torso: in the T-pose nothing of the arm lies
// within 23 cm of the centre line, and nothing of the vest lies past 28 cm.
const adjust = (x, y, z, b) => {
  let s = 0;
  if (Math.abs(x) < 0.23 && ARM.test(b)) s += 3;
  if (Math.abs(x) > 0.28 && y > 1.4 && !ARM.test(b) && !/Shoulder/.test(b)) s += 3;
  // The upper spine's capsule (21 cm, for the plate carrier) rounds up past the neck joint onto the back of the helmet and gaiter:
  // above the neck joint the torso bones lose out entirely, so the head and neck carry everything there.
  if (y > J.Neck[1] - 0.01 && /^(Hips|Spine)/.test(b)) s += 6;
  return s;
};

const skin = skinScan({
  pos: body.pos,
  nor: body.nor,
  uv: body.uv,
  indices: body.indices,
  J,
  BONES,
  color: vertexColors(tex, body.uv),
  adjust,
  // The gaiter wraps the neck from the collar to the chin; all of it turns with the head (no navy-collar style exclusion: the
  // plate carrier's collar sits below collarY).
  neck: { collarY: 1.62, jawLineY: 1.712, axis: [-0.005, -0.01], radius: 0.075, margin: 0.015, faceRadius: 0.17, include: () => true },
  jaw: { mouthY: 1.748, chinY: 1.712, hingeZ: J.Jaw[2], cx: J.Jaw[0] },
  // No hand rig yet (hands: { thumbToward: { Left: [0, 0, 1], Right: [0, 0, 1] }, pinThumbs: ['Left', 'Right'] } adds one). The
  // gloves' fingers are modelled apart but already curled into a claw, and hand-rig.mjs reads each finger's direction off its
  // curled shape: the curl axes come out ~45 degrees off the knuckle line, so a fist swings the tips into the next finger and
  // stretches the glove between the middle and end segments 3.5-4x (bodyModel.test.ts allows 2.5x). The first-person viewmodel
  // has its own gloved hands, so the body's hands are rarely seen.
  hands: false,
});

await packBody({
  dst,
  meshName: 'Jay',
  materialName: 'soldier',
  generator: 'scripts/fix-jay-glb.mjs',
  extras: glb.j.asset.extras,
  body,
  skin,
  J,
  color: encodeWebp(glb.colorPng, 2048, 86),
  normal: encodeWebp(glb.normalPng, 1024, 90),
});
