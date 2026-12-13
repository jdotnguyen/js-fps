import * as THREE from 'three';
import { at, boxUv, pipe } from '../../geom.ts';
import { fittings, piece } from '../../researchBay.ts';
import { batchFittings } from './batch.ts';

const yellow = new THREE.MeshStandardMaterial({ color: 0xe2a32f, roughness: 0.36, metalness: 0.18 });

// Shallow wave normals break the reflections of the ceiling strips and side lamps.
// Only this bounded surface shades water. The existing coaming owns all collision.
const pool = piece('arrival_pool', (pb, m) => {
  const time = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { time },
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
      varying vec3 point;
      varying vec2 local;
      float strip(vec2 p, vec2 offset) {
        vec2 d = (p - offset) * vec2(1.6, .82);
        return 1. / (1. + 5. * dot(d,d));
      }
      void main() {
        vec2 q = local;
        float t = time * 1.3;
        vec2 slope = vec2(0.);
        for (int i = 0; i < 5; i++) {
          q = mat2(1.63,1.21,-1.21,1.63) * q;
          slope += sin(q * 7. + cos(q.yx * 4. - t) + t) * .027;
          t *= 1.31;
        }
        vec3 eye = normalize(cameraPosition - point);
        vec3 reflected = reflect(-eye, normalize(vec3(slope.x,1.,slope.y)));
        vec2 ray = reflected.xz / max(.08,reflected.y);
        vec2 roof = vec2(local.x,-local.y) + ray * 4.6;
        float lights = strip(roof,vec2(-3.,-.6)) + strip(roof,vec2(5.,-.6))
          + strip(roof,vec2(5.,3.4)) + strip(roof,vec2(-7.,-4.6)) + strip(roof,vec2(5.,-4.6))
          + strip(roof,vec2(-3.,3.4)) + strip(roof,vec2(-7.,-.6));
        vec2 low = vec2(local.x,-local.y) + ray * 2.1;
        float warm = strip(low,vec2(.6,4.4)) + strip(low,vec2(-2.6,4.4))
          + strip(low,vec2(7.,.85)) + strip(low,vec2(-1.28,-6.));
        float fresnel = pow(1. - clamp(reflected.y,0.,1.), 3.);
        vec3 col = vec3(.002,.009,.012) + vec3(.053,.044,.031) * fresnel;
        vec2 rim = vec2(local.x,-local.y) + ray * .78;
        float guard = exp(-14. * min(abs(abs(rim.x)-4.9), abs(abs(rim.y)-2.51)));
        col += vec3(1.,.59,.31) * (lights * 1.23 + warm * .92 + guard * .21);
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

const shore = piece('arrival_shore_power', (pb, m) => {
  const { rod } = fittings(pb, m);
  for (const side of [-1, 1]) {
    const reach = side < 0 ? 3.09 : 1.89;
    const route = [[-1.21, 0.76, 1.52], [-1.21, 0.76, 1.69], [-1.01, 0.43, 1.7 + (reach - 1.7) * 0.3],
      [-0.66, 0.214, 1.7 + (reach - 1.7) * 0.63], [-0.22, 0.41, reach - 0.1], [-0.04, 0.62, reach]];
    const path = new THREE.CatmullRomCurve3(route.map(([x, y, z]) => new THREE.Vector3(x, y, z! * side)));
    pb.add(new THREE.TubeGeometry(path, 44, 0.053, 9), m.rubber);
    for (let i = 0; i < 36; i++) {
      const t = i / 36;
      const ring = new THREE.TorusGeometry(0.053, 0.009, 5, 12);
      ring.lookAt(path.getTangentAt(t));
      pb.add(ring, i % 8 ? m.steelDark : yellow, new THREE.Matrix4().setPosition(path.getPointAt(t)));
    }
    rod(-1.21, 0.76, 1.51 * side, -1.21, 0.76, 1.66 * side, 0.118, m.steelBrushed);
    rod(-1.21, 0.76, 1.62 * side, -1.21, 0.76, 1.68 * side, 0.092, yellow);
    rod(-0.04, 0.62, reach * side, -0.04, 0.17, reach * side, 0.085, yellow);
  }
  batchFittings(pb, 'arrival_shore_power');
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

export const berth = [pool, shore, capstan];
