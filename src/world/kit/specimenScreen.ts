import * as THREE from 'three';
import juggernautPlate from '../../data/creatures/juggernaut/blueprint.json' with { type: 'json' };
import stalkerPlate from '../../data/creatures/stalker/blueprint.json' with { type: 'json' };
import { CanvasScreen, SCREEN_FONT } from '../../render/screens.ts';
import { at, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { PieceBuilder, numParam, strParam, type PieceDef, type PieceParams } from './types.ts';

/**
 * The specimen screens on the research wing's spine, where the vaults' observation windows were (spec research-wing
 * "Specimen screens outside the vaults"): a wall monitor, front toward -Z and back on the wall like every wall prop,
 * showing one vault's specimen. `specimen` is `juggernaut` (Vault B) or `stalker` (Vault A); `page` is `blueprint` (the
 * creature drawn side-on and head-on as a survey plate, the pen tracing it line by line, then holding) or `telemetry`
 * (its vitals and the vault's readings ticking over, a slow trace and a scrolling log). `width` (m, default 1.5), `y`
 * (screen centre height, default 1.65). The drawings are baked from the models by `scripts/bake-creature-blueprints.ts`.
 *
 * A screen with an `id` can be put in a `fault` state by a scene (`screen:state { id, state }`, openspec ep02-wing-pacing D5):
 * its telemetry page redraws with the trace flat, the readout and frame red and "SIGNAL LOST" blinking.
 *
 * The names are labels only (writing rule 5): nothing on a screen says what the creatures are or where they came from.
 */

declare module '../../core/events.ts' {
  interface EventMap {
    /** A scene puts the identified specimen screen `id` in a state: `fault`, or `normal` again. */
    'screen:state': { id: string; state: string };
  }
}

interface Plate {
  height: number;
  width: number;
  length: number;
  size: number;
  side: { outline: number[][]; contours: number[][] };
  front: { outline: number[][]; contours: number[][] };
}

export interface Specimen {
  plate: Plate;
  vault: string;
  genus: string;
  tag: string;
  survey: string;
  notes: string;
  mass: string;
  /** Resting heart rate (bpm), respiration (/min), core temperature (C). */
  vitals: [number, number, number];
  seed: number;
}

export const SPECIMENS: Record<string, Specimen> = {
  juggernaut: {
    plate: juggernautPlate as Plate,
    vault: 'VAULT B',
    genus: 'Hadalophagus',
    tag: 'sp. nov. "B-47"',
    survey: 'PLATE B-47 / REV 3',
    notes: 'DERMIS KERATINISED  /  OCULAR VESTIGIAL  /  FORELIMBS LOAD-BEARING',
    mass: '3.4 t',
    vitals: [22, 4, 6.1],
    seed: 47,
  },
  stalker: {
    plate: stalkerPlate as Plate,
    vault: 'VAULT A',
    genus: 'Hadalophagus',
    tag: 'sp. nov. "A-09"',
    survey: 'PLATE A-09 / REV 5',
    notes: 'DERMIS TRANSLUCENT  /  OCULAR VESTIGIAL  /  GAIT QUADRUPEDAL / BIPEDAL',
    mass: '96 kg',
    vitals: [58, 11, 7.4],
    seed: 9,
  },
};

/** The state a scene has put each identified screen in (`screen:state`); a screen with no entry is normal. */
const screenStates = new Map<string, string>();

/** A scene's `screen:state { id, state }`: `fault` for a lost signal, `normal` to clear it. */
export function setSpecimenScreenState(id: string, state: string): void {
  if (state === 'normal') screenStates.delete(id);
  else screenStates.set(id, state);
}

/** The state of screen `id`: `fault` or `normal`. */
export function specimenScreenState(id: string): string {
  return screenStates.get(id) ?? 'normal';
}

/** A new session starts with every screen normal. */
export function resetSpecimenScreenStates(): void {
  screenStates.clear();
}

const PEN_CYCLE = 16;
const PEN_DRAW = 10;

/** A small deterministic hash in [0, 1). */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Smooth noise in [-1, 1] over t. */
function wobble(t: number, seed: number): number {
  return Math.sin(t * 0.37 + seed) * 0.6 + Math.sin(t * 1.13 + seed * 2.1) * 0.3 + Math.sin(t * 2.9 + seed * 0.7) * 0.1;
}

function drawGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0a2440');
  g.addColorStop(1, '#061629');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 16) {
    ctx.strokeStyle = x % 80 === 0 ? 'rgba(120,180,240,0.20)' : 'rgba(120,180,240,0.08)';
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 16) {
    ctx.strokeStyle = y % 80 === 0 ? 'rgba(120,180,240,0.20)' : 'rgba(120,180,240,0.08)';
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }
}

