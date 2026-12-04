import * as THREE from 'three';
import { Rng } from '../core/rng.ts';

/**
 * The Sub Descent sets' procedural textures (openspec ep02-sub-descent-cinematic D6): painted hull steel with grime and
 * condensation, the deck's tread plate, the instrument panels' screens, and the decals (TAG marks, stencils, the case's
 * seal). Each is drawn once on a canvas at most 1024 px (512 for small pieces), and freed with the set that made it.
 * Headless (the tests) there is no canvas: each texture is a 1 x 1 stand-in that still records the size it would be
 * drawn at (`userData.size`), so the budget test counts what the browser would upload.
 */

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number, rng: Rng) => void;

/** The largest texture the sets may make (D6), and the size for small pieces. */
export const TEXTURE_MAX = 1024;
export const TEXTURE_SMALL = 512;

/** A texture drawn by `draw` on a `w` x `h` canvas, or a blank stand-in where there is no document. */
export function canvasTexture(w: number, h: number, draw: Draw, seed: string, colour = true): THREE.Texture {
  if (w > TEXTURE_MAX || h > TEXTURE_MAX) throw new Error(`sub descent: texture ${w} x ${h} is over ${TEXTURE_MAX} px`);
  let texture: THREE.Texture;
  if (typeof document === 'undefined') {
    texture = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    texture.needsUpdate = true;
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d')!, w, h, new Rng(seed));
    texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 4;
  }
  texture.userData['size'] = [w, h];
  texture.name = seed;
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Repeat a texture `x` by `y` times. */
export function tiled<T extends THREE.Texture>(texture: T, x: number, y: number): T {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(x, y);
  return texture;
}

/** Soft blotches of `colour` at `alpha`, `count` of them up to `size` px across. */
function blotches(g: CanvasRenderingContext2D, w: number, h: number, rng: Rng, count: number, size: number, colour: string, alpha: number): void {
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const r = rng.range(size * 0.2, size);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, colour);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = alpha * rng.range(0.4, 1);
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalAlpha = 1;
}

/** Streaks running down from the top: rust weeping from rivets, grime from condensation. */
function streaks(g: CanvasRenderingContext2D, w: number, h: number, rng: Rng, count: number, colour: string, alpha: number): void {
  g.strokeStyle = colour;
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h * 0.8);
    g.globalAlpha = alpha * rng.range(0.3, 1);
    g.lineWidth = rng.range(1, 4);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rng.range(-3, 3), y + rng.range(h * 0.05, h * 0.3));
    g.stroke();
  }
  g.globalAlpha = 1;
}

/**
 * The cabin's painted steel, one tile 1.2 m square: off-white paint, worn at plate seams, grime and rust streaks, and a
 * row of rivets along two seams. `roughness` draws its roughness map instead (beads of condensation are glossy).
 */
/**
 * The hull: dark steel, grimy, with condensation (revised after the user's note, 2026-12-03: the pale cream paint read
 * as frosted glass round him in the dark; "just make a dark steel texture").
 */
export const hullPaint = (roughness: boolean): Draw => (g, w, h, rng) => {
  g.fillStyle = roughness ? '#8a8a8a' : '#3b3f43';
  g.fillRect(0, 0, w, h);
  if (roughness) {
    // Condensation: glossy beads and runs over a satin paint.
    blotches(g, w, h, rng, 40, 120, '#5a5a5a', 0.5);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(20,20,20,${rng.range(0.4, 0.9)})`;
      g.beginPath();
      g.arc(rng.range(0, w), rng.range(0, h), rng.range(1, 3.5), 0, Math.PI * 2);
      g.fill();
    }
    streaks(g, w, h, rng, 60, '#303030', 0.6);
    return;
  }
  blotches(g, w, h, rng, 50, 160, '#2a2d30', 0.35);
  blotches(g, w, h, rng, 18, 90, '#4a3628', 0.22);
  streaks(g, w, h, rng, 50, '#4e3726', 0.22);
  streaks(g, w, h, rng, 80, '#25282b', 0.3);
  // Plate seams and rivets.
  g.strokeStyle = '#1a1c1e';
  g.lineWidth = 3;
  for (const y of [h * 0.02, h * 0.52]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
    for (let x = 12; x < w; x += 32) {
      g.fillStyle = '#2b2e31';
      g.beginPath();
      g.arc(x, y + 10, 4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#7d8388';
      g.beginPath();
      g.arc(x - 1, y + 9, 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Scuffs worn bright to the bare metal.
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(120,126,130,${rng.range(0.2, 0.45)})`;
    g.lineWidth = rng.range(1, 3);
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rng.range(-40, 40), y + rng.range(-8, 8));
    g.stroke();
  }
};

