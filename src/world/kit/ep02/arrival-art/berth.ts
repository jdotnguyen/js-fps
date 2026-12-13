import * as THREE from 'three';
import { at, boxUv, pipe } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { boolParam } from '../../types.ts';

const yellow = new THREE.MeshStandardMaterial({ color: 0xe2a32f, roughness: 0.36, metalness: 0.18 });

// Shallow wave normals break the reflections of the ceiling strips and side lamps.
// Only this bounded surface shades water. The existing coaming owns all collision.
const surface = piece('arrival_water', (pb, _m, params) => {
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { time, docked: { value: boolParam(params, 'docked', false) } },
    vertexShader: `
      varying vec3 point;
      varying vec2 local;
      void main() {
        local = position.xy;
        point = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
      }`,
    fragmentShader: `
      uniform float time;
      uniform bool docked;
      varying vec3 point;
      varying vec2 local;
      float strip(vec2 p, vec2 offset) {
        vec2 d = (p - offset) * vec2(2.8, .86);
        float lobe = max(0., 1. - dot(d,d));
        return lobe * lobe;
      }
      void main() {
        // Metres along the deck. Two crossing swells carry shorter ripples,
        // keeping the highlights in groups instead of a uniform shimmer.
        vec2 p = vec2(local.x,-local.y);
        vec2 swell = sin(mat2(3.4,-1.7,1.8,5.1) * p + time * vec2(1.6,-2.1));
        vec2 q = p + swell * .054;
        vec2 slope = .054 * swell
          + .033 * sin(mat2(8.,-16.,13.,7.) * q + time * vec2(-2.5,3.1))
          + .018 * sin(mat2(23.,18.,-12.,32.) * q + time * vec2(3.7,-4.2))
          + .009 * sin(57. * q.yx + 3. * swell - time * 4.5);
        vec3 eye = normalize(cameraPosition - point);
        vec3 normal = normalize(vec3(slope.x,1.,slope.y));
        vec3 reflected = reflect(-eye, normal);
        vec2 ray = reflected.xz / max(.08,reflected.y);
        vec2 roof = p + ray * 4.2;
        float lights = strip(roof,vec2(-3.,-.6)) + strip(roof,vec2(5.,-.6))
          + strip(roof,vec2(5.,3.4)) + strip(roof,vec2(-7.,-4.6)) + strip(roof,vec2(5.,-4.6))
          + strip(roof,vec2(-3.,3.4)) + strip(roof,vec2(-7.,-.6));
        vec2 low = p + ray * 2.1;
        float warm = strip(low,vec2(.6,4.4)) + strip(low,vec2(-2.6,4.4))
          + strip(low,vec2(7.,.85)) + strip(low,vec2(-1.28,-6.));

        // The submerged sides catch light near the rim. Refraction breaks
        // their outline and the return falls off into the deep centre.
        vec2 sides = vec2(4.9,2.51) - abs(p + refract(-eye,normal,.75).xz * .55);
        float depth = max(0., min(sides.x,sides.y) + .7 * slope.x);
        float shelf = exp(-2.9 * depth);
        float caustic = pow(1. - abs(sin(q.x * 8. + q.y * 11. + swell.y * 2. + time)), 5.);
        vec3 body = vec3(.003,.014,.019) + vec3(.009,.056,.054)
          * (shelf * (.7 + .4 * caustic) + .18 + 1.65 * slope.y + .75 * slope.x);
        float fresnel = .02 + .98 * pow(1. - clamp(dot(eye,normal),0.,1.), 5.);
        vec2 rim = p + ray * .78;
        float guard = exp(-23. * min(abs(abs(rim.x)-4.9), abs(abs(rim.y)-2.51)));
        vec3 col = mix(body, vec3(.047,.065,.076), fresnel);
        col += vec3(1.,.69,.39) * (.10 + fresnel) * (lights * 4. + warm * 2. + guard * .48);
        if (docked) {
          // The sub screens the roof lights. Approximate its long keel and
          // two stern pods at the waterline, distorted by the same normals.
          vec2 h = p + .28 * ray + .45 * slope;
          float keel = length(vec2(h.x - clamp(h.x,-.48,2.25), h.y)) - 1.32;
          float pods = length(vec2(h.x - clamp(h.x,-3.28,-1.65), abs(h.y)-1.12)) - .49;
          float shade = 1. - smoothstep(-.18,.54,min(keel,pods));
          col = mix(col, vec3(.004,.009,.011) + .035 * col, .91 * shade);
        }
        gl_FragColor = vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9.82, 5.02), mat);
  water.position.y = -0.061;
  water.rotation.x = -Math.PI / 2;
  pb.dynamic(water);
  pb.tick(t => { time.value = t; });
});

const pool = piece('arrival_pool', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  for (const s of [-1, 1]) {
    const edge = s * 2.51;
    // The removable rail by the bow is low and flexible. Its striped
    // upstand continues beneath the cable and across both end corners.
    const post = (x: number, z: number) => {
      rod(x, 0.146, z, x, 0.946, z, 0.034, yellow);
      box(m.steelDark, 0.116, 0.028, 0.116, x, 0.167, z);
      for (const y of [0.215, 0.56, 0.918]) rod(x, y, z, x, y + 0.04, z, 0.044, yellow);
    };
    for (const x of [-4.9, -3.69, -2.48, -1.27, -0.06]) post(x, edge);
    for (const h of [0.563, 0.943]) {
      rod(-4.92, h, edge, -0.06, h, edge, 0.028, yellow);
      rod(-4.9, h, 0, -4.9, h, edge, 0.028, yellow);
    }
    // Cable drops between the straight run and the two short end guards.
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    pb.add(pipe([v(-0.06, 0.943, edge), v(0.074, 0.918, edge), v(0.1, 0.792, edge),
      v(0.1, 0.17, edge)], 0.028), yellow);
    pb.add(pipe([v(0.1, 0.45, edge), v(2.4, 0.237, edge), v(4.89, 0.46, edge)], 0.012), m.rubber);
    post(4.89, edge);
    post(4.89, 1.28 * s);
    for (const h of [0.563, 0.943]) rod(4.89, h, edge, 4.89, h, 1.28 * s, 0.029, yellow);
    pb.add(pipe([v(4.89, 0.62, s * 1.28), v(4.89, 0.406, 0.62 * s), v(4.89, 0.351, 0)], 0.015), m.rubber);
    box(m.steelDark, 10, 0.14, 0.202, 0, 0.069, edge);
    box(m.steelDark, 0.202, 0.14, 4.81, 4.91 * s, 0.069, 0);
    box(m.steelDark, 9.98, 0.006, 0.154, 0, 0.004, s * 2.755);
    box(m.steelDark, 0.154, 0.006, 5.18, s * 5.155, 0.004, 0);
    for (let i = -62; i <= 62; i++) {
      box(m.steel, 0.041, 0.005, 0.145, i * 0.08, 0.01, s * 2.755);
      if (Math.abs(i) < 33) box(m.steel, 0.145, 0.005, 0.041, s * 5.155, 0.01, i * 0.08);
    }
    for (const end of [true, false]) {
      const length = end ? 4.8 : 10;
      const base = at(end ? 4.91 * s : 0, 0.151, end ? 0 : edge, 0, end ? Math.PI * s / 2 : s < 0 ? Math.PI : 0);
      pb.add(boxUv(length, 0.029, 0.211), m.rubber, base);
      pb.add(boxUv(length, 0.148, 0.034), m.rubber, base.clone().multiply(at(0, -0.044, 0.128, -0.51)));
      const count = end ? 12 : 25;
      for (let i = 0; i < count; i++) {
        const dx = (i + 0.5) * 0.4 - length / 2;
        const g = boxUv(0.209, 0.009, 0.211);
        const attrs = g.getAttribute('position');
        for (let j = 0; j < attrs.count; j++) attrs.setX(j, attrs.getX(j) + attrs.getZ(j) * 0.85);
        pb.add(g, yellow, base.clone().multiply(at(dx, 0.016, 0)));
        pb.add(boxUv(0.209, 0.147, 0.005), yellow, base.clone().multiply(at(dx + 0.087, -0.034, 0.145, -0.51)));
      }
    }
  }
  rod(-4.9, 0.16, 0, -4.9, 0.943, 0, 0.034, yellow);
});

const capstan = piece('arrival_capstan', (pb, m) => {
  const { box, rod } = fittings(pb, m);
  const hemp = new THREE.MeshStandardMaterial({ color: 0x927352, roughness: 0.92 });
  box(m.steelDark, 0.41, 0.032, 0.41, 0, 0.016, 0);
  for (const x of [-0.162, 0.162]) for (const z of [-0.162, 0.162]) {
    pb.add(new THREE.CylinderGeometry(0.02, 0.023, 0.018, 6), m.steelBrushed, at(x, 0.042, z));
  }
  rod(0, 0.03, 0, 0, 0.43, 0, 0.115, m.steelDark);
  for (const y of [0.065, 0.421]) {
    rod(0, y - 0.031, 0, 0, y + 0.031, 0, 0.173, m.steelDark);
    rod(0, y + 0.031, 0, 0, y + 0.043, 0, 0.168, m.steelBrushed);
  }
  const twine = new THREE.CatmullRomCurve3(Array.from({ length: 109 }, (_, i) => {
    const a = i * Math.PI / 9;
    return new THREE.Vector3(Math.sin(a) * 0.133, 0.128 + i * 0.00212, Math.cos(a) * 0.133);
  }));
  pb.add(new THREE.TubeGeometry(twine, 126, 0.018, 8), hemp);
  pb.solidC(0, 0.23, 0, 0.35, 0.46, 0.35, 'metal');
});

export const berth = [pool, surface, capstan];
