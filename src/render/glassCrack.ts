import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import type { PaneFracturePlan } from '../world/kit/glassCracks.ts';

// The cracked-glass look:
// 1. Localized impact cracks (`drawCrack` / `createCrackMaterial`) for gore impacts (Priya's death in R08).
// 2. Pane-wide laminated pressure-glass fractures (`drawPaneFracture` / `createPaneCrackMaterial`, openspec
//    ep03-skybridge-and-relay D2) with connected stress branches, micro-frosting, ridge normal maps, and grazing-angle
//    Fresnel internal-reflection sheen so large panes (H02 ocean window, W5b vault window) read as unified fractured
//    glass rather than scattered circular decals.

/** Crack decal variants (drawn once each at CRACK_SIZE px); a crack picks one and a random rotation. */
export const CRACK_VARIANTS = 2;
const CRACK_SIZE = 1024;
/** The crack's normal map is built at this size from its alpha (the fractures catch the light). */
const CRACK_NORMAL_SIZE = 512;
const PANE_MAX_DIM = 1024;

/**
 * Broken safety glass, white on clear (infection-kills "Cracks look like broken safety glass"): a frosted crush disc at the
 * strike, 20-40 radial fractures that jitter and branch, and 3-5 broken concentric rings. Everything between the lines
 * stays fully clear. Returns the canvas so the normal map can be built from the same drawing.
 */
