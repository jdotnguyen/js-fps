import * as THREE from 'three';
import { at, cylinderBetween, rounded } from './geom.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { canvasTexture, glow, std } from './upperIndustryShared.ts';
import { logSheet, watchFinishes, windowDesk } from './upperWatch.ts';

// U16, ep04-operations-theatre D2. In both offices x increases east, z is
// distance from the centre line towards the hull. All heights from the low floor.
export const OPS_TERRACE = 0.54;
const deck = 3.24;
const edge = 5.86;
const windowZ = 7.22;
const hull = 9.72;
const ceiling = 5.87;
const stairLeft = -9.64;
const stairRight = -7.82;
const stairX = (stairLeft + stairRight) / 2;
const end = 7.54;
const doorX = 6.38;
const doorHalf = 0.72;
const glassEnd = doorX - doorHalf;

function officeLight() {
  const wall = canvasTexture(512, 256, (ctx) => {
    const wash = ctx.createLinearGradient(0, 0, 0, 256);
    wash.addColorStop(0, '#443829');
    wash.addColorStop(0.36, '#a77a4b');
    wash.addColorStop(1, '#312920');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 512, 256);
    const pool = ctx.createRadialGradient(230, 95, 10, 230, 95, 205);
    pool.addColorStop(0, '#ffe3a8');
    pool.addColorStop(1, 'rgba(255,185,104,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = 'rgba(41,30,22,0.24)';
    for (let x = 0; x < 512; x += 64) ctx.fillRect(x, 0, 2, 256);
  });
  return std(0x8f6e48, 0.86, 0, { emissive: 0xffe7c4, emissiveMap: wall, emissiveIntensity: 0.87 });
}

// Framed ship profile above the outboard writing desk in H2.
function surveyPrint() {
  const map = canvasTexture(512, 336, (ctx) => {
    ctx.fillStyle = '#dbc9a9';
    ctx.fillRect(0, 0, 512, 336);
    ctx.strokeStyle = '#988363';
    ctx.strokeRect(22, 20, 468, 295);
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      for (let x = 32; x < 484; x += 4) ctx.lineTo(x, 222 + 8 * i + Math.sin(0.036 * x + 0.32 * i) * 7);
      ctx.stroke();
    }
    ctx.strokeStyle = ctx.fillStyle = '#353f42';
    ctx.beginPath();
    ctx.moveTo(72, 174);
    ctx.lineTo(342, 174);
    ctx.lineTo(361, 154);
    ctx.lineTo(443, 154);
    ctx.lineTo(397, 207);
    ctx.lineTo(96, 207);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(129, 147, 196, 28);
    ctx.fillRect(188, 122, 103, 25);
    ctx.fillRect(210, 91, 24, 36);
    ctx.fillRect(337, 64, 4, 109);
    ctx.fillRect(317, 88, 42, 3);
    ctx.beginPath();
    ctx.moveTo(84, 174);
    ctx.lineTo(338, 68);
    ctx.lineTo(416, 154);
    ctx.stroke();
    ctx.fillStyle = '#dbc9a9';
    for (let x = 141; x < 312; x += 18) ctx.fillRect(x, 154, 9, 9);
    for (let x = 201; x < 280; x += 17) ctx.fillRect(x, 129, 10, 8);
  });
  return std(0xffdfb1, 0.84, 0, { map, emissive: 0xffcb97, emissiveMap: map, emissiveIntensity: 0.46 });
}

