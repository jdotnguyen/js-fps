import * as THREE from 'three';
import { at, cylinderBetween, rounded } from './geom.ts';
import { PieceBuilder, type PieceDef } from './types.ts';
import { canvasTexture, glow, std } from './upperIndustryShared.ts';
import { followPower, galleryNameplate } from './upperPowerPanel.ts';
import { logSheet, watchFinishes, watchPhone, windowDesk } from './upperWatch.ts';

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

// Chart recorder sheets. The north office monitors water and reserve power,
// the south office keeps the lift and lighting history. One sheet per desk.
function stripCharts(north: boolean) {
  const map = canvasTexture(768, 640, c => {
    const labels = north ? ['SUMP', 'RESERVE', 'PUMP'] : ['DRIVE', 'LIGHTS', 'LIFT'];
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate((i % 3) * 256, i < 3 ? 0 : 320);
      c.fillStyle = ['#eedab1', '#e8e7d6', '#d0dad3'][i % 3]!;
      c.fillRect(0, 0, 256, 320);
      c.fillStyle = '#223d41';
      c.font = 'bold 21px monospace';
      c.fillText(labels[i % 3]! + '   /   ' + (i < 3 ? 'AM' : 'PM'), 18, 41);
      for (let x = 18; x <= 238; x += 11) c.fillRect(x, 63, 1, 209);
      for (let y = 63; y <= 272; y += 11) c.fillRect(18, y, 220, 1);
      c.strokeStyle = i % 2 ? '#174c6a' : '#ad391f';
      c.lineWidth = 4;
      c.beginPath();
      for (let x = 0; x < 220; x++) {
        const shift = Math.sin(x / (15 + i) + 3 * i);
        const y = 168 + shift * 34 + Math.sin(x * (i + 1)) * 8 + (shift > 0.65 ? 39 : -8);
        c.lineTo(18 + x, y);
      }
      c.stroke();
      c.restore();
    }
  });
  return std(0xe8dcc9, 0.78, 0, { map, emissiveMap: map, emissive: 0xffdbab, emissiveIntensity: 0.23 });
}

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
      // The wall pair straddles the foot of the two flights. Repeat each
      // legend on the rail facing the hall and over the office doors.
      const legend = galleryNameplate(side < 0);
      const firstDoor = side < 0 ? legend : galleryNameplate(false, true);
      const stairLamp = side < 0 ? glow(0x9fdef7, 1.1) : lamp;
      const facingHall = side < 0 ? 0 : Math.PI;
      box(iron, -9.67, 3.31, 1.72, 0.134, 0.64, 3.1);
      b.add(new THREE.PlaneGeometry(2.79, 0.49), legend, pos(-9.575, 3.31, 1.72, 0, Math.PI / 2));
      box(iron, -6.22, deck + 0.61, edge - 0.045, 2.96, 0.59, 0.092);
      b.add(new THREE.PlaneGeometry(2.67, 0.48), legend, pos(-6.22, deck + 0.61, edge - 0.117, 0, facingHall));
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
          if (i % 3 === 0) box(stairLamp, x - s * 0.18, y - 0.095, z - run / 2, 0.13, 0.034, 0.018);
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
      // Visible from the desk and through the opposite office's windows.
      // Leave the breaks at the brass mullions dark even when the feeder is live.
      const feeder = glow(0x495355, 0.25);
      const segments = new THREE.BoxGeometry(1.87, 0.045, 0.017);
      const trace = b.dynamic(new THREE.InstancedMesh(segments, feeder, 7));
      for (let j = 0; j < 7; j++) trace.setMatrixAt(j, pos((j - 3) * 2, deck - 0.11, edge - 0.024));
      trace.userData.noShadow = true;
      followPower(b, state => {
        const linked = side < 0 ? state.reserve : state.lift;
        const fault = state.reserve && state.demand > state.capacity;
        feeder.color.setHex(!linked ? 0x495355 : fault ? 0xff673c : state.ready ? 0x7fffd4 : side < 0 ? 0x8edcff : 0xffd18b);
        feeder.emissive.copy(feeder.color);
        feeder.emissiveIntensity = linked ? 1.14 : 0.25;
      });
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
        // The two north hull bays look out to sea from both decks.
        if (side < 0 && x > -2 && x < 6) {
          box(paint, x, 0.85, hull - 0.138, 1.99, 0.61, 0.064);
          box(oak, x, 1.155, hull - 0.155, 1.995, 0.066, 0.221);
          box(bronze, x, 1.57, hull - 0.17, 2, 0.055, 0.06);
          box(iron, x - 1, 1.87, hull - 0.13, 0.092, 2.25, 0.13);
          continue;
        }
        box(paint, x, 1.74, hull - 0.03, 1.97, 2.39, 0.046);
        // Paired chart drawers under the gallery. Recessed pulls don't
        // intrude on the passage behind the last tier of consoles.
        for (const dx of [-0.46, 0.46]) {
          box(iron, x + dx, 1.49, hull - 0.066, 0.87, 1.23, 0.04);
          for (let k = 0; k < 5; k++) {
            const y = 1.02 + k * 0.232;
            box(k === 4 ? oak : blue, x + dx, y, hull - 0.09, 0.83, 0.212, 0.037);
            box(trim, x + dx, y + 0.038, hull - 0.119, 0.25, 0.042, 0.026);
            box(cream, x + dx - 0.285, y, hull - 0.112, 0.146, 0.063, 0.011);
          }
        }
        box(oak, x, 2.161, hull - 0.103, 1.96, 0.053, 0.18);
        box(strip, x, 2.124, hull - 0.162, 1.57, 0.012, 0.034);
        box(iron, x, 2.58, hull - 0.077, 1.78, 0.45, 0.06);
        for (let j = 0; j < 6; j++) box(paint, x, 2.4 + j * 0.065, hull - 0.11, 1.7, 0.03, 0.08, 0.36);
        for (const y of [0.75, 2.21]) box(iron, x, y, hull - 0.06, 2, 0.1, 0.06);
      }

      const officeDepth = hull - windowZ;
      const centreZ = windowZ + officeDepth / 2;
      if (side > 0) {
        // The first doorway faces the filing wall. Point along the window
        // seats to the lift breakers at the end nearest the shaft diagram.
        box(iron, -doorX, deck + 1.61, hull - 0.19, 1.48, 0.311, 0.084);
        b.add(new THREE.PlaneGeometry(1.36, 0.244), firstDoor, pos(-doorX, deck + 1.61, hull - 0.25, 0, facingHall));
      }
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
        if (s < 0 || side > 0) {
          box(iron, s * doorX, ceiling - 0.18, windowZ - 0.09, 1.344, 0.28, 0.074);
          b.add(new THREE.PlaneGeometry(1.236, 0.222), s < 0 ? firstDoor : legend, pos(s * doorX, ceiling - 0.18, windowZ - 0.15, 0, facingHall));
        } else {
          box(lamp, doorX, ceiling - 0.18, windowZ, 0.36, 0.104, 0.2);
        }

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
        box(watch.brass, leafX - s * 0.044, deck + 0.226, leafZ, 0.017, 0.266, 1.198);
        for (const y of [0.449, 2.123]) box(watch.walnut, leafX - s * 0.04, deck + y, leafZ, 0.024, 0.061, 1.256);
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4;
          b.add(new THREE.CylinderGeometry(0.017, 0.017, 0.019, 6).rotateZ(Math.PI / 2), trim,
            pos(leafX - s * 0.036, deck + 1.58 + 0.218 * Math.cos(a), leafZ + 0.218 * Math.sin(a)));
        }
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
        if (side < 0 && i >= 3 && i <= 6) {
          const cx = (i - 3) * 2 - 1;
          box(paint, cx, deck + 0.39, hull - 0.084, 1.995, 0.78, 0.11);
          box(iron, cx, deck + 0.092, hull - 0.15, 1.995, 0.18, 0.038);
          box(oak, cx, deck + 0.803, hull - 0.132, 1.995, 0.046, 0.26);
          box(bronze, cx, deck + 0.788, hull - 0.266, 1.995, 0.022, 0.013);
          box(trim, cx - 1, deck + 1.657, hull - 0.137, 0.04, 1.68, 0.077);
          for (let k = 0; k < i - 1; k++) {
            box(oak, cx, ceiling - 0.24 - 0.062 * k, hull - 0.211, 1.92, 0.017, 0.086, -0.5);
          }
          continue;
        }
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
      // A rotary telephone and a stack of outgoing watch reports. The
      // north desk sits by the entry, the south desk by the far switch.
      const inTray = writingX - side * 0.792;
      watchPhone(b, watch, pos(inTray, top, 9.34, 0, Math.PI - face), iron);
      for (let i = 0; i < 3; i++) {
        const x = writingX - side * (0.327 + 0.009 * i);
        const yaw = (i - 1) * 0.07;
        b.add(new THREE.BoxGeometry(0.253, 0.041, 0.334), files[i + 1]!, pos(x, top + 0.021 + i * 0.042, 9.35, 0, yaw));
        b.add(new THREE.BoxGeometry(0.228, 0.027, 0.339), watch.enamel, pos(x, top + 0.021 + i * 0.042, 9.35, 0, yaw));
      }
      const boardX = writingX - side * 0.62;
      const charts = stripCharts(side < 0);
      box(watch.walnut, boardX, deck + 1.62, 9.53, 0.978, 0.828, 0.065);
      box(paint, boardX, deck + 1.62, 9.485, 0.916, 0.771, 0.03);
      for (let i = 0; i < 6; i++) {
        const x = boardX + (i % 3 - 1) * 0.274;
        const y = deck + (i < 3 ? 1.794 : 1.455) + 0.021 * Math.cos(i * 7);
        const page = new THREE.PlaneGeometry(0.224, 0.309).rotateZ(0.064 * Math.sin(i * 4));
        const uv = page.getAttribute('uv');
        for (let j = 0; j < uv.count; j++) {
          uv.setXY(j, (uv.getX(j) + i % 3) / 3, (uv.getY(j) + (i < 3 ? 1 : 0)) / 2);
        }
        b.add(page, charts, pos(x, y, 9.46, 0, Math.PI - face));
        b.add(new THREE.SphereGeometry(0.013, 6, 4), bronze, pos(x, y + 0.139, 9.448));
      }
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
      for (const x of side > 0 ? [-4.62, -2.15, 0.62] : [6.72]) {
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
    // A return clock faces the duty officer across the room.
    // Its housing sits in the high blank panel between the stair legends.
    const dial = canvasTexture(512, 512, c => {
      c.fillStyle = '#ede0bf';
      c.fillRect(0, 0, 512, 512);
      c.translate(256, 256);
      c.textAlign = 'center';
      c.font = 'bold 41px Georgia, serif';
      c.fillStyle = '#162e33';
      for (let i = 0; i < 60; i++) {
        c.fillRect(-3, -239, i % 5 ? 4 : 7, i % 5 ? 14 : 26);
        if (!(i % 5)) {
          c.save();
          c.translate(0, -180);
          c.rotate(-i * Math.PI / 30);
          c.fillText(String(i / 5 || 12), 0, 14);
          c.restore();
        }
        c.rotate(Math.PI / 30);
      }
      const hour = (10 + 8 / 60) * Math.PI / 6;
      c.rotate(hour);
      c.fillRect(-9, -128, 18, 151);
      c.rotate(8 * Math.PI / 30 - hour);
      c.fillRect(-5, -201, 10, 232);
      c.fillStyle = '#b74732';
      c.fillRect(-14, -14, 28, 28);
    });
    const face = std(0xffffff, 0.5, 0, { map: dial, emissiveMap: dial, emissive: 0xffebcc, emissiveIntensity: 0.61 });
    for (const side of [-1, 1]) for (const dy of [-0.13, 0, 0.13]) {
      b.add(new THREE.BoxGeometry(0.091, 0.062, 1.83 - Math.abs(dy) * 3), bronze, at(-9.68, 4.69 + dy, side * 1.57));
    }
    b.add(new THREE.CylinderGeometry(0.82, 0.82, 0.23, 48), oak, at(-9.613, 4.69, 0, 0, 0, -Math.PI / 2));
    b.add(new THREE.CircleGeometry(0.705, 48), face, at(-9.487, 4.69, 0, 0, Math.PI / 2));
    b.add(new THREE.TorusGeometry(0.726, 0.047, 6, 48), bronze, at(-9.477, 4.69, 0, 0, Math.PI / 2));
    // Recessed light under the gallery guides Jay from the lock to the aisle.
    b.add(new THREE.BoxGeometry(1.19, 0.06, 0.24), bronze, at(-6.08, 2.995, -6.45));
    b.add(new THREE.BoxGeometry(1.09, 0.034, 0.16), lamp, at(-6.08, 2.954, -6.45));
    b.light([-6.08, 2.89, -6.45], 'ceiling', 0, undefined, {
      embedded: true, aim: [0.44, -0.45, 0.78], cone: 57, fill: { share: 0.45, ahead: 0.32 },
    });
    b.light([2.78, 5.22, -9.37], 'ceiling', 0, undefined, {
      embedded: true, aim: [-0.32, -0.57, 0.76], cone: 72, fill: { share: 0.35, ahead: 0.35 },
    });
    return b.build();
  },
};
