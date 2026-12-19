import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import { fittings } from './fittings.ts';
import type { KesslerSurfaces } from './fittings.ts';
import {
  FILAMENT, IVORY, PEARL, PLUM, VEIN, VIOLET,
  atlasPlane, blend, colored, consolidate, hoodPlate, hue, mound, noise, painted, plume, rock, smooth,
  smoothstep, surface, tube, v,
} from './biologyForms.ts';
import type { Shade, V3 } from './biologyForms.ts';

/**
 * Kessler's biology set pieces. Exhibits stand at floor centre facing +Z. The colony has
 * its origin at the bottom centre of the window, with the miniature trench behind it.
 * No lights or animation here.
 */

const caches = new WeakMap<KesslerSurfaces, Map<string, THREE.Material>>();

function shared<T extends THREE.Material>(s: KesslerSurfaces, key: string, make: () => T): T {
  let cache = caches.get(s);
  if (!cache) {
    cache = new Map();
    caches.set(s, cache);
  }
  let found = cache.get(key) as T | undefined;
  if (!found) {
    found = make();
    cache.set(key, found);
  }
  return found;
}

const plain = (s: KesslerSurfaces, key: string, color: number, roughness: number, metalness = 0) =>
  shared(s, key, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));

const brass = (s: KesslerSurfaces) => plain(s, 'brass', 0xb29359, 0.38, 0.8);

/** Lit growth for the exhibits. A little self-light stands in for translucency. */
const flesh = (s: KesslerSurfaces) =>
  shared(s, 'flesh', () => new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.3, metalness: 0.05, side: THREE.DoubleSide,
    emissive: 0x39313f, emissiveIntensity: 0.45,
  }));

/** Printed matter, with enough self-light to stay legible in a dim room. */
function print(s: KesslerSurfaces, key: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  return shared(s, key, () => {
    const map = painted(width, height, draw);
    return new THREE.MeshStandardMaterial({
      map, roughness: 0.72, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16,
    });
  });
}

