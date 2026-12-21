/** Signals wing, Deck 9. Shared desk pattern, three generations of recorder and the reception fittings.
 * Static parts go to the room batch. Only powered glass keeps its own material through the surge. */
import * as THREE from 'three';
import { canvasTex, hash } from './conservatory.ts';
import { ceilingHousing } from './detail.ts';
import { conduitFerrule } from './ceilingServices.ts';
import { inspectionStrip } from './lightFixtures.ts';
import { directoryPlate } from './stationSigns.ts';
import { privacyPane, privacyWindow } from './privacyWindow.ts';
import { deskKeyboard, deskTerminal, taskLamp } from './deskEquipment.ts';
import { deskHeight, receptionPlate, serviceDesk } from './serviceDesk.ts';
import { at, MergeBuilder, pipe, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { floorPolish, patina } from './wornFinish.ts';
import { PieceBuilder, type PieceDef, type PieceParams } from './types.ts';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const paint = (color: number, roughness = 0.54, metalness = 0.22) => {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  mat.userData.flat = true;
  return mat;
};
const enamel = paint(0x35474a);
const olive = paint(0x747764);
const charcoal = paint(0x1b2020);
const brass = paint(0xc4a472, 0.38, 0.62);
const steel = paint(0xb3b5ac, 0.33, 0.68);
const cream = paint(0xe0ceb0);
const walnut = paint(0x7c4932, 0.39, 0.04);
const rubber = paint(0x13151a, 0.86, 0.04);
const orange = paint(0xc85d2a, 0.56, 0.05);

function powered(b: PieceBuilder, name: string, color: number, strength: number, map?: THREE.Texture) {
  const mat = new THREE.MeshStandardMaterial({
    color: map ? 0x91918f : 0x302d27, roughness: 0.32, emissive: color, emissiveIntensity: strength,
    ...(map && { map, emissiveMap: map }),
  });
  return powerMaterial(b, name, mat);
}

function powerMaterial(b: PieceBuilder, name: string, mat: THREE.MeshStandardMaterial) {
  const strength = mat.emissiveIntensity;
  mat.name = 'signals-' + name;
  b.on('signals:dark', (p) => { mat.emissiveIntensity = (p as { dark: boolean }).dark ? 0 : strength; });
  b.on('level:reset', () => { mat.emissiveIntensity = strength; });
  return mat;
}

function face(b: PieceBuilder, w: number, h: number, x: number, y: number, z: number, map: THREE.Texture) {
  b.add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.62 }), at(x, y, z, 0, PI));
}

function dial(b: PieceBuilder, x: number, y: number, z: number, radius: number, mat: THREE.Material) {
  b.add(new THREE.CylinderGeometry(radius, radius, 0.024, 16), mat, at(x, y, z, PI / 2));
}

/** Both desks show the same held calls. The exchange can patch them, reception can only see the hold. */
function deskScreen(b: PieceBuilder, reception: boolean) {
  const draw = (ctx: CanvasRenderingContext2D, patched: readonly number[] = []) => {
    ctx.fillStyle = '#061615';
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = '#91e2b0';
    ctx.font = 'bold 25px monospace';
    ctx.fillText(reception ? 'RECEPTION    /    09' : 'EXCHANGE    /    09', 26, 43);
    ctx.fillRect(26, 59, 460, 3);
    ctx.font = 'bold 54px monospace';
    ctx.fillStyle = '#ffc27d';
    ctx.fillText('07 HELD', 25, 126);
    ctx.font = 'bold 25px monospace';
    for (let i = 1; i <= 7; i++) {
      const x = 26 + (i - 1) * 67;
      ctx.fillStyle = patched.includes(i) ? '#91e2b0' : '#ffc27d';
      ctx.fillRect(x, 156, 54, 10);
      ctx.fillText('0' + i, x + 10, 204);
    }
    ctx.fillStyle = '#91e2b0';
    ctx.fillText(reception ? 'RELEASE AT SURFACE RELAY' : 'PATCHED   ' + patched.length + ' / 7', 26, 277);
    ctx.fillStyle = 'rgba(0, 8, 6, 0.26)';
    for (let y = 0; y < 320; y += 4) ctx.fillRect(0, y, 512, 1);
  };
  const screen = canvasTex(512, 320, draw);
  if (screen instanceof THREE.CanvasTexture) {
    const ctx = (screen.image as HTMLCanvasElement).getContext('2d')!;
    b.on('signals:board', payload => {
      draw(ctx, (payload as { patched: number[] }).patched);
      screen.needsUpdate = true;
    });
  }
  // Keep the text on the phosphor alone so even a flashlight cannot read it after the surge.
  const display = powered(b, 'queue', 0xffffff, 1.1);
  display.color.setHex(0x071112);
  display.emissiveMap = screen;
  return display;
}

