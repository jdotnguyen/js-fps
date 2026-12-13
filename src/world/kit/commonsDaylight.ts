import * as THREE from 'three';

// The Commons display wall faces -Z. Trace each surface point back to the
// panel, so the same band of morning light runs over a seat and onto the deck.
// Keep this on static furnishings only. A subclass keeps the shader hook when
// the room merger clones a material for baked ambient occlusion.
class MorningSurface extends THREE.MeshStandardMaterial {
  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms): void {
    const varying = 'varying vec3 vBreakfastWorld;\n';
    shader.vertexShader = varying + shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n vBreakfastWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    );
    shader.fragmentShader = varying + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
        float depth = 25.75 - vBreakfastWorld.z;
        float bay = vBreakfastWorld.x - depth * 0.54;
        float rise = vBreakfastWorld.y + depth * 0.515;
        float stop = abs(bay - 24.0);
        float penumbra = 0.015 + 0.01 * max(depth, 0.0);
        float panes = smoothstep(2.1, 2.1 + penumbra, stop) * (1.0 - smoothstep(9.87, 9.87 + penumbra, stop));
        float mullion = abs(mod(bay + 1.0, 2.0) - 1.0);
        panes *= smoothstep(0.057, 0.057 + penumbra, mullion);
        float aperture = smoothstep(0.86, 1.0, rise) * (1.0 - smoothstep(2.30, 2.4, rise));
        float line = (rise + 0.026 * bay) / 0.084;
        float blur = min(0.24, fwidth(line) * 0.5 + 0.055);
        float slat = smoothstep(0.17 - blur, 0.17 + blur, abs(fract(line) - 0.5));
        // The projected pattern on the raised seat backs catches the upper slats.
        float mask = mix(1.0, slat, smoothstep(1.56, 1.72, rise + min(vBreakfastWorld.y, 0.75)));
        #ifdef CAFE_BLINDS
          // The west wall now ends at X=18. Keep the penumbra on the last frame.
          panes *= smoothstep(18.08, 18.08 + penumbra, bay);
          mask = mix(0.65, slat, smoothstep(0.98, 1.23, rise + vBreakfastWorld.y));
        #endif
        vec3 toPanel = normalize(vec3(-0.54, 0.515, 1.0));
        float facing = max(dot(inverseTransformDirection(normal, viewMatrix), toPanel), 0.0);
        float light = panes * aperture * (0.065 + 0.935 * mask) * facing;
        outgoingLight += diffuseColor.rgb * vec3(1.0, 0.665, 0.31) * light * 1.68;
        #ifdef CAFE_BLINDS
          outgoingLight += diffuseColor.rgb * vec3(1.0, 0.75, 0.43) * light * 1.6;
        #endif
        #include <opaque_fragment>
      `,
    );
  }
}

class CafeSurface extends MorningSurface {
  override onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms): void {
    super.onBeforeCompile(shader);
    shader.fragmentShader = '#define CAFE_BLINDS\n' + shader.fragmentShader;
  }
}

export function morningSurface(base: THREE.MeshStandardMaterial, cafe = false): THREE.MeshStandardMaterial {
  const mat = (cafe ? new CafeSurface() : new MorningSurface()).copy(base);
  mat.userData.flat = false;
  return mat;
}

// A single world-aligned panorama shared by all of the breakfast wall displays.
export const BREAKFAST_SKY = /* glsl */ `
  float aaStep(float e, float x){ float w = fwidth(x) + 1e-4; return smoothstep(e - w, e + w, x); }
  float aaBox(float a, float b, float x){ return aaStep(a, x) * (1.0 - aaStep(b, x)); }

  vec3 skyGrad(float y){
    vec3 cream = vec3(1.0, 0.93, 0.80), peach = vec3(0.98, 0.76, 0.60), blue = vec3(0.55, 0.68, 0.84);
    return mix(mix(cream, peach, smoothstep(0.35, 0.6, y)), blue, smoothstep(0.6, 1.0, y));
  }

  vec3 cloudLayer(vec3 c, vec2 q){
    vec2 p = vec2(q.x * 0.12 + uTime * 0.004, q.y * 3.2);
    float n = 0.5 * vnoise(p) + 0.3 * vnoise(p * 2.1 + 3.7) + 0.2 * vnoise(p * 4.3 - 1.3);
    float cov = smoothstep(0.52, 0.72, n) * smoothstep(0.5, 0.72, q.y);
    float lit = smoothstep(0.5, 0.8, n);
    vec3 cc = mix(vec3(1.0, 0.70, 0.52), vec3(0.72, 0.62, 0.70), lit);
    return mix(c, cc, cov * 0.85);
  }

  vec4 towers(float d, float seed){
    vec2 q = layer(d);
    float t = (d - 0.07) / 0.33;
    float cw = mix(0.36, 0.13, t);
    float x = q.x / cw + seed * 13.0, id = floor(x), f = fract(x);
    float r = hash12(vec2(id, seed)), r2 = hash12(vec2(id, seed + 3.1)), r3 = hash12(vec2(id, seed + 7.4));
    float h = mix(mix(0.12, 0.51, r), mix(0.28, 0.65, r), t);
    float m = 0.03 + 0.08 * r2;
    float sb = step(0.5, r2), hs = h - sb * 0.07;
    float body = aaBox(m, 1.0 - m, f) * (1.0 - aaStep(hs, q.y));
    float inset = 0.12 + 0.1 * r3;
    body = max(body, sb * aaBox(m + inset, 1.0 - m - inset, f) * (1.0 - aaStep(h, q.y)));
    float eqx = m + inset * sb + 0.08 + 0.4 * r3;
    float eq = aaBox(eqx, eqx + 0.12, f) * (1.0 - aaStep(h + 0.012, q.y));
    float vent = step(0.55, hash12(vec2(floor(f * 9.0), id + seed))) * aaBox(m + inset * sb, 1.0 - m - inset * sb, f);
    eq = max(eq, vent * (1.0 - aaStep(h + 0.005, q.y)));
    float sp = step(0.82, r) * aaBox(0.49, 0.51, f) * (1.0 - aaStep(h + 0.09, q.y));
    float pod = 1.0 - aaStep(0.06 + 0.1 * t, q.y);
    float cov = max(max(body, eq), max(sp, pod));
    float edge = 1.0 - m - (q.y > hs ? inset * sb : 0.0);
    float side = aaStep(edge - mix(0.44, 0.23, r2), f);
    vec3 lit = vec3(0.89, 0.65, 0.48), shade = vec3(0.36, 0.385, 0.45);
    float v = clamp(q.y / h, 0.0, 1.0);
    vec3 col = mix(lit * (0.72 + 0.35 * v), shade * (0.8 + 0.2 * v), side);
    col = mix(col, vec3(0.55, 0.5, 0.52), eq * (1.0 - body) * 0.6);
    vec2 g = vec2(f * (7.0 + 6.0 * r3), q.y * mix(40.0, 77.0, t));
    vec2 fw = fwidth(g);
    float fade = 1.0 - smoothstep(0.25, 0.6, max(fw.x, fw.y));
    vec2 gf = fract(g);
    float wm = aaBox(0.2, 0.8, gf.x) * aaBox(0.25, 0.75, gf.y) * body * (1.0 - aaStep(hs - 0.01, q.y));
    float glint = step(0.82, hash12(floor(g) + id * 1.7)) * (1.0 - side);
    vec3 win = mix(col * mix(0.55, 0.7, side), vec3(1.0, 0.88, 0.66), glint);
    col = mix(col, win, wm * 0.85 * fade);
    col *= mix(1.0, 0.88, (1.0 - fade) * body * 0.5);
    col = mix(col, vec3(0.98, 0.88, 0.76), 0.045 + 0.70 * t);
    return vec4(col, cov);
  }

  vec3 breakfastSky(){
    vec2 q = layer(0.4);
    vec3 c = skyGrad(q.y);
    c += vec3(1.0, 0.8, 0.5) * 0.25 * exp(-abs(q.y - 0.4) * 12.0);
    c = cloudLayer(c, q);
    vec4 L = towers(0.40, 1.0);  c = mix(c, L.rgb, L.a);
    L = towers(0.28, 2.0);       c = mix(c, L.rgb, L.a);
    L = towers(0.17, 3.0);       c = mix(c, L.rgb, L.a);
    L = towers(0.07, 4.0);       c = mix(c, L.rgb, L.a);
    return clamp(c, 0.0, 1.0);
  }
`;