function engraved(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, ink = '#1d1a14', ground = '#b6a476') {
  ctx.fillStyle = ground;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
  ctx.fillStyle = ink;
  ctx.font = `bold ${Math.round(h * 0.48)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 2, w - 36);
}

/** A hex bolt facing +Z. */
function bolt(put: ReturnType<typeof fittings>['put'], mat: THREE.Material, x: number, y: number, z: number, r = 0.014) {
  put(new THREE.CylinderGeometry(r, r, r, 6), mat, x, y, z).rotation.x = Math.PI / 2;
}

// ---------------------------------------------------------------------------
// The crew of thirty-eight

type Person = {
  name: string;
  look: 'f' | 'm';
  skin?: string;
  hair?: string;
  style?: number;
  beard?: number;
  glasses?: boolean;
  cloth?: string;
};

const HELEN: Person = { name: 'Helen Ward', look: 'f', skin: '#c99a7c', hair: '#5a3a27', style: 2, glasses: true, cloth: '#d5d0bd' };
const FRANK: Person = { name: 'Frank Delaney', look: 'm', skin: '#b9836a', hair: '#8b857b', style: 3, beard: 1, cloth: '#3f5a68' };
const EVAN: Person = { name: 'Evan Mercer', look: 'm', skin: '#cfa183', hair: '#8a582e', style: 1, beard: 0, cloth: '#b58b34' };

const OTHERS = (
  'f:Ruth Adeyemi,m:Colm Brady,f:Sana Qureshi,m:Piet Vandermeer,f:Noor Haddad,m:Marek Zielinski,f:June Okonjo,' +
  'm:Tobias Lindqvist,f:Ana Ferreira,m:Dougal Reid,f:Mei Tanaka,m:Samuel Ortiz,f:Ingrid Solheim,m:Rafael Lima,' +
  'f:Beth Calloway,m:Yusuf Demir,f:Carla Nunez,m:Owen Pritchard,f:Leila Farahani,m:Victor Sato,f:Greta Baum,' +
  'm:Kwame Mensah,f:Nina Petrov,m:Alun Morgan,f:Dina Rossi,m:Joel Baptiste,f:Sunita Rao,m:Erik Haugen,' +
  'f:Paula Kirby,m:Hamid Nasser,f:Lucy Chen,m:Andre Dubois,f:Maeve Quinlan,m:Ivan Horvat,f:Rosa Delgado'
).split(',').map((entry): Person => ({ look: entry.startsWith('f') ? 'f' : 'm', name: entry.slice(2) }));

/** Thirty-eight people, with the three the story follows placed at eye height. */
function crewList() {
  const all = [...OTHERS];
  all.splice(22, 0, HELEN);
  all.splice(24, 0, FRANK);
  all.splice(27, 0, EVAN);
  return all;
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, turn = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  ctx.fill();
}

/** A small painted likeness, drawn on a 150 by 180 field and scaled into the box. */
function portrait(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, person: Person) {
  const rng = new Rng(person.name);
  const pick = (list: string[]) => list[Math.floor(rng.next() * list.length)]!;
  const skin = person.skin ?? pick(['#d5ab8c', '#c4906f', '#a8735a', '#8a5a42', '#66412f', '#d9b79a']);
  const hair = person.hair ?? pick(['#1d1613', '#33231a', '#5b3c24', '#8a6436', '#6e6a64', '#2a2422']);
  const cloth = person.cloth ?? pick(['#3d5560', '#6b5a40', '#48604c', '#7a4a3a', '#c9c3ae', '#31404f', '#9a7a35']);
  const style = person.style ?? (person.look === 'f' ? pick(['1', '2', '4', '4']) : pick(['0', '1', '1', '3', '5'])).charCodeAt(0) - 48;
  const beard = person.beard ?? (person.look === 'm' ? Math.floor(rng.next() * 4) : 0);
  const glasses = person.glasses ?? rng.next() < 0.2;
  const wide = 29 + rng.next() * 7 + (person === FRANK ? 5 : 0) - (person.look === 'f' ? 2 : 0);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x + w / 2, y);
  ctx.scale(w / 150, h / 180);

  const sky = ctx.createLinearGradient(-75, 0, 60, 180);
  sky.addColorStop(0, pick(['#7b8478', '#8b8270', '#68777b']));
  sky.addColorStop(1, '#343a38');
  ctx.fillStyle = sky;
  ctx.fillRect(-75, 0, 150, 180);

  // long hair and bun sit behind the head
  if (style === 2) oval(ctx, 17, 46, 19, 19, hair);
  if (style === 4) oval(ctx, 0, 90, wide + 13, 57, hair);

  // shoulders, collar, zip and reflective tape
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(-70, 180);
  ctx.quadraticCurveTo(-58, 125, -18, 122);
  ctx.lineTo(18, 122);
  ctx.quadraticCurveTo(58, 125, 70, 180);
  ctx.fill();
  ctx.fillStyle = '#00000038';
  ctx.fillRect(6, 130, 62, 50);
  ctx.fillStyle = skin;
  ctx.fillRect(-14, 100, 28, 30);
  oval(ctx, 0, 123, 14, 9, skin);
  ctx.fillStyle = '#00000040';
  ctx.fillRect(-14, 108, 28, 13);
  ctx.strokeStyle = person === HELEN ? '#f2eddd' : '#d8d2b866';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-24, 120);
  ctx.lineTo(0, 146);
  ctx.lineTo(24, 120);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#17191866';
  ctx.beginPath();
  ctx.moveTo(0, 147);
  ctx.lineTo(0, 180);
  ctx.stroke();
  if (person.look === 'm' || rng.next() < 0.5) {
    ctx.fillStyle = '#d9d6c266';
    ctx.fillRect(-52, 160, 40, 7);
    ctx.fillRect(12, 160, 40, 7);
  }

  // head
  oval(ctx, -wide, 78, 6, 11, skin);
  oval(ctx, wide, 78, 6, 11, skin);
  oval(ctx, 0, 76, wide, 43, skin);
  oval(ctx, 0, 92, wide * 0.83, 30, skin);
  oval(ctx, wide * 0.42, 82, wide * 0.5, 34, '#3b1c1526');
  oval(ctx, -wide * 0.35, 66, wide * 0.45, 20, '#ffe8c824');
  for (let i = 0; i < 110; i++) {
    const a = rng.next() * Math.PI * 2;
    const r = Math.sqrt(rng.next());
    oval(ctx, Math.cos(a) * r * wide * 0.9, 80 + Math.sin(a) * r * 38, 3.5, 1.4,
      rng.next() < 0.5 ? '#7a31201c' : '#ffe6c11c', rng.next() * 3);
  }

  // features
  for (const sign of [-1, 1]) {
    const ex = sign * wide * 0.42;
    oval(ctx, ex, 74, 8, 5, '#5a332633');
    oval(ctx, ex, 75, 5.6, 3.1, '#e4ddcf');
    oval(ctx, ex + 0.5, 75, 2.7, 2.9, rng.next() < 0.5 ? '#2f2419' : '#35434a');
    oval(ctx, ex - 0.4, 74, 0.9, 0.9, '#fff9ea');
    ctx.strokeStyle = '#2b1a13aa';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex - 7, 74);
    ctx.quadraticCurveTo(ex, 69.5, ex + 7, 74);
    ctx.stroke();
    ctx.strokeStyle = hair;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ex - 8, 66 + rng.next() * 2);
    ctx.quadraticCurveTo(ex, 62, ex + 8, 66 + rng.next() * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#60342466';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, 74);
  ctx.lineTo(5, 92);
  ctx.quadraticCurveTo(1, 97, -5, 93);
  ctx.stroke();
  if (beard > 1) oval(ctx, 0, 108, wide * 0.68, beard === 2 ? 14 : 19, hair);
  if (beard > 0) oval(ctx, 0, 100, 15, 4.5, hair);
  const grin = person === EVAN ? 9 : 2 + rng.next() * 4;
  ctx.strokeStyle = '#6b2e2a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-12, 105);
  ctx.quadraticCurveTo(0, 105 + grin, 12, 104);
  ctx.stroke();
  if (person === EVAN) {
    ctx.strokeStyle = '#eee5d2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 107.5);
    ctx.quadraticCurveTo(0, 110.5, 8, 107);
    ctx.stroke();
  }

  // hair over the brow
  ctx.fillStyle = hair;
  if (style !== 3) {
    ctx.beginPath();
    ctx.moveTo(-wide - 3, 76);
    ctx.bezierCurveTo(-wide - 8, 22, wide + 8, 20, wide + 3, 76);
    ctx.bezierCurveTo(wide - 6, 42, 4, 62, -wide + 7, 52);
    ctx.closePath();
    ctx.fill();
  } else {
    oval(ctx, -wide + 3, 60, 6, 17, hair);
    oval(ctx, wide - 3, 60, 6, 17, hair);
    oval(ctx, -7, 47, 13, 6, '#ffe3c035');
  }
  if (style === 1) {
    for (let i = 0; i < 9; i++) oval(ctx, -wide + 6 + i * wide * 0.21, 40 + rng.next() * 9, 9, 5, hair, rng.next() * 2 - 1);
  }
  if (style === 4) {
    oval(ctx, -wide - 3, 92, 8, 34, hair, 0.12);
    oval(ctx, wide + 3, 92, 8, 34, hair, -0.12);
  }
  if (style === 5) {
    oval(ctx, 0, 42, wide + 4, 17, '#c29335');
    ctx.fillStyle = '#c29335';
    ctx.fillRect(-wide - 8, 46, (wide + 8) * 2, 7);
  }
  for (let i = 0; i < 34 && style !== 3; i++) {
    const hx = (rng.next() * 2 - 1) * wide * 0.85;
    ctx.strokeStyle = '#ffe1b02a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx, 38 + rng.next() * 12);
    ctx.quadraticCurveTo(hx + 6, 45, hx + 9, 52 + rng.next() * 4);
    ctx.stroke();
  }
  if (glasses) {
    ctx.strokeStyle = '#1c1d1c';
    ctx.lineWidth = 2;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sign * wide * 0.42, 75, 10.5, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-wide * 0.42 + 10, 73);
    ctx.lineTo(wide * 0.42 - 10, 73);
    ctx.stroke();
  }
  ctx.restore();
}

/** Grain, fading and handling marks over a print. */
function ageFilm(ctx: CanvasRenderingContext2D, width: number, height: number, seed: number) {
  const rng = new Rng(seed);
  ctx.fillStyle = '#9a70382e';
  ctx.fillRect(0, 0, width, height);
  const vignette = ctx.createRadialGradient(width / 2, height / 2, height * 0.3, width / 2, height / 2, width * 0.62);
  vignette.addColorStop(0, 'rgba(30,18,8,0)');
  vignette.addColorStop(1, 'rgba(30,18,8,.4)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = rng.next() < 0.5 ? '#160d054a' : '#fff0d03c';
    ctx.fillRect(rng.next() * width, rng.next() * height, 1 + rng.next() * 1.6, 1 + rng.next() * 1.6);
  }
  for (let i = 0; i < 26; i++) {
    const x = rng.next() * width;
    const y = rng.next() * height;
    ctx.strokeStyle = rng.next() < 0.5 ? '#f4e7c944' : '#22140844';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + rng.next() * 14, y + 50, x + rng.next() * 30 - 15, y + 40 + rng.next() * 180);
    ctx.stroke();
  }
  ctx.strokeStyle = '#6b451f55';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(width * 0.93, height * 0.08, height * 0.12, 0, Math.PI * 2);
  ctx.stroke();
}

const PHOTO = { w: 2048, h: 1024, width: 3.36, height: 1.68, y: 1.84 };

/** Centre and name baseline of one person in the print. */
function seat(i: number) {
  const row = i < 10 ? 0 : i < 20 ? 1 : i < 29 ? 2 : 3;
  const first = [0, 10, 20, 29][row]!;
  const inset = row < 2 ? 0 : 102.4;
  return { x: inset + (i - first + 0.5) * 204.8, y: 80 + row * 233 };
}

function crewExhibit(s: KesslerSurfaces) {
  const g = new THREE.Group();
  const { box, pipe, put } = fittings(g);
  const crew = crewList();

  const photo = print(s, 'crew-photo', PHOTO.w, PHOTO.h, (ctx) => {
    ctx.fillStyle = '#d3c6a2';
    ctx.fillRect(0, 0, PHOTO.w, PHOTO.h);
    ctx.fillStyle = '#2b281f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillText('KESSLER DEEP  ·  SURVEY AND EXCAVATION CREW  ·  38', PHOTO.w / 2, 40);
    crew.forEach((person, i) => {
      const { x, y } = seat(i);
      ctx.fillStyle = '#efe5c8';
      ctx.fillRect(x - 80, y, 160, 190);
      portrait(ctx, x - 75, y + 5, 150, 180, person);
    });
    ageFilm(ctx, PHOTO.w, PHOTO.h, 38);
    // names and the grease pencil go on after the fading, so they stay readable
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    crew.forEach((person, i) => {
      const { x, y } = seat(i);
      const marked = person === HELEN || person === FRANK || person === EVAN;
      if (marked) {
        ctx.fillStyle = '#e3a72f';
        ctx.fillRect(x - 98, y + 194, 196, 34);
        ctx.strokeStyle = '#f0b237';
        ctx.lineWidth = 6;
        for (const [dx, turn] of [[0, -0.03], [3, 0.04]] as const) {
          ctx.beginPath();
          ctx.ellipse(x + dx, y + 92, 92, 104, turn, 0.2, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#201c13';
      ctx.font = `bold ${marked ? 23 : 20}px Arial, sans-serif`;
      ctx.fillText(person.name.toUpperCase(), x, y + 211, 190);
    });
  });

  // backing, print and layered frame
  box(s.dark, 0, PHOTO.y, -0.162, 3.54, 1.82, 0.026);
  put(new THREE.PlaneGeometry(PHOTO.width, PHOTO.height), photo, 0, PHOTO.y, -0.146);
  for (const y of [0.945, 2.735]) {
    box(s.dark, 0, y, -0.128, 3.6, 0.11, 0.064);
    box(s.steel, 0, y + (y < PHOTO.y ? 0.047 : -0.047), -0.092, 3.4, 0.016, 0.012);
    for (let i = 0; i < 13; i++) bolt(put, s.steel, -1.74 + i * 0.29, y + (y < PHOTO.y ? -0.035 : 0.035), -0.09, 0.012);
  }
  for (const side of [-1, 1]) {
    box(s.dark, side * 1.742, PHOTO.y, -0.128, 0.116, 1.68, 0.064);
    box(s.steel, side * 1.69, PHOTO.y, -0.092, 0.016, 1.68, 0.012);
    for (let i = 0; i < 6; i++) bolt(put, s.steel, side * 1.755, 1.13 + i * 0.28, -0.09, 0.012);
    for (const y of [1.32, 2.36]) {
      box(s.trim, side * 1.705, y, -0.082, 0.085, 0.13, 0.016);
      bolt(put, s.steel, side * 1.73, y, -0.068);
    }
    for (const y of [0.945, 2.735]) {
      box(s.trim, side * 1.73, y, -0.087, 0.14, 0.14, 0.016);
      for (const dx of [-0.04, 0.04]) for (const dy of [-0.04, 0.04]) bolt(put, s.dark, side * 1.73 + dx, y + dy, -0.075, 0.01);
    }
  }

  const plates = print(s, 'crew-plates', 1024, 640, (ctx) => {
    [
      'THE LAST SURVEY SEASON',
      'DR. HELEN WARD · MARINE BIOLOGY',
      'FRANK DELANEY · MAINTENANCE',
      'EVAN MERCER · SURVEY TECH',
      'BOREHOLE 4 · WARM',
    ].forEach((text, row) => engraved(ctx, text, 0, row * 128, 1024, 128));
  });
  put(atlasPlane(0.82, 0.09, 0, 0, 1, 5), plates, 0, 2.735, -0.084);
  for (const [person, row] of [[HELEN, 1], [FRANK, 2], [EVAN, 3]] as const) {
    const { x, y } = seat(crew.indexOf(person));
    const px = (x / PHOTO.w - 0.5) * PHOTO.width;
    put(atlasPlane(0.6, 0.075, 0, row, 1, 5), plates, px, 0.945, -0.084);
    for (const dx of [-0.318, 0.318]) bolt(put, brass(s), px + dx, 0.945, -0.084, 0.01);
    const py = PHOTO.y + (0.5 - (y - 4) / PHOTO.h) * PHOTO.height;
    pipe(brass(s), px, py, -0.134, 0.018, 0.024, 'z');
    pipe(s.ochre, px, py, -0.118, 0.01, 0.012, 'z');
  }

  // survey desk
  box(s.paint, 0, 0.755, 0, 3.56, 0.05, 0.34);
  box(s.steel, 0, 0.755, 0.168, 3.6, 0.038, 0.014);
  box(s.dark, 0, 0.45, -0.15, 2.14, 0.42, 0.018);
  pipe(s.steel, 0, 0.16, -0.08, 0.022, 2.12, 'x');
  for (let i = 0; i < 25; i++) bolt(put, s.trim, -1.74 + i * 0.145, 0.755, 0.172, 0.007);
  for (const side of [-1, 1]) {
    const x = side * 1.4;
    box(s.paint, x, 0.39, -0.015, 0.68, 0.68, 0.3);
    for (const dx of [-0.29, 0.29]) pipe(s.dark, x + dx, 0.027, 0.07, 0.035, 0.054, 'y', 8);
    for (let n = 0; n < 3; n++) {
      const y = 0.18 + n * 0.215;
      box(s.dark, x, y, 0.138, 0.62, 0.196, 0.008);
      box(s.paint, x, y, 0.147, 0.59, 0.17, 0.014);
      pipe(s.steel, x, y - 0.015, 0.17, 0.009, 0.2, 'x', 8);
      for (const dx of [-0.095, 0.095]) pipe(s.steel, x + dx, y - 0.015, 0.162, 0.008, 0.022, 'z', 6);
      box(brass(s), x, y + 0.045, 0.157, 0.14, 0.038, 0.006);
      box(s.bone, x, y + 0.045, 0.161, 0.115, 0.024, 0.003);
      for (const dx of [-0.27, 0.27]) bolt(put, s.steel, x + dx, y, 0.157, 0.008);
    }
  }
  // the core tray: three grey cores and the warm one
  box(s.dark, -0.9, 0.792, 0.02, 0.62, 0.025, 0.24);
  for (let n = 0; n < 4; n++) {
    const z = -0.063 + n * 0.055;
    if (n === 2) {
      const core = tube(smooth([v(-1.15, 0.825, z), v(-0.95, 0.828, z), v(-0.65, 0.825, z)], 14),
        (t) => 0.022 + 0.004 * Math.sin(t * 40), 10, (t) => blend(IVORY, VIOLET, Math.sin(t * 23) - 0.3));
      put(core, flesh(s), 0, 0, 0);
    } else {
      pipe(n === 1 ? s.trim : s.floor, -0.9, 0.822, z, 0.021, 0.5 - n * 0.04, 'x', 10);
    }
  }
  put(atlasPlane(0.2, 0.038, 0, 4, 1, 5), plates, -0.9, 0.792, 0.171);
  // logbook, clipboard, mug, field radio and lens
  box(s.gasket, -0.2, 0.794, 0.02, 0.3, 0.028, 0.22).rotation.y = 0.08;
  box(s.bone, -0.2, 0.81, 0.022, 0.27, 0.006, 0.19).rotation.y = 0.08;
  box(s.trim, 0.3, 0.785, 0.015, 0.24, 0.01, 0.3).rotation.y = -0.2;
  box(s.bone, 0.3, 0.793, 0.02, 0.2, 0.004, 0.25).rotation.y = -0.2;
  box(s.steel, 0.273, 0.802, -0.1, 0.09, 0.016, 0.03).rotation.y = -0.2;
  pipe(s.ochre, 0.4, 0.8, 0.02, 0.006, 0.19, 'z', 6).rotation.z = 0.5;
  pipe(s.bone, 0.68, 0.83, 0.02, 0.045, 0.1, 'y', 16);
  pipe(s.gasket, 0.68, 0.881, 0.02, 0.037, 0.003, 'y', 16);
  put(new THREE.TorusGeometry(0.03, 0.009, 6, 14), s.bone, 0.73, 0.83, 0.02);
  box(s.dark, 1.3, 0.84, -0.03, 0.34, 0.12, 0.17);
  for (let i = 0; i < 6; i++) box(s.gasket, 1.21 + i * 0.022, 0.842, 0.059, 0.009, 0.08, 0.008);
  for (const x of [1.37, 1.43]) pipe(s.steel, x, 0.842, 0.064, 0.022, 0.022, 'z', 10);
  put(new THREE.TorusGeometry(0.055, 0.008, 6, 20), brass(s), 1.0, 0.79, 0.04).rotation.x = Math.PI / 2;
  pipe(s.gasket, 1.08, 0.79, 0.085, 0.012, 0.1, 'x', 8).rotation.y = -0.55;
  put(tube(smooth([v(1.45, 0.86, -0.05), v(1.62, 0.79, 0.09), v(1.5, 0.787, 0.13), v(1.15, 0.787, 0.1)], 28), 0.006, 6), s.gasket, 0, 0, 0);

  consolidate(g);
  return g;
}

// ---------------------------------------------------------------------------
// The containment annex

type Put = ReturnType<typeof fittings>['put'];

/** A laced work boot, toe along +X, sole on y = 0. Colours show on vertex-coloured materials. */
function boot(put: Put, upper: THREE.Material, sole: THREE.Material, lace: THREE.Material, leather: THREE.Color) {
  const black = hue(0x17191a);
  const cord = hue(0x9c8f70);
  const part = (g: THREE.BufferGeometry, mat: THREE.Material, color: THREE.Color) => put(colored(g, color), mat, 0, 0, 0);
  part(tube(smooth([v(-0.13, 0.024, 0), v(0, 0.022, 0), v(0.11, 0.024, 0), v(0.165, 0.03, 0)], 12),
    (t) => 0.024 * (t > 0.85 ? 0.7 : 1), 12, undefined, 2.7), sole, black);
  for (let i = 0; i < 8; i++) part(new THREE.BoxGeometry(0.016, 0.014, 0.135).translate(-0.11 + i * 0.033, 0.007, 0), sole, black);
  part(tube(smooth([v(-0.11, 0.085, 0), v(-0.03, 0.088, 0), v(0.06, 0.07, 0), v(0.14, 0.062, 0)], 16),
    (t) => 0.052 - 0.02 * t * t, 14, undefined, 1.12), upper, leather);
  part(new THREE.SphereGeometry(1, 14, 10).scale(0.052, 0.033, 0.057).translate(0.125, 0.06, 0), upper, leather.clone().multiplyScalar(0.7));
  part(tube(smooth([v(-0.065, 0.07, 0), v(-0.075, 0.15, 0), v(-0.08, 0.235, 0)], 8), (t) => 0.056 - 0.004 * Math.sin(t * 3), 14), upper, leather);
  part(new THREE.TorusGeometry(0.055, 0.011, 6, 20).rotateX(Math.PI / 2).translate(-0.08, 0.235, 0), sole, black);
  part(new THREE.CircleGeometry(0.05, 18).rotateX(-Math.PI / 2).translate(-0.08, 0.238, 0), sole, black);
  for (let i = 0; i < 4; i++) {
    const x = -0.012 + i * 0.024;
    const y = 0.142 - i * 0.012;
    for (const z of [-0.027, 0.027]) part(new THREE.TorusGeometry(0.006, 0.0022, 4, 8).rotateX(Math.PI / 2).translate(x, y - 0.006, z), lace, cord);
    part(tube([v(x, y - 0.004, -0.027), v(x + 0.012, y, 0), v(x + 0.024, y - 0.016, 0.027)], 0.0032, 5), lace, cord);
    part(tube([v(x, y - 0.004, 0.027), v(x + 0.012, y, 0), v(x + 0.024, y - 0.016, -0.027)], 0.0032, 5), lace, cord);
  }
  part(tube(smooth([v(0.08, 0.115, 0.01), v(0.12, 0.07, 0.07), v(0.19, 0.008, 0.09)], 12), 0.0032, 5), lace, cord);
}

/** The pale hand, pivoted at the wrist, palm toward +Z. Finger groups pivot at the knuckles. */
function paleHand(s: KesslerSurfaces) {
  const skin = hue(0xd9d0c6);
  const bloodless = hue(0xb7a3b4);
  const hand = new THREE.Group();
  hand.name = 'hand';
  const { put } = fittings(hand);
  const mat = flesh(s);
  const pad = (x: number, y: number, z: number, rx: number, ry: number, rz: number, color: THREE.Color, turn = 0) => {
    const mesh = put(colored(new THREE.SphereGeometry(1, 16, 12), color), mat, x, y, z);
    mesh.scale.set(rx, ry, rz);
    mesh.rotation.z = turn;
  };
  // wrist and palm
  put(tube(smooth([v(0, -0.012, 0), v(0, 0.02, 0.001), v(0, 0.055, 0.003), v(0, 0.088, 0.002), v(0, 0.104, 0)], 20),
    (t) => 0.031 + 0.017 * Math.sin(t * Math.PI * 0.72), 20, (t) => blend(skin, bloodless, 0.5 - t * 2), 0.34), mat, 0, 0, 0);
  pad(-0.022, 0.037, 0.008, 0.019, 0.036, 0.011, skin, 0.38);
  pad(0.026, 0.04, 0.007, 0.015, 0.038, 0.01, skin, -0.08);
  for (const x of [-0.029, -0.009, 0.012, 0.031]) pad(x, 0.095, 0.008, 0.0105, 0.01, 0.008, skin);
  const crease = hue(0x9a7588);
  const lines: V3[][] = [
    [v(-0.04, 0.072, 0.016), v(-0.012, 0.064, 0.0195), v(0.006, 0.044, 0.0195), v(0.004, 0.018, 0.017)],
    [v(-0.04, 0.07, 0.016), v(-0.008, 0.075, 0.019), v(0.022, 0.082, 0.0185), v(0.041, 0.078, 0.014)],
    [v(-0.026, 0.066, 0.018), v(0.004, 0.062, 0.0195), v(0.038, 0.062, 0.0145)],
    [v(-0.024, 0.008, 0.0125), v(0, 0.004, 0.0138), v(0.024, 0.009, 0.0125)],
  ];
  for (const line of lines) put(tube(smooth(line, 18), (t) => 0.00085 * Math.sin(t * Math.PI) + 0.0002, 5, () => crease), mat, 0, 0, 0);
  for (const [x, lean] of [[-0.014, -1], [0.009, 1]] as const) {
    put(tube(smooth([v(x, -0.01, 0.01), v(x + lean * 0.004, 0.012, 0.0125), v(x - lean * 0.002, 0.03, 0.0158), v(x + lean * 0.008, 0.052, 0.0178)], 14),
      (t) => 0.0016 * (1 - t * 0.8), 5, () => blend(VEIN, skin, 0.35)), mat, 0, 0, 0);
  }

  const digits = [
    { x: -0.029, y: 0.097, angle: -0.19, length: 0.074, radius: 0.0108 },
    { x: -0.009, y: 0.102, angle: -0.05, length: 0.085, radius: 0.0112 },
    { x: 0.013, y: 0.1, angle: 0.09, length: 0.078, radius: 0.0106 },
    { x: 0.032, y: 0.09, angle: 0.25, length: 0.06, radius: 0.0093 },
    { x: -0.034, y: 0.028, angle: -0.86, length: 0.068, radius: 0.0135 },
  ];
  digits.forEach((d, i) => {
    const finger = new THREE.Group();
    finger.name = `finger-${i + 1}`;
    finger.position.set(d.x, d.y, 0.002);
    finger.rotation.z = -d.angle;
    const parts = fittings(finger);
    const l = d.length;
    const radius = (t: number) =>
      d.radius * (1 - 0.24 * t) + 0.0014 * Math.exp(-(((t - 0.4) / 0.07) ** 2)) + 0.0011 * Math.exp(-(((t - 0.72) / 0.06) ** 2));
    const tipColor = (t: number) => blend(skin, bloodless, (t - 0.7) * 3);
    parts.put(tube(smooth([v(0, -0.01, 0), v(0, l * 0.4, 0.004), v(0, l * 0.72, 0.007), v(0, l, 0.009)], 24), radius, 12, tipColor, 0.88), mat, 0, 0, 0);
    parts.put(colored(new THREE.SphereGeometry(d.radius * 0.76, 12, 10), bloodless), mat, 0, l, 0.009).scale.set(1, 1.15, 0.88);
    parts.put(colored(new THREE.SphereGeometry(1, 10, 8), hue(0x9c84a6)), mat, 0, l - 0.004, 0.0015).scale.set(d.radius * 0.62, 0.011, 0.0032);
    for (const at of [0.39, 0.42, 0.72]) {
      const r = radius(at);
      parts.put(tube([v(-r * 0.7, l * at - 0.0008, 0.004 + r * 0.66), v(0, l * at, 0.0045 + r * 0.9), v(r * 0.7, l * at - 0.0008, 0.004 + r * 0.66)], 0.00065, 4, () => crease), mat, 0, 0, 0);
    }
    consolidate(finger);
    hand.add(finger);
  });
  consolidate(hand);
  return hand;
}

/** Adds one hood plate with its margins and branching veins. */
function addPlate(put: Put, mat: THREE.Material, glow: THREE.Material, plate: ReturnType<typeof hoodPlate>) {
  put(plate.sheet, mat, 0, 0, 0);
  for (const g of plate.margins) put(g, mat, 0, 0, 0);
  for (const g of plate.veins) put(g, glow, 0, 0, 0).userData['glow'] = true;
}

function annexExhibit(s: KesslerSurfaces) {
  const g = new THREE.Group();
  const { box, pipe, put } = fittings(g);
  const growth = flesh(s);
  const glass = shared(s, 'glass', () => new THREE.MeshStandardMaterial({
    color: 0x9cc6cf, roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.09, depthWrite: false,
  }));
  const liquid = shared(s, 'liquid', () => new THREE.MeshBasicMaterial({
    color: 0x5da3ae, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide,
  }));
  const wisp = shared(s, 'wisp', () => new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide,
  }));

  // plinth, vents and hazard band
  box(s.dark, 0, 0.15, 0, 2.98, 0.3, 0.97);
  box(s.steel, 0, 0.31, 0, 3, 0.035, 1);
  box(s.trim, 0, 0.025, 0, 3, 0.05, 1);
  for (let i = 0; i < 40; i++) box(i % 2 ? s.ochre : s.gasket, -1.4625 + i * 0.075, 0.262, 0.488, 0.074, 0.045, 0.006);
  for (const x of [-0.98, 0.98]) {
    box(s.gasket, x, 0.15, 0.487, 0.7, 0.14, 0.004);
    for (let i = 0; i < 6; i++) box(s.steel, x, 0.095 + i * 0.022, 0.492, 0.66, 0.007, 0.01).rotation.x = 0.4;
    for (const dx of [-0.36, 0.36]) for (const y of [0.085, 0.215]) bolt(put, s.steel, x + dx, y, 0.492, 0.011);
  }
  for (let i = 0; i < 21; i++) bolt(put, s.steel, -1.43 + i * 0.143, 0.312, 0.497, 0.009);
  put(new THREE.TorusGeometry(0.065, 0.011, 7, 20), s.ochre, 0.5, 0.14, 0.488);
  for (const turn of [0.5, 2.07]) box(s.ochre, 0.5, 0.14, 0.488, 0.125, 0.012, 0.01).rotation.z = turn;
  pipe(s.steel, 0.5, 0.14, 0.482, 0.022, 0.02, 'z', 8);

  const placard = print(s, 'annex-placard', 512, 128, (ctx) => {
    engraved(ctx, 'SEALED · SAMPLE BH-4', 0, 0, 512, 76, '#181512', '#d39a2d');
    engraved(ctx, 'DO NOT OPEN   H. WARD', 0, 76, 512, 52, '#181512', '#c9bd9c');
  });
  put(new THREE.PlaneGeometry(0.72, 0.18), placard, -0.12, 0.145, 0.493);

  // glazing frame
  for (const x of [-1.46, 0, 1.46]) {
    const w = x === 0 ? 0.045 : 0.08;
    box(s.steel, x, 1.34, 0.475, w, 2.04, 0.045);
    for (let i = 0; i < 9; i++) bolt(put, s.dark, x, 0.4 + i * 0.235, 0.499, x === 0 ? 0.009 : 0.015);
  }
  for (const x of [-1.46, 1.46]) {
    box(s.steel, x, 1.34, -0.46, 0.08, 2.04, 0.08);
    for (const y of [0.35, 2.29]) box(s.steel, x, y, 0, 0.065, 0.06, 0.94);
    for (const z of [-0.2, 0.2]) box(s.dark, x, 1.34, z, 0.025, 1.94, 0.025);
  }
  for (const x of [-0.73, 0.73]) {
    for (const y of [0.345, 2.295]) box(s.gasket, x, y, 0.473, 1.4, 0.032, 0.024);
    for (const dx of [-0.7, 0.7]) box(s.gasket, x + dx, 1.32, 0.472, 0.022, 1.95, 0.018);
    const pane = put(new THREE.PlaneGeometry(1.4, 1.95), glass, x, 1.32, 0.475);
    pane.renderOrder = 3;
  }
  for (const x of [-1.475, 1.475]) {
    const pane = put(new THREE.PlaneGeometry(0.92, 1.95), glass, x, 1.32, 0);
    pane.rotation.y = Math.PI / 2;
    pane.renderOrder = 3;
  }
  // ribbed back
  box(s.dark, 0, 1.34, -0.482, 2.92, 2.04, 0.03);
  for (let i = 0; i < 9; i++) box(s.gasket, 0, 0.5 + i * 0.22, -0.46, 2.84, 0.035, 0.02);
  for (const x of [-0.98, 0, 0.98]) {
    box(s.trim, x, 1.34, -0.448, 0.06, 2.0, 0.02);
    for (let i = 0; i < 7; i++) bolt(put, s.steel, x, 0.48 + i * 0.29, -0.434, 0.012);
  }

  // head unit: filters, gauges, latches and pipework
  box(s.paint, 0, 2.39, 0, 2.98, 0.17, 0.97);
  box(s.steel, 0, 2.31, 0.48, 3, 0.03, 0.035);
  for (const x of [-1.05, 1.05]) {
    box(s.dark, x, 2.515, -0.05, 0.56, 0.08, 0.56);
    for (let i = 0; i < 7; i++) box(s.steel, x - 0.21 + i * 0.07, 2.562, -0.05, 0.022, 0.014, 0.5);
  }
  for (const z of [-0.2, 0.12]) {
    pipe(s.steel, 0, 2.535, z, 0.038, 1.55, 'x');
    for (const x of [-0.74, -0.2, 0.34, 0.74]) pipe(s.trim, x, 2.535, z, 0.055, 0.035, 'x', 10);
  }
  for (const x of [-0.42, -0.2]) {
    pipe(s.steel, x, 2.39, 0.49, 0.068, 0.016, 'z', 24);
    pipe(s.bone, x, 2.39, 0.499, 0.055, 0.004, 'z', 24);
    for (let i = 0; i < 9; i++) {
      const a = -2.1 + i * 0.525;
      box(s.gasket, x + Math.sin(a) * 0.043, 2.39 + Math.cos(a) * 0.043, 0.502, 0.004, 0.011, 0.001).rotation.z = -a;
    }
    box(s.gasket, x + 0.012, 2.405, 0.504, 0.005, 0.048, 0.002).rotation.z = -0.7;
  }
  for (const x of [-1.2, 0.72, 1.2]) {
    box(s.dark, x, 2.335, 0.488, 0.11, 0.085, 0.022);
    box(s.steel, x, 2.305, 0.497, 0.045, 0.12, 0.006);
    bolt(put, s.ochre, x, 2.355, 0.5, 0.014);
  }
  for (const x of [0.2, 0.28, 0.36]) pipe(s.amber, x, 2.39, 0.49, 0.014, 0.012, 'z', 8);

  // waterline, meniscus and trapped bubbles
  put(new THREE.PlaneGeometry(2.86, 0.9), liquid, 0, 2.1, 0).rotation.x = -Math.PI / 2;
  put(new THREE.BoxGeometry(2.86, 0.006, 0.003), liquid, 0, 2.1, 0.471);
  const rng = new Rng(37);
  for (let i = 0; i < 70; i++) {
    put(new THREE.SphereGeometry(0.003 + rng.next() * 0.006, 6, 4), liquid,
      -1.35 + rng.next() * 2.7, 0.45 + rng.next() * 1.6, -0.35 + rng.next() * 0.75);
  }

  // growth matting the floor of the tank
  for (let i = 0; i < 24; i++) {
    const x = -1.18 + (i % 12) * 0.213 + (rng.next() - 0.5) * 0.1;
    const back = i < 12;
    const lobe = put(mound(i * 3.1), growth, x, 0.33 + (back ? 0.05 : 0), back ? -0.25 : 0.05 + rng.next() * 0.15);
    lobe.scale.set(0.16 + rng.next() * 0.05, back ? 0.13 + rng.next() * 0.2 : 0.05 + rng.next() * 0.06, 0.16);
  }
  const fans: [V3, V3, number][] = [
    [v(-1.18, 0.34, -0.3), v(-1.22, 1.4, -0.2), 0.42],
    [v(-0.9, 0.34, -0.34), v(-0.8, 1.82, -0.3), 0.5],
    [v(-0.3, 0.34, -0.36), v(-0.05, 1.25, -0.28), 0.46],
    [v(0.35, 0.34, -0.36), v(0.55, 1.55, -0.3), 0.54],
    [v(1.0, 0.34, -0.3), v(0.86, 1.2, -0.12), 0.45],
    [v(1.2, 0.36, -0.25), v(1.3, 1.65, -0.24), 0.3],
    [v(-0.25, 0.34, 0.04), v(-0.5, 0.67, 0.28), 0.26],
    [v(0.55, 0.34, 0.02), v(0.82, 0.74, 0.22), 0.3],
  ];
  fans.forEach(([base, tip, width], i) => addPlate(put, growth, growth, hoodPlate(base, tip, width, 0.09, v(0, 0, 1), i * 2.3)));

  // limbs of growth climbing the chair and reaching for the boot
  const creepers: V3[][] = [
    [v(-1.0, 0.35, 0), v(-0.8, 0.55, 0.14), v(-0.74, 0.78, 0.17), v(-0.54, 0.84, 0.1), v(-0.42, 1.05, -0.12)],
    [v(-0.2, 0.34, -0.15), v(-0.35, 0.62, 0.02), v(-0.36, 0.83, 0.14), v(-0.6, 0.87, 0.02), v(-0.72, 1.18, -0.16)],
    [v(-0.05, 0.34, -0.1), v(0.02, 0.45, 0.08), v(0.13, 0.46, 0.2), v(0.26, 0.4, 0.27), v(0.48, 0.35, 0.22)],
    [v(0.9, 0.34, -0.1), v(0.78, 0.6, -0.04), v(0.82, 0.9, 0.04), v(0.7, 1.08, 0.3)],
  ];
  creepers.forEach((line, i) => {
    put(tube(smooth(line, 36), (t) => 0.034 * (1 - t * 0.75) + 0.004 * Math.max(0, Math.sin(t * 34)), 9,
      (t) => blend(IVORY, VIOLET, Math.sin(t * 34 + i) * -0.9)), growth, 0, 0, 0);
  });

  // forearm running back into the growth
  const arm = [v(0.62, 1.22, 0.447), v(0.66, 1.08, 0.38), v(0.73, 0.86, 0.19), v(0.82, 0.55, -0.08)];
  put(tube(smooth(arm, 32), (t) => 0.031 + 0.03 * t, 16, (t) => blend(hue(0xd9d0c6), VIOLET, t * 1.5 - 0.5)), growth, 0, 0, 0);
  for (const sign of [-1, 1]) {
    put(tube(smooth(arm.map((p, i) => v(p.x + sign * (0.01 + i * 0.008), p.y, p.z + 0.03 + i * 0.011)), 24), 0.0026, 5, () => VEIN), growth, 0, 0, 0);
  }

  // blue wisps drifting round the boot and chair
  for (let i = 0; i < 46; i++) {
    const nearBoot = i % 2 === 0;
    const cx = nearBoot ? 0.13 : -0.57;
    const cy = nearBoot ? 0.4 : 0.62;
    const a = rng.next() * Math.PI * 2;
    const from = v(cx + Math.cos(a) * 0.3, 0.34 + rng.next() * 0.12, 0.05 + Math.sin(a) * 0.26);
    const mid = v(cx + Math.cos(a + 0.8) * 0.2, cy + rng.next() * 0.2, 0.08 + Math.sin(a + 0.8) * 0.22);
    const tip = v(cx + Math.cos(a + 1.9) * (0.12 + rng.next() * 0.25), cy + 0.12 + rng.next() * (nearBoot ? 0.3 : 0.75), Math.sin(a) * 0.25);
    const color = blend(VEIN, FILAMENT, rng.next() * 0.7);
    if (i % 5 < 2) {
      for (const part of plume([from, mid, tip], 0.0026, 0.04, color)) put(part, wisp, 0, 0, 0).renderOrder = 1;
    } else {
      put(tube(smooth([from, mid, tip], 24), (t) => 0.0038 * (1 - 0.8 * t), 4, () => color), wisp, 0, 0, 0).renderOrder = 1;
    }
  }

  // the chair, tipped where the growth has lifted it
  const chair = new THREE.Group();
  chair.name = 'chair';
  chair.position.set(-0.57, 0.34, -0.02);
  chair.rotation.set(0, 0.45, 0.1);
  const c = fittings(chair);
  const vinyl = plain(s, 'vinyl', 0x35473f, 0.55);
  for (const x of [-0.2, 0.2]) {
    for (const z of [-0.18, 0.18]) {
      c.pipe(s.steel, x, 0.23, z, 0.019, 0.46, 'y', 10);
      c.pipe(s.gasket, x, 0.012, z, 0.026, 0.028, 'y', 10);
      bolt(c.put, s.dark, x, 0.455, z + 0.04, 0.012);
    }
    c.pipe(s.steel, x, 0.17, 0, 0.012, 0.36, 'z', 8);
    c.pipe(s.steel, x, 0.72, -0.19, 0.018, 0.54, 'y', 10);
    c.pipe(s.gasket, x * 1.22, 0.68, -0.01, 0.026, 0.3, 'z', 10);
    c.pipe(s.steel, x * 1.22, 0.57, 0.11, 0.012, 0.22, 'y', 8);
  }
  c.pipe(s.steel, 0, 0.17, 0.02, 0.012, 0.4, 'x', 8);
  c.box(s.steel, 0, 0.465, 0, 0.47, 0.028, 0.44);
  c.box(vinyl, 0, 0.505, 0.008, 0.43, 0.055, 0.4);
  c.box(vinyl, 0, 0.86, -0.19, 0.43, 0.22, 0.05);
  c.pipe(s.steel, 0, 0.985, -0.19, 0.018, 0.42, 'x', 10);
  for (const x of [-0.17, 0.17]) for (const y of [0.79, 0.93]) bolt(c.put, s.steel, x, y, -0.16, 0.011);
  consolidate(chair);
  g.add(chair);

  const lost = new THREE.Group();
  lost.name = 'boot';
  lost.position.set(0.14, 0.375, 0.19);
  lost.rotation.set(0.04, -0.42, 0.07);
  const b = fittings(lost);
  boot(b.put, plain(s, 'leather', 0x6e4a2c, 0.6), s.gasket, plain(s, 'lace', 0xb3a47e, 0.85), hue(0x6e4a2c));
  consolidate(lost);
  g.add(lost);

  const hand = paleHand(s);
  hand.position.set(0.62, 1.22, 0.451);
  g.add(hand);

  // breath-like fogging and drag marks where fingers have been on the pane
  const smear = shared(s, 'smear', () => new THREE.MeshBasicMaterial({
    map: painted(256, 256, (ctx) => {
      const marks = new Rng(14);
      for (let i = 0; i < 260; i++) {
        const a = marks.next() * Math.PI * 2;
        const r = 55 + marks.next() * 55;
        oval(ctx, 128 + Math.cos(a) * r * 0.85, 128 + Math.sin(a) * r, 2 + marks.next() * 7, 2 + marks.next() * 5, '#d5eef516');
      }
      ctx.strokeStyle = '#e0f2f628';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(52 + i * 27, 58);
        ctx.quadraticCurveTo(44 + i * 27, 130, 58 + i * 25, 214);
        ctx.stroke();
      }
    }),
    transparent: true, depthWrite: false, opacity: 0.55,
  }));
  put(new THREE.PlaneGeometry(0.36, 0.46), smear, 0.61, 1.27, 0.4765).renderOrder = 4;

  consolidate(g);
  return g;
}

// ---------------------------------------------------------------------------
// The recovery annex

const RECOVERED = [
  'R. ADEYEMI', 'C. BRADY', 'H. WARD', 'S. QURESHI', 'P. VANDERMEER', 'N. HADDAD',
  'M. ZIELINSKI', 'J. OKONJO', 'A. FERREIRA', 'D. REID', 'M. TANAKA',
];

function recoveryExhibit(s: KesslerSurfaces) {
  const g = new THREE.Group();
  const { box, pipe, put } = fittings(g);
  const seal = plain(s, 'seal', 0x9c2f22, 0.5);
  const frost = plain(s, 'frost', 0xc6dcde, 0.9);

  const cards = print(s, 'recovery-cards', 1024, 384, (ctx) => {
    RECOVERED.forEach((name, i) => {
      const x = (i % 4) * 256;
      const y = Math.floor(i / 4) * 128;
      ctx.fillStyle = '#d6cba9';
      ctx.fillRect(x, y, 256, 128);
      ctx.fillStyle = '#171d1c';
      ctx.fillRect(x, y, 86, 128);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f0e4bd';
      ctx.font = 'bold 58px Arial, sans-serif';
      ctx.fillText(String(i + 1).padStart(2, '0'), x + 43, y + 64);
      ctx.fillStyle = '#1b1812';
      ctx.font = 'bold 28px Arial, sans-serif';
      ctx.fillText(name, x + 171, y + 46, 156);
      ctx.fillStyle = '#8c2d20';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText('RECOVERED', x + 171, y + 90, 150);
    });
  });

  // carcass: sides, decks, dividers and back
  box(s.dark, 0, 0.13, -0.03, 4.76, 0.26, 1.2);
  box(s.trim, 0, 0.025, -0.03, 4.8, 0.05, 1.24);
  for (const x of [-2.34, 2.34]) box(s.paint, x, 1.0, -0.045, 0.12, 1.5, 1.21);
  for (const y of [0.275, 1.0, 1.725]) box(s.paint, 0, y, -0.045, 4.58, 0.05, 1.21);
  for (let i = 1; i < 6; i++) box(s.paint, -2.28 + i * 0.76, 1.0, -0.045, 0.05, 1.45, 1.21);
  box(s.dark, 0, 1.15, -0.63, 4.8, 1.8, 0.04);
  for (let i = 0; i < 40; i++) box(s.gasket, -2.18 + i * 0.112, 0.14, 0.572, 0.06, 0.13, 0.008);
  for (const x of [-2.34, 2.34]) {
    for (let i = 0; i < 8; i++) bolt(put, s.steel, x, 0.33 + i * 0.19, 0.566, 0.016);
  }

  for (let cell = 0; cell < 11; cell++) {
    const cx = -1.9 + (cell % 6) * 0.76;
    const cy = cell < 6 ? 1.362 : 0.638;
    // empty compartment, seen only if a door is swung open
    for (const dx of [-0.32, 0.32]) {
      box(s.steel, cx + dx, cy - 0.17, 0, 0.045, 0.035, 1.05);
      box(s.dark, cx + dx, cy, -0.04, 0.014, 0.66, 1.1);
    }
    box(s.steel, cx, cy - 0.21, -0.02, 0.56, 0.018, 1.0);
    for (const dx of [-0.29, 0.29]) box(s.steel, cx + dx, cy - 0.185, -0.02, 0.018, 0.05, 1.0);
    box(s.gasket, cx, cy, -0.56, 0.7, 0.67, 0.02);
    // keeper for the latch, and the hinge leaves fixed to the carcass
    box(s.steel, cx + 0.366, cy - 0.02, 0.588, 0.026, 0.11, 0.055);
    for (const dy of [-0.2, 0.2]) box(s.trim, cx - 0.368, cy + dy, 0.575, 0.026, 0.13, 0.022);

    const door = new THREE.Group();
    door.name = `drawer${String(cell + 1).padStart(2, '0')}`;
    door.position.set(cx - 0.35, cy, 0.578);
    const d = fittings(door);
    d.box(s.paint, 0.352, 0, 0, 0.69, 0.664, 0.044);
    for (const y of [-0.31, 0.31]) d.box(s.gasket, 0.352, y, -0.026, 0.66, 0.02, 0.014);
    for (const x of [0.032, 0.672]) d.box(s.gasket, x, 0, -0.026, 0.02, 0.62, 0.014);
    d.box(s.steel, 0.34, 0, 0.026, 0.56, 0.52, 0.01);
    d.box(s.paint, 0.34, 0, 0.033, 0.52, 0.48, 0.01);
    for (const x of [0.085, 0.34, 0.595]) for (const y of [-0.24, 0.24]) bolt(d.put, s.steel, x, y, 0.043, 0.012);
    for (const y of [-0.2, 0.2]) {
      d.pipe(s.steel, 0, y, 0.022, 0.021, 0.12, 'y', 12);
      for (const dy of [-0.064, 0.064]) d.pipe(s.dark, 0, y + dy, 0.022, 0.024, 0.01, 'y', 12);
      d.box(s.steel, 0.055, y, 0.028, 0.1, 0.075, 0.009);
      for (const x of [0.04, 0.085]) bolt(d.put, s.dark, x, y, 0.035, 0.009);
    }
    // over-centre latch
    d.box(s.dark, 0.625, -0.02, 0.028, 0.085, 0.17, 0.018);
    d.pipe(s.steel, 0.625, -0.02, 0.045, 0.03, 0.026, 'z', 16);
    d.box(s.steel, 0.66, -0.02, 0.052, 0.11, 0.032, 0.018);
    d.box(s.steel, 0.605, -0.085, 0.056, 0.026, 0.15, 0.016).rotation.z = -0.22;
    d.pipe(s.gasket, 0.587, -0.168, 0.058, 0.018, 0.07, 'y', 10).rotation.z = -0.22;
    bolt(d.put, s.dark, 0.625, -0.02, 0.062, 0.012);
    for (const y of [-0.09, 0.05]) bolt(d.put, s.steel, 0.625, y, 0.04, 0.008);
    // numbered card in a bolted holder
    d.box(s.dark, 0.32, 0.075, 0.04, 0.39, 0.205, 0.008);
    d.put(atlasPlane(0.36, 0.18, cell % 4, Math.floor(cell / 4), 4, 3), cards, 0.32, 0.075, 0.046);
    for (const x of [0.14, 0.5]) bolt(d.put, brass(s), x, 0.165, 0.048, 0.007);
    // wire seal through the latch
    d.put(tube(smooth([v(0.585, -0.13, 0.064), v(0.53, -0.19, 0.06), v(0.49, -0.15, 0.048), v(0.54, -0.1, 0.045)], 18), 0.0028, 5), s.steel, 0, 0, 0);
    d.put(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 12), seal, 0.53, -0.192, 0.062).rotation.x = Math.PI / 2;
    d.box(s.bone, 0.26, -0.155, 0.041, 0.2, 0.055, 0.004);
    for (let i = 0; i < 5; i++) d.box(s.gasket, 0.19 + i * 0.034, -0.155, 0.044, 0.02, 0.007, 0.001);
    const rime = new Rng(cell + 11);
    for (let i = 0; i < 16; i++) {
      d.box(frost, 0.06 + rime.next() * 0.58, -0.318 + rime.next() * 0.02, 0.023, 0.008 + rime.next() * 0.035, 0.006 + rime.next() * 0.018, 0.003);
    }
    consolidate(door);
    g.add(door);
  }

  // twelfth bay: refrigeration controls
  const px = 1.9;
  box(s.dark, px, 0.638, 0.56, 0.7, 0.666, 0.04);
  box(s.steel, px, 0.638, 0.585, 0.62, 0.59, 0.012);
  for (const x of [px - 0.15, px + 0.15]) {
    pipe(s.dark, x, 0.79, 0.6, 0.096, 0.026, 'z', 28);
    pipe(s.bone, x, 0.79, 0.616, 0.077, 0.006, 'z', 28);
    for (let i = 0; i < 11; i++) {
      const a = -2.2 + i * 0.44;
      box(s.gasket, x + Math.sin(a) * 0.061, 0.79 + Math.cos(a) * 0.061, 0.621, 0.005, 0.015, 0.002).rotation.z = -a;
    }
    box(s.gasket, x - 0.018, 0.808, 0.623, 0.007, 0.064, 0.002).rotation.z = 0.8;
  }
  for (let i = 0; i < 11; i++) pipe(s.amber, px - 0.25 + i * 0.05, 0.615, 0.596, 0.011, 0.012, 'z', 8);
  put(new THREE.TorusGeometry(0.075, 0.012, 7, 22), s.ochre, px - 0.13, 0.46, 0.625);
  for (const turn of [0, Math.PI / 2]) box(s.ochre, px - 0.13, 0.46, 0.625, 0.14, 0.013, 0.012).rotation.z = turn + 0.3;
  pipe(s.steel, px - 0.13, 0.46, 0.605, 0.024, 0.045, 'z', 10);
  for (const x of [px + 0.08, px + 0.17, px + 0.26]) {
    pipe(s.dark, x, 0.46, 0.6, 0.027, 0.02, 'z', 10);
    pipe(s.steel, x, 0.478, 0.622, 0.008, 0.07, 'y', 8).rotation.x = 0.7;
  }
  for (const x of [px - 0.29, px + 0.29]) for (const y of [0.365, 0.91]) bolt(put, s.dark, x, y, 0.595);

  // register board
  const register = print(s, 'recovery-register', 1536, 224, (ctx) => {
    ctx.fillStyle = '#1c2928';
    ctx.fillRect(0, 0, 1536, 224);
    ctx.strokeStyle = '#b4a77f';
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, 1512, 200);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e9ddb6';
    ctx.font = 'bold 40px Arial, sans-serif';
    ctx.fillText('KESSLER DEEP · RECOVERY REGISTER', 768, 45);
    [['38', 'CONFIRMED DEAD'], ['11', 'RECOVERED'], ['27', 'MISSING']].forEach(([count, label], i) => {
      const x = 280 + i * 490;
      ctx.fillStyle = i === 2 ? '#f0ad36' : '#f4ead0';
      ctx.font = 'bold 118px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(count!, x - 110, 143);
      ctx.font = 'bold 34px Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label!, x - 20, 145, 290);
    });
  });
  box(s.paint, 0, 1.98, -0.05, 4.8, 0.46, 1.16);
  box(s.dark, 0, 1.98, 0.545, 3.34, 0.43, 0.04);
  put(new THREE.PlaneGeometry(3.22, 0.47 * 0.84), register, 0, 1.98, 0.568);
  for (let i = 0; i < 12; i++) {
    for (const y of [1.782, 2.18]) bolt(put, s.steel, -1.62 + i * 0.2945, y, 0.572, 0.011);
  }
  for (const side of [-1, 1]) {
    box(s.dark, side * 2.04, 1.98, 0.545, 0.48, 0.34, 0.03);
    for (let i = 0; i < 7; i++) box(s.steel, side * 2.04, 1.86 + i * 0.04, 0.566, 0.42, 0.012, 0.016).rotation.x = 0.5;
    pipe(s.amber, side * 1.73, 1.98, 0.565, 0.028, 0.02, 'z', 12);
  }
  // coolant runs, flanges and drops
  for (const [y, z, r] of [[2.29, -0.3, 0.07], [2.27, 0.02, 0.045]] as const) {
    pipe(s.steel, 0, y, z, r, 4.66, 'x', 14);
    for (let i = 0; i < 7; i++) pipe(s.trim, -2.1 + i * 0.7, y, z, r + 0.022, 0.05, 'x', 14);
  }
  for (const x of [-2.355, 2.355]) {
    pipe(s.steel, x, 1.2, 0.6, 0.028, 2.0, 'y', 10);
    for (const y of [0.4, 1.0, 1.6, 2.1]) box(s.dark, x, y, 0.592, 0.085, 0.035, 0.07);
  }

  consolidate(g);
  return g;
}

export function buildBiology(kind: string, s: KesslerSurfaces): THREE.Group {
  const make = kind === 'crew' ? crewExhibit : kind === 'annex' ? annexExhibit : kind === 'recovery' ? recoveryExhibit : null;
  if (!make) throw new Error(`Unknown Kessler biology exhibit: ${kind}`);
  const g = make(s);
  g.name = `biology-${kind}`;
  return g;
}

// ---------------------------------------------------------------------------
// The colony beyond the observation window

const WATER = hue(0x0a2a3d);
const LIGHT = v(-0.25, 0.72, 0.65).normalize();
const haze = (z: number) => smoothstep(-0.4, 5.6, -z) * 0.82;

/** Lighting and water baked into vertex colours, so the miniature needs no lamps of its own. */
const underwater: Shade = (p, n, c) => {
  const lit = 0.22 + 0.72 * Math.abs(n.dot(LIGHT));
  const rim = (1 - Math.abs(n.z)) ** 3 * (c.r + c.g + c.b) * 0.09;
  c.multiplyScalar(lit);
  c.r += rim * 0.6;
  c.g += rim * 0.5;
  c.b += rim;
  c.lerp(WATER, haze(p.z));
};

/** Veins carry their own light. */
const luminous: Shade = (p, _n, c) => {
  c.multiplyScalar(1.15).lerp(WATER, haze(p.z) * 0.6);
};

/** The trench box: the window's outline at the front, opening out toward the back. */
function reach(z: number) {
  const t = (-0.1 - z) / 4.4;
  return { half: 4 + 1.6 * t, low: -1.6 * t, high: 3.4 + 1.1 * t };
}

function roundedPath(path: THREE.Path, x0: number, y0: number, x1: number, y1: number, r: number) {
  path.moveTo(x0 + r, y0);
  path.lineTo(x1 - r, y0);
  path.quadraticCurveTo(x1, y0, x1, y0 + r);
  path.lineTo(x1, y1 - r);
  path.quadraticCurveTo(x1, y1, x1 - r, y1);
  path.lineTo(x0 + r, y1);
  path.quadraticCurveTo(x0, y1, x0, y1 - r);
  path.lineTo(x0, y0 + r);
  path.quadraticCurveTo(x0, y0, x0 + r, y0);
}

/** A flat ring of the window frame between two insets from the 8 by 3.4 m outline. */
function frameRing(outer: number, inner: number, depth: number, radius: number) {
  const shape = new THREE.Shape();
  if (outer === 0) {
    shape.moveTo(-4, 0);
    shape.lineTo(4, 0);
    shape.lineTo(4, 3.4);
    shape.lineTo(-4, 3.4);
    shape.lineTo(-4, 0);
  } else {
    roundedPath(shape, -4 + outer, outer, 4 - outer, 3.4 - outer, radius + inner - outer);
  }
  const hole = new THREE.Path();
  roundedPath(hole, -4 + inner, inner, 4 - inner, 3.4 - inner, radius);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
}

function windowRim(s: KesslerSurfaces) {
  const g = new THREE.Group();
  g.name = 'window';
  const { box, pipe, put } = fittings(g);
  put(frameRing(0, 0.2, 0.17, 0.34), s.paint, 0, 0, -0.1);
  put(frameRing(0.012, 0.045, 0.035, 0.34), s.dark, 0, 0, 0.07);
  put(frameRing(0.125, 0.2, 0.055, 0.34), s.steel, 0, 0, 0.07);
  put(frameRing(0.188, 0.215, 0.025, 0.33), s.gasket, 0, 0, 0.1);
  for (let i = 0; i < 24; i++) {
    const x = -3.795 + i * 0.33;
    for (const y of [0.085, 3.315]) {
      pipe(s.dark, x, y, 0.078, 0.032, 0.016, 'z', 16);
      bolt(put, s.steel, x, y, 0.094, 0.024);
    }
  }
  for (let i = 1; i < 10; i++) {
    for (const x of [-3.915, 3.915]) {
      pipe(s.dark, x, 0.085 + i * 0.323, 0.078, 0.032, 0.016, 'z', 16);
      bolt(put, s.steel, x, 0.085 + i * 0.323, 0.094, 0.024);
    }
  }
  for (const x of [-2.65, -1.35, 1.35, 2.65]) {
    for (const y of [0.165, 3.235]) {
      box(s.trim, x, y, 0.14, 0.17, 0.06, 0.03);
      pipe(s.steel, x, y, 0.165, 0.022, 0.03, 'z', 8);
      pipe(s.dark, x, y, 0.168, 0.009, 0.2, 'x', 8);
    }
  }
  const stencil = print(s, 'colony-plate', 640, 80, (ctx) => engraved(ctx, 'K12 · OBSERVATION GALLERY', 0, 0, 640, 80));
  box(s.dark, 0, 0.09, 0.098, 0.84, 0.11, 0.056);
  put(new THREE.PlaneGeometry(0.8, 0.1), stencil, 0, 0.09, 0.128);
  consolidate(g);
  return g;
}

type Wet = THREE.MeshBasicMaterial;

/** A bolt head for the miniature, which needs its colour in the geometry. */
function stud(put: Put, wet: Wet, x: number, y: number, z: number, r: number) {
  put(colored(new THREE.CylinderGeometry(r, r, r, 6), hue(0xa3aaa0)), wet, x, y, z).rotation.x = Math.PI / 2;
}

/** Printed card inside the miniature, readable without lamps and tinted by the water. */
function sunken(s: KesslerSurfaces, key: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  return shared(s, key, () => new THREE.MeshBasicMaterial({ map: painted(width, height, draw), color: 0xbdced1, fog: false }));
}

/** The dark water box and the canyon walls, always present behind the glass. */
function trench(wet: Wet) {
  const g = new THREE.Group();
  g.name = 'water';
  const { put } = fittings(g);
  const abyss = hue(0x01060c);
  const blue = hue(0x071d2e);
  const glow = hue(0x17566a);
  const tone = (p: V3) => {
    const c = blend(blue, abyss, smoothstep(0.8, 3.8, p.y) * 0.85 + smoothstep(0.2, -1.4, p.y) * 0.7);
    const d = ((p.x - 0.4) / 3.3) ** 2 + ((p.y - 0.75) / 1.25) ** 2;
    return c.lerp(glow, Math.exp(-d) * smoothstep(-0.4, -4.2, p.z) * 0.8);
  };
  const corner = (z: number, sx: number, top: boolean) => {
    const r = reach(z);
    return v(sx * r.half, top ? r.high : r.low, z);
  };
  // the gradient is painted as it should appear, so these sheets take no shading
  const sheet = (point: (a: number, b: number) => V3) => {
    put(surface(24, 24, point, (a, b) => tone(point(a, b))), wet, 0, 0, 0).userData['glow'] = true;
  };
  const depth = (a: number) => -0.1 - a * 4.4;
  for (const sx of [-1, 1]) sheet((a, b) => corner(depth(a), sx, false).lerp(corner(depth(a), sx, true), b));
  for (const top of [false, true]) sheet((a, b) => corner(depth(a), -1, top).lerp(corner(depth(a), 1, top), b));
  sheet((a, b) => corner(-4.5, -1, false).lerp(corner(-4.5, 1, false), a)
    .lerp(corner(-4.5, -1, true).lerp(corner(-4.5, 1, true), a), b));

  const dark = hue(0x152328);
  const lighter = hue(0x394a4c);
  for (const sx of [-1, 1]) {
    const point = (a: number, b: number) => {
      const z = -0.1 - a * 3.25;
      const r = reach(z);
      const y = r.low + (r.high - r.low) * b;
      const out = 0.1 + 1.5 * (1 - b) ** 1.9 + 0.45 * b ** 5;
      const jag = 0.25 + noise(a * 7 + sx * 4, b * 9) * 0.95 + noise(a * 19, b * 23 + sx) * 0.32;
      const ramp = smoothstep(0, 0.27, a) * (1 - smoothstep(0.82, 1, a) * 0.75);
      return v(sx * (r.half - out * jag * ramp), y, z);
    };
    const wall = surface(30, 34, point, (a, b) => blend(dark, lighter, Math.sin(b * 46 + noise(a * 9, b * 4 + sx) * 6) * 0.6)).toNonIndexed();
    wall.computeVertexNormals();
    put(wall, wet, 0, 0, 0);
  }
  // far spires, silhouettes only
  const far = hue(0x07141c);
  [[-4.6, 0.3, 0.55, 2.3], [-2.9, -0.7, 0.4, 1.2], [3.5, -0.4, 0.5, 1.7], [4.9, 0.8, 0.6, 2.6]].forEach(([x, y, w, h], i) => {
    put(rock(i * 5 + 2, far, blue), wet, x!, y!, -4.25).scale.set(w!, h!, 0.18);
  });
  consolidate(g, underwater);
  return g;
}

/** A stage and its living part, each able to contract about its own pivot. */
function stage(n: number, pivot: V3, heart: V3, rigid: (g: THREE.Group) => void, living: (g: THREE.Group) => void) {
  const g = new THREE.Group();
  g.name = `stage${n}`;
  const organic = new THREE.Group();
  organic.name = `stage${n}-organic`;
  rigid(g);
  living(organic);
  // inserts were placed in window coordinates and move with the pivot
  const inserts = g.children.filter((child) => child instanceof THREE.Group);
  consolidate(g, underwater, luminous, pivot);
  for (const insert of inserts) insert.position.sub(pivot);
  consolidate(organic, underwater, luminous, heart);
  organic.position.sub(pivot);
  g.add(organic);
  return g;
}

/** A recursive blue branching structure, spreading mostly across the view. */
function branches(put: Put, wet: Wet, from: V3, angle: number, length: number, radius: number, depth: number, rng: Rng) {
  const end = from.clone().add(v(Math.cos(angle) * length, Math.sin(angle) * length, (rng.next() - 0.5) * length * 0.25));
  const mid = from.clone().lerp(end, 0.5).add(v((rng.next() - 0.5) * length * 0.35, (rng.next() - 0.5) * length * 0.35, 0.03));
  put(tube(smooth([from, mid, end], 8), (t) => radius * (1 - 0.35 * t), 4, () => VEIN), wet, 0, 0, 0).userData['glow'] = true;
  if (depth === 0) return;
  for (const turn of [-0.65, 0.55]) {
    branches(put, wet, end, angle + turn + (rng.next() - 0.5) * 0.4, length * 0.72, radius * 0.62, depth - 1, rng);
  }
}

/** A ribbed tendril with violet joints. */
function tendril(put: Put, wet: Wet, points: V3[], radius: number, phase = 0) {
  put(tube(smooth(points, 40), (t) => radius * (1 - 0.55 * t) * (1 + 0.22 * Math.max(0, Math.sin(t * 38 + phase)) ** 3), 7,
    (t) => blend(IVORY, VIOLET, Math.sin(t * 38 + phase) * 1.4 - 0.4)), wet, 0, 0, 0);
}

function filaments(put: Put, wet: Wet, root: V3, count: number, length: number, rng: Rng) {
  for (let i = 0; i < count; i++) {
    const a = rng.next() * Math.PI * 2;
    const from = root.clone().add(v((rng.next() - 0.5) * 0.2, (rng.next() - 0.5) * 0.12, (rng.next() - 0.5) * 0.12));
    const mid = from.clone().add(v(Math.cos(a) * length * 0.35, length * 0.45, Math.sin(a) * 0.06));
    const tip = from.clone().add(v(Math.cos(a) * length * 0.8, length * (0.35 + rng.next() * 0.5), Math.sin(a) * 0.1));
    for (const part of plume([from, mid, tip], length * 0.012, length * 0.16, PEARL)) put(part, wet, 0, 0, 0);
  }
}

/** A sleeping human shape worked into the colony, about 0.45 m tall in the miniature. */
function sleeper(put: Put, wet: Wet, at: V3, tilt: number, rng: Rng) {
  const turn = new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), tilt);
  const local = (x: number, y: number, z: number) => v(x, y, z).applyQuaternion(turn).add(at);
  const pale = blend(IVORY, PEARL, rng.next() * 0.6);
  const limb = (points: V3[], from: number, to: number) => {
    put(tube(smooth(points, 10), (t) => from + (to - from) * t, 7, (t) => blend(pale, VIOLET, t * 1.3 - 0.55)), wet, 0, 0, 0);
  };
  const head = local((rng.next() - 0.5) * 0.04, 0.19, 0.02);
  put(colored(new THREE.SphereGeometry(1, 12, 10), pale), wet, head.x, head.y, head.z).scale.set(0.038, 0.049, 0.038);
  limb([local(0, 0.145, 0), local(0.008, 0.08, 0.02), local(0, -0.015, 0)], 0.052, 0.036);
  for (const side of [-1, 1]) {
    const lift = rng.next() * 0.11;
    limb([local(side * 0.045, 0.125, 0), local(side * 0.09, 0.05 + lift, 0.035), local(side * (0.05 + lift), 0.02 + lift * 2, 0.045)], 0.018, 0.009);
    limb([local(side * 0.022, -0.005, 0), local(side * (0.03 + rng.next() * 0.04), -0.11, 0.035), local(side * 0.025, -0.22, -0.035)], 0.027, 0.011);
  }
}

function firstRock(s: KesslerSurfaces, wet: Wet) {
  const rng = new Rng(101);
  const spots: [number, number, number, number, number][] = [
    [-3.35, 0.1, -0.85, 0.65, 0.55], [-2.45, 0, -1.15, 0.55, 0.38], [-1.35, -0.12, -1.0, 0.7, 0.36],
    [-0.45, -0.05, -0.75, 0.45, 0.3], [0.45, -0.2, -1.2, 0.8, 0.42], [1.55, -0.1, -0.95, 0.6, 0.35],
    [2.45, 0.02, -1.05, 0.72, 0.4], [3.6, 0.05, -0.95, 0.5, 0.5],
  ];
  return stage(1, v(0, 0, -1), v(0.3, 0.2, -0.9), (g) => {
    const { put } = fittings(g);
    spots.forEach(([x, y, z, w, h], i) => {
      put(rock(i * 3 + 1, hue(0x405052), hue(0x6b7470)), wet, x, y, z).scale.set(w, h, 0.42);
      for (let n = 0; n < 4; n++) {
        const pebble = put(rock(i * 7 + n, hue(0x334244), hue(0x56605d)), wet,
          x + (rng.next() - 0.5) * w * 2, 0.02 + rng.next() * 0.06, z + 0.25 + rng.next() * 0.2);
        pebble.scale.setScalar(0.05 + rng.next() * 0.1);
      }
    });
    // Borehole 4: casing collar, flange bolts and marker
    const casing = hue(0x7c5b42);
    put(colored(new THREE.CylinderGeometry(0.19, 0.23, 0.42, 20, 1, true), casing), wet, -0.48, 0.34, -0.72);
    for (const y of [0.35, 0.55]) {
      put(colored(new THREE.TorusGeometry(0.2, 0.035, 8, 26), casing), wet, -0.48, y, -0.72).rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      put(colored(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 6), hue(0xa9aca2)), wet, -0.48 + Math.cos(a) * 0.205, 0.59, -0.72 + Math.sin(a) * 0.205);
    }
    put(colored(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 8), casing), wet, -0.9, 0.55, -0.55).rotation.z = 0.12;
    const marker = sunken(s, 'borehole-marker', 256, 96, (ctx) => engraved(ctx, 'BH-4', 0, 0, 256, 96, '#14120d', '#c79a35'));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.128), marker);
    sign.position.set(-0.93, 0.8, -0.53);
    sign.rotation.z = 0.12;
    const holder = new THREE.Group();
    holder.name = 'borehole-marker';
    holder.add(sign);
    g.add(holder);
  }, (g) => {
    const { put } = fittings(g);
    // the first pale growth, warm out of the borehole
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const lobe = put(mound(i + 40), wet, -0.48 + Math.cos(a) * 0.17, 0.55 + rng.next() * 0.07, -0.72 + Math.sin(a) * 0.14);
      lobe.scale.set(0.09, 0.055 + rng.next() * 0.04, 0.08);
    }
    for (const [x, z] of [[-1.55, -0.72], [0.55, -0.8], [1.45, -0.62]] as const) {
      for (let i = 0; i < 4; i++) {
        put(mound(i * 5 + x), wet, x + (rng.next() - 0.5) * 0.4, 0.17 + rng.next() * 0.08, z).scale.set(0.12, 0.055, 0.09);
      }
      branches(put, wet, v(x, 0.22, z + 0.09), 2.5, 0.16, 0.008, 2, rng);
      branches(put, wet, v(x, 0.22, z + 0.09), 0.6, 0.15, 0.008, 2, rng);
    }
    tendril(put, wet, [v(-0.45, 0.55, -0.62), v(-0.15, 0.48, -0.55), v(0.18, 0.25, -0.62), v(0.62, 0.21, -0.72)], 0.045);
  });
}

function trappedDrill(wet: Wet) {
  const rng = new Rng(202);
  const bit = v(-2.55, 0.42, -1.45);
  const top = v(-1.8, 2.45, -1.75);
  const axis = top.clone().sub(bit);
  const along = (t: number) => bit.clone().addScaledVector(axis, t);
  const side = v(axis.y, -axis.x, 0).normalize();
  const centre = along(0.48);
  return stage(2, centre.clone(), centre.clone(), (g) => {
    const { put } = fittings(g);
    const yellow = hue(0xb58c2c);
    const steel = hue(0x7f8e8d);
    const beam = (from: V3, to: V3, r: number, color: THREE.Color) => put(colored(tube([from, from.clone().lerp(to, 0.5), to], r, 8), color), wet, 0, 0, 0);
    for (const sign of [-1, 1]) {
      const rail = (t: number) => along(t).addScaledVector(side, sign * 0.23);
      beam(rail(0.08), rail(1.02), 0.035, yellow);
      for (let i = 0; i < 8; i++) {
        const t = 0.1 + i * 0.13;
        const other = along(t + 0.13).addScaledVector(side, -sign * 0.23);
        beam(rail(t), other, 0.013, yellow);
        const node = rail(t);
        put(colored(new THREE.SphereGeometry(0.045, 8, 6), steel), wet, node.x, node.y, node.z + 0.02);
      }
    }
    for (let i = 0; i < 8; i++) {
      const t = 0.1 + i * 0.13;
      beam(along(t).addScaledVector(side, -0.23), along(t).addScaledVector(side, 0.23), 0.016, yellow);
    }
    // drill string with thread and couplings
    beam(along(0.07), along(1.0), 0.065, steel);
    const thread: V3[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = i / 200;
      const a = t * Math.PI * 34;
      thread.push(along(0.1 + t * 0.62).addScaledVector(side, Math.cos(a) * 0.078).add(v(0, 0, Math.sin(a) * 0.078)));
    }
    put(colored(tube(thread, 0.014, 5), hue(0x9b9a8c)), wet, 0, 0, 0);
    for (const t of [0.09, 0.4, 0.74]) beam(along(t), along(t + 0.045), 0.11, hue(0x6c5341));
    // tricone bit
    for (const offset of [-0.09, 0, 0.09]) {
      const tip = along(-0.02).addScaledVector(side, offset);
      tip.z += offset === 0 ? 0.08 : 0;
      const cone = put(colored(new THREE.ConeGeometry(0.085, 0.19, 9), steel), wet, tip.x, tip.y, tip.z);
      cone.rotation.z = Math.PI - Math.atan2(axis.x, axis.y) + offset * 3;
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        put(colored(new THREE.SphereGeometry(0.017, 6, 4), hue(0xc0c2b4)), wet,
          tip.x + Math.cos(a) * 0.055, tip.y - 0.01 + (i % 2) * 0.035, tip.z + Math.sin(a) * 0.055);
      }
    }
    // rotary head, hydraulic lines and the cable it came down on
    const head = along(1.04);
    const tilt = -Math.atan2(axis.x, axis.y);
    put(colored(new THREE.BoxGeometry(0.52, 0.3, 0.3), yellow), wet, head.x, head.y, head.z).rotation.z = tilt;
    put(colored(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 16), steel), wet, head.x, head.y, head.z + 0.19).rotation.z = tilt + Math.PI / 2;
    for (const dx of [-0.19, 0.19]) {
      for (const dy of [-0.09, 0.09]) stud(put, wet, head.x + dx, head.y + dy, head.z + 0.17, 0.022);
      put(colored(tube(smooth([head.clone().add(v(dx, 0.05, 0.1)), along(0.82).add(v(dx * 2.3, -0.15, 0.2)), along(0.42).add(v(dx, -0.1, 0.12))], 30), 0.022, 7), hue(0x1f2729)), wet, 0, 0, 0);
    }
    put(colored(tube(smooth([head, v(-1.45, 3.05, -1.8), v(-1.55, 4.0, -1.85)], 20), 0.022, 6), steel), wet, 0, 0, 0);
  }, (g) => {
    const { put } = fittings(g);
    for (let strand = 0; strand < 3; strand++) {
      const coil: V3[] = [];
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        const a = t * Math.PI * 7 + strand * 2.1;
        const r = 0.31 - t * 0.08 + 0.04 * Math.sin(t * 17 + strand);
        coil.push(along(0.02 + t * 0.77).addScaledVector(side, Math.cos(a) * r).add(v(0, 0, Math.sin(a) * r * 0.75)));
      }
      tendril(put, wet, coil, 0.043, strand * 2);
    }
    for (const [t, sign] of [[0.2, -1], [0.5, 1], [0.64, -1]] as const) {
      const base = along(t).addScaledVector(side, sign * 0.55);
      base.z += 0.08;
      addPlate(put, wet, wet, hoodPlate(base, along(t + 0.1).addScaledVector(side, -sign * 0.12).add(v(0, 0, 0.16)), 0.34, 0.14, v(0, 0, 1), t * 9));
      tendril(put, wet, [base, base.clone().add(v(sign * 0.35, -0.3, -0.1)), v(base.x + sign * 0.5, 0, -1.7)], 0.07);
      filaments(put, wet, base, 4, 0.34, rng);
    }
  });
}

function contractingFibres(wet: Wet) {
  const rng = new Rng(303);
  const node = v(0.35, 1.25, -2.4);
  const anchors = [
    v(-3.9, 2.95, -1.9), v(-3.5, 1.5, -2.3), v(-3.1, 0.15, -2.1), v(-1.45, -0.35, -2.5), v(0.1, -0.5, -2.2),
    v(1.9, -0.35, -2.55), v(3.35, 0.4, -2.2), v(4.0, 1.65, -2.4), v(3.8, 2.85, -2.0), v(1.6, 3.85, -2.6), v(-1.2, 3.9, -2.5),
  ];
  return stage(3, node.clone(), node.clone(), () => {}, (g) => {
    const { put } = fittings(g);
    anchors.forEach((anchor, a) => {
      const run = anchor.clone().sub(node);
      const across = v(-run.y, run.x, 0).normalize();
      const sag = v(0, -0.08 - rng.next() * 0.2, rng.next() * 0.16);
      for (let strand = 0; strand < 3; strand++) {
        const line: V3[] = [];
        for (let i = 0; i <= 28; i++) {
          const t = i / 28;
          const twist = t * Math.PI * 6 + strand * 2.1;
          const spread = 0.035 + 0.13 * t ** 3;
          line.push(node.clone().addScaledVector(run, t)
            .addScaledVector(sag, Math.sin(t * Math.PI))
            .addScaledVector(across, Math.cos(twist) * spread)
            .add(v(0, 0, Math.sin(twist) * spread)));
        }
        const thick = strand === 0 ? 0.042 : 0.022;
        put(tube(line, (t) => thick * (0.55 + 0.6 * Math.abs(t - 0.5) + 0.3 * Math.max(0, Math.sin(t * 25 + a)) ** 4), 6,
          (t) => blend(strand === 2 ? PEARL : IVORY, VIOLET, Math.sin(t * 25 + a) * 1.5 - 0.5)), wet, 0, 0, 0);
      }
      const vein = [node, node.clone().addScaledVector(run, 0.5).add(sag).add(v(0, 0.06, 0.09)), anchor];
      put(tube(smooth(vein, 24), (t) => 0.012 * (1 - 0.6 * t), 4, () => VEIN), wet, 0, 0, 0).userData['glow'] = true;
      const pad = put(mound(a * 4 + 7), wet, anchor.x, anchor.y, anchor.z);
      pad.scale.set(0.22, 0.17, 0.14);
      if (a % 2 === 0) filaments(put, wet, node.clone().addScaledVector(run, 0.62).add(sag), 3, 0.3, rng);
    });
    put(mound(77), wet, node.x, node.y, node.z).scale.set(0.34, 0.42, 0.24);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + 0.4;
      const base = node.clone().add(v(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.16));
      const tip = node.clone().add(v(Math.cos(a) * 0.62, Math.sin(a) * 0.66, 0.12));
      addPlate(put, wet, wet, hoodPlate(base, tip, 0.36, 0.11, v(0, 0, 1), i * 3.7));
    }
  });
}

function belongings(s: KesslerSurfaces, wet: Wet) {
  const rng = new Rng(404);
  return stage(4, v(2.4, 0.9, -0.8), v(2.5, 0.6, -0.95), (g) => {
    const { put } = fittings(g);
    const part = (shape: THREE.BufferGeometry, color: THREE.Color, x: number, y: number, z: number) => put(colored(shape, color), wet, x, y, z);
    // the rock shelf they came to rest on
    put(rock(58, hue(0x39484a), hue(0x56615f)), wet, 2.45, 0.28, -1.05).scale.set(0.95, 0.34, 0.42);
    put(rock(61, hue(0x3c4b4d), hue(0x626b67)), wet, 2.35, 0.54, -0.83).scale.set(0.98, 0.09, 0.35);

    // a yellow work jacket, folded over the rock
    const yellow = hue(0xc59c2e);
    const tape = hue(0xc9ccbf);
    const coat = (u: number, w: number) => v(
      2.55 + u * 0.66 + Math.sin(w * 5) * 0.03,
      0.73 - w * w * 0.35 + noise(u * 5, w * 6) * 0.13,
      -1.02 + w * 0.42,
    );
    put(surface(20, 16, coat, (u, w) => (Math.abs(w - 0.62) < 0.05 || Math.abs(u - 0.18) < 0.03 ? tape : blend(yellow, hue(0x715619), noise(u * 8, w * 8) * 0.8))), wet, 0, 0, 0);
    put(colored(tube(smooth([v(2.62, 0.8, -0.82), v(2.5, 0.74, -0.62), v(2.62, 0.55, -0.52)], 18), (t) => 0.065 - 0.02 * t, 9), yellow), wet, 0, 0, 0);
    part(new THREE.TorusGeometry(0.046, 0.011, 6, 16), tape, 2.6, 0.57, -0.525).rotation.x = 1.1;

    // hard hat with brim, ridge and lamp bracket
    const helmet = hue(0xd2d0bc);
    part(new THREE.SphereGeometry(0.14, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), helmet, 1.84, 0.65, -0.77).rotation.z = 0.24;
    part(new THREE.TorusGeometry(0.148, 0.018, 6, 30).rotateX(Math.PI / 2), helmet, 1.84, 0.65, -0.77).rotation.z = 0.24;
    put(colored(tube(smooth([v(1.83, 0.66, -0.63), v(1.8, 0.79, -0.72), v(1.81, 0.79, -0.85)], 12), 0.014, 6), helmet), wet, 0, 0, 0);
    part(new THREE.BoxGeometry(0.055, 0.045, 0.02), hue(0x343c3e), 1.83, 0.705, -0.632);

    // thermos, lunch tin and mug
    part(new THREE.CylinderGeometry(0.058, 0.058, 0.26, 18), hue(0x8d3d30), 2.26, 0.69, -0.9).rotation.z = 1.36;
    part(new THREE.CylinderGeometry(0.04, 0.052, 0.075, 18), hue(0xaab0aa), 2.09, 0.726, -0.9).rotation.z = 1.36;
    part(new THREE.BoxGeometry(0.28, 0.13, 0.17), hue(0x5d7d74), 2.34, 0.68, -0.68).rotation.z = -0.1;
    part(new THREE.BoxGeometry(0.29, 0.022, 0.18), hue(0x9fb0a6), 2.348, 0.752, -0.68).rotation.z = -0.1;
    for (const dx of [-0.08, 0.08]) part(new THREE.BoxGeometry(0.03, 0.045, 0.012), hue(0xc7c7b8), 2.34 + dx, 0.73 - dx * 0.1, -0.588);
    part(new THREE.CylinderGeometry(0.052, 0.047, 0.11, 18), hue(0xded8c4), 1.67, 0.66, -0.63).rotation.z = 0.9;
    part(new THREE.TorusGeometry(0.033, 0.01, 6, 14), hue(0xded8c4), 1.7, 0.71, -0.63);

    // the party hat from the birthday, striped
    const cone = new THREE.ConeGeometry(0.09, 0.25, 20, 6);
    put(colored(cone, (x, y, z) => (Math.sin(Math.atan2(z, x) * 5 + y * 36) > 0 ? hue(0xb83f48) : hue(0xe0bd55))), wet, 1.55, 0.66, -0.57).rotation.z = 1.15;

    // spectacles and a wristwatch
    for (const dx of [-0.052, 0.052]) part(new THREE.TorusGeometry(0.043, 0.006, 6, 20), hue(0xc1c6c0), 2.02 + dx, 0.65, -0.52);
    part(new THREE.BoxGeometry(0.025, 0.006, 0.006), hue(0xc1c6c0), 2.02, 0.665, -0.52);
    part(new THREE.TorusGeometry(0.052, 0.012, 6, 22), hue(0x2b2b2a), 2.62, 0.66, -0.55).rotation.x = 1.2;
    part(new THREE.CylinderGeometry(0.033, 0.033, 0.018, 18), hue(0xb9b8a5), 2.62, 0.665, -0.502).rotation.x = Math.PI / 2;

    // one boot
    const lost = new THREE.Group();
    lost.position.set(3.02, 0.63, -0.66);
    lost.rotation.set(0, 0.55, -0.16);
    lost.scale.setScalar(1.15);
    boot(fittings(lost).put, wet, wet, wet, hue(0x7c5532));
    lost.updateMatrix();
    for (const child of [...lost.children]) {
      child.applyMatrix4(lost.matrix);
      g.add(child);
    }

    // lanyard from a snagged filament down to the badge clip
    for (const side of [-1, 1]) {
      put(colored(tube(smooth([v(2.16, 1.98, -0.9), v(2.14 + side * 0.11, 1.75, -0.72), v(2.14, 1.53, -0.6)], 22), 0.011, 6), hue(0x2f6b86)), wet, 0, 0, 0);
    }
    part(new THREE.BoxGeometry(0.075, 0.07, 0.022), hue(0xb8bcb2), 2.14, 1.51, -0.595);

    // Frank Delaney's badge, turned to the window
    const card = sunken(s, 'frank-badge', 768, 512, (ctx) => {
      ctx.fillStyle = '#e6ddc2';
      ctx.fillRect(0, 0, 768, 512);
      engraved(ctx, 'KESSLER DEEP', 0, 0, 768, 110, '#f2e9cc', '#27414a');
      portrait(ctx, 36, 140, 250, 300, FRANK);
      ctx.fillStyle = '#1d1b16';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 82px Arial, sans-serif';
      ctx.fillText('FRANK', 320, 196, 420);
      ctx.fillText('DELANEY', 320, 284, 420);
      ctx.font = 'bold 36px Arial, sans-serif';
      ctx.fillText('MAINTENANCE', 320, 366, 420);
      ctx.fillText('SUPERVISOR', 320, 408, 420);
      ctx.fillStyle = '#c68d2d';
      ctx.fillRect(0, 466, 768, 46);
      const wear = new Rng(40);
      for (let i = 0; i < 2600; i++) {
        ctx.fillStyle = wear.next() < 0.5 ? '#3a2b1640' : '#ffffff30';
        ctx.fillRect(wear.next() * 768, wear.next() * 512, 1 + wear.next() * 4, 1 + wear.next() * 2);
      }
    });
    const badge = new THREE.Group();
    badge.name = 'frankBadge';
    badge.position.set(2.14, 1.3, -0.59);
    badge.rotation.set(0, -0.12, -0.07);
    badge.add(new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.36), card));
    const back = new THREE.Mesh(colored(new THREE.BoxGeometry(0.57, 0.39, 0.016), hue(0x56686c)), wet);
    back.position.z = -0.012;
    badge.add(back);
    g.add(badge);
  }, (g) => {
    const { put } = fittings(g);
    for (let i = 0; i < 9; i++) {
      put(mound(i * 6 + 90), wet, 1.75 + i * 0.19, 0.3 + rng.next() * 0.12, -0.82 + rng.next() * 0.12).scale.set(0.17, 0.11, 0.13);
    }
    tendril(put, wet, [v(3.75, 0.05, -1.2), v(3.35, 0.65, -0.9), v(2.9, 0.85, -0.98), v(2.45, 2.15, -1.02), v(2.16, 1.98, -0.9)], 0.085);
    tendril(put, wet, [v(3.1, 0.1, -1.0), v(2.9, 0.42, -0.5), v(2.45, 0.52, -0.46), v(1.9, 0.4, -0.5), v(1.45, 0.3, -0.7)], 0.052, 2);
    tendril(put, wet, [v(1.3, 0.05, -1.0), v(1.62, 0.52, -0.75), v(1.82, 0.72, -0.66)], 0.04, 4);
    addPlate(put, wet, wet, hoodPlate(v(3.05, 0.45, -1.2), v(3.3, 1.5, -1.1), 0.52, 0.16, v(0, 0, 1), 8));
    addPlate(put, wet, wet, hoodPlate(v(1.85, 0.4, -1.3), v(1.48, 1.18, -1.2), 0.42, 0.13, v(0, 0, 1), 12));
    filaments(put, wet, v(2.16, 1.98, -0.92), 8, 0.36, rng);
    filaments(put, wet, v(3.1, 0.65, -0.8), 5, 0.35, rng);
  });
}

function greatColony(wet: Wet) {
  const rng = new Rng(505);
  return stage(5, v(0, 0.4, -3.8), v(0.3, 0, -3.95), (g) => {
    const { put } = fittings(g);
    const metal = hue(0x53686a);
    const rust = hue(0x6d5140);
    const stone = hue(0x435558);
    const beam = (from: V3, to: V3, r: number, color: THREE.Color) => put(colored(tube([from, from.clone().lerp(to, 0.5), to], r, 8), color), wet, 0, 0, 0);
    // the station's foundations, coming down into it
    const piers = [-3.7, -1.85, 0.45, 2.45, 4.15];
    piers.forEach((x, i) => {
      const z = -3.55 - (i % 2) * 0.22;
      beam(v(x, 0.55, z), v(x, 4.2, z), 0.16, metal);
      for (let y = 0.95; y < 4; y += 0.62) {
        put(colored(new THREE.CylinderGeometry(0.205, 0.205, 0.075, 16), rust), wet, x, y, z);
        for (const dx of [-0.13, 0, 0.13]) stud(put, wet, x + dx, y, z + 0.2, 0.025);
      }
      put(colored(new THREE.BoxGeometry(0.66, 0.24, 0.5), stone), wet, x, 0.62, z);
      put(colored(new THREE.BoxGeometry(0.92, 0.2, 0.6), stone), wet, x, 0.42, z);
      const next = piers[i + 1];
      if (next !== undefined) {
        const nz = -3.55 - ((i + 1) % 2) * 0.22;
        beam(v(x, 1.95, z), v(next, 3.2, nz), 0.035, metal);
        beam(v(x, 3.2, z), v(next, 1.95, nz), 0.035, metal);
        beam(v(x, 3.3, z), v(next, 3.3, nz), 0.075, metal);
      }
    });
  }, (g) => {
    const { put } = fittings(g);
    const bed = (x: number, y: number, z: number, w: number, h: number, d: number, seed: number,
      crest = blend(IVORY, PEARL, noise(seed, 1)), crease = VIOLET) => {
      put(mound(seed, crest, crease), wet, x, y, z).scale.set(w, h, d);
    };
    // deep bed running off both sides, past where the walls end
    for (let i = 0; i < 12; i++) bed(-5 + i * 0.91, -0.75 + rng.next() * 0.35, -3.85, 0.82, 0.75 + rng.next() * 0.35, 0.48, i + 200);
    for (let i = 0; i < 9; i++) bed(-4.6 + i * 1.15, 0.45 + rng.next() * 0.65, -4.05, 0.72, 0.5 + rng.next() * 0.45, 0.34, i + 230);
    // twenty-seven of them, pale against darker folds
    for (let i = 0; i < 9; i++) {
      const x = -4.15 + i * 1.04;
      const y = 0.1 + noise(i * 1.7, 4) * 0.45;
      const z = -3.5;
      bed(x, y, z, 0.64, 0.56, 0.34, i + 260, blend(PEARL, VIOLET, 0.55), PLUM);
      for (let n = -1; n <= 1; n++) {
        const at = v(x + n * 0.3 + (rng.next() - 0.5) * 0.08, y + 0.12 - Math.abs(n) * 0.1 + rng.next() * 0.16, z + (n === 0 ? 0.39 : 0.33));
        sleeper(put, wet, at, n * -0.32 + (rng.next() - 0.5) * 0.45, rng);
        tendril(put, wet, [
          at.clone().add(v(-0.22, -0.2, -0.08)), at.clone().add(v(-0.03, -0.02 - rng.next() * 0.05, 0.085)),
          at.clone().add(v(0.17, 0.06, -0.04)),
        ], 0.019, i + n);
      }
    }
    // the great overlapping hoods, the same anatomy as the scavenger at vast size
    const hoods: [number, number, number, number, number, number][] = [
      [-5.0, 0.3, -4.0, 1.9, 1.05, 0.7], [-3.4, 0.55, -4.12, 2.65, 1.3, 0.5], [-2.2, 0.4, -3.9, 1.65, 0.85, -0.7],
      [-0.75, 0.55, -4.15, 2.75, 1.5, 0.28], [0.95, 0.6, -4.18, 3.15, 1.65, -0.2], [2.0, 0.35, -3.95, 1.75, 0.95, 0.65],
      [3.5, 0.5, -4.1, 2.55, 1.35, -0.45], [4.95, 0.3, -3.98, 2.05, 1.1, -0.65],
    ];
    hoods.forEach(([x, y, z, h, w, lean], i) => {
      const base = v(x, y, z);
      const tip = v(x + Math.sin(lean) * h, y + Math.cos(lean) * h, z + 0.14);
      addPlate(put, wet, wet, hoodPlate(base, tip, w, 0.2, v(0, 0, 1), i * 4.1 + 1));
      addPlate(put, wet, wet, hoodPlate(v(x + 0.35, y - 0.25, z + 0.24), v(x + 0.35 + Math.sin(lean) * h * 0.52, y - 0.25 + Math.cos(lean) * h * 0.52, z + 0.32), w * 0.68, 0.12, v(0, 0, 1), i * 2.7));
    });
    // roots climbing the piers
    [-3.7, -1.85, 0.45, 2.45, 4.15].forEach((x, i) => {
      for (const phase of [0, Math.PI]) {
        const coil: V3[] = [];
        for (let n = 0; n <= 30; n++) {
          const t = n / 30;
          const a = t * 11 + phase + i;
          coil.push(v(x + Math.cos(a) * (0.3 - t * 0.09), 0.3 + t * (1.75 + (i % 3) * 0.55), -3.55 - (i % 2) * 0.22 + Math.sin(a) * 0.23));
        }
        tendril(put, wet, coil, 0.085, i + phase);
      }
    });
    for (const [x, y, angle] of [[-3.0, 0.75, 1.95], [-1.3, 0.8, 1.25], [0.45, 0.9, 1.65], [2.55, 0.75, 1.05], [-0.2, 0.3, 2.95], [0.8, 0.3, 0.12]] as const) {
      branches(put, wet, v(x, y, -3.14), angle, 0.45, 0.022, 3, rng);
    }
    for (let i = 0; i < 12; i++) filaments(put, wet, v(-4.4 + i * 0.8, 0.55 + rng.next() * 0.55, -3.3), 3, 0.5, rng);
  });
}

function marineSnow(s: KesslerSurfaces) {
  const rng = new Rng(808);
  const position: number[] = [];
  for (let i = 0; i < 1100; i++) {
    const z = -0.15 - rng.next() * 4.25;
    const r = reach(z);
    position.push((rng.next() * 2 - 1) * r.half * 0.96, r.low + rng.next() * (r.high - r.low), z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  const mat = shared(s, 'snow', () => new THREE.PointsMaterial({
    color: 0xa9d3e2, size: 0.013, transparent: true, opacity: 0.55, depthWrite: false, fog: false,
  }));
  const points = new THREE.Points(g, mat);
  points.name = 'marineSnow';
  return points;
}

/**
 * The K12 observation window and everything beyond it. `stage1` to `stage5` are direct
 * children; each has a `stageN-organic` child. All are pivoted for contraction by scale.
 */
export function buildColony(s: KesslerSurfaces): THREE.Group {
  const g = new THREE.Group();
  g.name = 'colony';
  const wet = shared(s, 'wet', () => new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  g.add(windowRim(s), trench(wet), marineSnow(s));
  g.add(firstRock(s, wet), trappedDrill(wet), contractingFibres(wet), belongings(s, wet), greatColony(wet));
  return g;
}