/** The Signals adapter owns the board events and power cycle. */
function dutyDesk(p: PieceParams) {
  const b = new PieceBuilder();
  const reception = !!p.exec;
  serviceDesk(b, reception);
  taskLamp(b, reception ? -0.562 : -0.76, deskHeight, 0.166, powered(b, 'desk-reflector', 0xffc375, 1.6));
  deskTerminal(b, deskHeight, powered(b, 'crt', 0x37604c, 0.22), deskScreen(b, reception));
  deskKeyboard(b, deskHeight + (reception ? 0.0043 : 0));
  if (reception) receptionPlate(b, 0, deskHeight, 0.359);
  return b.build();
}

/** Dual full-track recorder. Reels are nested open metal rings over the exposed tape. */
function reelBank() {
  const b = new PieceBuilder();
  b.solid(-0.525, 0, -0.53, 0.525, 2.61, 0, 'metal');
  b.add(rounded(1.05, 2.61, 0.41, 0.023, 1), charcoal, at(0, 1.305, -0.205));
  const meters = new MergeBuilder();
  const amber = powered(b, 'meter', 0xffab50, 0.56);
  // The cabinet and the meters share local power even on station backup.
  let inExchange = false;
  let quiet = false;
  let contact = 4;
  const running = () => inExchange && !quiet && amber.emissiveIntensity > 0;
  b.on('room:entered', p => { inExchange = (p as { id: string }).id === 'E02_signals_exchange'; });
  b.on('signals:step', p => { quiet = (p as { step: string }).step === 'stitching'; });
  b.on('level:reset', () => { quiet = false; contact = 4; });
  b.soundLoop({ sound: 'signalsTape', pos: [0, 1.51, -0.53], gain: 0.54, cutoff: 3400,
    maxDist: 15, reverb: 0.16, active: running });
  b.tick((t, dt) => {
    if (!running() || (contact -= dt) > 0) return;
    b.soundAt('relayClick', [0, 1.72, -0.52], { gain: 0.48, reverb: 0.17, maxDist: 11 });
    contact = 10 + 4 * Math.sin(t * 1.31);
  });
  for (const s of [-1, 1]) {
    b.add(slab(0.038, 2.53, 0.09), enamel, at(0.499 * s, 1.305, -0.421));
    for (let k = 0; k < 10; k++) dial(b, 0.499 * s, 0.139 + 0.257 * k, -0.46, 0.011, steel);
  }
  for (const offset of [0.14, 1.36]) {
    b.add(rounded(0.922, 1.161, 0.055, 0.018, 1), olive, at(0, offset + 0.58, -0.425));
    b.add(slab(0.871, 0.318, 0.029), enamel, at(0, offset + 0.328, -0.456));
    for (let i = 0; i < 17; i++) b.add(slab(0.023, 0.082, 0.014), charcoal, at(0.049 * (i - 8), offset + 0.076, -0.456));
    for (const s of [-1, 1]) {
      const x = 0.205 * s;
      const y = offset + 0.907;
      dial(b, x, y, -0.462, 0.19, brass);
      dial(b, x, y, -0.481, s === 1 ? 0.159 : 0.138, rubber);
      b.add(new THREE.RingGeometry(0.145, 0.19, 32), steel, at(x, y, -0.499, 0, PI));
      for (let i = 0; i < 3; i++) {
        const a = i * PI * 2 / 3 + offset * s;
        b.add(slab(0.098, 0.148, 0.01), steel, at(x - 0.078 * Math.sin(a), y + 0.078 * Math.cos(a), -0.499, 0, 0, a));
      }
      dial(b, x, y, -0.498, 0.086, steel);
      dial(b, x, y, -0.512, 0.048, charcoal);
      dial(b, x, y, -0.521, 0.024, brass);
      dial(b, x, y - 0.296, -0.468, 0.042, rubber);
      dial(b, x, y - 0.296, -0.488, 0.019, steel);
      const mx = x * 0.59;
      const my = offset + 0.386;
      b.add(slab(0.218, 0.139, 0.025), charcoal, at(mx, my, -0.473));
      meters.add(slab(0.188, 0.103, 0.008), amber, at(mx, my, -0.489));
      for (let i = -4; i <= 4; i++) b.add(slab(0.004, 0.019, 0.008), rubber, at(mx + i * 0.019, my + 0.032 - i * i * 0.001, -0.494));
      b.add(slab(0.006, 0.075, 0.009), rubber, at(mx + 0.017, my - 0.014, -0.496, 0, 0, -0.49));
      dial(b, 0.336 * s, my, -0.48, 0.052, brass);
      dial(b, 0.336 * s, my, -0.495, 0.043, rubber);
    }
    for (let i = -3; i <= 3; i++) b.add(slab(0.061, 0.053, 0.041), i === -3 ? orange : cream, at(i * 0.075, offset + 0.238, -0.482));
    b.add(slab(0.443, 0.011, 0.029), rubber, at(0, offset + 0.57, -0.473));
    b.add(rounded(0.228, 0.143, 0.072, 0.014, 1), enamel, at(0, offset + 0.612, -0.477));
  }
  b.dynamic(meters.build('signals-vu-meters'));
  return b.build();
}

