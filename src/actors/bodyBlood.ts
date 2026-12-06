import * as THREE from 'three';
import { trackAsset } from '../core/pendingAssets.ts';
import type { Humanoid } from './humanoid.ts';

/**
 * Photographic blood stamped onto a body's own surface materials (from `public/assets/textures/blood/`): a laid-down
 * corpse's (`heavy`, room NPCs with `blood: true`) and a risen enemy's (a spawn point's `blood`, enemy-encounters).
 * `light` is a moderate spatter that leaves the clothing recognisable; `heavy` drenches front, back and limbs.
 *
 * Each body's materials are its own (createBodyMaterials), so the stained copy of a texture is made per body. It is
 * freed with the material that holds it, and a body disposed before the images arrive is left alone.
 */
export type BloodAmount = 'light' | 'heavy';

const BLOOD_TEX = [
  'pool_01', 'pool_02', 'pool_03', 'pool_04', 'pool_05',
  'spatter_01', 'spatter_02', 'spatter_03', 'spatter_04', 'spatter_05',
  'smear_01', 'smear_02', 'smear_03', 'smear_04',
  'leak_01', 'leak_02', 'leak_03',
] as const;
/**
 * Spatters, smears and leaks: a light coat has no fabric soaks. Neither coat uses the round `drop_*` textures: they are
 * floor decals, and stamped on clothes they read as perfect discs (enemy-encounters, "Body blood uses no round drop textures").
 */
const LIGHT_TEX = [
  'spatter_01', 'spatter_02', 'spatter_03', 'spatter_04', 'spatter_05',
  'smear_01', 'smear_02', 'smear_03', 'smear_04',
  'leak_01', 'leak_02', 'leak_03',
] as const;
/** Steps through a coat's textures per pick; coprime with both table sizes (17 and 12), so picks spread over all of them. */
const PICK_STEP = 5;

interface Stamping {
  textures: readonly string[];
  /** Textures picked per body. */
  picks: number;
  /** Stamps per material, laid on a `cols` x `rows` UV grid. */
  stamps: number;
  cols: number;
  rows: number;
  /** Stamp size in px on the 512 canvas: `min` plus up to `spread`. */
  min: number;
  spread: number;
  alpha: number;
  multiply: number;
  /** The stained surface is no rougher than this (fresh blood is glossy). */
  roughness: number;
}

const STAMPING: Readonly<Record<BloodAmount, Stamping>> = {
  // As corpses always were: 12 stamps across a 4x3 grid, so front, back and limbs are drenched.
  heavy: { textures: BLOOD_TEX, picks: 8, stamps: 12, cols: 4, rows: 3, min: 175, spread: 165, alpha: 0.92, multiply: 0.65, roughness: 0.28 },
  light: { textures: LIGHT_TEX, picks: 5, stamps: 5, cols: 3, rows: 2, min: 90, spread: 90, alpha: 0.8, multiply: 0.45, roughness: 0.5 },
};

/** Surfaces a light coat leaves clean: eyes and mouth pieces (their small atlases would read as a red smear). A heavy coat stains all, as corpses always were, except white eyes. */
const SKIP_SURFACE = /eye|mouth|teeth|tongue/i;

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadBloodImage(name: string): Promise<HTMLImageElement | null> {
  let p = imageCache.get(name);
  if (p) return p;
  p = new Promise((resolve) => {
    if (typeof Image === 'undefined') return resolve(null);
    const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${base}assets/textures/blood/${name}.webp`;
  });
  imageCache.set(name, p);
  return p;
}

/** A stable non-negative hash of a seed string. */
export function bloodSeed(seed: string): number {
  return Math.abs(seed.split('').reduce((h, c) => ((h * 31) ^ c.charCodeAt(0)) | 0, 0));
}

/** The textures a body's stain uses, by seed (pure; tests). */
export function bloodPicks(seed: string, amount: BloodAmount): string[] {
  const s = bloodSeed(seed);
  const cfg = STAMPING[amount];
  const picks: string[] = [];
  for (let k = 0; k < cfg.picks; k++) picks.push(cfg.textures[(s + k * PICK_STEP) % cfg.textures.length]!);
  return picks;
}

/**
 * Whether a surface material takes the stain: never a hair card; under a light coat, no eye or mouth either; and no eye
 * the body has turned white (`whiteEye`), whatever the coat, or the blood would turn it red.
 */
export function stainsSurface(mat: THREE.MeshStandardMaterial, amount: BloodAmount, whiteEye = false): boolean {
  return mat.alphaTest <= 0 && !whiteEye && (amount === 'heavy' || !SKIP_SURFACE.test(mat.name));
}

/** Stamp `amount` of blood onto the body's imported surfaces, seeded by `seedStr` (browsers only; a no-op in Node). */
export function stainBody(body: Humanoid, seedStr: string, amount: BloodAmount = 'heavy'): void {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return;
  const seed = bloodSeed(seedStr);
  const cfg = STAMPING[amount];
  const stained = Promise.all(bloodPicks(seedStr, amount).map(loadBloodImage)).then((loaded) => {
    if (body.disposed) return;
    const imgs = loaded.filter((img): img is HTMLImageElement => img !== null);
    if (imgs.length === 0) return;
    let idx = 0;
    for (const mat of body.surfaceMaterials()) {
      // Asked now, with the images in: `setWhiteEyes` runs after this starts (EnemyDirector.spawn).
      if (!stainsSurface(mat, amount, body.isWhiteEye(mat))) continue;
      const w = 512;
      const h = 512;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) continue;
      const srcImg = mat.map?.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
      if (srcImg) {
        try {
          ctx.drawImage(srcImg as CanvasImageSource, 0, 0, w, h);
        } catch {
          ctx.fillStyle = `#${mat.color.getHexString()}`;
          ctx.fillRect(0, 0, w, h);
        }
      } else {
        ctx.fillStyle = `#${mat.color.getHexString()}`;
        ctx.fillRect(0, 0, w, h);
      }
      for (let i = 0; i < cfg.stamps; i++) {
        const bloodImg = imgs[(seed + idx + i) % imgs.length]!;
        const gx = i % cfg.cols;
        const gy = Math.floor(i / cfg.cols) % cfg.rows;
        const jitterX = ((seed * 97 + idx * 41 + i * 173) % 96) - 48;
        const jitterY = ((seed * 131 + idx * 59 + i * 199) % 112) - 56;
        const sx = (gx + 0.5) * (w / cfg.cols) + jitterX;
        const sy = (gy + 0.5) * (h / cfg.rows) + jitterY;
        const a = (seed * 1.7 + idx * 1.3 + i * 2.1) % 6.28;
        const sz = cfg.min + ((seed * 53 + idx * 29 + i * 71) % cfg.spread);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a);
        ctx.globalAlpha = cfg.alpha;
        ctx.drawImage(bloodImg, -sz / 2, -sz / 2, sz, sz);
        ctx.globalCompositeOperation = 'multiply';
        ctx.globalAlpha = cfg.multiply;
        ctx.drawImage(bloodImg, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = mat.map ? mat.map.flipY : false;
      // The stained copy is this body's alone: it goes with the material (the model's own texture stays shared).
      const own = (): void => {
        tex.dispose();
        mat.removeEventListener('dispose', own);
      };
      mat.addEventListener('dispose', own);
      mat.map = tex;
      mat.roughness = Math.min(mat.roughness, cfg.roughness);
      mat.needsUpdate = true;
      idx++;
    }
  });
  trackAsset(stained);
}
