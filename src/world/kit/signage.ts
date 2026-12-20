import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import { trackAnisotropy } from '../../render/anisotropy.ts';
import { drawTagMark, layoutWord } from '../../render/logo.ts';
import { THALASSA_CYAN, type Materials } from '../../render/materials.ts';
import { SIGN_GLYPHS } from '../../render/signLetters.ts';
import { at } from './geom.ts';
import { slab } from './shapes.ts';
import { displayFrame } from './wallDisplay.ts';
import { PieceBuilder, numParam, strParam, type PieceDef, type PieceOutput, type PieceParams } from './types.ts';

/**
 * Signage kit shared by every episode (ep01-wayfinding-signs D4): `freight_sign` (Episode 2's TAG slate panel, moved
 * here from `freight.ts` with its params unchanged) and `door_sign` (the Commons door signs). Both are spotless,
 * canvas-lit panels that face local -z, like every wall prop.
 *
 * Text is the logo's lettering (`render/signLetters.ts`), capitals only, always at its true proportions: a panel too narrow
 * for its text is built wider, never the text squeezed. A level's `width` is therefore the least width.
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

/** One line of a sign: capitals `cap` metres tall, centred `y` metres below the panel's top. */
export interface SignLine {
  text: string;
  cap: number;
  y: number;
  /** Space between letters, in the lettering's 100-unit cap height. */
  gap: number;
  sub: boolean;
}

export interface SignLayout {
  /** Panel width in metres: the authored width, or wider when a line needs it. */
  width: number;
  lines: SignLine[];
}

const TITLE_GAP = 18;
const SUB_GAP = 30;

/** Width in metres of `text` at capital height `cap`. Throws on a character the lettering has no glyph for. */
export function signTextWidth(text: string, cap: number, gap: number): number {
  return (layoutWord(text.toUpperCase(), gap, SIGN_GLYPHS).width * cap) / 100;
}

function fitWidth(least: number, lines: readonly SignLine[], margin: number): number {
  const need = Math.max(...lines.map((l) => signTextWidth(l.text, l.cap, l.gap))) + margin * 2;
  return Math.max(least, Math.ceil(need * 100) / 100);
}

/** Door sign capitals in metres: the title is at least 0.2 m tall (station-signage spec, "Signs are clean and legible"). */
export const DOOR_TITLE_CAP = 0.2;
const DOOR_SUB_CAP = 0.095;
const DOOR_LINE_GAP = 0.07;
const DOOR_MARGIN = 0.1;

/** A `door_sign`: a title, on two lines when it has no sub-line and overruns the least width, and a smaller sub-line. */
export function doorSignLayout(title: string, sub: string, leastWidth: number, height: number): SignLayout {
  const words = title.split(' ');
  let titles = [title];
  if (!sub && words.length > 1 && signTextWidth(title, DOOR_TITLE_CAP, TITLE_GAP) + DOOR_MARGIN * 2 > leastWidth) {
    const half = Math.ceil(words.length / 2);
    titles = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
  }
  // Short two-line plates divide their remaining space between the margins and line gap.
  const caps = titles.length * DOOR_TITLE_CAP + (sub ? DOOR_SUB_CAP : 0);
  const gap = Math.max(0, Math.min(DOOR_LINE_GAP, (height - caps) / 3));
  const block = caps + (titles.length - 1 + (sub ? 1 : 0)) * gap;
  let top = (height - block) / 2;
  const lines: SignLine[] = titles.map((text) => {
    // Tighten tracking on long headers to clear the wall returns of a 4 m bay.
    const tracking = signTextWidth(text, DOOR_TITLE_CAP, TITLE_GAP) > 3.14 ? 8 : TITLE_GAP;
    const line = { text, cap: DOOR_TITLE_CAP, y: top + DOOR_TITLE_CAP / 2, gap: tracking, sub: false };
    top += DOOR_TITLE_CAP + gap;
    return line;
  });
  if (sub) lines.push({ text: sub, cap: DOOR_SUB_CAP, y: top + DOOR_SUB_CAP / 2, gap: SUB_GAP, sub: true });
  return { width: fitWidth(leastWidth, lines, DOOR_MARGIN), lines };
}

/** A `freight_sign`: title and sub-line scaled with the panel's height, below its accent stripe. */
export function freightSignLayout(title: string, sub: string, leastWidth: number, height: number): SignLayout {
  const lines: SignLine[] = [{ text: title, cap: height * 0.22, y: height * (sub ? 0.46 : 0.56), gap: TITLE_GAP, sub: false }];
  if (sub) lines.push({ text: sub, cap: height * 0.105, y: height * 0.775, gap: SUB_GAP, sub: true });
  return { width: fitWidth(leastWidth, lines, height * 0.2), lines };
}