/** Matching receiver cabinets and the listening counter. The ordinary control bank stays lit in a power cut. */
function receiver(p: PieceParams) {
  const b = new PieceBuilder();
  const desk = p.counter === true;
  const w = desk ? 3 : 1.8;
  const h = desk ? 0.9 : Number(p.height ?? 1);
  const z = desk ? 0.4 : 0;
  const d = desk ? 0.88 : 0.6;
  const front = z - d;
  b.solid(-w / 2, 0, front, w / 2, desk ? 1 : h, z, 'metal');
  b.add(rounded(w, h - 0.05, d - 0.081, 0.018, 1), charcoal, at(0, (h - 0.05) / 2, z - (d - 0.081) / 2));
  b.add(rounded(w, 0.05, d, 0.01, 1), steel, at(0, h - 0.025, z - d / 2));
  const bank = new MergeBuilder();
  const amber = powered(b, 'tuner', 0xffb657, 0.5);
  const count = desk ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) * 0.5) * w / count;
    const y = h - 0.204;
    b.add(slab(w / count - 0.035, 0.265, 0.047), olive, at(x, y, front + 0.067));
    bank.add(slab(0.36, 0.076, 0.013), amber, at(x, y + 0.035, front + 0.029));
    for (let k = -8; k <= 8; k++) {
      b.add(slab(0.004, k % 4 ? 0.017 : 0.04, 0.009), charcoal, at(x + k * 0.02, y + 0.052, front + 0.019));
    }
    for (const s of [-1, 1]) {
      dial(b, x + s * 0.287, y, front + 0.033, 0.071, brass);
      dial(b, x + s * 0.287, y, front + 0.014, 0.058, rubber);
    }
    for (let k = -2; k <= 2; k++) b.add(slab(0.049, 0.038, 0.041), k === -2 ? orange : cream, at(x + k * 0.062, y - 0.068, front + 0.026));
    b.add(slab(w / count - 0.035, y - 0.246, 0.047), enamel, at(x, (y - 0.078) / 2, front + 0.067));
    for (let k = 0; k < 6; k++) b.add(slab(0.5, 0.016, 0.009), rubber, at(x, 0.171 + 0.036 * k, front + 0.042));
  }
  if (desk) {
    b.add(rounded(2.79, 0.04, 0.284, 0.01), olive, at(0, 0.92, -0.18));
    const phosphor = powered(b, 'oscilloscope', 0x79c7a4, 0.46);
    for (const x of [-0.94, 0, 0.94]) {
      b.add(rounded(0.836, 0.465, 0.339, 0.035, 1), olive, at(x, 1.134, 0.208));
      b.add(rounded(0.512, 0.374, 0.062, 0.028, 1), rubber, at(x + 0.096, 1.136, 0.04));
      bank.add(rounded(0.457, 0.32, 0.082, 0.04), phosphor, at(x + 0.096, 1.136, 0.02));
      for (const y of [1.032, 1.187]) {
        dial(b, x - 0.274, y, 0.028, 0.063, brass);
        dial(b, x - 0.274, y, 0.008, 0.052, rubber);
      }
    }
  }
  b.dynamic(bank.build('signals-receivers'));
  return b.build();
}

