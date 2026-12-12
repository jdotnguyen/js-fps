// Builds Sung from restore50's Construction Worker In Safety Gear (CC BY 4.0).
// node scripts/fix-sung-glb.mjs "construction-worker-in-safety-gear/source/Construction Worker in Safety Gear.glb" [out.glb]
// Use the original Sketchfab download (one mesh with TRS, 222,507 triangles).
// Requires ImageMagick. Keep the bind skeleton so bodyModel.ts straightens the raised left arm as before.
import { bakeScan, capHoles, decimate, decodeImage, dropIslands, encodeWebp, labelArms, packBody, readGlb,
  removeTriangles, smooth, skinScan, splitArms, vertexColors } from './lib/scan-body.mjs';
import cast from '../src/data/cast/sung/body.json' with { type: 'json' };

const [src, dst = 'public/assets/models/squad/sung.glb'] = process.argv.slice(2);
if (!src) throw new Error('usage: node scripts/fix-sung-glb.mjs <source.glb> [out.glb]');
const glb = readGlb(src);
const mat = glb.j.materials[0];
const colorPng = glb.imageBytes(mat.pbrMetallicRoughness.baseColorTexture.index);
const normalPng = glb.imageBytes(mat.normalTexture.index);
const texture = decodeImage(colorPng);
const mesh = bakeScan(glb);

// The hollow rolled plan passes through the right glove. Trim the protruding ends and
// remove the detached inside wall too, or it will follow the hip as the glove moves.
{
  const { P } = mesh;
  const tubeCoordinates = (i) => {
    const x = P[i] + 0.3437, y = P[i + 1] - 0.9466, z = P[i + 2] + 0.3618;
    const t = x * 0.2506 - y * 0.262 + z * 0.932;
    const r = Math.hypot(x - t * 0.2506, y + t * 0.262, z - t * 0.932);
    return { t, r };
  };
  const tube = new Uint8Array(P.length / 3);
  for (let v = 0; v < tube.length; v++) {
    const { r, t } = tubeCoordinates(v * 3);
    if (r < 0.038 && (t < 0.315 || t > 0.46)) tube[v] = 1;
  }
  const cut = removeTriangles(mesh, (a, b, c) => tube[a] || tube[b] || tube[c], 'tube');
  dropIslands(mesh, ({ count, max }) => max[0] < -0.1 && count < 5000);
  capHoles(mesh, cut);

  // Recess the two ends of the grip into the fist. The scanned fingers curl over the
  // opening, so keep the outline and soften the lip as it turns into the palm.
  for (let i = 0; i < P.length; i += 3) {
    const { r, t } = tubeCoordinates(i);
    if (r >= 0.046 || t < 0.3 || t > 0.47) continue;
    const inset = 0.021 * smooth(0.046, 0.012, r) * (smooth(0.37, 0.315, t) - smooth(0.40, 0.46, t));
    P[i] += 0.2506 * inset;
    P[i + 1] -= 0.262 * inset;
    P[i + 2] += 0.932 * inset;
  }
}

const body = await decimate(mesh, [
  { name: 'right arm', test: (x, y) => x < -0.145 && y > 0.77 && y < 1.45, error: 0.0008 },
  { name: 'face', test: (x, y, z) => y > 1.54 && y < 1.79 && Math.abs(x) < 0.14 && z > -0.22, error: 0.00048 },
  { name: 'rest', test: () => true, error: 0.00112 },
]);

