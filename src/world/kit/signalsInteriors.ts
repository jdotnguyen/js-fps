/** Signals wing, Deck 9. Shared desk pattern, three generations of recorder and the reception fittings.
 * Static parts go to the room batch. Only powered glass keeps its own material through the surge. */
import * as THREE from 'three';
import { canvasTex, hash } from './conservatory.ts';
import { at, cylinderBetween, MergeBuilder, pipe, rounded } from './geom.ts';
import { slab } from './shapes.ts';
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

/** A call desk, built to the office desk's existing worktop and clearance. The chair rotates independently. */
function dutyDesk(p: PieceParams) {
  const b = new PieceBuilder();
  const frontOffice = !!p.exec;
  const w = frontOffice ? 2.2 : 1.8;
  const finish = frontOffice ? walnut : olive;
  const trim = frontOffice ? brass : steel;
  b.solid(-w / 2, 0, -0.4, w / 2, 0.78, 0.4, 'metal');
  b.add(rounded(w, 0.054, 0.8, 0.013, 1), finish, at(0, 0.748, 0));
  b.add(rounded(w - 0.006, 0.014, 0.798, 0.006, 1), trim, at(0, 0.733, 0));
  b.add(slab(w - 0.12, 0.52, 0.04), finish, at(0, 0.43, 0.352));
  b.add(slab(w - 0.09, 0.09, 0.64), finish, at(0, 0.687, -0.031));
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.241);
    b.add(rounded(0.395, 0.606, 0.71, 0.012, 1), finish, at(x, 0.415, 0));
    b.add(slab(0.372, 0.566, 0.019), charcoal, at(x, 0.416, -0.35));
    for (const z of [-0.3, 0.3]) for (const dx of [-0.15, 0.15]) {
      b.add(slab(0.039, 0.12, 0.039), trim, at(x + dx, 0.06, z));
      b.add(slab(0.046, 0.021, 0.046), rubber, at(x + dx, 0.011, z));
    }
    for (const y of [0.231, 0.416, 0.601]) {
      b.add(rounded(0.364, 0.176, 0.026, 0.008, 1), finish, at(x, y, -0.366));
      b.add(slab(0.128, 0.04, 0.007), trim, at(x, y + 0.007, -0.383));
      b.add(slab(0.099, 0.022, 0.006), cream, at(x, y + 0.007, -0.39));
      b.add(slab(0.134, 0.012, 0.031), trim, at(x, y + 0.033, -0.392));
    }
  }
  // Cast base, tension rods, joint pins and an enamel reflector. The slot is in free space below the shade.
  const x = -w / 2 + 0.14;
  const z = 0.145;
  b.add(new THREE.CylinderGeometry(0.096, 0.111, 0.032, 24), enamel, at(x, 0.791, z));
  b.add(new THREE.CylinderGeometry(0.033, 0.052, 0.068, 14), brass, at(x, 0.833, z));
  const arm = [V(x, 0.868, z), V(x - 0.09, 1.235, z), V(x + 0.242, 1.419, z)];
  for (const [i, point] of arm.entries()) {
    dial(b, point.x, point.y, z, 0.031, charcoal);
    dial(b, point.x, point.y, z - 0.011, 0.015, brass);
    const next = arm[i + 1];
    if (!next) continue;
    for (const side of [-1, 1]) {
      b.add(cylinderBetween(point, next, 0.009, 8), steel, at(side * (i ? 0 : 0.022), side * (i ? 0.022 : 0), 0));
    }
  }
  const lx = x + 0.309;
  b.add(cylinderBetween(arm[2]!, V(lx, 1.358, z), 0.028), brass);
  b.add(new THREE.LatheGeometry([[0, 0.11], [0.05, 0.108], [0.093, 0.088], [0.13, 0.038], [0.143, 0]]
    .map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 20), enamel, at(lx, 1.265, z, 0, 0, 0.16));
  b.add(new THREE.TorusGeometry(0.142, 0.006, 6, 20), brass, at(lx, 1.265, z, PI / 2, 0, 0.16));
  const lamp = powered(b, 'desk-reflector', 0xffc375, 2.3);
  b.dynamic(b.add(new THREE.CylinderGeometry(0.14, 0.134, 0.013, 20), lamp, at(lx, 1.267, z, 0, 0, 0.16)));
  b.light([lx + 0.025, 1.22, z - 0.03], 'wall', 0, undefined, { embedded: true, aim: [0.29, -0.91, -0.29], cone: 65, fill: true });
  // Ivory CRT with a curved face and tuner controls.
  b.add(rounded(0.418, 0.341, 0.384, 0.034), cream, at(0, 0.959, 0.164));
  b.add(rounded(0.364, 0.258, 0.047, 0.023), charcoal, at(0, 0.989, -0.026));
  const glass = powered(b, 'crt', 0x93cbb3, 0.32);
  b.dynamic(b.add(rounded(0.336, 0.229, 0.075, 0.037, 3), glass, at(0, 0.989, -0.034)));
  for (const side of [-1, 1]) {
    b.add(slab(0.034, 0.023, 0.298), rubber, at(0.147 * side, 0.786, 0.16));
    for (let i = 0; i < 9; i++) b.add(slab(0.012, 0.064, 0.009), charcoal, at(0.206 * side, 0.895, 0.07 + i * 0.024));
    for (const dx of [0.05, 0.144]) {
      dial(b, dx * side, 0.826, -0.03, 0.025, brass);
      dial(b, dx * side, 0.826, -0.047, 0.02, rubber);
    }
  }
  if (frontOffice) {
    b.add(rounded(0.41, 0.078, 0.036, 0.006, 1), brass, at(0, 0.816, 0.366));
    const tag = canvasTex(512, 80, (ctx) => {
      ctx.fillStyle = '#201a17'; ctx.fillRect(0, 0, 512, 80);
      ctx.fillStyle = '#f0da97'; ctx.font = 'bold 48px Georgia'; ctx.textAlign = 'center';
      ctx.fillText('RECEPTION', 256, 58);
    });
    b.add(new THREE.PlaneGeometry(0.38, 0.059), new THREE.MeshStandardMaterial({ map: tag }), at(0, 0.816, 0.387));
  }
  return b.build();
}