/** The outboard inspection camera. Its feed and the recorder meters cut out with the wing. */
function inspectionMonitor() {
  const b = new PieceBuilder();
  const feed = canvasTex(960, 512, (ctx) => {
    const sea = ctx.createRadialGradient(615, 12, 32, 545, 88, 750);
    sea.addColorStop(0, '#53a59d'); sea.addColorStop(0.6, '#17616a'); sea.addColorStop(1, '#071d2a');
    ctx.fillStyle = sea; ctx.fillRect(0, 0, 960, 512);
    ctx.fillStyle = '#0e3840';
    for (const x of [388, 523]) ctx.fillRect(x, 0, 31, 512);
    ctx.lineWidth = 19; ctx.strokeStyle = '#0e3840';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(470 + s * 80, 183); ctx.lineTo(470 + s * 230, 512); ctx.stroke();
    }
    for (let k = 0; k < 2; k++) {
      const y = k * 187 + 67;
      ctx.fillRect(312, y, 312, 19);
      ctx.fillRect(312, y - 44, 312, 5);
      for (let i = 0; i < 14; i++) ctx.fillRect(312 + 23.7 * i, y - 44, 4, 44);
    }
    ctx.fillRect(359, 85, 221, 103);
    ctx.fillStyle = '#33767a'; ctx.fillRect(382, 108, 162, 41);
    for (const x of [336, 587]) {
      const glow = ctx.createRadialGradient(x, 272, 2, x, 272, 57);
      glow.addColorStop(0, '#ffedaa'); glow.addColorStop(0.1, '#eebb74'); glow.addColorStop(1, '#edac4700');
      ctx.fillStyle = glow; ctx.fillRect(x - 57, 215, 114, 114);
    }
    for (let i = 0; i < 3300; i++) {
      ctx.fillStyle = 'rgba(192,239,219,' + (0.034 + hash(i + 541) * 0.32) + ')';
      ctx.fillRect(hash(i) * 960, hash(i + 617) * 512, 1 + 3 * hash(i + 6), 1 + 4 * hash(i + 8));
    }
    ctx.fillStyle = 'rgba(0,10,14,0.22)';
    for (let y = 0; y < 512; y += 4) ctx.fillRect(0, y, 960, 1);
    ctx.fillStyle = '#a6d8bf'; ctx.font = 'bold 22px monospace'; ctx.fillText('09   /   RELAY', 30, 478);
  });
  b.add(rounded(2.85, 1.65, 0.168, 0.08), enamel, at(0, 1.93, -0.078));
  b.add(rounded(2.68, 1.47, 0.102, 0.05), rubber, at(0, 1.93, -0.148));
  const glass = powered(b, 'outboard', 0xffffff, 0.78, feed);
  b.dynamic(b.add(new THREE.PlaneGeometry(2.55, 1.36), glass, at(0, 1.93, -0.205, 0, PI)));
  for (const s of [-1, 1]) {
    for (let i = -3; i <= 3; i++) dial(b, 1.37 * s, 1.93 + i * 0.224, -0.172, 0.018, steel);
  }
  return b.build();
}