/** The hull's normal map: plate seams and rivet heads, flat elsewhere (OpenGL convention). */
export const hullNormal: Draw = (g, w, h) => {
  g.fillStyle = 'rgb(128,128,255)';
  g.fillRect(0, 0, w, h);
  for (const y of [h * 0.02, h * 0.52]) {
    g.fillStyle = 'rgb(128,96,230)';
    g.fillRect(0, y - 2, w, 2);
    g.fillStyle = 'rgb(128,160,230)';
    g.fillRect(0, y, w, 2);
    for (let x = 12; x < w; x += 32) {
      const grad = g.createRadialGradient(x, y + 10, 0, x, y + 10, 5);
      grad.addColorStop(0, 'rgb(128,128,255)');
      grad.addColorStop(0.6, 'rgb(150,110,235)');
      grad.addColorStop(1, 'rgb(128,128,255)');
      g.fillStyle = grad;
      g.fillRect(x - 5, y + 5, 10, 10);
    }
  }
};

/** Diamond tread plate for the deck: worn bright on the walked line, dark and greasy at the edges. */
export const treadPlate: Draw = (g, w, h, rng) => {
  g.fillStyle = '#3a3d40';
  g.fillRect(0, 0, w, h);
  const step = 24;
  for (let y = 0; y < h; y += step) {
    for (let x = (y / step) % 2 ? step / 2 : 0; x < w; x += step) {
      g.save();
      g.translate(x, y);
      g.rotate(((y / step) % 2 ? 1 : -1) * 0.7);
      g.fillStyle = '#5a5e62';
      g.fillRect(-7, -2, 14, 4);
      g.fillStyle = '#25282a';
      g.fillRect(-7, 2, 14, 1.5);
      g.restore();
    }
  }
  blotches(g, w, h, rng, 30, 120, '#15171a', 0.5);
  blotches(g, w, h, rng, 10, 160, '#7a7e80', 0.15);
};

/** Grey padded vinyl: quilted squares, creased and darker where people sit. */
export const padding: Draw = (g, w, h, rng) => {
  g.fillStyle = '#4a4e52';
  g.fillRect(0, 0, w, h);
  const cell = w / 6;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const grad = g.createRadialGradient(x + cell / 2, y + cell / 2, cell * 0.1, x + cell / 2, y + cell / 2, cell * 0.75);
      grad.addColorStop(0, '#5a5f63');
      grad.addColorStop(1, '#33373a');
      g.fillStyle = grad;
      g.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }
  blotches(g, w, h, rng, 12, 80, '#202326', 0.35);
};

const font = (px: number, weight = 600): string => `${weight} ${px}px "Consolas", "DejaVu Sans Mono", monospace`;

/**
 * The instrument panel's face (emissive): amber depth and heading readouts, a sonar sweep, rows of indicator lamps in red,
 * amber and green, and dark bezels. `lit` draws only what glows, for the emissive map; otherwise the panel's own colours.
 */
export const instrumentPanel = (lit: boolean): Draw => (g, w, h, rng) => {
  g.fillStyle = lit ? '#000' : '#2a2d30';
  g.fillRect(0, 0, w, h);
  const amber = '#ffae3c';
  const screen = (x: number, y: number, sw: number, sh: number, body: () => void): void => {
    g.fillStyle = lit ? '#1a0c00' : '#0c0d0e';
    g.fillRect(x, y, sw, sh);
    if (!lit) {
      g.strokeStyle = '#55595d';
      g.lineWidth = 4;
      g.strokeRect(x - 3, y - 3, sw + 6, sh + 6);
    }
    g.save();
    g.beginPath();
    g.rect(x, y, sw, sh);
    g.clip();
    body();
    g.restore();
  };
  // Depth readout.
  screen(w * 0.04, h * 0.08, w * 0.3, h * 0.36, () => {
    g.fillStyle = amber;
    g.textBaseline = 'top';
    g.font = font(h * 0.05);
    g.fillText('DEPTH M', w * 0.06, h * 0.1);
    g.font = font(h * 0.14, 700);
    g.fillText('3712', w * 0.06, h * 0.17);
    g.font = font(h * 0.045);
    g.fillText('RATE -0.8', w * 0.06, h * 0.34);
  });
  // Sonar sweep.
  screen(w * 0.38, h * 0.08, w * 0.26, h * 0.36, () => {
    const cx = w * 0.51;
    const cy = h * 0.26;
    g.strokeStyle = '#3cd88a';
    g.globalAlpha = 0.7;
    for (const r of [0.05, 0.1, 0.15]) {
      g.beginPath();
      g.arc(cx, cy, w * r, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    const sweep = g.createLinearGradient(cx, cy, cx + w * 0.15, cy - h * 0.1);
    sweep.addColorStop(0, 'rgba(60,216,138,0.8)');
    sweep.addColorStop(1, 'rgba(60,216,138,0)');
    g.fillStyle = sweep;
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, w * 0.15, -0.9, -0.3);
    g.fill();
    for (let i = 0; i < 8; i++) {
      g.fillStyle = '#7dffbe';
      g.fillRect(cx + rng.range(-w * 0.12, w * 0.12), cy + rng.range(-h * 0.14, h * 0.14), 3, 3);
    }
  });
  // Heading and trim.
  screen(w * 0.68, h * 0.08, w * 0.28, h * 0.36, () => {
    g.fillStyle = amber;
    g.textBaseline = 'top';
    g.font = font(h * 0.05);
    g.fillText('HDG 214', w * 0.7, h * 0.1);
    g.fillText('TRIM +2', w * 0.7, h * 0.18);
    g.fillText('O2 20.6', w * 0.7, h * 0.26);
    g.fillStyle = '#ff4a3a';
    g.fillText('CO2 0.4', w * 0.7, h * 0.34);
  });
  // Rows of lamps and switches.
  const colours = ['#ff3b2f', '#ffae3c', '#3cd88a', '#ffae3c', '#ff3b2f'];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 14; i++) {
      const x = w * 0.06 + i * w * 0.064;
      const y = h * (0.56 + row * 0.13);
      const on = rng.next() > 0.35;
      g.fillStyle = on ? colours[(i + row) % colours.length]! : lit ? '#000' : '#1b1d1f';
      g.beginPath();
      g.arc(x, y, h * 0.022, 0, Math.PI * 2);
      g.fill();
      if (!lit) {
        g.fillStyle = '#9a9ea2';
        g.fillRect(x - 3, y + h * 0.04, 6, h * 0.04);
      }
    }
  }
};

