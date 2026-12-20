import * as THREE from 'three';

/** A shared height field for the fine striations in the shell, with larger
 * patches of cloudy tissue beneath. Tile the octaves so the bill can wrap. */
export function mantleNoise(random: () => number) {
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let freq = 4; freq <= 256; freq *= 2) {
    const grid = Float32Array.from({ length: freq * freq }, () => random() - 0.5);
    const sample = (x: number, y: number) => grid[x % freq + (y % freq) * freq]!;
    const lerp = THREE.MathUtils.lerp;
    const fade = (x: number) => x * x * (3 - 2 * x);
    for (let i = 0; i < heights.length; i++) {
      const u = i % size / size * freq, v = Math.floor(i / size) / size * freq;
      const x = Math.floor(u), y = Math.floor(v);
      const a = lerp(sample(x, y), sample(x + 1, y), fade(u - x));
      const b = lerp(sample(x, y + 1), sample(x + 1, y + 1), fade(u - x));
      heights[i] = heights[i]! + lerp(a, b, fade(v - y)) / freq ** 0.38;
    }
  }
  for (let i = 0; i < heights.length; i++) {
    const h = heights[i]!;
    const grain = Math.sin(h * 28 + i % size * 0.42);
    const value = THREE.MathUtils.clamp(128 + 167 * h + grain * 11 + 14 * random(), 0, 255);
    data.fill(value, i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Diffuse, branching blue vessels spread from the two flanks. Repaint the same
 * paths at decreasing widths to give them soft margins beneath the cuticle. */
export function capillaries(random: () => number, bill: boolean) {
  // The kit registry also builds the pane in headless level tools.
  if (typeof document === 'undefined') return new THREE.Texture();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#d6c9bc';
  g.fillRect(0, 0, 1024, 1024);
  g.lineCap = 'round';
  const branch = (x: number, y: number, angle: number, length: number, width: number) => {
    const heading = angle;
    for (let i = 0; i < 12; i++) {
      angle += (random() - 0.5) * 0.65 + (heading - angle) * 0.25;
      const dx = Math.cos(angle) * length / 12, dy = Math.sin(angle) * length / 12;
      g.beginPath();
      g.moveTo(x, y);
      x += dx;
      y += dy;
      g.lineTo(x, y);
      g.strokeStyle = '#1f4664';
      for (const spread of [5, 2, 1]) {
        g.globalAlpha = 0.36 / spread;
        g.lineWidth = width * (1 - i / 13) * spread;
        g.stroke();
      }
      if (width > 1 && i % 3 === 1) {
        branch(x, y, angle + (random() < 0.5 ? -1 : 1) * (0.5 + random()), length * 0.46, width * 0.42);
      }
    }
  };
  for (const side of [-1, 1]) {
    const x = bill ? 256 + 174 * side : 512 + 351 * side;
    for (let i = 0; i < 6; i++) branch(x, bill ? 335 : 320, 0.37 + i * 0.48, 215 + random() * 310, i === 2 ? 12 : 5);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Scattering over an opaque inner layer avoids sorting one translucent plate against the next
 * (including in the water reflection). Thin edges transmit more of the cool overhead light. */
export function nacre(kind: 'shield' | 'bill' | 'limb', map: THREE.Texture, bump: THREE.Texture) {
  const material = new THREE.MeshStandardMaterial({
    name: kind, side: THREE.DoubleSide, map, bumpMap: bump, bumpScale: 0.017, roughness: 0.24,
  });
  const pigment = {
    shield: `
      float violet = smoothstep(.68, 1., uv.y);
      float rim = max(pow(abs(uv.x * 2. - 1.), 8.), pow(1. - uv.y, 12.));
      float shadow = .18 + .82 * smoothstep(.08,.64,uv.y);
      shadow *= 1. - .17 * smoothstep(.85,.97,uv.y);
    `,
    bill: `
      float violet = .78 * exp(-30. * abs(uv.x - .25));
      float rim = smoothstep(.52,1.,uv.y);
      float shadow = .22 + .78 * smoothstep(.24,.85,uv.y);
    `,
    limb: `
      float violet = .88 * pow(abs(2.*uv.y-1.), 3.);
      float rim = .28;
      float shadow = .59 + .32 * sin(uv.y * PI);
    `,
  };
  const pulse = { value: 1 };
  material.userData.pulse = pulse;
  material.customProgramCacheKey = () => 'shepherd-' + kind;
  material.onBeforeCompile = shader => {
    shader.uniforms.pulse = pulse;
    shader.fragmentShader = 'uniform float pulse;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 uv = vMapUv;
      ${pigment[kind]}
      vec3 pigment = mix(vec3(.83,.83,.89),vec3(.38,.21,.49),violet);
      float cloud = texture2D(bumpMap,uv).r;
      float fibre = texture2D(bumpMap,uv*vec2(4.,1.7)).r;
      float blue = smoothstep(.0,.14,diffuseColor.b - diffuseColor.r + .04);
      pigment *= .58 + .56 * cloud + .18 * fibre;
      pigment *= mix(vec3(1.),vec3(.39,.57,.74),smoothstep(.19,.79,cloud) * (1. - rim));
      vec3 eye = normalize(vViewPosition);
      float edge = pow(1. - saturate(dot(normal,eye)), 3.);
      vec3 reflected = inverseTransformDirection(reflect(-eye,normal), viewMatrix);
      float sky = saturate(reflected.y);
      // The wet film catches long glints from the ceiling strips.
      float streak = 1. - smoothstep(.006,.069,abs(reflected.x + .24 * (fibre - .5)));
      float film = smoothstep(.28, .92, sky) * streak * (.015 + .32 * fibre);
      film *= 1. - smoothstep(.18, .32, roughness);
      vec3 depth = diffuseColor.rgb * pigment * shadow;
      vec3 tissue = totalDiffuse * pigment * shadow;
      tissue = tissue / (1. + tissue * 1.06) + depth * vec3(.06,.086,.125);
      vec3 pearl = vec3(.65,.79,1.) * (.125 * sky * sky + .30 * edge) * (.44 + rim * .56);
      outgoingLight = tissue + totalSpecular / (1. + .42 * totalSpecular) + vec3(.86,.94,1.) * film + pearl + rim * depth * .14
        + blue * pulse * vec3(.005,.023,.042) + vec3(.15,.18,.23) * pow(fibre,4.);
      #include <opaque_fragment>
    `);
  };
  return material;
}