/** Brass lettering on the director's floor, painted enamel and wired conduit in the maintenance hall. */
function directory(p: PieceParams) {
  const b = new PieceBuilder();
  const office = !!p.exec;
  directoryPlate(b, office ? 1.73 : 1.16, office ? 1.865 : 1.749, 'THALASSA    /    09',
    office ? 'Director’s Office' : '←   EXCHANGE',
    office ? 'BY APPOINTMENT ONLY' : 'SIGNALS     /     SURFACE RELAY', office);
  if (!office) {
    for (let i = 0; i < 6; i++) {
      const x = 0.55 - 0.074 * i;
      const top = 2.33 + 0.078 * i;
      b.add(pipe([V(x, 1.8, -0.032), V(x, top - 0.18, -0.05), V(x + 0.16, top, -0.064),
        V(1.88 - i * 0.046, top, -0.072), V(2.08 - i * 0.046, top - 0.21, -0.089),
        V(2.08 - i * 0.046, 2.03, -0.11)], 0.024, 1, 12), [rubber, steel, orange][i % 3]!);
      conduitFerrule(b, at(x, 2.045, -0.042), 0.024, steel, rubber);
    }
    for (const x of [0.91, 1.39]) {
      b.add(rounded(0.055, 0.518, 0.031, 0.007, 1), enamel, at(x, 2.53, -0.108));
      for (const y of [2.298, 2.761]) dial(b, x, y, -0.12, 0.012, steel);
    }
  }
  return b.build();
}

