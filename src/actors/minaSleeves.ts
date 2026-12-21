import * as THREE from 'three';

const { smoothstep } = THREE.MathUtils;
const bell = (x: number) => Math.exp(-x*x);
const cloth = 1, strap = 2, buckle = 3;

// The assistant atlas packs bare wrists, trench sleeves and strap hardware
// into one surface. Mark the islands before subdivision. Coordinates in mm
// stay attached to the garment through skinning and the elbow morphs.
export function markSleeves(mesh: THREE.SkinnedMesh, arms: Uint8Array) {
  const g = mesh.geometry;
  const skin = g.getAttribute('skinIndex'), uv = g.getAttribute('uv'), pos = g.getAttribute('position');
  const sleeve = new THREE.BufferAttribute(new Float32Array(pos.count * 4), 4);
  g.setAttribute('aSleeve', sleeve);
  const { bones, boneInverses } = mesh.skeleton;
  const left = boneInverses[bones.findIndex(b => b.name === 'hand_L')]!;
  const right = boneInverses[bones.findIndex(b => b.name === 'hand_R')]!;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const name = bones[skin.getX(i)]!.name;
    if (!/^(hand|foreArm|upperArm)_[LR]$/.test(name)) continue;
    const r = name.endsWith('_R'), wrist = r ? right : left;
    p.fromBufferAttribute(pos,i).applyMatrix4(wrist).multiplyScalar(1000);
    if (p.y > 285) continue;
    const u = uv.getX(i), v = uv.getY(i);
    if (v > .7) {
      // The hidden end of the wrist can poke through the cloth at full
      // flexion. Taper only that part, leaving the palm and grip intact.
      const inset = .18 * smoothstep(p.y,-27,0);
      pos.setXYZ(i,pos.getX(i) - p.x * inset * .001,pos.getY(i),pos.getZ(i) - p.z * inset * .001);
      continue;
    }
    if (v > .25) continue;
    const band = v < (r ? .16 : .105);
    const metal = band && u < .198 && v > .058 && v < .095;
    const x = (r ? 1 : -1) * (p.x + 4) + .06 * p.y;
    const hem = r ? -16 + .15*p.x - .08*p.z : -22 + .06*p.x - .04*p.z;
    // The two straps tilt with the original cut of each sleeve.
    const y = band ? p.y + .08 * p.z - (r ? 68 : 70) : p.y - hem;
    sleeve.setXYZW(i,x,y,p.z,metal ? buckle : band ? strap : cloth);
    arms[i] = 1;
  }
}

// A turned hem, a shallow groove behind it and loose cloth gathered on
// either side of the strap. The pose-dependent folds come from WorkwearMotion.
export function tailorSleeves(mesh: THREE.SkinnedMesh) {
  const g = mesh.geometry;
  const sleeve = g.getAttribute('aSleeve'), pos = g.getAttribute('position');
  const normal = g.getAttribute('normal'), color = g.getAttribute('color');
  const p = new THREE.Vector3(), n = new THREE.Vector3(), radial = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const kind = sleeve.getW(i);
    if (kind < cloth) continue;
    const x = sleeve.getX(i), y = sleeve.getY(i), z = sleeve.getZ(i);
    p.fromBufferAttribute(pos,i);
    n.fromBufferAttribute(normal,i);
    radial.set(Math.sign(p.x)*x,0,z).normalize();
    const facing = smoothstep(n.dot(radial),.15,.85);
    let shade = 1;
    if (kind === cloth) {
      const front = bell((y-3)/5), groove = bell((y-11)/4);
      const fold = y + .21*z - .13*x;
      const roll = bell((fold-44)/12) - .52*bell((fold-57)/6)
        + 1.4*bell((fold-113)/13) - .78*bell((fold-129)/8);
      const lift = 1.8*front - .62*groove + 2.1*roll - 1.6*bell((y-87)/19);
      p.addScaledVector(radial, facing * lift * .001);
      const slope = .32*bell(y/4) - .26*bell((y-8)/4) + .18*bell((fold-35)/9)
        - .25*bell((fold-52)/8) + .2*bell((fold-104)/9) - .28*bell((fold-122)/9);
      n.y -= facing * slope;
      n.normalize();
      shade += .045*front - .12*groove + .055*roll - .29*bell((y-87)/19);
      shade -= .32*(1-facing)*(1-smoothstep(y,0,8));
    } else if (kind === strap) {
      const edge = bell((Math.abs(y)-11)/2.5);
      p.addScaledVector(radial, facing * (.0006 + .00085 * edge));
      shade = .68 + .14*facing + .16*edge - .2*smoothstep(Math.abs(y),10,15);
    } else {
      shade = .52;
    }
    pos.setXYZ(i,p.x,p.y,p.z);
    normal.setXYZ(i,n.x,n.y,n.z);
    color.setXYZ(i,shade,shade,shade);
  }
  if (mesh.material instanceof THREE.MeshStandardMaterial) stitchSleeves(mesh.material);
}

// Shade the stitch channels and threads in bind space. Fade the finer
// weave below pixel scale so it won't shimmer on the return from a reach.
const fabric = /* glsl */ `
float sleeveMetal = step(2.5, vSleeve.w);
float sleevePixel = length(fwidth(vSleeve.xyz));
if (vSleeve.w > 0.99 && vSleeve.w < 2.5) {
  vec3 q = vSleeve.xyz;
  float band = step(1.5, vSleeve.w);
  float visible = 1.0 - smoothstep(232.0, 280.0, q.y);
  float around = atan(q.z, q.x);
  float turn = around * 0.15915494;
  float hem = min(abs(q.y - 5.2), abs(q.y - 9.5));
  float seam = min(hem, abs(q.z + 8.0) + max(0.0, -q.x));
  float track = mix(seam, abs(abs(q.y)-9.0), band);
  float phase = mix(turn * 64.0, turn * 72.0, band);
  if (band < 0.5 && seam < hem) phase = q.y / 3.8;
  float px = max(0.35, sleevePixel * 0.5);
  float line = 1.0 - smoothstep(0.45, 0.75 + px, track);
  float thread = (1.0 - smoothstep(0.08, 0.38 + px * 0.6, track))
    * (0.5 + 0.5 * smoothstep(-0.7, -0.15, cos(6.2831853 * phase)));
  float grain = sin(around * 184.0 + q.y * 5.1) * sin(around * 137.0 - q.y * 4.7);
  float twill = grain * (1.0 - smoothstep(0.36, 0.76, px));
  float stitch = (thread * 0.94 - line * 0.52) * (1.0 - smoothstep(1.2, 3.0, px));
  float welt = band * (1.0 - smoothstep(0.45, 1.25 + px, abs(abs(q.y)-12.0)));
  diffuseColor.rgb *= 1.0 + visible * (stitch + twill * 0.12 + 0.19 * welt);
} else if (sleeveMetal > 0.5) {
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.17, 0.13), 0.42);
}
`;

function stitchSleeves(material: THREE.MeshStandardMaterial) {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '|mina-sleeves';
  material.onBeforeCompile = (shader,renderer) => {
    previous.call(material,shader,renderer);
    shader.vertexShader = 'attribute vec4 aSleeve; varying vec4 vSleeve;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSleeve = aSleeve;');
    shader.fragmentShader = 'varying vec4 vSleeve;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fabric)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.39, sleeveMetal);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.68, sleeveMetal);');
  };
}