/** Dual full-track recorder. Reels are nested open metal rings over the exposed tape. */
function reelBank() {
  const b = new PieceBuilder();
  b.solid(-0.525, 0, -0.53, 0.525, 2.61, 0, 'metal');
  b.add(rounded(1.05, 2.61, 0.41, 0.023, 1), charcoal, at(0, 1.305, -0.205));
  const meters = new MergeBuilder();
  const amber = powered(b, 'meter', 0xffab50, 1.3);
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
  const amber = powered(b, 'tuner', 0xffb657, 1.15);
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
  const plate = canvasTex(960, 384, (ctx) => {
    ctx.fillStyle = office ? '#302627' : '#194046'; ctx.fillRect(0, 0, 960, 384);
    ctx.fillStyle = office ? '#dfbc7f' : '#ece6d2';
    ctx.fillRect(42, 271, 876, 5);
    ctx.font = 'bold 45px Arial'; ctx.fillText('THALASSA    /    09', 45, 79);
    ctx.font = office ? '102px Georgia' : 'bold 108px Arial';
    ctx.fillText(office ? 'Director’s Office' : '←   EXCHANGE', 40, 217, 874);
    ctx.font = 'bold 41px Arial';
    ctx.fillText(office ? 'BY APPOINTMENT ONLY' : 'SIGNALS     /     SURFACE RELAY', 45, 341, 875);
  });
  const scale = office ? 1.95 : 1.34;
  const y = office ? 1.865 : 1.749;
  b.add(rounded(scale + 0.059, scale * 0.4 + 0.059, 0.092, 0.025, 1), office ? brass : steel, at(0, y, -0.049));
  face(b, scale, scale * 0.4, 0, y, -0.102, plate);
  for (const s of [-1, 1]) for (const t of [-1, 1]) dial(b, s * (scale / 2 - 0.025), y + t * (scale * 0.2 - 0.025), -0.11, 0.011, brass);
  if (!office) {
    for (let i = 0; i < 6; i++) {
      const x = 0.69 - 0.074 * i;
      const top = 2.33 + 0.078 * i;
      b.add(pipe([V(x, 1.8, -0.032), V(x, top - 0.18, -0.05), V(x + 0.16, top, -0.064),
        V(1.43 - i * 0.046, top, -0.072), V(1.63 - i * 0.046, top - 0.21, -0.089),
        V(1.63 - i * 0.046, 2.03, -0.11)], 0.024, 1, 7), [rubber, steel, orange][i % 3]!);
    }
    b.add(slab(0.065, 0.52, 0.086), enamel, at(1.015, 2.53, -0.097));
  }
  return b.build();
}

