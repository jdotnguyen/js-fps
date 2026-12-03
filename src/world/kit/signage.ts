import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import { THALASSA_CYAN, type Materials } from '../../render/materials.ts';
import { at } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, numParam, strParam, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';

/**
 * Signage kit shared by every episode (ep01-wayfinding-signs D4): `freight_sign` (Episode 2's TAG slate panel, moved
 * here from `freight.ts` with its params unchanged) and `door_sign` (the Commons door signs). Both are spotless,
 * canvas-lit panels that face local -z, like every wall prop.
 */

/** Dark slate panel behind a dark sign. */
const DARK_PANEL = '#0b141a';

/** Crisp spotless TAG Industries industrial signage (zero grunge, zero rust). */
const signMatCache = new Map<string, THREE.MeshStandardMaterial>();

function signMaterial(key: string, canvas: HTMLCanvasElement, emissive: number): THREE.MeshStandardMaterial {
  const cached = signMatCache.get(key);
  if (cached) return cached;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  trackAnisotropy(tex);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: emissive,
    roughness: 0.74,
    metalness: 0.04,
  });
  signMatCache.set(key, mat);
  return mat;
}

/** The `freight_sign` face: slate panel, accent stripe, white title and accent sub-line. `cyan` is the official cyan. */
export function cleanSignMaterial(title: string, sub: string, accent: string): THREE.MeshStandardMaterial {
  const key = `${title}|${sub}|${accent}`;
  const cached = signMatCache.get(key);
  if (cached) return cached;
  const accentHex = accent === 'amber' ? '#ffb838' : accent === 'green' ? '#2ef08a' : accent === 'red' ? '#ff4636' : THALASSA_CYAN;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Clean matte TAG slate background
    ctx.fillStyle = '#14222c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Crisp top accent stripe
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, canvas.width, 22);
    // Crisp bottom hairline & outer frame
    ctx.strokeStyle = 'rgba(215, 238, 248, 0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 34, canvas.width - 24, canvas.height - 46);
    // Title
    ctx.fillStyle = '#f2f8fb';
    ctx.font = 'bold 92px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, canvas.width / 2, sub ? 132 : 162, canvas.width - 72);
    if (sub) {
      ctx.fillStyle = accentHex;
      ctx.font = '600 42px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(sub, canvas.width / 2, 224, canvas.width - 72);
    }
  }
  return signMaterial(key, canvas, 0.34);
}

export type DoorSignStyle = 'dark' | 'light';

/** Canvas pixels per metre of sign. */
const PX_PER_M = 640;
/** Title em height in metres: glyphs well over 0.2 m (station-signage spec, "Signs are clean and legible"). */
const TITLE_EM = 0.24;
const SUB_EM = 0.13;
const FONT = '"Segoe UI", system-ui, sans-serif';

/** The `door_sign` face: a flat panel, a large title (two lines when it will not fit on one) and a smaller sub-line. */
export function doorSignMaterial(title: string, sub: string, style: DoorSignStyle, width: number, height: number): THREE.MeshStandardMaterial {
  const key = `door|${style}|${width}x${height}|${title}|${sub}`;
  const cached = signMatCache.get(key);
  if (cached) return cached;
  const dark = style === 'dark';
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * PX_PER_M);
  canvas.height = Math.round(height * PX_PER_M);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const W = canvas.width;
    const H = canvas.height;
    const ink = dark ? THALASSA_CYAN : '#050607';
    const subInk = dark ? '#e8f2f7' : '#050607';
    ctx.fillStyle = dark ? DARK_PANEL : '#f4f7f8';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = dark ? 'rgba(47, 211, 255, 0.55)' : 'rgba(5, 6, 7, 0.7)';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxW = W - 64;
    const titleFont = (px: number): string => `700 ${px}px ${FONT}`;
    let px = Math.round(TITLE_EM * PX_PER_M);
    ctx.font = titleFont(px);
    let lines = [title];
    const words = title.split(' ');
    if (ctx.measureText(title).width > maxW && !sub && words.length > 1) {
      // No sub-line to make room for: break the title in two lines of full size rather than shrink it.
      const half = Math.ceil(words.length / 2);
      lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
    }
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest > maxW) px = Math.floor((px * maxW) / widest);
    ctx.font = titleFont(px);
    const subPx = Math.round(SUB_EM * PX_PER_M);
    const block = lines.length * px * 1.05 + (sub ? subPx * 1.5 : 0);
    let y = (H - block) / 2 + (px * 1.05) / 2;
    ctx.fillStyle = ink;
    for (const line of lines) {
      ctx.fillText(line, W / 2, y, maxW);
      y += px * 1.05;
    }
    if (sub) {
      ctx.fillStyle = subInk;
      ctx.font = `600 ${subPx}px ${FONT}`;
      ctx.fillText(sub, W / 2, y + subPx * 0.25, maxW);
    }
  }
  return signMaterial(key, canvas, dark ? 0.5 : 0.4);
}

/** `freight_sign` (Episode 2): a steel-backed slate panel. Its params and look are unchanged by the move. */
export function freightSign(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const title = strParam(p, 'title', 'FREIGHT');
  const sub = strParam(p, 'sub', '');
  const accent = strParam(p, 'accent', 'cyan');
  const w = numParam(p, 'width', 2.4);
  const h = numParam(p, 'height', 0.68);
  const y = numParam(p, 'y', 2.8);
  const frame = new THREE.Group();
  const backing = new THREE.Mesh(slab(w + 0.08, h + 0.08, 0.05), m.steelBrushed);
  backing.position.set(0, y, 0);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cleanSignMaterial(title, sub, accent));
  face.position.set(0, y, -0.028);
  face.rotation.y = Math.PI;
  frame.add(backing, face);
  pb.dynamic(frame);
  return pb.build();
}

/** Panel size and mount height of a `door_sign`: above the 2.4 m door head, below the 4 m Commons ceiling. */
export const DOOR_SIGN = { width: 2.1, height: 0.62, y: 3.08 } as const;

/**
 * `door_sign`: a wall-mounted panel above a door. Its `title` and `sub` come from the level at build (the far room's
 * wing and name, `data/doorSigns.ts`); `style` is `dark` (cyan on slate, the default) or `light` (black on white).
 * Place it on the wall face with its back to the wall, turned so local -z faces into the room.
 */
export function doorSign(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const title = strParam(p, 'title', 'DOOR');
  const sub = strParam(p, 'sub', '');
  const style: DoorSignStyle = strParam(p, 'style', 'dark') === 'light' ? 'light' : 'dark';
  const w = numParam(p, 'width', DOOR_SIGN.width);
  const h = numParam(p, 'height', DOOR_SIGN.height);
  const y = numParam(p, 'y', DOOR_SIGN.y);
  pb.add(slab(w + 0.06, h + 0.06, 0.04), m.steelBrushed, at(0, y, 0.02));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), doorSignMaterial(title, sub, style, w, h));
  face.position.set(0, y, -0.002);
  face.rotation.y = Math.PI;
  pb.dynamic(face);
  return pb.build();
}

const propDef = (id: string, generate: PieceDef['generate']): PieceDef => ({ id, family: 'prop', footprint: [0, 0], generate });

/** Props this module registers. `freight_sign` is listed with Episode 2's kit, which imports `freightSign` from here. */
export const SIGNAGE_PROPS: readonly PieceDef[] = [propDef('door_sign', doorSign)];
