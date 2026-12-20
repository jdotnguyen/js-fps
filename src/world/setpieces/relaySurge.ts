import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { P3 } from '../../ai/nav.ts';
import { stepWaterMotion } from '../waterMotion.ts';

/** Broad breaking front, followed by thinner whitewater, then entrained air.
 * One draw. Each seed carries a start on the pane and a delay from the strike. */
function whitewater(rng: Rng) {
  const geo = new THREE.BufferGeometry();
  const seeds = new Float32Array(7600 * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rng.next();
  geo.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  const age = { value: 0 }, level = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { age, level },
    transparent: true, depthWrite: false,
    vertexShader: `
      uniform float age, level;
      varying float alpha, foam;
      void main() {
        vec3 s = position;
        float k = fract(47.3*s.y + 3.8*s.z);
        float start = .07*abs(2.*s.x-1.) + 1.55*pow(s.z, 3.);
        float t = max(0., age-start);
        float d = t*(9.5+5.*k);
        float travel = min(d, 3.23);
        float back = max(0., d-3.23);
        float x = (s.x-.5)*2.86 - .55 + travel*(.32*sin(13.*s.y+5.*s.x)-.19);
        float y = (s.y-.5)*1.28 + travel*(.33*cos(15.*s.x+9.*s.z)-.1);
        // Break against the partition and curl up into the receding current.
        x += .48*sin(9.*s.y)*min(back,1.);
        y += min(back*.28,1.)*(2.*k-1.) - 4.9*t*t;
        vec3 p = vec3(x,y,travel - .31*back);
        float air = 1.-smoothstep(.05,.32,level-y);
        float big = step(.72,k);
        foam = .16 + .66*k*k + .12*sin(12.*x + 4.*y + k*3.);
        alpha = step(start,age)*(1.-smoothstep(.05,.51,t))
              * mix(.27,.082,big)*mix(.22,1.,air)*(1.-.74*start/1.7);
        // Rising broken trails behind the wave.
        if (s.z > .88) {
          t = max(0.,age-.18-s.x*1.86);
          p = vec3(-2.1+3.0*s.y+.11*sin(t*5.+k*20.), -1.48+3.1*k+t*(.45+s.y), .15+s.x*2.92);
          alpha = step(.01,t)*step(p.y,level)*.45*(1.-smoothstep(1.,3.6,t));
          big = 0.;
        }
        if (p.x < -2.34 || p.x > 1.07 || p.y > 1.35 || p.y < -1.58 || p.z < .01) alpha = 0.;
        vec4 eye = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * eye;
        float size = mix(5.+s.x*13.,95.+50.*s.y,big);
        gl_PointSize = alpha > 0. ? clamp(size / -eye.z,1.,55.) : 1.;
      }`,
    fragmentShader: `
      varying float alpha, foam;
      void main() {
        vec2 q = gl_PointCoord*2.-1.;
        float a = max(0.,1.-dot(q,q));
        gl_FragColor = vec4(mix(vec3(.02,.17,.24), vec3(.89,.98,1.), foam), alpha*a*a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.name = 'h02_ocean_spray';
  return { points, age, level };
}

export function createBoothSurge(booth: THREE.Object3D, window: P3) {
  const rng = new Rng(803);
  const spray = whitewater(rng);
  spray.points.position.copy(window);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.51, -0.37, 0, 0.49, -0.2, 0, 0.15, 0.63, 0,
  ], 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: 0xa6deee, emissive: 0x19425a, roughness: 0.075, side: THREE.DoubleSide,
    transparent: true, opacity: 0.78, depthWrite: false,
  });
  const bits = Array.from({ length: 86 }, () => ({
    origin: new THREE.Vector3(rng.range(6.44, 9.54), rng.range(33.06, 34.27), window.z + 0.06),
    impulse: new THREE.Vector3(rng.range(-6, 3), rng.range(-3, 5), rng.range(6, 16)),
    spin: rng.range(-19, 21), width: rng.range(0.025, 0.16), length: rng.range(0.05, 0.25),
    p: new THREE.Vector3(), v: new THREE.Vector3(),
  }));
  const glass = new THREE.InstancedMesh(geometry, material, bits.length);
  glass.frustumCulled = false;
  glass.name = 'h02_glass_shards';
  const current = new THREE.Vector3(), transform = new THREE.Object3D();
  booth.add(spray.points, glass);
  function clear() {
    spray.points.visible = glass.visible = false;
  }
  clear();
  return {
    clear,
    start() {
      for (const bit of bits) {
        bit.p.copy(bit.origin);
        bit.v.copy(bit.impulse);
      }
      glass.count = 0;
      spray.age.value = 0;
      spray.points.visible = glass.visible = true;
    },
    update(t: number, dt: number, water: number) {
      spray.age.value = t;
      spray.level.value = water - window.y;
      spray.points.visible = t < 5.7;
      if (!glass.visible) return;
      current.set(-0.6, 0.3, 1.8).multiplyScalar(Math.exp(-t));
      let count = 0;
      for (const { p, v, spin, width, length } of bits) {
        if (p.y < 32.06) continue;
        stepWaterMotion(p, v, current, water, dt, 0.055, 0.39, 4.6);
        if (p.y <= 32.06) continue;
        if (p.x < 6.38 || p.x > 9.59) v.x *= -0.36;
        if (p.z > -102.39 || p.z < -105.72) v.z *= -0.34;
        if (p.y > 34.93) v.y *= -0.36;
        p.x = THREE.MathUtils.clamp(p.x, 6.38, 9.59);
        p.z = THREE.MathUtils.clamp(p.z, -105.72, -102.39);
        p.y = Math.min(p.y, 34.93);
        transform.position.copy(p);
        transform.scale.set(width, length, 1);
        transform.rotation.set(t * spin, spin + t * 8, t * spin * 0.6);
        transform.updateMatrix();
        glass.setMatrixAt(count++, transform.matrix);
      }
      glass.instanceMatrix.needsUpdate = true;
      glass.count = count;
      glass.visible = count > 0;
    },
    dispose() {
      booth.remove(spray.points, glass);
      glass.dispose();
      geometry.dispose();
      material.dispose();
      spray.points.geometry.dispose();
      spray.points.material.dispose();
    },
  };
}