/** Keep the original seated actors' 54 cm cushion height and the paths past the chair backs. */
function waitingSeat() {
  const b = new PieceBuilder();
  const fabric = paint(0x235466, 0.87, 0.015);
  const welting = paint(0x3c6d77, 0.78, 0.01);
  b.add(rounded(0.64, 0.142, 0.537, 0.063, 2), fabric, at(0, 0.469, -0.022));
  b.add(rounded(0.637, 0.556, 0.147, 0.066, 2), fabric, at(0, 0.795, 0.235, 0.12));
  b.add(rounded(0.629, 0.059, 0.486, 0.029, 1), cream, at(0, 0.388, -0.012));
  for (const s of [-1, 1]) {
    const x = 0.336 * s;
    for (const z of [-0.218, 0.214]) {
      b.add(slab(0.028, 0.625, 0.03), steel, at(x, 0.33, z));
      b.add(slab(0.034, 0.035, 0.035), rubber, at(x, 0.018, z));
    }
    // Tubular arm caps, steel cross-rails and the upholstery's stitched side seams.
    b.add(rounded(0.037, 0.043, 0.468, 0.017, 1), steel, at(x, 0.639, 0));
    b.add(rounded(0.042, 0.022, 0.37, 0.011, 1), walnut, at(x, 0.662, 0));
    b.add(slab(0.672, 0.037, 0.022), steel, at(0, 0.352, 0.217 * s));
    b.add(pipe([V(s * 0.294, 0.453, -0.273), V(s * 0.299, 0.519, -0.237),
      V(s * 0.301, 0.531, -0.052), V(s * 0.298, 0.525, 0.138)], 0.004, 1, 5), welting);
    b.add(pipe([V(s * 0.3, 0.562, 0.162), V(s * 0.301, 0.819, 0.185),
      V(s * 0.3, 1.019, 0.216), V(s * 0.29, 1.063, 0.254)], 0.004, 1, 5), welting);
  }
  b.solid(-0.28, 0, -0.28, 0.28, 1.07, 0.28, 'rubber');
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
  }, [173, 150, 112]);
  b.add(rounded(0.928, 1.27, 0.052, 0.011, 1), walnut, at(0, 1.927, -0.027));
  b.add(slab(0.898, 1.24, 0.009), brass, at(0, 1.927, -0.055));
  face(b, 0.864, 1.212, 0, 1.927, -0.065, poster);
  return b.build();
}