export function drawCrack(variant: number): HTMLCanvasElement {
  const size = CRACK_SIZE;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const rng = new Rng(`glass-crack-${variant}`);
  const mid = size / 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // The crushed centre: a frosted disc of tiny chips, densest at the point.
  const crush = size * rng.range(0.035, 0.05);
  const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, crush * 1.6);
  g.addColorStop(0, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(mid, mid, crush * 1.6, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 260; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = crush * Math.sqrt(rng.next()) * 1.3;
    ctx.fillStyle = `rgba(255,255,255,${rng.range(0.25, 0.7)})`;
    ctx.fillRect(mid + Math.cos(a) * d, mid + Math.sin(a) * d, rng.range(1, 3.5), rng.range(1, 3.5));
  }
  // Radial fractures: long, thin, jittering, branching; thicker near the strike.
  const rays = 20 + Math.floor(rng.range(0, 21));
  const branches: Array<[number, number, number, number]> = [];
  for (let i = 0; i < rays; i++) {
    let a = (i / rays) * Math.PI * 2 + rng.range(-0.12, 0.12);
    let x = mid + Math.cos(a) * crush * 0.6;
    let y = mid + Math.sin(a) * crush * 0.6;
    const len = rng.range(size * 0.2, size * 0.49);
    let walked = 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (walked < len) {
      const step = rng.range(10, 30);
      a += rng.range(-0.09, 0.09);
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      walked += step;
      ctx.lineTo(x, y);
      if (rng.chance(0.07)) branches.push([x, y, a + rng.range(-0.9, 0.9), (1 - walked / len) * 0.6]);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = rng.range(1.6, 3.2);
    ctx.stroke();
  }
  for (const [x0, y0, a0, w] of branches) {
    let a = a0;
    let x = x0;
    let y = y0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const n = 2 + Math.floor(rng.range(0, 5));
    for (let k = 0; k < n; k++) {
      a += rng.range(-0.3, 0.3);
      x += Math.cos(a) * rng.range(10, 28);
      y += Math.sin(a) * rng.range(10, 28);
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1 + w * 2;
    ctx.stroke();
  }
  // Concentric breaks: rings joining the rays, never whole.
  const rings = 3 + Math.floor(rng.range(0, 3));
  for (let k = 0; k < rings; k++) {
    const rr = size * (0.06 + 0.075 * k + rng.range(-0.01, 0.015));
    ctx.strokeStyle = `rgba(255,255,255,${0.85 - k * 0.12})`;
    ctx.lineWidth = rng.range(1.2, 2.2);
    ctx.beginPath();
    let pen = false;
    for (let s = 0; s <= 96; s++) {
      const a = (s / 96) * Math.PI * 2;
      const px = mid + Math.cos(a) * rr * rng.range(0.94, 1.06);
      const py = mid + Math.sin(a) * rr * rng.range(0.94, 1.06);
      if (rng.chance(0.82) && pen) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
      pen = true;
    }
    ctx.stroke();
  }
  return c;
}

/**
 * Draw a full pane-wide laminated fracture map from a `PaneFracturePlan` onto an aspect-matched canvas:
 * frosted impact hubs, chipped micro-crazing, soft glass-stress halos, and crisp high-contrast fracture lines.
 */
export function drawPaneFracture(plan: PaneFracturePlan, seed: number): HTMLCanvasElement {
  const aspect = Math.max(0.25, Math.min(4, plan.width / Math.max(0.1, plan.height)));
  const cw = aspect >= 1 ? PANE_MAX_DIM : Math.max(256, Math.round(PANE_MAX_DIM * aspect));
  const ch = aspect >= 1 ? Math.max(256, Math.round(PANE_MAX_DIM / aspect)) : PANE_MAX_DIM;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const rng = new Rng(`pane-fracture-draw-${seed}-${plan.hubs.length}-${plan.strokes.length}`);

  const toX = (mx: number): number => ((mx / plan.width) + 0.5) * cw;
  const toY = (my: number): number => (0.5 - (my / plan.height)) * ch;
  const pxPerM = Math.min(cw / Math.max(0.1, plan.width), ch / Math.max(0.1, plan.height));

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Frosted crush cores & chipped micro-shards at each impact hub.
  for (const hub of plan.hubs) {
    const hx = toX(hub.x);
    const hy = toY(hub.y);
    const hr = Math.max(6, hub.radius * pxPerM);
    const grad = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr * 1.9);
    grad.addColorStop(0, 'rgba(255,255,255,0.88)');
    grad.addColorStop(0.45, 'rgba(235,250,255,0.48)');
    grad.addColorStop(0.8, 'rgba(205,238,248,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(hx, hy, hr * 1.9, 0, Math.PI * 2);
    ctx.fill();

    const chips = Math.min(180, Math.max(40, Math.round(hr * 3)));
    for (let i = 0; i < chips; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = hr * Math.sqrt(rng.next()) * 1.4;
      ctx.fillStyle = `rgba(255,255,255,${rng.range(0.3, 0.82)})`;
      ctx.fillRect(hx + Math.cos(a) * d, hy + Math.sin(a) * d, rng.range(1, 3.2), rng.range(1, 3.2));
    }
  }

  // 2. Soft internal-refraction halo under primary fractures, followed by razor-sharp crack cores.
  for (const stroke of plan.strokes) {
    if (stroke.points.length < 2) continue;
    ctx.beginPath();
    const [x0, y0] = stroke.points[0]!;
    ctx.moveTo(toX(x0), toY(y0));
    for (let i = 1; i < stroke.points.length; i++) {
      const [px, py] = stroke.points[i]!;
      ctx.lineTo(toX(px), toY(py));
    }
    // Wide subtle refraction fringe
    ctx.strokeStyle = `rgba(210,242,252,${Math.min(0.42, stroke.alpha * 0.32)})`;
    ctx.lineWidth = Math.max(2.2, stroke.weight * 3.4);
    ctx.stroke();

    // Sharp white safety-glass cleavage edge
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, stroke.alpha)})`;
    ctx.lineWidth = Math.max(1.0, stroke.weight * 1.45);
    ctx.stroke();
  }

  return c;
}

export function crackTexture(variant: number): { alpha: THREE.Texture; normal: THREE.Texture | null } {
  const c = drawCrack(variant);
  const alpha = new THREE.CanvasTexture(c);
  alpha.colorSpace = THREE.NoColorSpace;
  return { alpha, normal: crackNormal(c) };
}

/**
 * A tangent-space normal map from the crack's drawing: every fracture is a little ridge, so the lines shade with the room
 * light and catch speculars as the view moves. Null where the canvas cannot be read back (headless tests).
 */
export function crackNormal(src: HTMLCanvasElement): THREE.Texture | null {
  const n = CRACK_NORMAL_SIZE;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d');
  if (!ctx || typeof ctx.getImageData !== 'function') return null;
  ctx.drawImage(src, 0, 0, n, n);
  const img = ctx.getImageData(0, 0, n, n);
  if (!img || !img.data || img.data.length < n * n * 4) return null;
  const h = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) h[i] = img.data[i * 4 + 3]! / 255;
  const out = new Uint8Array(n * n * 4);
  const at = (x: number, y: number): number => h[Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))]!;
  const strength = 3.6;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * n + x) * 4;
      out[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(out, n, n);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Add grazing-angle Fresnel internal-reflection glow along fractured glass edges. */
function applyCrackFresnel(mat: THREE.MeshStandardMaterial, tintHex = 0xd6f4ff, boost = 0.65): void {
  const tint = new THREE.Color(tintHex);
  mat.customProgramCacheKey = () => `glass-crack-fresnel-${tintHex}-${boost}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms['uCrackFresnelTint'] = { value: tint };
    shader.uniforms['uCrackFresnelBoost'] = { value: boost };
    shader.fragmentShader =
      `uniform vec3 uCrackFresnelTint;\nuniform float uCrackFresnelBoost;\n` +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `float crackNdotV = abs(dot(normalize(normal), normalize(vViewPosition)));
         float crackFresnel = pow(clamp(1.0 - crackNdotV, 0.0, 1.0), 1.85);
         gl_FragColor.rgb += uCrackFresnelTint * (0.14 + crackFresnel * uCrackFresnelBoost);
         #include <dithering_fragment>`,
      );
  };
}

