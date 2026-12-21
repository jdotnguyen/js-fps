// Nick Cousineau, Episode 4. Requires ImageMagick.
// node scripts/fix-nick-glb.mjs secret_agent_male_character__high_poly_version.glb secret-agent-male-character-high-poly-version.zip
// Sho 80, CC BY 4.0. See CREDITS.md for the original files and modifications.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { unzipSync } from 'fflate';
import { bakeScan, decimate, decodeImage, packBody, readGlb, skinScan, smooth, vertexColors } from './lib/scan-body.mjs';

const [source, archive, folder = 'public/assets/models/squad'] = process.argv.slice(2);
if (!source || !archive) throw Error('Usage: node scripts/fix-nick-glb.mjs <source.glb> <original.zip> [output directory]');
const glb = readGlb(source);
const mesh = bakeScan(glb);
const prefix = 'textures/texture_pbr_20260108';
const maps = unzipSync(readFileSync(archive), {
  filter: ({ name }) => name === prefix + '.jpeg' || name === prefix + '_normal.jpeg',
});

// The ZIP has the original 4096px textures. Its V axis is the reverse of the
// Sketchfab GLB's base colour coordinates. Only base colour and normal are
// used by the cast shader. Leave the ground and its AO out of both versions.
function texture(normal, home) {
  const input = maps[prefix + (normal ? '_normal' : '') + '.jpeg'];
  if (!input) throw Error('Missing source texture');
  const side = normal ? 1024 : 2048;
  const args = ['-', '-flip', '-resize', side + 'x' + side];
  if (home) {
    // Separate neutral strip for the knit top, below the original atlas.
    args.push('(', '-size', side + 'x' + side / 8, normal ? 'xc:#8080ff' : 'gradient:#42635f-#0b2927', ')', '-append');
  }
  return execFileSync(
    process.platform === 'win32' ? 'magick' : 'convert',
    [...args, '-quality', normal ? '90' : '86', '-strip', 'webp:-'],
    { input, maxBuffer: 1 << 24 },
  );
}

// Source height 1.077731, +Y up, +Z forward and both arms already horizontal.
for (let i = 0; i < mesh.P.length; ++i) mesh.P[i] *= 1.82 / 1.077731;
const body = await decimate(mesh, [
  { name: 'head', test: (_, y) => y > 1.55, error: 0.00075 },
  { name: 'hands', test: (x) => Math.abs(x) > 0.71, error: 0.00048 },
  { name: 'clothes', test: () => true, error: 0.002 },
]);

// Joint centres sampled at cross sections of the T pose, in metres.
const J = {},
  BONES = {};
function joint(name, pos, parent, end, radius) {
  J[name] = pos;
  BONES[name] = [parent, end, radius];
}
joint('Hips', [0, 0.91, 0], null, 'Spine', 0.175);
joint('Spine', [0, 1.08, 0], 'Hips', 'Spine1', 0.175);
joint('Spine1', [0, 1.29, -0.012], 'Spine', 'Neck', 0.18);
joint('Neck', [0, 1.52, -0.002], 'Spine1', 'Head', 0.065);
joint('Head', [0, 1.635, 0.01], 'Neck', 'HeadTop', 0.127);
J.HeadTop = [0, 1.82, 0.01];
joint('Jaw', [0, 1.65, 0.01], 'Head', 'JawEnd', 0.046);
joint('JawEnd', [0, 1.565, 0.1], 'Jaw', null, 0.03);
for (const s of ['Left', 'Right']) {
  const m = s === 'Left' ? 1 : -1;
  joint(s + 'Shoulder', [0.09 * m, 1.447, -0.03], 'Spine1', s + 'Arm', 0.087);
  joint(s + 'Arm', [0.205 * m, 1.438, -0.046], s + 'Shoulder', s + 'ForeArm', 0.083);
  joint(s + 'ForeArm', [0.456 * m, 1.423, -0.04], s + 'Arm', s + 'Hand', 0.067);
  joint(s + 'Hand', [0.703 * m, 1.415, -0.019], s + 'ForeArm', s + 'HandMiddle1', 0.052);
  joint(s + 'HandMiddle1', [0.791 * m, 1.415, -0.012], s + 'Hand', null, 0.043);
  joint(s + 'UpLeg', [0.092 * m, 0.89, 0.003], 'Hips', s + 'Leg', 0.103);
  joint(s + 'Leg', [0.14 * m, 0.492, -0.017], s + 'UpLeg', s + 'Foot', 0.084);
  joint(s + 'Foot', [0.182 * m, 0.092, -0.044], s + 'Leg', s + 'ToeBase', 0.076);
  joint(s + 'ToeBase', [0.196 * m, 0.04, 0.112], s + 'Foot', s + 'ToeEnd', 0.064);
  joint(s + 'ToeEnd', [0.203 * m, 0.03, 0.177], s + 'ToeBase', null, 0.04);
}