// ------------------------------------------------------------------ skeleton (metres, Y up, facing +Z; left is +X)
// Measured off the scan (height 1.90 m including hard hat). Hips are level in Z so bodyModel's yaw is 0.
const J = {
  Hips: [0.015, 0.94, -0.135],
  Spine: [0.015, 1.10, -0.145],
  Spine1: [0.015, 1.32, -0.155],
  Neck: [0.015, 1.53, -0.145],
  Head: [0.015, 1.62, -0.115],
  HeadTop: [0.015, 1.90, -0.115],
  // Jaw hinge near the ear/cheek and the chin tip (face sits around z = -0.02..0.00, chin at y = 1.57, mouth at y = 1.62).
  Jaw: [0.015, 1.66, -0.105],
  JawEnd: [0.015, 1.575, -0.02],
  LeftShoulder: [0.08, 1.46, -0.145],
  LeftArm: [0.20, 1.44, -0.135],
  LeftForeArm: [0.31, 1.28, -0.035],
  LeftHand: [0.295, 1.44, 0.085],
  LeftHandMiddle1: [0.255, 1.53, 0.135],
  RightShoulder: [-0.05, 1.46, -0.145],
  RightArm: [-0.19, 1.44, -0.145],
  RightForeArm: [-0.245, 1.18, -0.125],
  RightHand: [-0.245, 0.92, -0.03],
  RightHandMiddle1: [-0.24, 0.82, -0.005],
  LeftUpLeg: [0.115, 0.91, -0.135],
  LeftLeg: [0.13, 0.49, -0.15],
  LeftFoot: [0.165, 0.10, -0.14],
  LeftToeBase: [0.19, 0.035, -0.02],
  LeftToeEnd: [0.205, 0.02, 0.045],
  RightUpLeg: [-0.085, 0.91, -0.135],
  RightLeg: [-0.115, 0.49, -0.12],
  RightFoot: [-0.135, 0.10, -0.105],
  RightToeBase: [-0.155, 0.035, 0.01],
  RightToeEnd: [-0.165, 0.02, 0.075],
};
// name: [parent, segment end (null: short stub), radius in metres]
const BONES = {
  Hips: [null, 'Spine', 0.18],
  Spine: ['Hips', 'Spine1', 0.19],
  Spine1: ['Spine', 'Neck', 0.19],
  Neck: ['Spine1', 'Head', 0.07],
  Head: ['Neck', 'HeadTop', 0.15],
  Jaw: ['Head', 'JawEnd', 0.045],
  JawEnd: ['Jaw', null, 0.03],
  LeftShoulder: ['Spine1', 'LeftArm', 0.075],
  LeftArm: ['LeftShoulder', 'LeftForeArm', 0.085],
  LeftForeArm: ['LeftArm', 'LeftHand', 0.075],
  LeftHand: ['LeftForeArm', 'LeftHandMiddle1', 0.07],
  LeftHandMiddle1: ['LeftHand', null, 0.055],
  RightShoulder: ['Spine1', 'RightArm', 0.075],
  RightArm: ['RightShoulder', 'RightForeArm', 0.085],
  RightForeArm: ['RightArm', 'RightHand', 0.075],
  RightHand: ['RightForeArm', 'RightHandMiddle1', 0.07],
  RightHandMiddle1: ['RightHand', null, 0.055],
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

// The raised left wrist passes close to the face. Keep the original separation by depth.
const adjust = (x, y, z, bone) => {
  if (x < 0.19 && z < 0.03 && /^Left(ForeArm|Hand)/.test(bone)) return 3;
  if (x > 0.21 && z > 0.02 && /^(Hips|Spine1?|Neck|Head|Jaw)$/.test(bone)) return 3;
  return 0;
};
const colors = vertexColors(texture, body.uv);
// The bare forearm and vest are separated by a narrow gap below the sleeve. At
// elbow height the two sides overlap in X, so use their opposing surface normals.
// Above the contact, follow the edge of the orange vest against the charcoal sleeve.
const rightArm = (x, y, z, [r, g], t) => {
  if (x > -0.12 || y < 0.76 || y > 1.55) return 0;
  if (y < 1.19) return x < -0.213 || (y < 0.98 && x < -0.17 && z > -0.075) ? 2 : 0;
  if (y < 1.265) {
    if (x < -0.215) return 2;
    if (x > -0.175 || z < -0.189 || z > -0.065) return 0;
    const nx = [0, 1, 2].reduce((sum, i) => sum + body.nor[body.indices[3 * t + i] * 3], 0);
    return nx > 0 ? 2 : 0;
  }
  return x < -0.16 && z > -0.25 && z < 0 && r < 1.9 * g ? 2 : 0;
};
const labels = labelArms(body, { J, BONES, color: colors, override: rightArm });
const arms = splitArms(body, labels, {
  armpitY: { Left: 0, Right: 1.38 }, blend: 0.06,
  torsoAxis: [J.Spine1[0], J.Spine1[2]], band: 0, sleeveAxis: { Right: [-0.245, -0.135] },
});

// Donor squares inside the scan's shirt, vest, arm and glove UV islands (centre and
// extent in the original 2048 px atlas). The normal and colour maps share this layout.
// Project across each seam in the plane of the patch so both maps retain their detail.
function dressRepairs() {
  const { pos, nor, uv, indices } = body;
  const shirt = [846, 551, 50], orange = [99, 1644, 98], leather = [1330, 1450, 54], skin = [1318, 1331, 66];
  const lower = [460, 1.081], upper = [460, 1.226];
  const originalCount = pos.length / 3;
  const copy = new Map();
  const labels2 = [...arms.labelOf], pieces2 = [...arms.pieceOf];
  for (let i = 0; i < indices.length; i += 3) {
    const tri = indices.slice(i, i + 3);
    const [x, y, z] = [0, 1, 2].map((j) => tri.reduce((s, v) => s + pos[v * 3 + j] / 3, 0));
    const cap = arms.capLabel[i / 3 - arms.capStart];
    const onArm = (cap ?? labels[i / 3]) === 2;
    let sample;
    if (cap !== undefined) sample = onArm ? (y > 1.31 ? shirt : skin) : orange;
    if (onArm && y < 0.92 && y > 0.76 && (z < -0.020 || z > 0.016) &&
        (tri.some((v) => colors[v * 3 + 2] > 0.27) ||
          Math.hypot(x + 0.265, y - 0.865, z + 0.06) < 0.055 ||
          Math.hypot(x + 0.23, y - 0.825, z - 0.06) < 0.044)) sample = leather;
    if (onArm && x > -0.230 && y > 1.01 && y < 1.295 && z < -0.05 && z > -0.184 &&
        tri.some((v) => nor[v * 3] > 0.75)) sample = skin;
    // The vest scan picked up skin colour and shadow behind the arm. Continue
    // both tape stripes across that area using a clean section of the same tape.
    if (!onArm && x < -0.154 && y > 1.012 && y < 1.40 && z > -0.244 && z < -0.043) {
      if (y > 1.255) sample = orange;
      else if (z > -0.186 && z < -0.054) sample = y > 1.15 ? upper : lower;
    }
    if (onArm && x > -0.231 && y > 1.31 && y < 1.43 && z > -0.258 && z < -0.036 &&
        tri.some((v) => colors[3 * v] > 0.5)) sample = shirt;
    if (!sample) continue;
    for (let k = 0; k < 3; k++) {
      const v = tri[k], j = v * 3;
      const key = v + '/' + sample[0] + '/' + sample[1];
      if (!copy.has(key)) {
        const [u, w, size] = sample;
        const glove = sample === leather;
        const a = glove ? (pos[j] + 0.25) / 0.18 : (pos[j + 2] + 0.145) / 0.26;
        const b = glove ? (0.84 - pos[j + 1]) / 0.19 : sample === skin ? (1.165 - pos[j + 1]) / 0.415 : (1.35 - pos[j + 1]) / 0.19;
        copy.set(key, pos.length / 3);
        pos.push(...pos.slice(j, j + 3));
        nor.push(...nor.slice(j, j + 3));
        if (sample === lower || sample === upper) {
          const offset = (pos[j + 2] + 0.125) * 380;
          const along = Math.max(-50, Math.min(71, (w - pos[j + 1]) * 1180));
          uv.push((u + offset) / 2048, (1896 - 0.19 * offset + along) / 2048);
        } else {
          const clamp = (t) => Math.max(-0.48, Math.min(0.48, t));
          uv.push((u + size * clamp(a)) / 2048, (w + size * clamp(b)) / 2048);
        }
        labels2.push(arms.labelOf[v]);
        pieces2.push(arms.pieceOf[v]);
      }
      indices[i + k] = copy.get(key);
    }
  }
  arms.labelOf = Int8Array.from(labels2);
  arms.pieceOf = Int8Array.from(pieces2);
  // Smooth the new normals across UV boundaries, keeping the two sides of the cut separate.
  const keys = Array.from({ length: pos.length / 3 }, (_, i) => pos.slice(i * 3, i * 3 + 3).join() + '/' + arms.pieceOf[i]);
  const ns = new Map(keys.slice(originalCount).map((key) => [key, [0, 0, 0]]));
  const neighbours = new Map([...ns.keys()].map((key) => [key, new Set()]));
  for (let t = 0; t < indices.length; t += 3) {
    const tri = indices.slice(t, t + 3);
    const edge = (v) => [0, 1, 2].map((k) => pos[v * 3 + k] - pos[tri[0] * 3 + k]);
    const a = edge(tri[1]), b = edge(tri[2]);
    for (const v of tri) {
      const n = ns.get(keys[v]);
      if (!n) continue;
      for (const o of tri) if (ns.has(keys[o])) neighbours.get(keys[v]).add(keys[o]);
      for (let k = 0; k < 3; k++) n[k] += a[(k + 1) % 3] * b[(k + 2) % 3] - a[(k + 2) % 3] * b[(k + 1) % 3];
    }
  }
  // Blend normals over the new patches so the individual rim triangles do not
  // leave radial highlights around the former tube.
  for (let pass = 0; pass < 4; pass++) {
    const next = new Map();
    for (const [key, adjacent] of neighbours) {
      const avg = [0, 0, 0];
      for (const a of adjacent) {
        const n = ns.get(a);
        const length = Math.hypot(...n) || 1;
        for (let k = 0; k < 3; k++) avg[k] += n[k] / length;
      }
      next.set(key, avg);
    }
    for (const [key, n] of next) ns.set(key, n);
  }
  keys.forEach((key, v) => {
    const n = ns.get(key);
    if (!n) return;
    const length = Math.hypot(...n);
    if (length > 1e-8) for (let k = 0; k < 3; k++) nor[3 * v + k] = n[k] / length;
  });
}
dressRepairs();

// The armpit is the only place the short sleeve touches the vest. Blend laterally across the
// shoulder seam, leaving the raised left hand clear of the chest.
function shoulders({ W, wPos, nW, NB, boneIndex }) {
  for (let v = 0; v < nW; v++) {
    const x = wPos[v * 3], y = wPos[v * 3 + 1], z = wPos[v * 3 + 2];
    const side = x < 0 ? 'Right' : 'Left';
    const arm = boneIndex.get(side + 'Arm'), shoulder = boneIndex.get(side + 'Shoulder');
    const d = Math.abs(x);
    const gain = smooth(1.30, 1.38, y) * smooth(1.59, 1.53, y) * smooth(0.04, -0.03, z);
    const w = smooth(0.154, 0.22, d);
    if (!gain || d < 0.105 || d > 0.28) continue;
    const j = v * NB;
    const delta = gain * (w * (W[j + arm] + W[j + shoulder]) - W[j + arm]);
    W[j + arm] += delta;
    W[j + shoulder] -= delta;
  }
}

const skin = skinScan({
  ...body, J, BONES, arms, adjust, elbowBand: 0, post: shoulders,
  jaw: { mouthY: 1.625, chinY: 1.565, hingeZ: J.Jaw[2], cx: J.Jaw[0] },
});

const { title, author, source, license } = cast.sung.credit;
await packBody({
  dst, body, skin, J, meshName: 'Sung', materialName: 'worker',
  generator: 'scripts/fix-sung-glb.mjs',
  extras: glb.j.asset.extras ?? { title, author, source, license },
  color: encodeWebp(colorPng, 1024, 86),
  normal: encodeWebp(normalPng, 512, 90),
});