/**
 * Draws a view's lines into the box (x, y, s), outline over contours, up to `budget` points of the whole view (pen
 * order: outline first). Returns the pen's last point, or null when the view is finished.
 */
function drawView(ctx: CanvasRenderingContext2D, view: Plate['side'], x: number, y: number, s: number, budget: number): [number, number] | null {
  let left = budget;
  let pen: [number, number] | null = null;
  const map = (u: number, v: number): [number, number] => [x + (u / 1000) * s, y + s - (v / 1000) * s];
  const lines: Array<[number[], boolean]> = [...view.outline.map((l) => [l, true] as [number[], boolean]), ...view.contours.map((l) => [l, false] as [number[], boolean])];
  for (const [line, outline] of lines) {
    if (left <= 1) break;
    const n = Math.min(line.length / 2, Math.floor(left));
    left -= line.length / 2;
    ctx.strokeStyle = outline ? 'rgba(214,236,255,0.95)' : 'rgba(140,196,250,0.42)';
    ctx.lineWidth = outline ? 1.8 : 1;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [px, py] = map(line[i * 2]!, line[i * 2 + 1]!);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
      if (i === n - 1 && n < line.length / 2) pen = [px, py];
    }
    ctx.stroke();
  }
  return left > 0 ? null : pen;
}

const viewPoints = (v: Plate['side']): number => [...v.outline, ...v.contours].reduce((n, l) => n + l.length / 2, 0);

function dimension(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, label: string): void {
  ctx.strokeStyle = 'rgba(170,215,255,0.7)';
  ctx.fillStyle = 'rgba(170,215,255,0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  const vertical = x0 === x1;
  for (const [px, py] of [[x0, y0], [x1, y1]] as const) {
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(px - 6, py);
      ctx.lineTo(px + 6, py);
    } else {
      ctx.moveTo(px, py - 6);
      ctx.lineTo(px, py + 6);
    }
    ctx.stroke();
  }
  ctx.font = `15px ${SCREEN_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (vertical) {
    ctx.save();
    ctx.translate(x0 - 14, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  } else ctx.fillText(label, (x0 + x1) / 2, y0 + 16);
}

export function drawSpecimenBlueprint(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, sp: Specimen): void {
  drawGrid(ctx, w, h);
  const plate = sp.plate;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(200,228,255,0.9)';
  ctx.font = `15px ${SCREEN_FONT}`;
  ctx.fillText(`TAG BIOLOGICAL SURVEY  /  ${sp.vault}`, 28, 32);
  ctx.textAlign = 'right';
  ctx.fillText(sp.survey, w - 28, 32);
  ctx.textAlign = 'left';
  ctx.font = `italic 34px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = '#e6f3ff';
  ctx.fillText(sp.genus, 28, 76);
  const gw = ctx.measureText(sp.genus).width;
  ctx.font = `26px Georgia, "Times New Roman", serif`;
  ctx.fillText(` ${sp.tag}`, 28 + gw, 76);
  ctx.strokeStyle = 'rgba(170,215,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(28, 90);
  ctx.lineTo(w - 28, 90);
  ctx.stroke();

  // The two views, each in a square box; the pen draws the side view, then the front, then holds.
  const box = Math.min(h - 190, (w - 150) / 2);
  const sideX = 70;
  const frontX = w - 50 - box;
  const top = 112;
  const sidePts = viewPoints(plate.side);
  const total = sidePts + viewPoints(plate.front);
  const phase = t % PEN_CYCLE;
  const drawn = phase < PEN_DRAW ? (phase / PEN_DRAW) * total : total;
  const penSide = drawView(ctx, plate.side, sideX, top, box, drawn);
  const penFront = drawn > sidePts ? drawView(ctx, plate.front, frontX, top, box, drawn - sidePts) : null;
  const pen = penSide ?? penFront;
  if (pen) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(pen[0], pen[1], 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `13px ${SCREEN_FONT}`;
  ctx.fillStyle = 'rgba(170,215,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('SIDE ELEVATION', sideX, top + box + 22);
  ctx.fillText('FRONT ELEVATION', frontX, top + box + 22);
  if (drawn >= total) {
    // Scale: the box is `size` metres; the figure stands on its floor line.
    const px = box / plate.size;
    dimension(ctx, sideX - 18, top + box, sideX - 18, top + box - plate.height * px, `${plate.height.toFixed(2)} m`);
    const fx = frontX + box / 2;
    dimension(ctx, fx - (plate.width * px) / 2, top + box + 34, fx + (plate.width * px) / 2, top + box + 34, `${plate.width.toFixed(2)} m`);
  }
  ctx.font = `13px ${SCREEN_FONT}`;
  ctx.fillStyle = 'rgba(170,215,255,0.65)';
  ctx.textAlign = 'left';
  ctx.fillText(`MASS EST. ${sp.mass}   /   ${sp.notes}`, 28, h - 22);
}

