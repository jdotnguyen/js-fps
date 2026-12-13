import * as THREE from 'three';

// Wet-glass overlay for the dock decontamination window: isolated ragged sheets,
// beaded condensation and a few sliding drops, lit by amber glints from above.
// Droplets only; the real glass and the docking bay behind it stay visible.

const PANE_W = 3.55;
const PANE_H = 1.588;

const vertexShader = /* glsl */ `
varying vec2 vP;
varying vec3 vW;
varying vec3 vT;
varying vec3 vB;
varying vec3 vN;
varying vec3 vL;
void main() {
  vP = uv * vec2(${PANE_W}, ${PANE_H});
  vec4 w = modelMatrix * vec4(position, 1.0);
  mat3 m = mat3(modelMatrix);
  vW = w.xyz;
  vT = normalize(m * vec3(-1.0, 0.0, 0.0));
  vB = normalize(m * vec3(0.0, 1.0, 0.0));
  vN = normalize(m * vec3(0.0, 0.0, -1.0));
  vL = normalize(m * vec3(0.15, 0.9, -0.45));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const fragmentShader = /* glsl */ `
uniform float uWet;
uniform float uSlide;
varying vec2 vP;
varying vec3 vW;
varying vec3 vT;
varying vec3 vB;
varying vec3 vN;
varying vec3 vL;
const float PH = ${PANE_H};

float fTh, cH, cC, cDn, cR, resid;
vec2 fG, cG, cQ;

float h1(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h3(vec2 p) { vec3 q = fract(p.xyx * vec3(0.1031, 0.103, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f *= f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + 1.0), f.x), f.y);
}

// Trail column: x centre, top, bottom, half width at top (w <= 0 when absent).
vec4 trailCol(float i, float cw, float seed, float dens) {
  vec3 r = h3(vec2(i, seed));
  if (r.x > dens) return vec4(0.0);
  float top = PH + 0.05 - 0.7 * r.z * r.z;
  return vec4((i + 0.25 + 0.5 * r.y) * cw, top, top - 0.35 - 1.7 * h1(vec2(seed, i)), cw * (0.044 + 0.168 * h1(vec2(i, seed + 0.5))));
}

// Spherical-cap droplet (~50 deg contact angle) with a sagging belly and irregular rim.
void cap(vec2 d, vec2 rad, float px, float amt) {
  vec2 q = d / rad;
  if (amt <= 0.0 || dot(q, q) > 1.7) return;
  q.y *= q.y < 0.0 ? 0.88 : 1.12;
  float a = atan(q.y, q.x + 1e-5);
  float wob = 1.0 + 0.07 * sin(a * 3.0 + rad.x * 9e3) + 0.03 * sin(a * 5.0 + rad.y * 7e3);
  float dn = length(q) / wob, rm = 0.5 * (rad.x + rad.y), k = 1.69 - dn * dn;
  float c = (1.0 - smoothstep(1.0 - min(1.5 * px / rm, 0.9), 1.0, dn)) * amt * mix(0.3, 1.0, smoothstep(0.3, 1.5, rm / px));
  float h = (sqrt(max(k, 0.0)) - 0.831) * c;
  if (c <= 0.0 || h <= cH) return;
  cH = h; cC = c; cDn = dn; cR = rm; cQ = q / wob;
  cG = -cQ / sqrt(max(k, 0.4)) * c * rm / rad;
}

float density(vec2 c) {
  float d = smoothstep(0.56, 0.86, vn(c * 1.4 + 3.1) * 0.7 + vn(c * 5.3) * 0.3);
  d += 0.35 * smoothstep(PH - 0.25, PH, c.y) + 0.3 * (1.0 - smoothstep(0.0, 0.12, c.y));
  vec4 t = trailCol(floor(c.x / 0.34), 0.34, 11.0, 0.42);
  if (t.w > 0.0 && c.y < t.y && c.y > t.z) d += 0.7 * (1.0 - smoothstep(t.w * 0.6, t.w * 1.8, abs(c.x - t.x)));
  return d;
}