export const operationsGallery: PieceDef = {
  id: 'ops_observation_galleries',
  family: 'prop',
  footprint: [0, 0],
  generate(_params, rng, mats) {
    const b = new PieceBuilder();
    const iron = std(0x202a2c, 0.45, 0.36, { emissive: 0x111315 });
    const trim = std(0x95896b, 0.4, 0.56, { emissive: 0x392f22 });
    const bronze = std(0xc09054, 0.32, 0.66, { emissive: 0x4b3218 });
    const paint = std(0x405953, 0.58, 0.16, { map: mats.paintBone.map, emissive: 0x192523 });
    const cream = std(0xffe6c3, 0.62, 0.09, { map: mats.paintBone.map, emissive: 0x503724 });
    const oak = std(0x704729, 0.43, 0, { map: mats.woodPanel.map, emissive: 0x352116 });
    const carpet = std(0x7b7472, 0.93, 0, { map: mats.carpet.map, emissive: 0x292423 });
    const lamp = glow(0xffda9b, 1.25);
    const strip = glow(0xffce85, 0.63);
    lamp.userData.glow = strip.userData.glow = true;
    const back = officeLight();
    const ship = surveyPrint();
    const watch = watchFinishes(mats);
    const blue = std(0x263f56, 0.45, 0.12, { emissive: 0x101a23 });
    const shade = std(0xffda99, 0.69, 0, { emissive: 0xffac4c, emissiveIntensity: 0.83, side: THREE.DoubleSide });
    const files = [iron, oak, paint, blue];
    const glass = std(0x83979a, 0.17, 0.27, {
      transparent: true, opacity: 0.115, depthWrite: false, side: THREE.DoubleSide,
    });
    glass.forceSinglePass = true;

    for (const side of [-1, 1]) {
      const pos = (x: number, y: number, z: number, rx = 0, ry = 0) => at(x, y, side * z, side * rx, ry);
      function box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0) {
        b.add(new THREE.BoxGeometry(w, h, d), mat, pos(x, y, z, rx));
      }
      function solid(x: number, y: number, z: number, w: number, h: number, d: number, surface: 'metal' | 'rubber' = 'metal') {
        b.solidC(x, y, side * z, w, h, d, surface);
      }
      function rail(x0: number, z0: number, x1: number, z1: number, y0 = deck, y1 = deck) {
        const length = Math.hypot(x1 - x0, z1 - z0);
        const count = Math.ceil(length / 1.14);
        for (let i = 0; i <= count; i++) {
          const t = i / count;
          const x = x0 + (x1 - x0) * t;
          const z = z0 + (z1 - z0) * t;
          const y = y0 + (y1 - y0) * t;
          b.add(new THREE.CylinderGeometry(0.024, 0.026, 1.15, 9), bronze, pos(x, y + 0.53, z));
          for (const h of [0.06, 0.56, 1.08]) b.add(new THREE.CylinderGeometry(0.038, 0.04, 0.066, 9), trim, pos(x, y + h, z));
        }
        for (const h of [0.15, 0.56, 1.1]) {
          const a = new THREE.Vector3(x0, y0 + h, side * z0);
          const c = new THREE.Vector3(x1, y1 + h, side * z1);
          b.add(cylinderBetween(a, c, h === 1.1 ? 0.034 : 0.016, 9), h === 1.1 ? bronze : trim);
        }
        if (y0 === y1) solid((x0 + x1) / 2, deck + 0.55, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.06, 1.1, Math.abs(z1 - z0) + 0.06);
      }

      // Enclosed stringers on the west wall. Each rail follows the risers
      // with a separate collision strip so the bottom remains approachable.
      const steps = 15;
      const rise = (deck - OPS_TERRACE) / steps;
      const run = 0.3;
      const width = stairRight - stairLeft;
      const start = edge - steps * run;
      for (let i = 0; i < steps; i++) {
        const z = start + (i + 0.5) * run;
        const h = (i + 1) * rise;
        const y = OPS_TERRACE + h;
        box(paint, stairX, OPS_TERRACE + h / 2, z, width, h, run);
        solid(stairX, OPS_TERRACE + h / 2, z, width, h, run);
        box(iron, stairX, y - 0.012, z, width + 0.012, 0.032, run + 0.004);
        box(bronze, stairX, y - 0.012, z - run / 2, width + 0.02, 0.033, 0.026);
        for (const s of [-1, 1]) {
          const x = stairX + s * (width / 2 - 0.04);
          solid(x, y + 0.55, z, 0.07, 1.1, run);
          if (i % 3 === 0) box(lamp, x - s * 0.18, y - 0.095, z - run / 2, 0.13, 0.034, 0.018);
        }
      }
      for (const x of [stairLeft + 0.04, stairRight - 0.04]) rail(x, start, x, edge, OPS_TERRACE + rise, deck);

      // The slab carries only its own thickness in collision. Both the lock
      // and the south exit pass underneath. Keep the fascia above their signs.
      const mid = (stairLeft + end) / 2;
      const span = end - stairLeft;
      const depth = hull - edge;
      box(iron, mid, deck - 0.11, edge + depth / 2, span, 0.22, depth);
      solid(mid, deck - 0.11, edge + depth / 2, span, 0.22, depth);
      box(paint, mid, deck - 0.11, edge, span, 0.15, 0.04);
      for (const y of [deck - 0.02, deck - 0.2]) box(trim, mid, y, edge, span, 0.023, 0.055);
      rail(stairRight - 0.04, edge + 0.05, end - 0.04, edge + 0.05);
      rail(end - 0.04, edge + 0.05, end - 0.04, windowZ);
      for (let i = 0; i < 8; i++) {
        const x = (i - 3.5) * 2;
        box(iron, x, deck - 0.27, edge + depth / 2, 0.11, 0.1, depth);
        if (Math.abs(x) > 2) box(paint, x, deck - 0.48, hull - 0.47, 0.105, 0.09, 1.04, 0.46);
        box(trim, x, deck - 0.11, edge - 0.022, 0.045, 0.16, 0.025);
        box(iron, x - 0.79, deck - 0.26, edge + 0.55, 1.3, 0.09, 0.19);
        box(strip, x - 0.79, deck - 0.311, edge + 0.55, 1.15, 0.02, 0.11);
        if (side > 0 && Math.abs(x) < 2) continue;
        box(paint, x, 1.74, hull - 0.03, 1.97, 2.39, 0.046);
        box(iron, x, 2.58, hull - 0.077, 1.78, 0.45, 0.06);
        for (let j = 0; j < 6; j++) box(paint, x, 2.4 + j * 0.065, hull - 0.11, 1.7, 0.03, 0.08, 0.36);
        for (const y of [0.75, 2.21]) box(iron, x, y, hull - 0.06, 2, 0.1, 0.06);
      }

      const officeDepth = hull - windowZ;
      const centreZ = windowZ + officeDepth / 2;
      box(carpet, 0, deck + 0.006, centreZ, end * 2, 0.012, officeDepth);
      solid(0, deck + 0.006, centreZ, end * 2, 0.012, officeDepth, 'rubber');
      box(cream, 0, ceiling + 0.05, centreZ, end * 2, 0.1, officeDepth);
      solid(0, ceiling + 0.05, centreZ, end * 2, 0.1, officeDepth);
      box(bronze, 0, ceiling, windowZ, end * 2, 0.05, 0.18);
      for (const s of [-1, 1]) {
        box(cream, s * (end - 0.045), (deck + ceiling) / 2, centreZ, 0.09, ceiling - deck, officeDepth);
        solid(s * (end - 0.045), (deck + ceiling) / 2, centreZ, 0.09, ceiling - deck, officeDepth);
        const q = doorX + doorHalf;
        box(paint, s * (q + end) / 2, (deck + ceiling) / 2, windowZ, end - q, ceiling - deck, 0.12);
        solid(s * (q + end) / 2, (deck + ceiling) / 2, windowZ, end - q, ceiling - deck, 0.12);
        box(cream, s * doorX, ceiling - 0.17, windowZ, 2 * doorHalf, 0.34, 0.14);
        solid(s * doorX, ceiling - 0.17, windowZ, 2 * doorHalf, 0.34, 0.14);
        for (const x of [glassEnd, q]) box(iron, s * x, deck + 1.15, windowZ, 0.09, 2.3, 0.21);
        box(bronze, s * doorX, deck + 0.012, windowZ, doorHalf * 2, 0.024, 0.23);
        box(lamp, s * doorX, ceiling - 0.18, windowZ, 0.36, 0.104, 0.2);

        // Fixed open against the end return, with a real hole through the leaf.
        const shape = new THREE.Shape();
        shape.moveTo(-0.67, 0);
        shape.lineTo(0.67, 0);
        shape.lineTo(0.67, 2.23);
        shape.lineTo(-0.67, 2.23);
        shape.closePath();
        const hole = new THREE.Path();
        hole.absarc(0, 1.54, 0.212, 0, 2 * Math.PI, true);
        shape.holes.push(hole);
        const leafX = s * q;
        const leafZ = windowZ + 0.73;
        const leaf = new THREE.ExtrudeGeometry(shape, { depth: 0.052, bevelSize: 0.009, bevelThickness: 0.01, bevelSegments: 1 });
        b.add(leaf.translate(0, 0, -0.026), paint, pos(leafX, deck + 0.04, leafZ, 0, Math.PI / 2));
        solid(leafX, deck + 1.15, leafZ, 0.08, 2.26, 1.36);
        b.add(new THREE.TorusGeometry(0.218, 0.037, 7, 30), bronze, pos(leafX, deck + 1.58, leafZ, 0, Math.PI / 2));
        b.add(new THREE.CircleGeometry(0.211, 30), glass, pos(leafX, deck + 1.58, leafZ, 0, Math.PI / 2));
        box(bronze, leafX - s * 0.065, deck + 1.06, leafZ + 0.47, 0.11, 0.037, 0.18);
      }
      const glassZ = side * windowZ;
      b.solid(-glassEnd, deck, glassZ - 0.063, glassEnd, ceiling, glassZ + 0.063, 'metal', 'glass');
      box(paint, 0, deck + 0.4, windowZ, 2 * glassEnd, 0.8, 0.13);
      box(watch.walnut, 0, deck + 0.816, windowZ, 2 * glassEnd, 0.052, 0.31);
      box(bronze, 0, deck + 0.79, windowZ, 2 * glassEnd, 0.016, 0.32);
      box(iron, 0, deck + 0.732, windowZ, 2 * glassEnd, 0.067, 0.196);
      box(iron, 0, deck + 0.085, windowZ, 2 * glassEnd, 0.15, 0.201);
      box(trim, 0, deck + 0.16, windowZ, 2 * glassEnd, 0.014, 0.215);
      const bay = glassEnd / 3;
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * bay;
        b.add(new THREE.PlaneGeometry(bay, 1.8), glass, pos(x, deck + 1.72, windowZ));
        // Recessed enamel panels and bronze glazing beads are visible on
        // both sides of the partition, including below the office desks.
        box(iron, x, deck + 0.43, windowZ, bay - 0.062, 0.48, 0.143);
        box(paint, x, deck + 0.43, windowZ, bay - 0.093, 0.449, 0.156);
        box(iron, x - bay / 2, deck + 1.73, windowZ, 0.058, 1.8, 0.115);
        box(trim, x - bay / 2, deck + 1.73, windowZ, 0.018, 1.8, 0.123);
        box(bronze, x, deck + 0.872, windowZ, bay - 0.054, 0.059, 0.082);
        for (const s of [-1, 1]) {
          const u = x + s * (bay / 2 - 0.094);
          box(iron, u, ceiling - 0.26, windowZ + 0.093, 0.012, 0.43, 0.012);
          for (const h of [0.25, 0.61]) b.add(new THREE.CylinderGeometry(0.015, 0.015, 0.163, 6), bronze, pos(u, deck + h, windowZ, Math.PI / 2));
        }
        for (let j = 0; j < 5 + i % 3; j++) box(trim, x, ceiling - 0.1 - j * 0.07, windowZ + 0.09, bay - 0.08, 0.018, 0.09, -0.44);
      }
      for (let i = 0; i < 8; i++) {
        const x = (i - 3.5) * (end / 4);
        b.add(new THREE.PlaneGeometry(end / 4, 2.6), back, pos(x, deck + 1.31, hull - 0.066, 0, side > 0 ? Math.PI : 0));
        box(paint, x, deck + 0.49, hull - 0.083, end / 4, 0.98, 0.03);
        box(oak, x, deck + 1, hull - 0.098, end / 4, 0.055, 0.06);
        box(iron, x, deck + 0.1, hull - 0.109, end / 4, 0.18, 0.048);
        box(cream, x - end / 8, deck + 1.32, hull - 0.108, 0.049, 2.58, 0.08);
      }

      // Keep the walkway clear between doors. A task desk sits against the pane.
      const heroX = side > 0 ? -2.85 : -1.25;
      const deskZ = windowZ + 0.45;
      const top = deck + 0.78;
      const face = side > 0 ? 0 : Math.PI;
      b.add(rounded(2.04, 0.067, 0.6, 0.024, 1), watch.walnut, pos(heroX, top - 0.0335, deskZ));
      solid(heroX, deck + 0.39, deskZ, 2.04, 0.78, 0.6);
      b.add(new THREE.PlaneGeometry(2.74, 1.22).rotateX(-Math.PI / 2), watch.contact, pos(heroX, deck + 0.016, deskZ + 0.17));
      windowDesk(b, watch, pos(heroX, top, deskZ, 0, face), shade, blue, side > 0);
      for (const s of [-1, 1]) {
        const x = heroX + s * 0.755;
        box(oak, x, deck + 0.38, deskZ, 0.43, 0.73, 0.48);
        for (let i = 0; i < 3; i++) {
          box(watch.walnut, x, deck + 0.15 + i * 0.21, deskZ + 0.25, 0.4, 0.196, 0.04);
          box(bronze, x, deck + 0.18 + i * 0.21, deskZ + 0.279, 0.13, 0.02, 0.032);
        }
      }
      const writingX = side > 0 ? 3.87 : -4.18;
      const printX = side * 4.64;
      box(oak, printX, deck + 1.69, hull - 0.129, 0.99, 0.68, 0.055);
      box(bronze, printX, deck + 1.69, hull - 0.16, 0.934, 0.615, 0.009);
      b.add(new THREE.PlaneGeometry(0.914, 0.596), ship, pos(printX, deck + 1.69, hull - 0.17, 0, Math.PI - face));
      box(watch.walnut, writingX, top - 0.03, 9.36, 2.22, 0.06, 0.49);
      solid(writingX, deck + 0.39, 9.36, 2.22, 0.78, 0.49);
      for (const s of [-1, 1]) box(paint, writingX + s * 0.89, deck + 0.37, 9.36, 0.36, 0.72, 0.45);
      logSheet(b, watch, pos(writingX, top, 9.34, 0, Math.PI - face), 0.03, 0.002, 0.036, 0.14);
      const lightX = writingX + side * 0.55;
      b.add(new THREE.CylinderGeometry(0.092, 0.102, 0.02, 16), bronze, pos(lightX, top + 0.01, 9.38));
      box(bronze, lightX, top + 0.24, 9.38, 0.018, 0.47, 0.018);
      b.add(new THREE.SphereGeometry(0.15, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), bronze, pos(lightX, top + 0.34, 9.38));
      b.add(new THREE.CylinderGeometry(0.144, 0.142, 0.018, 16), lamp, pos(lightX, top + 0.334, 9.38));
      b.add(new THREE.PlaneGeometry(0.88, 0.46), watch.wash, at(lightX, top + 0.002, side * 9.36, -Math.PI / 2, Math.PI - face));
      // Tucked-in swivel chair at the writing station.
      b.add(new THREE.PlaneGeometry(1.24, 0.95).rotateX(-Math.PI / 2), watch.contact, pos(writingX, deck + 0.016, 9.2));
      b.add(new THREE.CylinderGeometry(0.034, 0.05, 0.45, 10), iron, pos(writingX, deck + 0.24, 9.20));
      for (let k = 0; k < 5; k++) {
        const angle = k * Math.PI * 0.4;
        b.add(new THREE.BoxGeometry(0.046, 0.044, 0.25), trim, pos(writingX + Math.sin(angle) * 0.115, deck + 0.04, 9.20 + side * Math.cos(angle) * 0.115, 0, angle));
      }
      b.add(rounded(0.49, 0.11, 0.47, 0.049, 1), blue, pos(writingX, deck + 0.46, 9.20));
      b.add(rounded(0.47, 0.57, 0.097, 0.041, 1), blue, pos(writingX, deck + 0.78, 8.985, -0.12));
      solid(writingX, deck + 0.53, 9.20, 0.49, 1.06, 0.54);
      if (side > 0) {
        b.add(rounded(0.34, 0.1, 0.14, 0.034, 1), carpet, pos(writingX, deck + 1.04, 8.96));
        for (let k = 0; k < 6; k++) {
          const h = 0.47 + 0.055 * Math.sin(k * 1.76);
          b.add(rounded(0.069, h, 0.052, 0.022, 1), carpet, pos(writingX + (k - 2.5) * 0.056, deck + 1.061 - h / 2, 8.907 + 0.008 * (k % 2), -0.08));
        }
      }
      for (const x of [-side * 4.62, -side * 2.15, side > 0 ? 0.62 : heroX]) {
        box(iron, x, deck + 1.03, 9.51, 1.23, 2.03, 0.17);
        solid(x, deck + 1.03, 9.39, 1.23, 2.03, 0.44);
        for (let row = 0; row < 5; row++) {
          const y = deck + 0.089 + row * 0.394;
          box(oak, x, y, 9.39, 1.25, 0.031, 0.44);
          if (row < 2) {
            box(paint, x, y + 0.2, 9.31, 1.18, 0.36, 0.066);
            box(bronze, x, y + 0.19, 9.258, 0.21, 0.039, 0.051);
            continue;
          }
          for (let k = 0; k < 12; k++) {
            if (rng.chance(0.11)) continue;
            const u = x + (k - 5.5) * 0.096;
            const h = rng.range(0.29, 0.35);
            box(files[rng.int(0, 3)]!, u, y + 0.016 + h / 2, 9.29, 0.087, h, 0.24);
            box(cream, u, y + 0.237, 9.167, 0.061, 0.073, 0.008);
            box(trim, u, y + 0.091, 9.167, 0.047, 0.015, 0.008);
          }
        }
      }
      for (const z of [9.21, 9.32, 9.43]) {
        b.add(new THREE.CylinderGeometry(0.031, 0.031, 2 * end - 0.12, 8).rotateZ(Math.PI / 2), iron, pos(0, ceiling - 0.111, z));
      }
      for (const x of [-5.96, heroX, 2.25, 5.96]) {
        // One warm fixture per office. Keep its short throw above the
        // gallery floor and its source clear of the sill and window glass.
        if (x === heroX) b.light([x, ceiling - 0.29, side * 8.52], 'ceiling', 0, undefined, {
          embedded: true, aim: [0, -0.92, -side * 0.39], cone: 64, fill: false,
        });
        box(cream, x, ceiling - 0.029, centreZ, 0.137, 0.056, officeDepth);
        box(trim, x, ceiling - 0.06, centreZ, 0.046, 0.01, officeDepth);
        box(bronze, x, ceiling - 0.151, 9.325, 0.07, 0.026, 0.425);
        for (const z of [9.14, 9.51]) box(iron, x, ceiling - 0.07, z, 0.055, 0.142, 0.025);
        box(iron, x, ceiling - 0.025, 8.52, 0.16, 0.05, 0.16);
        b.add(new THREE.CylinderGeometry(0.107, 0.155, 0.085, 16), bronze, pos(x, ceiling - 0.09, 8.52));
        b.add(new THREE.SphereGeometry(0.119, 14, 8), lamp, pos(x, ceiling - 0.123, 8.52));
        for (const h of [0.163, 0.205]) b.add(new THREE.TorusGeometry(h < 0.2 ? 0.129 : 0.105, 0.008, 5, 15), iron, pos(x, ceiling - h, 8.52, Math.PI / 2));
      }
    }
    // The office slab shades the lock entrance. A recessed strip on its underside
    // catches Priya's eyes from Jay's side before she steps into the theatre.
    b.add(new THREE.BoxGeometry(1.19, 0.06, 0.24), bronze, at(-6.08, 2.995, -6.45));
    b.add(new THREE.BoxGeometry(1.09, 0.034, 0.16), lamp, at(-6.08, 2.954, -6.45));
    b.light([-6.08, 2.89, -6.45], 'ceiling', 0, undefined, {
      embedded: true, aim: [0.44, -0.45, 0.78], cone: 57, fill: { share: 0.45, ahead: 0.32 },
    });
    return b.build();
  },
};