const skin = skinScan({
  ...body,
  J,
  BONES,
  adjust(x, y, z, bone) {
    const arm = /(Arm|Hand)/.test(bone);
    if (arm && (y < 1.344 || Math.abs(x) < 0.156)) return 4;
    if (!arm && Math.abs(x) > 0.255 && y > 1.34) return 4;
    if (y > 1.567 && /Spine/.test(bone)) return 5;
    return 0;
  },
  // The jacket seam follows the shoulder, then gives way to the sleeve.
  post({ W, wPos, nW, NB, boneIndex }) {
    for (let v = 0; v < nW; ++v) {
      const x = wPos[v * 3],
        y = wPos[v * 3 + 1],
        d = Math.abs(x);
      if (d < 0.14 || d > 0.315 || y < 1.31 || y > 1.556) continue;
      const side = x > 0 ? 'Left' : 'Right';
      const arm = v * NB + boneIndex.get(side + 'Arm');
      const shoulder = v * NB + boneIndex.get(side + 'Shoulder');
      const gain = smooth(0.17, 0.254, d) * smooth(1.34, 1.365, y);
      const share = W[arm] + W[shoulder];
      W[arm] = share * gain;
      W[shoulder] = share * (1 - gain);
    }
  },
  neck: { collarY: 1.526, jawLineY: 1.594, axis: [0, 0], radius: 0.069, margin: 0.023, faceRadius: 0.156 },
  jaw: { mouthY: 1.611, chinY: 1.561, hingeZ: 0.012, cx: 0 },
  hands: { thumbToward: { Left: [0, 0, 1], Right: [0, 0, 1] }, pinThumbs: ['Left', 'Right'] },
});

async function write(home) {
  const name = home ? 'nick_home' : 'nick';
  await packBody({
    dst: folder + '/' + name + '.glb',
    meshName: name,
    materialName: home ? 'knit' : 'denim',
    generator: 'scripts/fix-nick-glb.mjs',
    extras: glb.j.asset.extras,
    body,
    skin,
    J,
    color: texture(false, home),
    normal: texture(true, home),
  });
}
await write(false);

// The source is a single scan, including Nick's jacket. Fit the same shell
// closer to the chest, reduce the collar and cuffs, and keep the crew-neck
// visible under a light cardigan. Duplicate only vertices along garment edges
// so the new material never interpolates across face, fingers or jeans.
const { pos, nor, indices, uv } = body;
const colour = vertexColors(decodeImage(glb.imageBytes(0)), uv);
const layer = new Map();
const joints = [...skin.joints],
  weights = [...skin.weights];
for (let i = 1; i < uv.length; i += 2) uv[i] *= 8 / 9;
for (let i = 0; i < pos.length; i += 3) {
  const x = pos[i],
    y = pos[i + 1],
    z = pos[i + 2],
    d = Math.abs(x);
  const torso = smooth(0.94, 1.03, y) * smooth(1.57, 1.49, y) * smooth(0.28, 0.18, d);
  const sleeve = smooth(0.18, 0.29, d) * smooth(0.72, 0.67, d) * smooth(1.32, 1.36, y);
  const collar = smooth(1.45, 1.535, y) * smooth(1.585, 1.552, y) * smooth(0.19, 0.09, d) * smooth(0.05, 0.09, Math.hypot(x, z));
  pos[i] -= x * 0.105 * torso;
  pos[i + 1] -= (y - 1.42) * 0.105 * sleeve + 0.035 * collar;
  pos[i + 2] -= z * (0.17 * torso + 0.15 * collar) + (z + 0.035) * 0.105 * sleeve;
}