/** Draw a layout's lines centred on the canvas, `pxPerM` canvas pixels to the metre. */
function drawLines(ctx: CanvasRenderingContext2D, layout: SignLayout, pxPerM: number, ink: string, subInk: string): void {
  for (const line of layout.lines) {
    const word = layoutWord(line.text.toUpperCase(), line.gap, SIGN_GLYPHS);
    const scale = (line.cap * pxPerM) / 100;
    const x = (layout.width * pxPerM - word.width * scale) / 2;
    ctx.fillStyle = line.sub ? subInk : ink;
    for (const letter of word.letters) {
      ctx.save();
      ctx.translate(x + letter.x * scale, line.y * pxPerM - 50 * scale);
      ctx.scale(scale, scale);
      ctx.fill(new Path2D(letter.d), 'evenodd');
      ctx.restore();
    }
  }
}

/** Canvas pixels per metre of a `freight_sign`. */
const FREIGHT_PX_PER_M = 480;

/** Reserve the left bay for the station mark. Scale both axes by the same cap height. */
export function departmentLayout(label: string, span: number, height: number): SignLayout {
  const gap = 22;
  const width = span - height * 1.7;
  const cap = Math.min(height * 0.47, (width * 0.88) / signTextWidth(label, 1, gap));
  return { width, lines: [{ text: label, cap, y: height / 2, gap, sub: false }] };
}

export function departmentFace(label: string, finish: string, span: number, height: number) {
  const key = JSON.stringify(['department', label, finish, span, height]);
  const cached = signMatCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  const ppm = Math.min(380, 2048 / span);
  canvas.width = Math.round(span * ppm);
  canvas.height = Math.round(height * ppm);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const ink = '#fff1cd';
    ctx.fillStyle = finish;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const h = canvas.height;
    ctx.fillStyle = ink;
    ctx.fillRect(1.67 * h, 0.15 * h, 0.012 * h, 0.7 * h);
    ctx.save();
    ctx.translate(0.64 * h, 0);
    drawLines(ctx, { width: height, lines: [{ text: 'TAG', cap: height * 0.26, y: height / 2, gap: 9, sub: false }] }, ppm, ink, ink);
    ctx.restore();
    drawTagMark(ctx, h * 0.39, h / 2, h * 0.24, { ink, accent: ink });
    ctx.translate(1.7 * h, 0);
    drawLines(ctx, departmentLayout(label, span, height), ppm, ink, ink);
  }
  return signMaterial(key, canvas, 0.24);
}

/** The `freight_sign` face: slate panel, accent stripe, white title and accent sub-line. `cyan` is the official cyan. */
export function cleanSignMaterial(title: string, sub: string, accent: string, layout: SignLayout, height: number): THREE.MeshStandardMaterial {
  const key = `${title}|${sub}|${accent}|${layout.width}x${height}`;
  const cached = signMatCache.get(key);
  if (cached) return cached;
  const accentHex = accent === 'amber' ? '#ffb838' : accent === 'green' ? '#2ef08a' : accent === 'red' ? '#ff4636' : THALASSA_CYAN;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(layout.width * FREIGHT_PX_PER_M);
  canvas.height = Math.round(height * FREIGHT_PX_PER_M);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const W = canvas.width;
    const H = canvas.height;
    // Clean matte TAG slate background
    ctx.fillStyle = '#14222c';
    ctx.fillRect(0, 0, W, H);
    // Crisp top accent stripe
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, W, H * 0.076);
    // Crisp bottom hairline & outer frame
    ctx.strokeStyle = 'rgba(215, 238, 248, 0.35)';
    ctx.lineWidth = H * 0.021;
    ctx.strokeRect(H * 0.042, H * 0.118, W - H * 0.084, H * 0.84);
    drawLines(ctx, layout, FREIGHT_PX_PER_M, '#f2f8fb', accentHex);
  }
  return signMaterial(key, canvas, 0.34);
}

export type DoorSignStyle = 'dark' | 'light' | 'painted';

/** Canvas pixels per metre of a `door_sign`. */
const PX_PER_M = 640;

