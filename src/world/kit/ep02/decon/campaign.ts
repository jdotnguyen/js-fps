import * as THREE from 'three';
import { DECON_SPRAY_PIECES } from '../../deconSpray.ts';
import type { PieceDef } from '../../types.ts';
import { washPieces } from './wash.ts';

// Retain the shared simulation, seeds, density ramps and event listeners. The
// room now supplies the pressure circuit. Keep only the two water emitters.
const manifold = DECON_SPRAY_PIECES.find(p => p.id === 'decon_spray_bar')!;
function emitter(id: string, head: boolean): PieceDef {
  return {
    ...manifold,
    id,
    generate(params, rng, m) {
      const out = manifold.generate(params, rng, m);
      for (const obj of [...out.object.children]) {
        if (!(obj instanceof THREE.Points)) {
          out.object.remove(obj);
          if (obj instanceof THREE.Mesh) obj.geometry.dispose();
          continue;
        }
        if (head) {
          // Concentrate a compact shower on the underside of the round rose.
          const a = obj.geometry.getAttribute('position');
          for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * .24);
        }
        const mat = obj.material as THREE.ShaderMaterial;
        const mist = obj.name.endsWith('mist');
        mat.uniforms.uOpacity!.value = mist ? .012 : .32;
        mat.uniforms.uPixelRatio!.value *= mist ? .82 : 1;
        if (!mist) {
          mat.vertexShader = strands;
          mat.fragmentShader = beads;
        }
      }
      return out;
    },
  };
}

// A narrow fan accelerating away from each nozzle. Short vertical highlights
// along the falling drops keep the distant bay legible even at full pressure.
const strands = /* glsl */ `
  uniform float uTime, uSpray, uDrop, uPixelRatio;
  attribute vec4 aSeed;
  varying float alpha;
  void main() {
    float t = fract(aSeed.x + uTime * (.72 + .29 * aSeed.y));
    float spread = .007 + t * (.02 + aSeed.w * .074);
    vec3 p = position;
    p.xz += vec2(cos(aSeed.z), sin(aSeed.z)) * spread;
    p.y -= mix(t, t*t, .62) * uDrop;
    vec4 mv = modelViewMatrix * vec4(p,1.);
    float depth = max(.72,-mv.z);
    alpha = uSpray * (.64 + .36 * cos(aSeed.z)) * (1. - smoothstep(.48, 1., t)) * smoothstep(.74, 1.34, depth);
    gl_PointSize = clamp((7. + t * 14.) * uPixelRatio / depth, 2., 18.);
    gl_Position = projectionMatrix * mv;
  }`;
const beads = /* glsl */ `
  varying float alpha;
  void main() {
    vec2 q = gl_PointCoord - .5;
    float radius = length(q * vec2(3.9, 1.));
    if (radius > .5) discard;
    gl_FragColor = vec4(vec3(.84, .89, .91), alpha * .36 * (1. - smoothstep(.06,.5,radius)));
  }`;

export const pieces: PieceDef[] = [...washPieces, emitter('wing_dock_bar', false), emitter('wing_wash_head', true)];
