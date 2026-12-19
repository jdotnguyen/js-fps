import type * as THREE from 'three';

// The imported Rusher's neck is offset to the left in its mid-stride bind
// pose. Follow the front of the throat down to the hollow between the clavicles.
const neck = `
  float drop = 144. - position.y;
  float throat = smoothstep(0., 7., drop) * (1. - smoothstep(26., 33., drop));
  float front = smoothstep(16., 22., position.z - max(0., 20. - drop) * 0.64);
  vBlood = vec3((position.x + 7.1 + 0.18 * drop) * 0.81, 10. + 0.82 * drop, throat * front);
`;

// Each run has a narrow permanent stain and a thicker moving bead. The
// phase wraps beyond both ends of the stained region, out of sight.
const fragment = `
  uniform float uBloodTime;
  varying vec3 vBlood;
  vec3 rivulet(float dx, float y, float radius, float extent, float phase) {
    float trail = fract(phase) * 60. - 12.;
    float along = y - trail;
    float bead = 1. - smoothstep(0., 2.1, abs(along));
    float wake = smoothstep(-9., -1., along) * (1. - smoothstep(0., 1.6, along));
    float width = radius * (1. + 0.21 * sin(y * 1.84 + dx) + 0.15 * sin(y * 3.9) + 0.38 * wake) + 0.36 * bead;
    float edge = abs(dx) / width;
    float mask = (1. - smoothstep(0.62, 1.37, edge)) * (1. - smoothstep(extent - 3., extent, y));
    // A thin highlight hugs one edge of the convex liquid.
    float glint = 1. - smoothstep(0.04, 0.37, abs(dx / width + 0.42));
    return mask * vec3(0.86 + 0.14 * wake, 0.67 * wake + 0.33 * bead, glint * (0.15 + 0.85 * bead));
  }

  vec3 stainedSurface(vec3 lit, vec3 reflected) {
    float x = vBlood.x, y = vBlood.y;
    if (vBlood.z <= 0. || abs(x) > 13.) return lit;
    float warp = 0.28 * sin(0.61 * y + x * 0.31) + 0.11 * sin(y * 1.91);
    float t = uBloodTime;
    vec3 flow = rivulet(x + 5.7 + warp + 0.09 * y, y, 0.48, 9.3, 0.19 * t + 0.24);
    flow = max(flow, rivulet(x + 1.9 - warp - 0.09 * y, y, 1.04, 38., 0.27 * t + 0.07));
    flow = max(flow, rivulet(x - 4.1 + 0.8 * warp + 0.05 * y, y, 0.52, 21., 0.22 * t + 0.69));
    // Blood collects around the five roots and spills across the ridged lip.
    float rim = (1. - smoothstep(0.85, 4.4, y + 0.78 * sin(1.63 * x) + 0.4 * sin(3.9 * x)))
      * (1. - smoothstep(5.8, 9.8, abs(x + 1.2)));
    float cover = vBlood.z * max(rim, flow.x);
    if (cover <= 0.) return lit;
    float shine = pow(max(0., dot(reflected, normalize(vec3(-0.55, 0.64, -0.48)))), 32.);
    float light = dot(lit, vec3(0.35, 0.48, 0.17));
    float film = 0.15 + 0.68 * min(light, 0.57) + 0.29 * flow.y;
    film += 0.1 * smoothstep(11., 20., y);
    vec3 blood = vec3(0.105, 0.003, 0.002) * film;
    blood += vec3(0.42, 0.34, 0.27) * (shine * 0.62 + flow.z * 0.48);
    blood += 0.075 * min(lit, vec3(0.62)) * smoothstep(0.09, 0.45, light);
    return mix(lit, blood, cover);
  }
`;

export function applyStairwellBlood(
  shader: THREE.WebGLProgramParametersWithUniforms, body: boolean, time: THREE.IUniform<number>,
): void {
  shader.uniforms.uBloodTime = time;
  shader.vertexShader = 'varying vec3 vBlood;\n' + (body ? '' : 'attribute vec3 bloodFlow;\n') +
    shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n' + (body ? neck : 'vBlood = bloodFlow;'));
  shader.fragmentShader = fragment + shader.fragmentShader.replace('#include <opaque_fragment>', `
    outgoingLight = stainedSurface(outgoingLight, reflected);
    #include <opaque_fragment>
  `);
}