/** The corridor beyond the privacy glass is diffuse, only the shutter and pull strings are sharp. */
function blind() {
  const b = new PieceBuilder();
  const frost = canvasTex(1024, 384, (ctx) => {
    const ramp = ctx.createLinearGradient(0, 0, 1024, 0);
    ramp.addColorStop(0, '#333d41'); ramp.addColorStop(0.21, '#d19158'); ramp.addColorStop(0.36, '#514941');
    ramp.addColorStop(0.54, '#324445'); ramp.addColorStop(0.8, '#ffb560'); ramp.addColorStop(1, '#604b3c');
    ctx.fillStyle = ramp; ctx.fillRect(0, 0, 1024, 384);
    ctx.shadowColor = '#ffc363'; ctx.shadowBlur = 40;
    for (const x of [199, 819]) {
      ctx.fillStyle = '#ffe9bb'; ctx.fillRect(x, 32, 33, 296);
      ctx.fillStyle = '#ffd686'; ctx.fillRect(x - 48, 0, 6, 384);
    }
    ctx.shadowBlur = 9;
    for (const x of [88, 426, 543, 662, 914]) {
      ctx.fillStyle = '#31362d'; ctx.fillRect(x, 0, 19, 384);
    }
    for (let x = 0; x < 1024; x += 5) {
      ctx.fillStyle = '#ffffff0b'; ctx.fillRect(x, 0, 2, 384);
    }
  });
  b.add(rounded(3.84, 1.67, 0.083, 0.038), enamel, at(0, 1.979, -0.044));
  const pane = powered(b, 'frosted-pane', 0xffffff, 1.54, frost);
  b.dynamic(b.add(new THREE.PlaneGeometry(3.69, 1.52), pane, at(0, 1.979, -0.096, 0, PI)));
  const slat = paint(0x665641, 0.49, 0.32);
  for (let i = 0; i < 23; i++) {
    const y = 1.247 + i * 0.066;
    b.add(slab(3.69, 0.01, 0.079), slat, at(0, y, -0.146, 0.403));
    b.add(slab(3.69, 0.006, 0.006), brass, at(0, y + 0.016, -0.183));
  }
  for (const x of [-1.641, -0.572, 0.523, 1.581]) {
    b.add(slab(0.013, 1.517, 0.01), charcoal, at(x, 1.977, -0.187));
  }
  for (const y of [1.172, 2.783]) b.add(rounded(3.858, 0.086, 0.238, 0.018, 1), walnut, at(0, y, -0.111));
  b.add(pipe([V(-1.877, 2.751, -0.172), V(-1.873, 1.918, -0.183), V(-1.878, 1.324, -0.179)], 0.006, 1, 6), brass);
  b.add(new THREE.CylinderGeometry(0.015, 0.025, 0.08, 10), walnut, at(-1.877, 1.321, -0.18));
  b.light([0.64, 2.38, -0.309], 'wall', 0, undefined, { embedded: true, aim: [-0.36, -0.6, -0.71], cone: 65, fill: true });
  // The warm striping falls off before reaching the patient's feet. It shares the wing's blackout.
  const light = canvasTex(512, 512, (ctx) => {
    for (let i = 0; i < 22; i++) {
      const y = 32 + i * 20.7;
      const dx = y * 0.19;
      ctx.save(); ctx.translate(271 - dx, y); ctx.rotate(-0.091);
      const ramp = ctx.createLinearGradient(-186, 0, 186, 0);
      ramp.addColorStop(0, '#c4681f00'); ramp.addColorStop(0.18, '#f8ac5aad'); ramp.addColorStop(0.48, '#cd712538');
      ramp.addColorStop(0.76, '#f6aa4aee'); ramp.addColorStop(1, '#c7692100');
      ctx.fillStyle = ramp; ctx.shadowColor = '#ffa03280'; ctx.shadowBlur = 7;
      ctx.globalAlpha = Math.sin(i / 22 * PI) * 0.83;
      ctx.fillRect(-184, -4, 368, 9);
      ctx.restore();
    }
  });
  const pool = new THREE.MeshBasicMaterial({ map: light, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.52, depthWrite: false });
  const spill = b.dynamic(b.add(new THREE.PlaneGeometry(5.1, 4.66), pool, at(-0.263, 0.006, -2.51, -PI / 2)));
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
  const stock = new THREE.MeshStandardMaterial({ map: paper, roughness: 0.83, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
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
  def('signals_seat', waitingSeat),
  def('signals_print', holidayPrint),
  def('signals_blind', blind),
  def('signals_papers', appointmentSheets),
  // An inspection strip on the dry side of the mullion catches Mina's hand
  // as well as her face. The lamps on the far wall leave her in silhouette.
  def('signals_glass_lamp', () => {
    const b = new PieceBuilder();
    b.add(slab(1.46, 0.10, 0.18), enamel, at(0, 2.34, 0));
    const strip = new THREE.Mesh(slab(1.33, 0.035, 0.13), powered(b, 'visitor-strip', 0xffdb9c, 2));
    strip.position.set(0, 2.28, 0);
    b.dynamic(strip);
    b.light([0, 2.22, 0], 'wall', 0, undefined, { embedded: true, aim: [-0.4, -0.85, 0.36], cone: 65, fill: true });
    return b.build();
  }),
];
