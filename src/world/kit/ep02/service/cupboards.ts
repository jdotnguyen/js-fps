import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import type { BoxSpec } from '../../types.ts';
import type { Materials } from '../../../../render/materials.ts';

/**
 * Episode 2 service corridor study: the east wall's switchgear bank from the concept painting. Seven enamelled bays run
 * z 54.22-60.94 with their door fronts at x 73.34 facing the aisle (-X); nothing reaches past x 73.20. Coordinates are
 * absolute and every transform is baked into its geometry, so the group can go straight into AoMergeBuilder. Dial faces,
 * nameplates, the danger plate, the circuit card and the lockout tag share one canvas atlas, each region its own art.
 */

export const switchgearBounds: BoxSpec = { min: [73.2, 0, 54.22], max: [73.75, 2.19, 60.94] };
const FRONT = 73.34;
const BACK = 73.73;
const S = 1024;

type Rect = readonly [number, number, number, number];
const METERS: readonly Rect[] = [
  [0, 0, 256, 256], [256, 0, 256, 256], [512, 0, 256, 256], [768, 0, 256, 256],
  [110, 839, 180, 180], [296, 839, 180, 180],
];
const plate = (i: number): Rect => [(i % 2) * 512, 256 + Math.floor(i / 2) * 96, 512, 96];
const DANGER: Rect = [0, 640, 512, 192];
const CARD: Rect = [512, 640, 512, 256];
const TAG: Rect = [0, 832, 96, 186];


/** Point a geometry's 0-1 UVs at one atlas region (2 px inset against mip bleed). */
function mapRect<T extends THREE.BufferGeometry>(geo: T, [px, py, pw, ph]: Rect): T {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (px + 2 + uv.getX(i) * (pw - 4)) / S, 1 - (py + 2 + (1 - uv.getY(i)) * (ph - 4)) / S);
  }
  return geo;
}