/** Two original holiday prints made with the same screen inks, sea and offset wear. */
function holidayPrint(p: PieceParams) {
  const b = new PieceBuilder();
  const sail = p.sail === true;
  const poster = canvasTex(512, 720, (ctx) => {
    const shape = (ink: string, ...corners: [number, number][]) => {
      ctx.fillStyle = ink; ctx.beginPath();
      for (const [x, y] of corners) ctx.lineTo(x, y);
      ctx.closePath(); ctx.fill();
    };
    ctx.fillStyle = '#f0dfba'; ctx.fillRect(0, 0, 512, 720);
    ctx.save();
    ctx.beginPath(); ctx.rect(23, 22, 466, 565); ctx.clip();
    const sky = ctx.createLinearGradient(0, 0, 0, 402);
    sky.addColorStop(0, sail ? '#577185' : '#387da1'); sky.addColorStop(1, '#f1c899');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 400);
    ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.arc(sail ? 139 : 336, 196, 84, 0, 2 * PI); ctx.fill();
    for (let i = 0; i < 22; i++) ctx.fillRect(hash(i) * 512, 162 + hash(i + 10) * 110, hash(i + 30) * 117, 2 + hash(i + 42) * 7);
    shape('#678897', [0, 296], [113, 371], [274, 299], [347, 319], [421, 254], [512, 217], [512, 404], [0, 407]);
    shape('#37546b', [0, 298], [121, 340], [210, 386], [303, 392], [434, 322], [512, 241], [512, 420], [0, 432]);
    ctx.fillStyle = sail ? '#266178' : '#26838f'; ctx.fillRect(0, 395, 512, 205);
    for (let i = 0; i < 106; i++) {
      ctx.fillStyle = ['#eac688', '#387498', '#589c9b', '#efddb1'][i % 4]!;
      ctx.fillRect(hash(i + 490) * 512, 398 + hash(i + 127) * 189, 4 + hash(i + 97) * 44, 1 + hash(i + 39) * 3);
    }
    if (sail) {
      for (let i = 0; i < 29; i++) {
        const x = 321 + hash(i + 7) * 181;
        const y = 348 - 0.52 * (x - 321) + hash(i + 48) * 31;
        ctx.fillStyle = i % 2 ? '#dd9967' : '#ffe2b3'; ctx.fillRect(x, y - 39, 37, 42);
        ctx.fillStyle = '#985646'; ctx.fillRect(x - 2, y - 42, 41, 6);
        ctx.fillStyle = '#47555d'; ctx.fillRect(x + 9, y - 28, 8, 13);
      }
      shape('#f6e9c7', [162, 253], [168, 477], [66, 477]);
      shape('#e7a967', [179, 302], [179, 470], [248, 455]);
      shape('#302c33', [59, 482], [264, 473], [231, 504], [91, 504]);
      shape('#e4d4ae', [0, 519], [124, 501], [245, 510], [153, 509]);
    } else {
      shape('#ffe8ba', [0, 386], [185, 457], [391, 525], [512, 541], [512, 600], [0, 600]);
      shape('#e7b877', [0, 419], [193, 487], [369, 556], [512, 595], [0, 615]);
      shape('#493c33', [2, 594], [87, 272], [217, 81], [119, 276], [70, 602]);
      for (let i = 0; i < 12; i++) {
        const a = (i + 0.18) * PI / 6;
        const dx = Math.cos(a) * 244, dy = Math.sin(a) * 112;
        ctx.beginPath(); ctx.moveTo(210, 93);
        ctx.quadraticCurveTo(210 + dx * 0.61, 28 + dy, 210 + dx, 190 + dy);
        ctx.quadraticCurveTo(210 + dx * 0.41, 103 + dy, 210, 93);
        ctx.fillStyle = i % 2 ? '#234c46' : '#536745'; ctx.fill();
      }
    }
    ctx.restore();
    ctx.fillStyle = '#254652'; ctx.font = 'bold 52px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(sail ? 'THE RIVIERA' : 'TROPICAL ISLES', 256, 651, 455);
    ctx.font = 'bold 18px Arial'; ctx.fillText('S U R F A C E     H O L I D A Y S', 256, 689);
    for (let i = 0; i < 4600; i++) {
      ctx.fillStyle = i % 2 ? '#3317092f' : '#fff5cc3a';
      ctx.fillRect(hash(i) * 512, hash(i + 456) * 720, 1 + hash(i + 832) * 4, hash(i + 62) * 3);
    }
    // The lip of the frame has rubbed through the paper at the edges.
    ctx.strokeStyle = '#6c462b72'; ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, 512, 720);
    for (let i = 0; i < 180; i++) {
      const n = i + (sail ? 931 : 317);
      const inset = hash(n) ** 3 * 12;
      ctx.fillStyle = i % 3 ? '#73472771' : '#fff6d1ac';
      const length = 1 + 15 * hash(n + 37);
      if (i % 2) ctx.fillRect(i % 4 === 1 ? inset : 509 - inset, hash(n + 11) * 720, 3, length);
      else ctx.fillRect(hash(n + 23) * 512, i % 4 === 0 ? inset : 717 - inset, length, 3);
    }
  }, [173, 150, 112]);
  b.add(rounded(0.928, 1.27, 0.052, 0.011, 1), patina(walnut, 'wood'), at(0, 1.927, -0.027));
  b.add(rounded(0.898, 1.24, 0.009, 0.004, 1), patina(brass, 'trim'), at(0, 1.927, -0.055));
  face(b, 0.864, 1.212, 0, 1.927, -0.065, poster);
  for (const x of [-0.414, 0.414]) {
    for (const y of [1.34, 2.514]) dial(b, x, y, -0.056, 0.009, patina(brass, 'trim'));
  }
  return b.build();
}

// Clear the wall rib and the clock without moving the light or the waiting chairs.
const paneCentre = V(0.14, 1.979, -0.15);
const paneSize = new THREE.Vector2(3.69, 1.52);
const spillCentre = V(-0.72, 0.006, -2.78);