/** The `door_sign` face: a flat panel carrying the layout's title and sub-line. */
export function doorSignMaterial(title: string, sub: string, style: DoorSignStyle, layout: SignLayout, height: number): THREE.MeshStandardMaterial {
  const key = `door|${style}|${layout.width}x${height}|${title}|${sub}`;
  const cached = signMatCache.get(key);
  if (cached) return cached;
  const dark = style === 'dark';
  const painted = style === 'painted';
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(layout.width * PX_PER_M);
  canvas.height = Math.round(height * PX_PER_M);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = painted ? '#173333' : dark ? DARK_PANEL : '#f4f7f8';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = painted ? '#706c53' : dark ? 'rgba(47, 211, 255, 0.55)' : 'rgba(5, 6, 7, 0.7)';
    ctx.lineWidth = H * 0.012;
    const first = layout.lines[0]!;
    const inset = Math.min(H * 0.034, (first.y - first.cap / 2) * PX_PER_M * 0.5);
    ctx.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset);
    // Fine edge reflections and register marks stay inside the lettering's clear margin.
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(0, 0, W, H * 0.017);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, H * 0.98, W, H * 0.02);
    ctx.fillStyle = painted ? '#aba38a' : dark ? THALASSA_CYAN : '#165957';
    for (const x of [inset, W - inset]) {
      for (const y of [0.23, 0.63]) ctx.fillRect(x - H * 0.012, H * y, H * 0.024, H * 0.14);
    }
    if (painted) {
      ctx.translate(W * 0.135, H * 0.135);
      ctx.scale(0.73, 0.73);
      drawLines(ctx, layout, PX_PER_M, '#928e79', '#c8c5ae');
    } else drawLines(ctx, layout, PX_PER_M, dark ? THALASSA_CYAN : '#050607', dark ? '#e8f2f7' : '#050607');
  }
  return signMaterial(key, canvas, painted ? 0 : dark ? 0.5 : 0.4);
}

/** `freight_sign` (Episode 2): a steel-backed slate panel. Its params and look are unchanged by the move. */
export function freightSign(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const title = strParam(p, 'title', 'FREIGHT');
  const sub = strParam(p, 'sub', '');
  const accent = strParam(p, 'accent', 'cyan');
  const h = numParam(p, 'height', 0.68);
  const layout = freightSignLayout(title, sub, numParam(p, 'width', 2.4), h);
  const w = layout.width;
  const y = numParam(p, 'y', 2.8);
  const frame = new THREE.Group();
  const backing = new THREE.Mesh(slab(w + 0.08, h + 0.08, 0.05), m.steelBrushed);
  backing.position.set(0, y, 0);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cleanSignMaterial(title, sub, accent, layout, h));
  face.position.set(0, y, -0.028);
  face.rotation.y = Math.PI;
  frame.add(backing, face);
  pb.dynamic(frame);
  displayFrame(pb, w, h, y, -0.028, 0.04);
  return pb.build();
}

/** Panel size and mount height of a `door_sign`: above the 2.4 m door head, below the 4 m Commons ceiling. */
export const DOOR_SIGN = { width: 2.1, height: 0.62, y: 3.08 } as const;

/**
 * `door_sign`: a wall-mounted panel above a door. Its `title` and `sub` come from the level at build (the far room's
 * wing and name, `data/doorSigns.ts`); `painted` panels rely on room lighting instead of a backlight.
 * Place it on the wall face with its back to the wall, turned so local -z faces into the room.
 */
export function doorSign(p: PieceParams, _rng: Rng, m: Materials): PieceOutput {
  const pb = new PieceBuilder();
  const title = strParam(p, 'title', 'DOOR');
  const sub = strParam(p, 'sub', '');
  const finish = strParam(p, 'style', 'dark');
  const style = finish === 'light' || finish === 'painted' ? finish : 'dark';
  const h = numParam(p, 'height', DOOR_SIGN.height);
  const layout = doorSignLayout(title, sub, numParam(p, 'width', DOOR_SIGN.width), h);
  const w = layout.width;
  const y = numParam(p, 'y', DOOR_SIGN.y);
  pb.add(slab(w + 0.06, h + 0.06, 0.04), m.steelBrushed, at(0, y, 0.02));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), doorSignMaterial(title, sub, style, layout, h));
  face.position.set(0, y, -0.002);
  face.rotation.y = Math.PI;
  pb.dynamic(face);
  displayFrame(pb, w, h, y, -0.002, 0.03);
  return pb.build();
}

const propDef = (id: string, generate: PieceDef['generate']): PieceDef => ({ id, family: 'prop', footprint: [0, 0], generate });

/** Props this module registers. `freight_sign` is listed with Episode 2's kit, which imports `freightSign` from here. */
export const SIGNAGE_PROPS: readonly PieceDef[] = [propDef('door_sign', doorSign)];