function paintAtlas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (!g) return null;
  const rng = new Rng(2457);
  g.fillStyle = '#2a2c2a';
  g.fillRect(0, 0, S, S);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // [legend, full scale, major divisions, needle 0-1, red zone from]
  const meters: [string, number, number, number, number][] = [
    ['VOLTS AC', 600, 6, 0.71, 0.85],
    ['AMPERES', 400, 4, 0.34, 0.8],
    ['KILOWATTS', 250, 5, 0.88, 0.82],
    ['kVAR', 120, 4, 0.52, 0.9],
    ['L1  AUX', 150, 5, 0.28, 0.83],
    ['L2  AUX', 150, 5, 0.61, 0.83],
  ];
  meters.forEach(([legend, full, steps, needle, red], i) => {
    const [left, top, size] = METERS[i]!;
    const x = 0, y = 0;
    g.save();
    g.translate(left, top);
    g.scale(size / 256, size / 256);
    const face = g.createRadialGradient(x + 128, y + 110, 20, x + 128, y + 128, 200);
    face.addColorStop(0, '#ede5cd');
    face.addColorStop(1, i === 2 ? '#b3a074' : '#cbbf9d');
    g.fillStyle = '#161716';
    g.fillRect(x, y, 256, 256);
    g.fillStyle = face;
    g.fillRect(x + 14, y + 14, 228, 228);
    const cx = x + 128, cy = y + 200, r = 150;
    const at = (t: number): number => Math.PI * (1.25 + 0.5 * t);
    g.lineWidth = 10;
    g.strokeStyle = '#b3261e';
    g.beginPath();
    g.arc(cx, cy, r - 6, at(red), at(1));
    g.stroke();
    g.strokeStyle = g.fillStyle = '#1d1d1b';
    g.font = 'bold 18px sans-serif';
    for (let k = 0; k <= steps * 5; k++) {
      const a = at(k / (steps * 5)), major = k % 5 === 0, inner = r - (major ? 22 : 12);
      g.lineWidth = major ? 3 : 1.5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.stroke();
      if (major) g.fillText(String(Math.round((full * k) / (steps * 5))), cx + Math.cos(a) * (r - 40), cy + Math.sin(a) * (r - 40));
    }
    g.font = 'bold 21px sans-serif';
    g.fillText(legend, cx, y + 150);
    g.font = '12px sans-serif';
    g.fillText('CL 1.5   TME', cx, y + 228);
    const n = at(needle);
    g.lineWidth = 3;
    g.strokeStyle = '#0d0d0d';
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(n) * (r - 8), cy + Math.sin(n) * (r - 8));
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.09)';
    g.beginPath();
    g.moveTo(x + 14, y + 14);
    g.lineTo(x + 150, y + 14);
    g.lineTo(x + 14, y + 120);
    g.fill();
    g.restore();
  });
  const plates: [string, string, string][] = [
    ['SWBD 2-E  INCOMER', '#141516', '#e9e6dc'],
    ['MCC-4  PUMP HALL', '#1d2a33', '#dfe6ea'],
    ['BUS TIE 2E / 2W', '#141516', '#e9e6dc'],
    ['AUX TRANSFORMER T2', '#e3dfd2', '#1a1a1a'],
    ['NO ENTRY WITHOUT PERMIT', '#8e1d16', '#f2ece0'],
    ['HVAC FEEDER  SPARE', '#2b3326', '#d8dccf'],
    ['AUTO    OFF    MAN', '#141516', '#e9e6dc'],
    ['LIGHTING PANEL L2E', '#3a3f44', '#e9e6dc'],
  ];
  plates.forEach(([text, bg, fg], i) => {
    const [x, y, w, h] = plate(i);
    g.fillStyle = bg;
    g.fillRect(x + 4, y + 4, w - 8, h - 8);
    g.fillStyle = '#9a9a94';
    for (const sx of [x + 20, x + w - 20]) {
      g.beginPath();
      g.arc(sx, y + h / 2, 6, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = fg;
    g.font = 'bold 40px sans-serif';
    g.fillText(text, x + w / 2, y + h / 2 + 2, w - 76);
  });
  {
    const [x, y, w, h] = DANGER;
    g.fillStyle = '#e2b623';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#111';
    g.fillRect(x + 10, y + 10, w - 20, 66);
    g.font = 'bold 44px sans-serif';
    g.fillText('480 V  3 PHASE', x + w / 2, y + 112);
    g.font = 'bold 24px sans-serif';
    g.fillText('ISOLATE BEFORE OPENING', x + w / 2, y + 160);
    g.fillStyle = '#e2b623';
    g.font = 'bold 54px sans-serif';
    g.fillText('DANGER', x + w / 2, y + 45);
  }
  {
    const [x, y, w] = CARD;
    g.fillStyle = '#ddd3b6';
    g.fillRect(x, y, w, 256);
    g.strokeStyle = '#8b97a8';
    g.lineWidth = 2;
    for (let k = 1; k < 8; k++) {
      g.beginPath();
      g.moveTo(x + 10, y + k * 30 + 12);
      g.lineTo(x + w - 10, y + k * 30 + 12);
      g.stroke();
    }
    g.textAlign = 'left';
    g.fillStyle = '#1a1a1a';
    g.font = 'bold 22px sans-serif';
    g.fillText('CCT   LOAD                 RATING', x + 16, y + 24);
    g.fillStyle = '#23304a';
    g.font = 'italic 23px serif';
    ['1  LTG PNL L2E      20A', '2  PUMP P-7       32A', '3  VENT FAN 3     16A', '4  DECON HEAT    40A', '5  COMMS UPS      20A', '6  SPARE', '7  ---']
      .forEach((t, k) => g.fillText(t, x + 16 + rng.next() * 8, y + 57 + k * 30));
    g.lineWidth = 2;
    g.strokeStyle = '#23304a';
    g.beginPath();
    g.moveTo(x + 20, y + 147);
    g.lineTo(x + 250, y + 141);
    g.stroke();
    g.fillText('FAN 3 TRIPS - SEE R.H.', x + 230, y + 147);
    g.textAlign = 'center';
  }
  {
    const [x, y, w, h] = TAG;
    const tg = g.createLinearGradient(x, y, x + w, y + h);
    tg.addColorStop(0, '#e6c35a');
    tg.addColorStop(1, '#c29b3a');
    g.fillStyle = tg;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#a9842a';
    g.beginPath();
    g.arc(x + w / 2, y + 16, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2a2c2a';
    g.beginPath();
    g.arc(x + w / 2, y + 16, 5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#9b1b14';
    g.font = 'bold 15px sans-serif';
    g.fillText('DO NOT', x + w / 2, y + 42);
    g.fillText('OPERATE', x + w / 2, y + 58);
    g.textAlign = 'left';
    g.fillStyle = '#2b2f3e';
    g.font = 'italic 13px serif';
    ['No. PM-457', 'DATE 14/10', 'BY  R.H.', 'BRKR 2E-4'].forEach((t, k) => g.fillText(t, x + 8, y + 88 + k * 22));
  }
  for (let k = 0; k < 2600; k++) {
    g.fillStyle = `rgba(${rng.next() < 0.5 ? '64,46,24' : '18,18,16'},${(0.04 + rng.next() * 0.16).toFixed(2)})`;
    g.fillRect(rng.next() * S, rng.next() * S, 1 + rng.next() * 4, 1 + rng.next() * 3);
  }
  return c;
}

export function cupboards(m: Materials): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ep02ServiceSwitchgear';
  const enamel = (name: string, hex: number, metalness: number): THREE.MeshStandardMaterial => {
    const e = m.steelBrushed.clone();
    e.name = name;
    e.color.setHex(hex);
    e.metalness = metalness;
    e.roughness = 0.73;
    return e;
  };
  const olive = enamel('switchgearOlive', 0x899181, 0.24);
  const slate = enamel('switchgearSlate', 0x737e84, 0.31);
  const putty = enamel('switchgearPutty', 0x989588, 0.26);
  const galv = enamel('switchgearGalv', 0x8a877c, 0.85);
  galv.emissive.set(0x9b8976);
  galv.emissiveIntensity = 0.043;
  const canvas = paintAtlas();
  const atlas = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (atlas) {
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.anisotropy = 4;
  }
  const print = new THREE.MeshStandardMaterial({
    map: atlas, emissiveMap: atlas, emissive: 0xffe9c9, emissiveIntensity: 0.095,
    roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide,
  });
  print.name = 'switchgearPrint';
  const lamp = (hex: number, intensity: number): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({ color: 0x140a04, emissive: hex, emissiveIntensity: intensity, roughness: 0.25 });
  const amber = lamp(0xff9e25, 0.88), red = lamp(0xff3718, 0.71), green = lamp(0xb29a56, 0.25);

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material): void => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  };
  const box = (mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void =>
    add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat);
  const rod = (mat: THREE.Material, r: number, x0: number, x1: number, y: number, z: number, seg = 16): void =>
    add(new THREE.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z), mat);
  const decal = (r: Rect, w: number, h: number, y: number, z: number, x = FRONT - 0.005): void =>
    add(mapRect(new THREE.PlaneGeometry(w, h), r).rotateY(-Math.PI / 2).translate(x, y, z), print);
  const door = (mat: THREE.Material, z0: number, z1: number, y0: number, y1: number, hinge: number): void => {
    box(mat, FRONT, FRONT + 0.02, y0, y1, z0 + 0.016, z1 - 0.016);
    for (const y of [y0 + 0.14, y1 - 0.14]) {
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.102, 8).translate(FRONT - 0.009, y, hinge), galv);
      for (const dz of [z0 + 0.034, z1 - 0.034]) rod(galv, 0.009, FRONT - 0.008, FRONT, y, dz, 6);
    }
  };
  const louver = (z0: number, z1: number, y0: number, y1: number): void => {
    box(m.black, FRONT - 0.003, FRONT, y0, y1, z0, z1);
    for (const s of [-1, 1]) {
      box(galv, FRONT - 0.016, FRONT, s < 0 ? y0 - 0.018 : y1, s < 0 ? y0 : y1 + 0.018, z0 - 0.018, z1 + 0.018);
      box(galv, FRONT - 0.016, FRONT, y0, y1, s < 0 ? z0 - 0.018 : z1, s < 0 ? z0 : z1 + 0.018);
    }
    for (let y = y0 + 0.024; y < y1 - 0.01; y += 0.03) add(new THREE.BoxGeometry(0.022, 0.003, z1 - z0).rotateZ(0.6).translate(FRONT - 0.012, y, (z0 + z1) / 2), galv);
  };
  const latch = (y: number, z: number): void => {
    rod(m.steel, 0.02, FRONT - 0.012, FRONT, y, z);
    box(m.steel, FRONT - 0.03, FRONT - 0.012, y - 0.008, y + 0.008, z - 0.03, z + 0.03);
  };
  const pull = (y: number, z: number, len: number): void => {
    for (const s of [-1, 1]) box(m.steel, FRONT - 0.05, FRONT, y + (s * len) / 2 - 0.012, y + (s * len) / 2 + 0.012, z - 0.008, z + 0.008);
    add(new THREE.CylinderGeometry(0.012, 0.012, len + 0.03, 10).translate(FRONT - 0.058, y, z), galv);
  };
  const lever = (y: number, z: number): void => {
    box(m.steel, FRONT - 0.008, FRONT, y - 0.11, y + 0.11, z - 0.03, z + 0.03);
    box(m.black, FRONT - 0.009, FRONT - 0.008, y - 0.085, y + 0.085, z - 0.016, z + 0.016);
    box(galv, FRONT - 0.03, FRONT - 0.009, y - 0.02, y + 0.075, z - 0.011, z + 0.011);
    rod(m.steel, 0.006, FRONT - 0.03, FRONT - 0.008, y - 0.06, z, 8);
  };
  const meter = (i: number, y: number, z: number, size: number): void => {
    const h = size / 2 + 0.015;
    box(m.black, FRONT - 0.035, FRONT, y - h, y + h, z - h, z + h);
    decal(METERS[i]!, size, size, y, z, FRONT - 0.040);
    for (const s of [-1, 1]) {
      box(m.steel, FRONT - 0.042, FRONT - 0.035, y + s * (h - 0.006) - 0.006, y + s * (h - 0.006) + 0.006, z - h, z + h);
      box(m.steel, FRONT - 0.042, FRONT - 0.035, y - h, y + h, z + s * (h - 0.006) - 0.006, z + s * (h - 0.006) + 0.006);
    }
  };
  const pilot = (y: number, z: number, lens: THREE.Material): void => {
    rod(m.steel, 0.022, FRONT - 0.014, FRONT, y, z);
    rod(lens, 0.015, FRONT - 0.03, FRONT - 0.014, y, z, 12);
    add(new THREE.SphereGeometry(0.015, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2).translate(FRONT - 0.03, y, z), lens);
  };
  const breakers = (y: number, z0: number, states: string): void => {
    [...states].forEach((st, k) => {
      const z = z0 + k * 0.12;
      box(m.black, FRONT - 0.02, FRONT, y - 0.05, y + 0.05, z - 0.022, z + 0.022);
      add(new THREE.BoxGeometry(0.035, 0.012, 0.016).rotateZ(st === '1' ? -0.5 : st === '0' ? 0.5 : 0).translate(FRONT - 0.035, y, z), m.steel);
      if (st === 't') box(red, FRONT - 0.021, FRONT - 0.02, y - 0.04, y - 0.025, z - 0.01, z + 0.01);
    });
  };

  // Carcasses, stepped drip caps, recessed plinths, conduit drops and the galvanised strips between bays.
  const edges = [54.22, 55.24, 56.18, 57.22, 58.62, 59.36, 60.28, 60.94];
  const tops = [2.06, 1.98, 2.02, 2.1, 2.06, 2.02, 1.96];
  const mats = [olive, slate, putty, olive, slate, putty, olive];
  for (let i = 0; i < 7; i++) {
    const z0 = edges[i]!, z1 = edges[i + 1]!, top = tops[i]!, mat = mats[i]!;
    box(m.black, FRONT + 0.06, BACK, 0, 0.09, z0, z1);
    box(mat, FRONT + 0.02, BACK, 0.09, top - 0.035, z0, z1);
    box(mat, FRONT - 0.012, BACK, top - 0.035, top, z0, z1);
    add(new THREE.CylinderGeometry(0.018, 0.018, 2.14 - top, 10).translate(73.62, (top + 2.14) / 2, (z0 + z1) / 2), galv);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 6).translate(73.62, top + 0.0125, (z0 + z1) / 2), m.steel);
    if (i > 0) box(galv, FRONT - 0.003, FRONT + 0.02, 0.09, Math.min(top, tops[i - 1]!) - 0.035, z0 - 0.009, z0 + 0.009);
  }

  // The auxiliary pair faces the Comms turn and has its own scales and needles.
  door(olive, 54.22, 54.73, 0.12, 1.98, 54.238);
  door(olive, 54.73, 55.24, 0.12, 1.98, 55.222);
  pull(1.05, 54.69, 0.22);
  pull(1.05, 54.77, 0.22);
  louver(54.34, 54.62, 0.22, 0.58);
  louver(54.84, 55.12, 0.22, 0.58);
  decal(plate(7), 0.3, 0.056, 1.8, 54.475);
  decal(plate(5), 0.3, 0.056, 1.898, 54.985);
  meter(4, 1.719, 54.88, 0.154);
  meter(5, 1.719, 55.09, 0.154);
  box(galv, FRONT - 0.008, FRONT, 1.439, 1.546, 54.817, 55.153);
  [m.black, green, m.black, amber].forEach((lens, k) => pilot(1.493, 54.86 + k * 0.083, lens));
  box(m.steel, FRONT - 0.006, FRONT, 1.073, 1.347, 54.87, 55.103);
  rod(galv, 0.054, FRONT - 0.032, FRONT, 1.213, 54.986);
  add(new THREE.CylinderGeometry(0.016, 0.021, 0.141, 10)
    .rotateX(0.78).translate(FRONT - 0.046, 1.167, 54.94), m.black);
  for (const y of [1.095, 1.326]) {
    for (const z of [54.89, 55.083]) rod(galv, 0.01, FRONT - 0.014, FRONT - 0.006, y, z, 6);
  }
  // Paired rigid conduit drops mark the joint between feed and transformer.
  for (const z of [55.267, 55.338]) {
    add(new THREE.CylinderGeometry(0.022, 0.022, 2.09, 12).translate(73.283, 1.056, z), galv);
    for (const y of [0.195, 0.89, 1.287, 1.86, 2.09]) {
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.044, 12).translate(73.283, y, z), m.steel);
      box(m.steel, 73.282, FRONT, y - 0.012, y + 0.012, z - 0.028, z + 0.028);
    }
  }
  box(galv, 73.257, 73.46, 2.111, 2.134, 55.236, 55.369);
  // Bay 2: transformer metering cabinet, lower than its neighbours.
  door(slate, 55.24, 56.18, 0.12, 1.9, 55.258);
  meter(2, 1.6, 55.71, 0.2);
  pilot(1.38, 55.6, green);
  pilot(1.38, 55.71, amber);
  pilot(1.38, 55.82, m.black);
  decal(plate(3), 0.32, 0.06, 1.82, 55.71);
  latch(1.5, 56.08);
  latch(0.62, 56.08);
  louver(55.38, 56.04, 0.22, 0.8);
  // Bay 3: stacked access doors under a permit warning.
  door(putty, 56.18, 57.22, 1.1, 1.94, 57.202);
  door(putty, 56.18, 57.22, 0.12, 1.06, 57.202);
  lever(1.5, 56.29);
  lever(0.62, 56.29);
  decal(plate(4), 0.42, 0.079, 1.82, 56.74);
  louver(56.42, 57.02, 0.22, 0.5);
  // Bay 4: incomer instruments, pilot row, selector and the locked-out lower door.
  door(olive, 57.22, 58.62, 1.2, 2.02, 58.602);
  door(olive, 57.22, 58.62, 0.12, 1.16, 58.602);
  decal(plate(0), 0.36, 0.068, 1.975, 58.04);
  meter(0, 1.79, 58.24, 0.22);
  meter(1, 1.79, 57.88, 0.22);
  [amber, red, amber, green].forEach((lens, k) => pilot(1.53, 58.34 - k * 0.14, lens));
  decal(plate(6), 0.2, 0.038, 1.56, 57.56);
  rod(m.steel, 0.06, FRONT - 0.008, FRONT, 1.42, 57.56, 24);
  rod(m.black, 0.026, FRONT - 0.03, FRONT - 0.008, 1.42, 57.56);
  add(new THREE.BoxGeometry(0.03, 0.15, 0.026).rotateX(0.6).translate(FRONT - 0.045, 1.42, 57.56), m.black);
  latch(1.66, 57.33);
  lever(1.0, 57.4);
  decal(DANGER, 0.4, 0.15, 0.94, 58.04);
  louver(57.64, 58.46, 0.22, 0.56);
  box(galv, FRONT - 0.003, FRONT, 0.13, 0.18, 57.25, 58.59);
  // The lockout hasp stays at the lever. Its curled service card hangs
  // from the wire hook beneath the feeder's upper conduit clamp.
  add(new THREE.TorusGeometry(0.022, 0.003, 6, 20).translate(FRONT - 0.035, 0.92, 57.4), m.steel);
  add(new THREE.TorusGeometry(0.028, 0.003, 6, 20).translate(73.26, 1.257, 55.338), galv);
  const tag = mapRect(new THREE.PlaneGeometry(0.105, 0.204, 4, 12).translate(0, -0.102, 0), TAG);
  const p = tag.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = -p.getY(i) / 0.204, u = p.getX(i) / 0.0525;
    p.setZ(i, 0.055 * t * t + 0.007 * u * u + 0.012 * t * u);
  }
  tag.rotateZ(0.09).rotateY(-Math.PI / 2 + 0.7).translate(73.273, 1.246, 55.338);
  tag.computeVertexNormals();
  add(tag, print);
  // Bay 5: tall motor-control door with a screwed inspection hatch.
  door(slate, 58.62, 59.36, 0.12, 1.98, 59.342);
  pull(1.05, 58.72, 0.26);
  decal(plate(1), 0.3, 0.056, 1.8, 59.0);
  box(slate, FRONT - 0.008, FRONT, 1.25, 1.5, 58.86, 59.16);
  for (const [y, z] of [[1.27, 58.88], [1.27, 59.14], [1.48, 58.88], [1.48, 59.14]] as const) rod(m.steel, 0.006, FRONT - 0.012, FRONT - 0.008, y, z, 6);
  louver(58.76, 59.22, 0.22, 0.46);
  // Bay 6: bus tie breakers on an open deadfront, one tripped.
  door(putty, 59.36, 60.28, 1.3, 1.94, 59.378);
  breakers(1.77, 59.52, '11t101');
  breakers(1.55, 59.52, '101100');
  decal(plate(2), 0.3, 0.056, 1.385, 59.82);
  door(putty, 59.36, 60.28, 0.12, 1.26, 59.378);
  meter(3, 1.06, 59.62, 0.16);
  decal(CARD, 0.26, 0.13, 0.8, 59.88);
  lever(0.78, 60.17);
  louver(59.5, 60.14, 0.22, 0.46);
  // Bay 7: plain end cabinet at the hero's shoulder.
  door(olive, 60.28, 60.94, 0.12, 1.88, 60.922);
  latch(1.5, 60.38);
  latch(0.7, 60.38);
  louver(60.4, 60.82, 0.22, 0.62);
  louver(60.4, 60.82, 1.52, 1.72);

  // Conduits over the bank: two rigid runs with couplings and wall straps, and one sagging flex drop into bay 2.
  const mid = (54.22 + 60.94) / 2, run = 60.94 - 54.22;
  add(new THREE.CylinderGeometry(0.032, 0.032, run, 16).rotateX(Math.PI / 2).translate(73.44, 2.145, mid), galv);
  add(new THREE.CylinderGeometry(0.038, 0.038, run, 16).rotateX(Math.PI / 2).translate(73.62, 2.14, mid), galv);
  for (const z of [54.9, 56.4, 57.9, 59.4]) {
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 16).rotateX(Math.PI / 2).translate(73.44, 2.145, z + 0.3), m.steel);
    add(new THREE.CylinderGeometry(0.041, 0.041, 0.05, 16).rotateX(Math.PI / 2).translate(73.62, 2.14, z), m.steel);
    box(m.steel, 73.4, BACK, 2.172, 2.178, z + 0.7, z + 0.73);
  }
  const flex = new THREE.CatmullRomCurve3([
    new THREE.Vector3(73.44, 2.12, 55.05),
    new THREE.Vector3(73.4, 2.05, 55.3),
    new THREE.Vector3(73.41, 2.0, 55.45),
    new THREE.Vector3(73.5, 1.985, 55.56),
  ]);
  add(new THREE.TubeGeometry(flex, 24, 0.014, 8), m.cable);
  return group;
}
