import * as THREE from 'three';

// The room merger clones opaque materials for its AO pass. Keep the shader on
// the prototype so both the merged shell and the moving pressings use it.
type Surface = 'enamel' | 'stainless' | 'pressing' | 'resin';
class WashFinish extends THREE.MeshStandardMaterial {
  override customProgramCacheKey() {
    return 'ep02-wash-' + this.userData.finish;
  }

  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
    const finish = this.userData.finish as Surface;
    // A split leaf travels from 0.5 to 1.5 m off its four-metre cell centre.
    // Its half-cell stays constant through the entire stroke, so the two leaves
    // can sample separate areas of brushed sheet without wear swimming on open.
    const pressing = 'position + vec3(0.,1.2,0.) + floor(modelMatrix[3].xyz * .5) * vec3(.741,0.,.913)';
    shader.vertexShader = 'varying vec3 washPos; varying vec3 washAxis;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      washPos = ${finish === 'pressing' ? pressing : '(modelMatrix * vec4(position, 1.)).xyz'};
      washAxis = ${finish === 'pressing' ? 'normal' : 'mat3(modelMatrix) * normal'};`,
    );
    shader.fragmentShader = grain + shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
      vec3 axis = abs(normalize(washAxis));
      vec2 sheet = axis.y > .64 ? washPos.xz : vec2(axis.x > axis.z ? washPos.z : washPos.x, washPos.y);
      sheet += (washPos.x + washPos.z) * vec2(.057, -.026);
      float bloom = washNoise(sheet * 2.4 + 17.2);
      float rind = washNoise(sheet * 25.6 + bloom * .7);
      float tooth = washNoise(sheet * 184.);
      float scuff = washScratch(sheet, 4.7) + washScratch(sheet + 19.4, 8.2) * .55;
      float dirt = smoothstep(.29, .91, bloom * .56 + rind * .44);
      float kick = exp(-abs(washPos.y) * 3.7);
      float drip = smoothstep(.52, .87, washNoise(sheet * vec2(53., 2.1))) * (.3 + dirt);
      float stain = smoothstep(.61,.82, mix(rind,tooth,.52) + dirt * .11);
      diffuseColor.rgb *= .75 + .27 * bloom + .13 * tooth + .11 * rind;
      roughnessFactor = clamp(roughnessFactor + (rind - .5) * .2 + (tooth - .5) * .19 - .08 * drip, .12, .85);
      ${finish === 'enamel' ? enamel : finish === 'resin' ? resin : stainless}`,
    ).replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      vec3 grit = vec3(tooth - .5, rind - .5, washNoise(sheet * 87.4 + 2.3) - .5);
      normal = normalize(normal + mat3(viewMatrix) * grit * ${finish === 'resin' ? '.085' : '.045'});`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `${finish === 'resin' ? wetFall : rebound}
      #include <opaque_fragment>`,
    );
  }
}

export function surface(finish: Surface, color: number, roughness: number, metalness: number) {
  const mat = new WashFinish({ color, roughness, metalness });
  mat.name = 'rinse-' + finish;
  mat.userData.finish = finish;
  mat.userData.keepUvs = true;
  return mat;
}

const grain = /* glsl */ `
varying vec3 washPos;
varying vec3 washAxis;
float washHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float washNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(washHash(i),washHash(i+vec2(1.,0.)),f.x),
    mix(washHash(i+vec2(0.,1.)),washHash(i+1.),f.x),f.y);
}
// Nonperiodic cut lengths, biased along the rolled metal.
float washScratch(vec2 p, float s) {
  vec2 cell = floor(p*s);
  float h = washHash(cell + 7.7);
  vec2 q = fract(p*s) - .5;
  float a = (h - .5) * 2.3;
  q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
  float aa = clamp(length(fwidth(p))*s, .007, .25);
  float line = abs(q.y + .32 * (washHash(cell) - .5));
  return (1. - smoothstep(0.,aa,line)) * (1. - smoothstep(.05,.45,abs(q.x)))
    * min(1.,.011/aa) * step(.69, h);
}
`;

const enamel = /* glsl */ `
  float edge = exp(-abs(washPos.y - 1.37) * 57.) + kick;
  float chips = smoothstep(.66, .78, .46 * rind + .54 * tooth + .17 * edge + .07 * dirt);
  float oxide = clamp(stain * (kick + .12) + drip * .18, 0., 1.);
  diffuseColor.rgb *= mix(vec3(1.), vec3(.34,.22,.17), oxide);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.26,.24,.21), clamp(chips * (.26 + edge) + scuff,0.,1.));
  roughnessFactor = max(.18, roughnessFactor - .13 * chips);
  metalnessFactor += chips * .27;
`;