// The warm stripes stay fixed on the floor. The softer image of the corridor
// slides over them as the eye moves. Both share one draw and the blackout switch.
function blindReflection(pool: THREE.MeshBasicMaterial, frost: THREE.Texture) {
  const polish = floorPolish();
  pool.onBeforeCompile = (shader) => {
    shader.uniforms.uPolish = new THREE.Uniform(polish);
    shader.uniforms.uPane = new THREE.Uniform(frost);
    shader.uniforms.uPaneOffset = new THREE.Uniform(paneCentre.clone().sub(spillCentre));
    shader.uniforms.uPaneSize = new THREE.Uniform(paneSize);
    const varyings = 'varying vec3 vBounce; varying vec2 vFloorUv, vLocal;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      // The plane's local +Y points toward the blinds and +Z points up.
      vBounce = (mvPosition.xyz * mat3(modelViewMatrix)) * vec3(1.0, 1.0, -1.0);
      vLocal = position.xy;
      vec3 floorPoint = (modelMatrix * vec4(position, 1.0)).xyz;
      vFloorUv = vec2(floorPoint.x, -floorPoint.z) * ${polish.repeat.x};
    `);
    shader.fragmentShader = varyings + `
      uniform sampler2D uPolish, uPane;
      uniform vec3 uPaneOffset;
      uniform vec2 uPaneSize;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec4 wear = texture2D(uPolish, vFloorUv);
      float travel = (uPaneOffset.z - vLocal.y) / max(vBounce.y, 0.01);
      vec2 hit = vec2(vLocal.x, 0.0) + vBounce.xz * travel - uPaneOffset.xy;
      vec2 paneUv = hit * vec2(-1.0, 1.0) / uPaneSize + 0.5;
      paneUv += (wear.ra - 0.5) * 0.44;
      vec2 fade = 1.0 - smoothstep(vec2(0.32, 0.28), vec2(0.63, 0.82), abs(paneUv - 0.5));
      vec2 edge = smoothstep(vec2(0.0), vec2(0.12), min(vMapUv, 1.0 - vMapUv));
      float gloss = clamp(1.42 - 1.35 * wear.g, 0.0, 1.0) * wear.r;
      vec3 reflection = textureLod(uPane, paneUv, 5.5).rgb * fade.x * fade.y * edge.x * edge.y;
      diffuseColor.rgb = diffuseColor.rgb * diffuseColor.a * (0.58 + 1.14 * gloss) + reflection * gloss * 0.18;
      diffuseColor.a = 1.0;
    `);
  };
}

/** The corridor beyond the privacy glass is diffuse, only the shutter and pull strings are sharp. */
function blind() {
  const b = new PieceBuilder();
  const pane = powerMaterial(b, 'frosted-pane', privacyPane());
  const frost = pane.map!;
  privacyWindow(b, paneCentre, paneSize, pane);
  // Diffuse return from the blinds lifts the ceiling and the shaded side of the chairs.
  b.light([0.16, 1.89, -1.72], 'wall', 0, undefined, { embedded: true });
  // The warm striping falls off before reaching the patient's feet. It shares the wing's blackout.
  const light = canvasTex(512, 512, (ctx) => {
    // The slats project wider, softer bands as the light travels away from the sill.
    for (let i = 0; i < 14; i++) {
      const y = 457 - i * 25 - i * i * 0.44;
      ctx.save(); ctx.translate(212 + y * 0.18, y); ctx.rotate(-0.10);
      const ramp = ctx.createLinearGradient(-208, 0, 208, 0);
      ramp.addColorStop(0, '#cf651900'); ramp.addColorStop(0.20, '#ff9e49fc'); ramp.addColorStop(0.46, '#e187375e');
      ramp.addColorStop(0.73, '#ffaf5680'); ramp.addColorStop(1, '#c7692100');
      ctx.fillStyle = ramp; ctx.shadowColor = '#ff9d49e5'; ctx.shadowBlur = 17;
      ctx.filter = 'blur(' + (1.2 + i * 0.23) + 'px)';
      ctx.globalAlpha = Math.sin((i + 0.5) / 14 * PI) ** 2 * (0.83 + hash(i) * 0.17);
      ctx.fillRect(-208, -5, 416, 10 + i * 0.48);
      ctx.restore();
    }
    // Break up the reflected light where the polish has worn thin.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#0003';
    for (let i = 0; i < 3400; i++) ctx.fillRect(hash(i) * 512, hash(i + 3810) * 512, hash(i + 8700) * 11, 1.7);
  });
  const pool = new THREE.MeshBasicMaterial({ map: light, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.14, depthWrite: false, fog: false });
  blindReflection(pool, frost);
  const spill = b.dynamic(b.add(new THREE.PlaneGeometry(5.1, 4.66), pool, at(spillCentre.x, spillCentre.y, spillCentre.z, -PI / 2)));
  b.on('signals:dark', (p) => { spill.visible = !(p as { dark: boolean }).dark; });
  b.on('level:reset', () => { spill.visible = true; });
  return b.build();
}

function appointmentSheets() {
  const b = new PieceBuilder();
  const paper = canvasTex(192, 256, (ctx) => {
    ctx.fillStyle = '#ddd5bf'; ctx.fillRect(0, 0, 192, 256);
    ctx.fillStyle = '#42686d'; ctx.fillRect(17, 17, 158, 21); ctx.fillStyle = '#eeead6';
    ctx.font = 'bold 12px Arial'; ctx.fillText('VISITOR   /   09', 25, 32);
    ctx.fillStyle = '#555250';
    for (let i = 0; i < 20; i++) ctx.fillRect(18, 61 + 8 * i, 52 + hash(i) * 99, i % 5 === 0 ? 3 : 1);
    ctx.strokeStyle = '#9e4739'; ctx.lineWidth = 3;
    ctx.translate(134, 202); ctx.rotate(-0.2); ctx.strokeRect(-30, -12, 60, 24);
  });
  const stock = new THREE.MeshStandardMaterial({ map: paper, color: 0xaaa08b, roughness: 0.9, side: THREE.DoubleSide });
  for (const i of [0, 3, 5, 7]) {
    const sheet = new THREE.PlaneGeometry(0.21, 0.291, 4, 5);
    const pt = sheet.getAttribute('position');
    for (let v = 0; v < pt.count; v++) pt.setZ(v, Math.pow(Math.max(0, pt.getX(v) * 8 + pt.getY(v) * 5 - 0.7), 2) * 0.029);
    sheet.computeVertexNormals();
    b.add(sheet, stock, at((i % 3 - 1) * 0.67 + hash(i + 1) * 0.29, 0.011, (Math.floor(i / 3) - 1) * 0.63 + hash(i + 59) * 0.36, -PI / 2, hash(i + 9) * 5));
  }
  return b.build();
}

const def = (id: string, generate: (p: PieceParams) => ReturnType<PieceBuilder['build']>): PieceDef =>
  ({ id, family: 'prop', footprint: [0, 0], generate: (p) => generate(p) });

export const signalsInteriors: readonly PieceDef[] = [
  def('signals_desk', dutyDesk),
  def('signals_reels', reelBank),
  def('signals_receiver', receiver),
  def('signals_inspection', inspectionMonitor),
  def('signals_directory', directory),
  def('signals_print', holidayPrint),
  def('signals_blind', blind),
  def('signals_papers', appointmentSheets),
  // Offset from the ceiling grid so the diffuser stays clear of the sightline to the glass.
  {
    id: 'signals_exam_light', family: 'prop', footprint: [0, 0],
    generate(_p, _rng, m) {
      const b = new PieceBuilder();
      ceilingHousing(b, m, 0, 3.1, 0, 0, enamel);
      b.light([0, 3.1, 0], 'ceiling', 0, undefined, { aim: [-0.32, -0.94, 0.16], cone: 62, fill: true });
      return b.build();
    },
  },
  // An inspection strip on the dry side of the mullion catches Mina's hand
  // as well as her face. The lamps on the far wall leave her in silhouette.
  def('signals_glass_lamp', () => {
    const b = new PieceBuilder();
    inspectionStrip(b, at(0, 2.162, 0), enamel, brass, rubber, powered(b, 'visitor-strip', 0xffa248, 1.35));
    b.light([0.54, 2.12, -0.18], 'wall', 0, undefined, { embedded: true, aim: [-0.49, -0.8, 0.32], cone: 65, fill: true });
    return b.build();
  }),
];