/**
 * The material of crack variant `variant`: a pale, glassy alpha-mapped decal with a ridge normal map, seen from both
 * sides of the pane. The caller owns it (and its textures).
 */
export function createCrackMaterial(variant: number): THREE.MeshStandardMaterial {
  const tex = crackTexture(variant);
  const m = new THREE.MeshStandardMaterial({
    color: 0xeef3f5,
    alphaMap: tex.alpha,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    roughness: 0.05,
    metalness: 0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  if (tex.normal) {
    m.normalMap = tex.normal;
    m.normalScale.set(1.2, 1.2);
  }
  applyCrackFresnel(m, 0xd8f2fc, 0.45);
  m.name = `glass-crack-${variant}`;
  return m;
}

/**
 * Pane-wide laminated fracture material for `glass_cracks` overlays: ridge normal shading + Fresnel silver-cyan
 * internal-reflection edge boost so large ocean/observation panes gleam realistically under dynamic lights.
 */
export function createPaneCrackMaterial(plan: PaneFracturePlan, seed: number, label: string): THREE.MeshStandardMaterial {
  const canvas = drawPaneFracture(plan, seed);
  const alpha = new THREE.CanvasTexture(canvas);
  alpha.colorSpace = THREE.NoColorSpace;
  alpha.anisotropy = 4;
  const normal = crackNormal(canvas);

  const m = new THREE.MeshStandardMaterial({
    color: 0xe8f6fa,
    emissive: 0x3b6a7c,
    emissiveIntensity: 0.16,
    alphaMap: alpha,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    roughness: 0.06,
    metalness: 0.08,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  if (normal) {
    m.normalMap = normal;
    m.normalScale.set(1.6, 1.6);
  }
  applyCrackFresnel(m, 0xd8f6ff, 0.72);
  m.name = `glass-pane-crack-${label}`;
  return m;
}