const stainless = /* glsl */ `
  float grainWidth = 1. - smoothstep(.001,.008,abs(dFdy(sheet.y)));
  float roll = washNoise(sheet * vec2(4.1, 203.)) - .5;
  diffuseColor.rgb *= (1. + grainWidth * .23 * roll + scuff * .42 - .12 * drip - .18 * dirt);
  diffuseColor.rgb *= mix(vec3(1.), vec3(.48,.35,.28), stain * (.48 * kick + .11));
  roughnessFactor = clamp(roughnessFactor + .15 * grainWidth * roll - scuff*.12, .15, .73);
`;

const resin = /* glsl */ `
  float salt = pow(dirt,2.) * tooth;
  diffuseColor.rgb *= 1. + scuff * .47 - dirt * .23 + .16*salt;
  roughnessFactor = clamp(roughnessFactor * .86 + .16 * salt, .115, .38);
`;

// A broad neutral return from wet walls. Weight it by the incident light so
// the actual blackout stays black and the warning cycle still reads violet.
const rebound = /* glsl */ `
  vec3 bounce = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  float washEnergy = max(max(bounce.r, bounce.g), bounce.b);
  float rinseBlue = smoothstep(.035,.18,bounce.b - bounce.r);
  outgoingLight += diffuseColor.rgb * vec3(1., .91, .76) *
    (washEnergy * .28 + .038 * smoothstep(.001,.018,washEnergy) + rinseBlue * .27);
  outgoingLight.b *= 1. - .26 * rinseBlue;
  vec3 reflected = reflect(normalize(vViewPosition), normal);
  float edgeGlint = pow(max(0., 1. - abs(reflected.x + .39)), 10.) * .12;
  outgoingLight += vec3(1.,.9,.74) * edgeGlint * metalnessFactor * smoothstep(.001,.049,washEnergy);
`;

// The epoxy reflects the strips and small practicals as broken pools. Trace
// against the light positions from the eye, gated by actual illumination.
// No extra camera, baked picture or global reflection buffer.
const wetFall = /* glsl */ `
  vec3 incident = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  float power = max(max(incident.r,incident.g),incident.b);
  bool berth = washPos.x > 80.;
  vec2 uvDeck = washPos.xz - (berth ? vec2(86.,88.) : vec2(72.,48.));
  vec2 distortion = (vec2(rind,tooth) - .5) * vec2(.093,.055);
  distortion += vec2(washNoise(washPos.xz*vec2(13.,57.)),washNoise(washPos.zx*vec2(71.,15.))) * .052 - .026;
  vec3 rr = reflect(normalize(washPos - cameraPosition), normalize(vec3(distortion.x,1.,distortion.y)));
  vec2 slope = rr.xz / max(rr.y,.16);
  vec2 station = uvDeck + slope * 1.65;
  vec2 pane = uvDeck + slope * 1.44;
  vec2 lamp = uvDeck + slope * 2.64;
  vec2 overhead = uvDeck + slope * (berth ? 3.27 : 3.);
  vec2 practical = berth ? lamp - vec2(-2.,1.475) : lamp - vec2(-1.597,1.216);
  vec2 strip = berth ? vec2(abs(overhead.x)-2.,overhead.y) : overhead.yx;
  float work = exp(-dot(strip,strip*vec2(1.28,8.9)));
  float amber = exp(-dot(practical,practical*vec2(2.3,3.36)));
  vec2 row = vec2(abs(pane.x-2.)-.97,pane.y-1.72);
  float washGlass = exp(-dot(row,row*vec2(11.,1.88)));
  vec2 hatch = station - vec2(-.82,-1.48);
  float hatchPool = exp(-dot(hatch,hatch*vec2(2.25,5.2)));
  vec3 returnLight = vec3(1.,.9,.79)*work*.38;
  if (berth) {
    vec2 exitLamp = uvDeck + slope * 2.575 - vec2(2.,-1.54);
    returnLight += vec3(.65,.56,.46) * exp(-dot(exitLamp,exitLamp*vec2(1.7,12.)));
    returnLight += vec3(1.,.434,.13) * (amber*.72 + washGlass*.56);
    outgoingLight += vec3(1.,.84,.75) * power*.24;
  } else {
    returnLight += vec3(.16,.57,.52) * hatchPool * .39 +
       vec3(.78,.028,.009) * amber * smoothstep(.018, .11, incident.r - incident.g);
  }
  outgoingLight += returnLight * (.49 + tooth*.83) * smoothstep(.001,.044,power);
`;