void drops(vec2 p, float cs, float seed, float dens, float px, float wet) {
  vec2 c = floor(p / cs);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = c + vec2(float(i), float(j));
    vec3 r = h3(id + seed);
    vec2 ctr = (id + 0.15 + 0.7 * r.xy) * cs;
    // Skip the expensive condensation field outside any possible cap or residue.
    if (dot(p - ctr, p - ctr) > 0.36 * cs * cs) continue;
    float d = density(ctr) * dens;
    float live = clamp((d * mix(0.3, 1.0, wet) - r.z) * 10.0, 0.0, 1.0);
    float rad = cs * (0.1 + 0.32 * pow(h1(id * 1.37 + seed), 3.0));
    if (r.z < d && live < 1.0) {
      float ring = length(p - ctr) / rad;
      float rim = (ring - 0.88) * 10.0;
      resid += (1.0 - live) * (0.3 * (1.0 - smoothstep(0.7, 1.0, ring)) + smoothstep(0.5, 2.0, rad / px) * exp(-rim * rim));
    }
    cap(p - ctr, vec2(rad * mix(0.75, 1.0, wet)), px, live);
  }
}

// Broad ragged sheets tapering to a pendant bead, with downward-flowing ripples.
void trail(vec2 p, float cw, float seed, float dens, float px, float fa) {
  float ci = floor(p.x / cw);
  for (int k = -1; k <= 1; k++) {
    float i = ci + float(k);
    vec4 t = trailCol(i, cw, seed, dens);
    if (t.w <= 0.0 || p.y > t.y || p.y < t.z - 0.03) continue;
    float s = clamp((t.y - p.y) / (t.y - t.z), 0.0, 1.0);
    float xc = t.x + (vn(vec2(p.y * 2.1, i + seed)) - 0.5) * 0.09 + (vn(vec2(p.y * 13.0, i - seed)) - 0.5) * 0.018;
    float w = t.w * mix(1.0, 0.1, pow(s, 0.55));
    cap(p - vec2(xc, t.z), vec2(0.9, 1.2) * max(w * 1.5, 0.003) * mix(0.6, 1.0, fa), px, mix(0.5, 1.0, fa));
    float wl = w * (0.5 + vn(vec2(p.y * 19.0, i * 3.1 + seed)));
    float wr = w * (0.5 + vn(vec2(p.y * 19.0 + 50.0, i * 3.1 + seed)));
    float dx = p.x - xc, sd = min(dx + wl, wr - dx);
    if (sd < -px || p.y < t.z) continue;
    float m = smoothstep(-px, px, sd) * smoothstep(0.0, 0.05, t.y - p.y);
    float e = clamp(1.0 - sd / (0.5 * (wl + wr)), 0.0, 1.0);
    resid += m * (0.25 + 0.75 * e * e * e * e) * (1.0 - fa);
    vec2 rp = p * vec2(30.0, 7.0) + vec2(i * 7.0, uSlide * 2.0);
    float n0 = vn(rp);
    vec2 rg = (vec2(vn(rp + vec2(0.3, 0.0)), vn(rp + vec2(0.0, 0.3))) - n0) * vec2(0.4, 0.093);
    fTh = max(fTh, m * fa * (0.6 + 0.4 * n0));
    fG += m * fa * (vec2((dx < 0.5 * (wr - wl) ? 1.0 : -1.0) * pow(e, 6.0) * 1.1, 0.0) + rg);
  }
}

// A few drops creeping down their own column, each dragging a thin fading wake.
void slide(vec2 p, float px, float amt) {
  float i = floor(p.x / 0.09);
  vec3 r = h3(vec2(i, 41.0));
  if (r.x > 0.3 || amt <= 0.0) return;
  float y0 = PH + 0.15 - fract(r.y + uSlide * (0.01 + 0.025 * r.z)) * (PH + 0.75);
  float rad = 0.0028 + 0.004 * r.z, up = p.y - y0, tl = 0.1 + 0.3 * r.y;
  float xc = (i + 0.3 + 0.4 * r.y) * 0.09 + (vn(vec2(p.y * 9.0, i)) - 0.5) * 0.02;
  cap(p - vec2(xc, y0), rad * vec2(0.85, 1.25), px, amt);
  if (up <= 0.0 || up >= tl) return;
  float f = 1.0 - up / tl;
  float m = smoothstep(-px, px, rad * 0.45 * f - abs(p.x - xc)) * amt * f;
  fTh = max(fTh, m * 0.7);
  fG.x += m * sign(xc - p.x) * 0.5;
}