// Fair the raised denim pockets, collar and fastenings. Equal positions
// across UV islands share one neighbourhood so the knit stays watertight.
const welded = new Map();
const vertices = [];
for (let i = 0; i < pos.length; i += 3) {
  const p = pos.slice(i, i + 3);
  const key = p.map((v) => v.toFixed(5)).join(',');
  if (!welded.has(key)) {
    const [x, y, z] = p;
    const gain = smooth(0.953, 1.003, y) * smooth(1.583, 1.537, y) * smooth(0.7, 0.64, Math.abs(x));
    welded.set(key, { p, adjacent: new Set(), gain, norm: [0, 0, 0] });
  }
  vertices.push(welded.get(key));
}
for (let t = 0; t < indices.length; t += 3) {
  const [a, b, c] = indices.slice(t, t + 3).map((v) => vertices[v]);
  a.adjacent.add(b).add(c);
  b.adjacent.add(c).add(a);
  c.adjacent.add(a).add(b);
}
const cloth = [...welded.values()].filter((v) => v.gain && v.adjacent.size);
for (let pass = 0; pass < 8; ++pass) {
  for (const v of cloth) {
    const next = [0, 0, 0];
    for (const o of v.adjacent) for (let k = 0; k < 3; ++k) next[k] += o.p[k];
    v.next = v.p.map((n, k) => n + 0.5 * v.gain * (next[k] / v.adjacent.size - n));
  }
  for (const v of cloth) v.p = v.next;
}
for (let t = 0; t < indices.length; t += 3) {
  const [a, b, c] = indices.slice(t, t + 3).map((v) => vertices[v]);
  if (!a.gain && !b.gain && !c.gain) continue;
  const u = b.p.map((n, k) => n - a.p[k]),
    v = c.p.map((n, k) => n - a.p[k]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  for (const vert of [a, b, c]) for (let k = 0; k < 3; ++k) vert.norm[k] += n[k];
}
vertices.forEach(({ p, norm, gain }, i) => {
  const length = Math.hypot(...norm);
  if (!gain || !length) return;
  for (let k = 0; k < 3; ++k) {
    pos[i * 3 + k] = p[k];
    nor[i * 3 + k] += gain * (norm[k] / length - nor[i * 3 + k]);
  }
});
for (let t = 0; t < indices.length; t += 3) {
  const tri = indices.slice(t, t + 3);
  const centre = (k) => tri.reduce((sum, v) => sum + pos[v * 3 + k], 0) / 3;
  const x = Math.abs(centre(0)),
    y = centre(1),
    z = centre(2);
  if (y < 0.937 || y > 1.568 || x > 0.712) continue;
  // Follow the existing blue jean seams rather than cutting straight through
  // the rolled cuffs, undershirt and ribbing at a coordinate threshold.
  const denim = tri.reduce((sum, v) => sum + colour[v * 3 + 2] - colour[v * 3], 0);
  if (denim < 0.04 && ((y > 1.478 && x < 0.133) || x > 0.682 || (z > 0 && x < 0.116) || y < 0.999)) continue;
  for (let i = t; i < t + 3; i++) {
    const v = indices[i];
    if (!layer.has(v)) {
      const p = v * 3;
      const side = Math.abs(pos[p]);
      const shade =
        0.29 +
        0.17 * (1 - Math.abs(nor[p + 2])) +
        0.06 * Math.cos(53 * pos[p + 1]) +
        0.02 * Math.cos(124 * pos[p + 1]) +
        0.02 * Math.sin(71 * side) +
        0.37 * (smooth(0.68, 0.69, side) + smooth(0.995, 0.965, pos[p + 1]));
      layer.set(v, pos.length / 3);
      pos.push(...pos.slice(p, p + 3));
      nor.push(...nor.slice(p, p + 3));
      uv.push(0.5, (8 + Math.max(0.08, Math.min(0.92, shade))) / 9);
      joints.push(...joints.slice(4 * v, 4 * v + 4));
      weights.push(...weights.slice(4 * v, 4 * v + 4));
    }
    indices[i] = layer.get(v);
  }
}
if (pos.length / 3 > 65535) throw Error('Shirt exceeds packed vertex limit');
skin.joints = Uint8Array.from(joints);
skin.weights = Uint16Array.from(weights);
await write(true);