/** A small screen of amber text, for the side panels. */
export const sidePanel = (lit: boolean): Draw => (g, w, h, rng) => {
  g.fillStyle = lit ? '#000' : '#26292c';
  g.fillRect(0, 0, w, h);
  g.fillStyle = lit ? '#140900' : '#0b0c0d';
  g.fillRect(w * 0.08, h * 0.1, w * 0.84, h * 0.5);
  g.fillStyle = '#ffae3c';
  g.font = font(h * 0.08);
  g.textBaseline = 'top';
  ['BATT 81%', 'AUX OK', 'SCRUB 2'].forEach((line, i) => g.fillText(line, w * 0.12, h * (0.14 + i * 0.13)));
  for (let i = 0; i < 6; i++) {
    g.fillStyle = rng.next() > 0.5 ? '#ff3b2f' : lit ? '#000' : '#1b1d1f';
    g.beginPath();
    g.arc(w * (0.15 + i * 0.14), h * 0.78, h * 0.04, 0, Math.PI * 2);
    g.fill();
  }
};

/** The TAG mark: a red ring and the letters, worn. `stencil` adds a line of stencilled text under it. */
export const tagDecal = (stencil: string | null): Draw => (g, w, h, rng) => {
  g.clearRect(0, 0, w, h);
  const cx = stencil ? w * 0.22 : w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * (stencil ? 0.34 : 0.4);
  g.strokeStyle = '#b02a22';
  g.lineWidth = r * 0.16;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#b02a22';
  g.font = `800 ${r * 0.78}px "Arial Black", Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('TAG', cx, cy + r * 0.04);
  if (stencil) {
    g.textAlign = 'left';
    g.fillStyle = '#2b2b2b';
    g.font = `700 ${h * 0.2}px "Arial Narrow", Arial, sans-serif`;
    stencil.split('\n').forEach((line, i) => g.fillText(line, w * 0.44, h * (0.36 + i * 0.28)));
  }
  // Wear: knock holes out of the paint.
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = rng.range(0.3, 1);
    g.beginPath();
    g.arc(rng.range(0, w), rng.range(0, h), rng.range(0.5, 3), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
};

/** The case's shell: black textured plastic, faint scuffs. */
export const caseShell: Draw = (g, w, h, rng) => {
  g.fillStyle = '#141516';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) {
    const v = rng.range(10, 34);
    g.fillStyle = `rgb(${v},${v},${v + 2})`;
    g.fillRect(rng.range(0, w), rng.range(0, h), 2, 2);
  }
  g.strokeStyle = 'rgba(120,120,120,0.18)';
  for (let i = 0; i < 20; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rng.range(-30, 30), y + rng.range(-6, 6));
    g.stroke();
  }
};

/**
 * The tamper seal across the case's lid: a red strip with TAG's mark, a barcode and a serial, printed void pattern
 * showing nowhere (it is intact).
 */
export const tamperSeal: Draw = (g, w, h) => {
  g.fillStyle = '#c4261d';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#f2e9e4';
  g.font = `800 ${h * 0.42}px Arial, sans-serif`;
  g.textBaseline = 'middle';
  g.fillText('TAG', w * 0.04, h * 0.52);
  // The small print starts clear of the mark, however wide the font draws it.
  const after = w * 0.04 + g.measureText('TAG').width + w * 0.03;
  g.font = `700 ${h * 0.2}px Arial, sans-serif`;
  g.fillText('SECURITY SEAL', after, h * 0.34);
  g.fillText('Nº 0047-1193', after, h * 0.7);
  // A barcode.
  let x = w * 0.66;
  let k = 7;
  while (x < w * 0.96) {
    k = (k * 37 + 11) % 97;
    const bar = 1 + (k % 4);
    g.fillRect(x, h * 0.18, bar, h * 0.64);
    x += bar + 1 + (k % 3);
  }
};