void main() {
  vec2 p = vP;
  // The dry pane is the common view through both bays.
  if (uWet <= 0.0) discard;
  float px = max(length(fwidth(p)), 2e-4);
  float wet = clamp(uWet, 0.0, 1.0), fa = smoothstep(0.08, 0.7, wet);
  fTh = 0.0; cH = 0.0; cC = 0.0; cDn = 0.0; cR = 1.0; resid = 0.0;
  fG = vec2(0.0); cG = vec2(0.0); cQ = vec2(0.0);
  trail(p, 0.34, 11.0, 0.53, px, fa);
  trail(p, 0.12, 23.0, 0.215, px, fa);
  drops(p, 0.016, 1.0, 1.0, px, wet);
  drops(p, 0.045, 7.0, 0.45, px, wet);
  slide(p, px, smoothstep(0.3, 0.9, wet));
  float sh = 0.006 + 0.012 * vn(vec2(p.x * 9.0, 2.0));
  float sm = (1.0 - smoothstep(-px, px, p.y - sh)) * fa;
  fTh = max(fTh, sm);
  fG.y -= sm * smoothstep(sh * 0.3, sh, p.y) * 1.2;

  float cov = max(fTh, cC);
  if (cov + resid < 0.003) discard;
  vec2 g = fG + cG;
  float sl = length(g), dirY = g.y / (sl + 1e-4);
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vN - vT * g.x - vB * g.y);
  float shin = mix(1200.0, 80.0, clamp(px / 0.006, 0.0, 1.0));
  float spec = pow(max(dot(N, normalize(vL + V)), 0.0), shin) * (shin + 8.0) * 0.01;
  float fres = 0.02 + 0.98 * pow(max(0.0, 1.0 - abs(dot(N, V))), 5.0);
  vec3 env = mix(vec3(0.015, 0.02, 0.02), vec3(0.22, 0.17, 0.11), smoothstep(-0.1, 0.7, dot(reflect(-V, N), vB)));
  float dark = smoothstep(0.25, 1.1, sl) * mix(0.3, 1.0, smoothstep(-0.3, 0.7, dirY));
  float rw = max(0.07, px / cR);
  float men = cC * smoothstep(0.93 - rw, 0.93, cDn) * (1.0 - smoothstep(0.94, 0.94 + rw, cDn)) * smoothstep(-0.1, 0.6, cQ.y);
  vec2 lq = cQ - vec2(0.0, -0.42);
  float lens = cC * exp(-dot(lq, lq) * 14.0);
  vec3 amber = vec3(1.0, 0.6, 0.26);
  vec3 col = amber * (spec * cov * 2.0 + men * 1.6 + lens * 0.35) + env * fres * cov + vec3(0.6, 0.58, 0.52) * resid * 0.03;
  float rim = smoothstep(0.10, 0.6, abs(fG.x));
  col += fTh * (vec3(0.065, 0.05, 0.027) + rim * amber * 0.29);
  gl_FragColor = vec4(col, min(cov * (0.16 + 0.6 * dark) + resid * 0.06, 0.9));
  gl_FragColor *= smoothstep(0.0, 0.08, wet);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function wetPane(): { mesh: THREE.Mesh; update: (elapsedSeconds: number, wetness: number) => void } {
  const geometry = new THREE.PlaneGeometry(PANE_W, PANE_H).rotateY(Math.PI);
  const uniforms = { uWet: { value: 0 }, uSlide: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'wetPane';
  mesh.renderOrder = 1;

  let last = Number.NaN;
  const update = (elapsedSeconds: number, wetness: number): void => {
    const wet = Math.min(Math.max(wetness, 0), 1);
    const dt = Number.isNaN(last) ? 0 : Math.min(Math.max(elapsedSeconds - last, 0), 0.1);
    last = elapsedSeconds;
    const flow = Math.min(Math.max((wet - 0.3) / 0.6, 0), 1);
    uniforms.uSlide.value += dt * flow * flow * (3 - 2 * flow);
    uniforms.uWet.value = wet;
  };
  return { mesh, update };
}
