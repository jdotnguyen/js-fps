import * as THREE from 'three';

/** Each plume has a flexible shaft and two ranks of cilia. The barbs carry their
 * parent's phase and distance down the shaft, so they stay attached as it bends. */
export function sensoryFringe(bill: (u: number, s: number) => THREE.Vector3, random: () => number) {
  const vertices: number[] = [], index: number[] = [], phase: number[] = [], colors: number[] = [];
  function ribbon(p: THREE.Vector3, s: number, w: number, seed: number, shade: number) {
    for (const dir of [-1, 1]) {
      vertices.push(p.x + w * dir, p.y, p.z + w * dir * Math.sin(seed * 5));
      phase.push(s, seed, w * dir);
      colors.push(shade * 0.66, shade * 0.79, shade);
    }
  }
  function join() {
    const i = vertices.length / 3 - 4;
    index.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  }
  for (let i = 0; i < 54; i++) {
    const side = i % 2 ? 1 : -1;
    const root = bill(0.75 + side * (0.017 + 0.115 * random()), 0.17 + i / 89);
    const seed = random() * Math.PI * 2;
    const len = 0.31 + 0.17 * Math.sin(i / 54 * Math.PI) + 0.143 * random();
    const shaft = (s: number) => root.clone().add(new THREE.Vector3(
      side * 0.052 * s + 0.022 * s * Math.sin(seed + 5 * s),
      -len * s + 0.061 * s ** 4,
      (0.205 + Math.sin(seed) * 0.066) * s * s + 0.026 * Math.sin(7 * s + seed) * s));
    const light = 0.285 + 0.365 * random();
    for (let j = 0; j <= 16; j++) {
      const s = j / 16;
      ribbon(shaft(s), s, 0.0048 * (1 - 0.88 * s), seed, light * (0.38 + s));
      if (j) join();
    }
    for (let j = 0; j < 22; j++) for (const edge of [-1, 1]) {
      const s = 0.06 + j * 0.037;
      const width = Math.sin(Math.PI * s) * (0.019 + random() * 0.019);
      for (let k = 0; k <= 3; k++) {
        const v = k / 3, t = s + v * 0.13;
        const p = shaft(t);
        p.x += edge * width * Math.sin(v * 1.82);
        p.z += edge * width * v * Math.cos(seed);
        ribbon(p, t, 0.0019 * (1 - 0.93 * v), seed, light * (0.4 + t));
        if (k) join();
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('phase', new THREE.Float32BufferAttribute(phase, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  const silk = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide, vertexColors: true, transparent: true, opacity: 0.47,
    depthWrite: false, forceSinglePass: true,
  });
  const flow = new THREE.Vector4(0, 0, 0, 0);
  silk.userData.flow = flow;
  silk.customProgramCacheKey = () => 'shepherd-fringe';
  silk.onBeforeCompile = shader => {
    shader.uniforms.flow = { value: flow };
    shader.vertexShader = 'attribute vec3 phase; uniform vec4 flow; varying float coverage;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        vec3 transformed = position;
        // Widen subpixel hairs as the animal recedes, conserving their opacity.
        float distanceToEye = abs((modelViewMatrix * vec4(position, 1.)).z);
        float width = max(abs(phase.z), .00145 * distanceToEye / projectionMatrix[1][1]);
        transformed.xz += vec2(1., sin(phase.y * 5.)) * (sign(phase.z) * width - phase.z);
        coverage = abs(phase.z) / width;
        float tip = phase.x * phase.x;
        float wave = flow.x * 2. - phase.x * 3. + phase.y;
        transformed.x += tip * (.016 + .047 * flow.y) * sin(wave);
        transformed.y += tip * (.014 * cos(wave) + .21 * flow.y);
        transformed.z += tip * (.023 * sin(wave * .83) - .34 * flow.y);
        // Drag bends the free ends aft and out of a turn, leaving roots pinned.
        transformed.xz -= tip * vec2(.18 * flow.w, .135 * flow.z);
        transformed.y += tip * (.045 * flow.z + .04 * abs(flow.w));
      `);
    shader.fragmentShader = 'varying float coverage;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', 'diffuseColor.a *= coverage;\n#include <opaque_fragment>');
  };
  const mesh = new THREE.Mesh(geo, silk);
  mesh.name = 'fringe';
  return mesh;
}