export function drawSpecimenTelemetry(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, sp: Specimen, fault = false): void {
  ctx.fillStyle = fault ? '#0d0505' : '#04090d';
  ctx.fillRect(0, 0, w, h);
  // A fault turns every green of the page red.
  const green = fault ? '#ff5a4a' : '#7dffb0';
  if (fault) {
    // The screen's frame goes red.
    ctx.strokeStyle = '#ff5a4a';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.lineWidth = 1;
  }
  const dim = fault ? 'rgba(255,90,74,0.45)' : 'rgba(125,255,176,0.45)';
  const amber = fault ? '#ff5a4a' : '#ffc66b';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `bold 20px ${SCREEN_FONT}`;
  ctx.fillStyle = green;
  ctx.fillText(`${sp.vault}  /  SPECIMEN TELEMETRY`, 28, 38);
  ctx.textAlign = 'right';
  ctx.font = `16px ${SCREEN_FONT}`;
  const clock = 9 * 3600 + 40 * 60 + Math.floor(t);
  const hh = String(Math.floor(clock / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor(clock / 60) % 60).padStart(2, '0');
  const ss = String(clock % 60).padStart(2, '0');
  ctx.fillText(`${hh}:${mm}:${ss}`, w - 28, 38);
  ctx.textAlign = 'left';
  ctx.font = `italic 17px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = dim;
  ctx.fillText(`${sp.genus} ${sp.tag}`, 28, 64);

  const [hr, rr, temp] = sp.vitals;
  const s = sp.seed;
  const rows: Array<[string, string, boolean]> = fault
    ? [
        ['HEART RATE', '--- BPM', true],
        ['RESPIRATION', '--- /MIN', true],
        ['CORE TEMP', '--- C', true],
        ['NEURAL ACTIVITY', '--- %', true],
        ['SEDATION', '0.0 MG/KG', true],
        ['MASS', '---', true],
        ['VAULT LIGHT', '---', true],
        ['DOOR SEALS', 'NO SIGNAL', true],
      ]
    : [
        ['HEART RATE', `${Math.round(hr + wobble(t, s) * 3)} BPM`, false],
        ['RESPIRATION', `${(rr + wobble(t, s + 3) * 0.8).toFixed(1)} /MIN`, false],
        ['CORE TEMP', `${(temp + wobble(t * 0.3, s + 5) * 0.15).toFixed(2)} C`, false],
        ['NEURAL ACTIVITY', `${Math.round(62 + wobble(t, s + 7) * 21)} %`, wobble(t, s + 7) > 0.55],
        ['SEDATION', `${(31 - ((t / 40) % 6)).toFixed(1)} MG/KG`, true],
        ['MASS', sp.mass, false],
        ['VAULT LIGHT', '10 %', false],
        ['DOOR SEALS', 'LOCKED', false],
      ];
  ctx.font = `17px ${SCREEN_FONT}`;
  rows.forEach(([label, value, warn], i) => {
    const y = 104 + i * 30;
    ctx.fillStyle = dim;
    ctx.fillText(label, 28, y);
    ctx.fillStyle = warn ? amber : green;
    ctx.fillText(value, 228, y);
  });

  // A slow heart trace sweeping right, and the EEG bands under it.
  const gx = 430, gy = 84, gw = w - gx - 28, gh = 130;
  ctx.strokeStyle = 'rgba(125,255,176,0.18)';
  ctx.strokeRect(gx + 0.5, gy + 0.5, gw, gh);
  ctx.strokeStyle = green;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const beat = 60 / hr;
  for (let i = 0; i <= gw; i += 2) {
    const tt = t - (gw - i) * 0.02;
    const ph = (((tt % beat) + beat) % beat) / beat;
    const spike = ph < 0.04 ? Math.sin((ph / 0.04) * Math.PI) * 1.0 : ph > 0.06 && ph < 0.12 ? -Math.sin(((ph - 0.06) / 0.06) * Math.PI) * 0.35 : 0;
    // A lost signal is a flat line.
    const v = fault ? 0 : spike + Math.sin(tt * 6 + s) * 0.03;
    const y = gy + gh / 2 - v * gh * 0.4;
    if (i === 0) ctx.moveTo(gx + i, y);
    else ctx.lineTo(gx + i, y);
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.font = `13px ${SCREEN_FONT}`;
  ctx.fillStyle = dim;
  ctx.fillText('ECG  LEAD II', gx + 8, gy + 18);
  if (fault && Math.floor(t * 2) % 2 === 0) {
    ctx.font = `bold 26px ${SCREEN_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = green;
    ctx.fillText('SIGNAL LOST', gx + gw / 2, gy + gh / 2 - 14);
    ctx.textAlign = 'left';
    ctx.font = `13px ${SCREEN_FONT}`;
    ctx.fillStyle = dim;
  }
  const bands = ['DELTA', 'THETA', 'ALPHA', 'BETA', 'GAMMA'];
  const by = gy + gh + 22;
  bands.forEach((b, i) => {
    const bx = gx + i * (gw / bands.length);
    const level = 0.35 + 0.3 * (wobble(t * 0.8, s + i * 11) + 1) * 0.5 + (i === 0 ? 0.25 : 0);
    const bh = 70 * Math.min(1, level);
    ctx.fillStyle = 'rgba(125,255,176,0.12)';
    ctx.fillRect(bx + 6, by, gw / bands.length - 12, 70);
    ctx.fillStyle = level > 0.85 ? amber : green;
    ctx.fillRect(bx + 6, by + 70 - bh, gw / bands.length - 12, bh);
    ctx.fillStyle = dim;
    ctx.fillText(b, bx + 6, by + 88);
  });

  // The log: a line every few seconds, scrolling up.
  const LOG = [
    'TREMOR SENSOR {a} . {f} G',
    'FEED HOPPER . CYCLE {n} . NOT TAKEN',
    'GLASS STRAIN {a} . {f} KPA',
    'SEDATIVE LINE {a} . FLOW NOMINAL',
    'AUDIO . LOW FREQ EVENT {n} HZ',
    'THERMAL . HOTSPOT DRIFT {f} M',
    'DOOR SEAL {a} . PRESSURE {n} KPA',
    'NEURAL . BURST {n} MS',
  ];
  const step = 3.2;
  const now = Math.floor(t / step);
  ctx.font = `14px ${SCREEN_FONT}`;
  for (let i = 0; i < 6; i++) {
    const k = now - 5 + i;
    const r = hash(k * 13 + s);
    const line = LOG[Math.floor(r * LOG.length)]!
      .replace('{a}', String(1 + Math.floor(hash(k + s * 3) * 6)))
      .replace('{f}', (hash(k * 7 + s) * 0.9).toFixed(2))
      .replace('{n}', String(10 + Math.floor(hash(k * 5 + s) * 90)));
    const at = clock - (now - k) * Math.round(step);
    const stamp = `${String(Math.floor(at / 3600) % 24).padStart(2, '0')}:${String(Math.floor(at / 60) % 60).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;
    ctx.fillStyle = i === 5 ? green : `rgba(125,255,176,${0.25 + i * 0.08})`;
    ctx.fillText(`[${stamp}] ${line}`, 28, h - 150 + i * 22);
  }
}

const frameMat = (() => {
  let m: THREE.MeshStandardMaterial | null = null;
  return (): THREE.MeshStandardMaterial => {
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: 0x1c2126, roughness: 0.55, metalness: 0.4 });
      m.name = 'specimen-screen-frame';
    }
    return m;
  };
})();

function specimenScreen(p: PieceParams): PieceBuilder {
  const pb = new PieceBuilder();
  const sp = SPECIMENS[strParam(p, 'specimen', 'juggernaut')] ?? SPECIMENS['juggernaut']!;
  const page = strParam(p, 'page', 'blueprint');
  const w = numParam(p, 'width', 1.5);
  const h = w * 0.5625;
  const y = numParam(p, 'y', 1.65);
  const id = strParam(p, 'id', '');
  const screen = new CanvasScreen(
    1024,
    576,
    (ctx, t, cw, ch) => {
      if (page !== 'telemetry') drawSpecimenBlueprint(ctx, t, cw, ch, sp);
      else drawSpecimenTelemetry(ctx, t, cw, ch, sp, id !== '' && specimenScreenState(id) === 'fault');
    },
    1.05,
    6,
  );
  pb.add(rounded(w + 0.1, h + 0.1, 0.06, 0.015), frameMat(), at(0, y, -0.03));
  pb.add(slab(0.24, 0.16, 0.04), frameMat(), at(0, y, -0.005));
  const display = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screen.material);
  display.position.set(0, y, -0.062);
  display.rotation.y = Math.PI;
  display.name = `specimen-screen:${page}`;
  pb.dynamic(display);
  pb.tick((t) => screen.update(t));
  return pb;
}

export const SPECIMEN_SCREEN_PIECES: PieceDef[] = [
  {
    id: 'specimen_screen',
    family: 'prop',
    footprint: [0, 0],
    generate(params) {
      return specimenScreen(params).build();
    },
  },
];
