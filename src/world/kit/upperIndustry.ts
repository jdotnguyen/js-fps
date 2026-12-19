import * as THREE from 'three';
import { at, cylinderBetween, rounded } from './geom.ts';
import { PieceBuilder, numParam, strParam, type PieceDef } from './types.ts';
import { UPPER_LAUNDRY_PIECES } from './upperLaundry.ts';
import { UPPER_OPERATIONS_PIECES } from './upperOperations.ts';
import { addCageLamp, addCoverall, canvasTexture, clothMaterials, glow, std } from './upperIndustryShared.ts';

/**
 * The Upper Deck's industrial run (openspec ep04-upper-deck-art, `docs/ep04-map.md`): U11 Bulkhead Passage, U12
 * Laundry (`upperLaundry.ts`), U15 Operations Lock, U16 Station Operations (`upperOperations.ts`). This file adds the
 * passage and lock dressing and a sealed door facade, and lists every piece for the registry.
 *
 * - `upper_service_passage`: ribs, cable trays, pipes, a hose reel, signs and the bulkhead's hazard line, for a
 *   corridor `length` long along local z (interior 3.5 m wide). Placed at the corridor's centre.
 * - `ops_lock_interior`: the Operations Lock, a 4 x 4 m cell: bench, a coverall on a hook, an equalisation panel, a
 *   warm caged lamp (`wall` slot) and a sign. Doors on its west and east walls stay clear.
 * - `upper_faux_door`: a shut pressure door drawn on a wall, back on z = 0, out along +z; no collision (the wall is
 *   behind it). It marks a door the story opens later, until `doors.json` holds the real one.
 */

function textTexture(lines: string[], w: number, h: number, fg: string, bg: string, font: string, stripes = false): THREE.Texture {
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (stripes) {
      ctx.fillStyle = '#d8a720';
      for (let x = -h; x < w + h; x += h * 0.9) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + h * 0.45, h);
        ctx.lineTo(x + h * 0.45 + h, 0);
        ctx.lineTo(x + h, 0);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.fillStyle = fg;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, w / 2, (h * (i + 1)) / (lines.length + 1)));
  });
}

function decal(tex: THREE.Texture, opacity = 0.92): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

// ---------------------------------------------------------------------------------------------------------------

const servicePassagePiece: PieceDef = {
  id: 'upper_service_passage',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng, m) {
    const b = new PieceBuilder();
    const L = numParam(p, 'length', 12);
    const H = numParam(p, 'height', 3.2);
    const half = 1.75;
    const rib = std(0x3a4347, 0.55, 0.75);
    const tray = std(0x596165, 0.5, 0.8);
    const cable = std(0x121416, 0.8, 0.1);
    const cableRed = std(0x5a1a16, 0.7, 0.1);
    const teal = std(0x2f5e5c, 0.5, 0.55);
    const dark = std(0x1b1f22, 0.55, 0.6);
    const hose = std(0xb83a26, 0.7, 0.05);
    const enamel = std(0x24423f, 0.59, 0.17);
    const brass = std(0xb88549, 0.48, 0.56);
    const bolt = new THREE.CylinderGeometry(0.019, 0.019, 0.014, 6);
    // Stay behind the paired release in U06 and clear of the sliding leaves at both ends.
    const span = L - 0.68;
    const threshold = -span / 2;
    // The side panels are flush inspection covers with recessed latches.
    // Warm service lights pick out the flanges on both approaches.
    const marker = glow(0xffbe72, 0.87, 0x49301e);
    const latch = new THREE.BoxGeometry(0.027, 0.097, 0.041);
    for (const s of [-1, 1]) {
      for (let z = -L / 2 + 1; z < L / 2; z += 2) {
        if (s < 0 && z === 1) continue; // hose reel
        b.add(new THREE.BoxGeometry(0.04, 0.987, 1.63), dark, at(s * 1.711, 1.493, z));
        const replaced = (z + 3 * s) % 6 !== 0;
        b.add(new THREE.BoxGeometry(0.034, 0.932, 1.578), replaced ? m.cleanWall : m.paintBone, at(s * 1.676, 1.493, z));
        for (const dz of [-0.714, 0.714]) {
          b.add(latch, rib, at(s * 1.648, 1.474, z + dz));
          b.add(new THREE.BoxGeometry(0.01, 0.023, 0.077), brass, at(s * 1.63, 1.474, z + dz));
        }
        for (let j = 0; j < 6; j++) {
          b.add(new THREE.BoxGeometry(0.024, 0.019, 0.48), rib, at(s * 1.653, 1.207 + 0.044 * j, z + (replaced ? -0.32 : 0.32)));
        }
        b.add(new THREE.BoxGeometry(0.027, 0.082, 1.47), tray, at(s * 1.661, 0.21, z));
        b.add(new THREE.BoxGeometry(0.027, 0.033, 1.39), marker, at(s * 1.644, 0.21, z));
      }
    }
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.027, 0.65, span), enamel, at(s * 1.69, 0.566, 0));
      b.add(new THREE.BoxGeometry(0.036, 0.037, span), tray, at(s * 1.68, 0.9, 0));
      b.add(new THREE.BoxGeometry(0.055, 0.125, span), dark, at(s * 1.68, 0.064, 0));
      for (let z = -L / 2 + 1; z < L / 2; z += 2) {
        for (const y of [0.31, 0.82]) b.add(bolt, tray, at(s * 1.672, y, z, 0, 0, Math.PI / 2));
      }
    }
    // Flanged steel frames with bolted feet leave a three-metre clear bore.
    for (let z = -L / 2 + 2; z < L / 2 - 0.1; z += 2) {
      for (const s of [-1, 1]) {
        b.add(new THREE.BoxGeometry(0.18, H - 0.2, 0.19), rib, at(s * (half - 0.09), (H - 0.2) / 2, z));
        b.add(new THREE.BoxGeometry(0.046, 0.68, 0.226), dark, at(s * 1.534, 1.72, z));
        b.add(new THREE.BoxGeometry(0.032, 0.536, 0.202), marker, at(s * 1.507, 1.72, z));
        for (const y of [1.51, 1.65, 1.79, 1.93]) {
          b.add(new THREE.BoxGeometry(0.071, 0.013, 0.221), tray, at(s * 1.522, y, z));
        }
        for (const dz of [-0.096, 0.096]) {
          b.add(new THREE.BoxGeometry(0.204, H - 0.28, 0.022), tray, at(s * (half - 0.102), (H - 0.28) / 2, z + dz));
        }
        b.add(rounded(0.25, 0.068, 0.33, 0.012, 1), rib, at(s * 1.625, 0.034, z));
        for (const dz of [-0.132, 0.132]) b.add(bolt, m.steelBrushed, at(s * 1.542, 0.074, z + dz));
        b.add(new THREE.BoxGeometry(0.34, 0.16, 0.22), rib, at(s * (half - 0.2), H - 0.32, z, 0, 0, s * 0.6));
        for (const y of [0.5, 1.3, 2.1]) b.add(bolt, m.steelBrushed, at(s * 1.565, y, z, 0, 0, Math.PI / 2));
        b.solid(s > 0 ? 1.54 : -half, 0, z - 0.11, s > 0 ? half : -1.54, H, z + 0.11, 'metal');
      }
      b.add(new THREE.BoxGeometry(half * 2, 0.22, 0.22), rib, at(0, H - 0.11, z));
    }
    // Cable trays high on both walls with bundled cable; pipes along the east wall.
    for (const s of [-1, 1]) {
      const x = s * (half - 0.2);
      b.add(new THREE.BoxGeometry(0.3, 0.02, span), tray, at(x, H - 0.48, 0));
      b.add(new THREE.BoxGeometry(0.02, 0.08, span), tray, at(x - s * 0.15, H - 0.44, 0));
      for (let k = 0; k < 4; k++) b.add(new THREE.CylinderGeometry(0.022, 0.022, span, 6), k === 2 ? cableRed : cable, at(x + (k - 1.5) * 0.05, H - 0.445, 0, Math.PI / 2, 0, 0));
      for (let z = -L / 2 + 1; z < L / 2; z += 2) b.add(new THREE.BoxGeometry(0.3, 0.3, 0.03), tray, at(x, H - 0.32, z));
    }
    for (const [y, r, mat] of [[2.45, 0.07, teal], [2.22, 0.05, dark]] as const) {
      b.add(new THREE.CylinderGeometry(r, r, span, 12), mat, at(half - 0.14, y, 0, Math.PI / 2, 0, 0));
      for (let z = -L / 2 + 0.8; z < L / 2; z += 2.4) b.add(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.05, 12), mat, at(half - 0.14, y, z, Math.PI / 2, 0, 0));
    }
    // A continuous pair of insulated mains, with collars and hangers under the ceiling beams.
    for (const [x, radius] of [[-0.82, 0.15], [-0.49, 0.106]] as const) {
      b.add(new THREE.CylinderGeometry(radius, radius, span, 16), m.steelBrushed, at(x, H - 0.39, 0, Math.PI / 2));
      for (let z = -L / 2 + 1; z < L / 2; z += 2) {
        b.add(new THREE.CylinderGeometry(radius + 0.012, radius + 0.012, 0.065, 16), dark, at(x, H - 0.39, z, Math.PI / 2));
        b.add(new THREE.BoxGeometry(0.04, 0.24, 0.046), tray, at(x, H - 0.27, z));
      }
    }
    // Coil in an open cabinet on the left, in front of the backplate.
    const hz = 1.05;
    b.add(rounded(0.055, 0.9, 0.84, 0.012, 1), dark, at(-1.66, 1.28, hz));
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.18, 0.9, 0.028), tray, at(-1.59, 1.28, hz + s * 0.41));
      b.add(new THREE.BoxGeometry(0.18, 0.028, 0.815), tray, at(-1.59, 1.28 + s * 0.44, hz));
    }
    for (let i = 0; i < 5; i++) {
      b.add(new THREE.TorusGeometry(0.13 + i * 0.048, 0.026, 8, 32), hose, at(-1.56, 1.32, hz, 0, Math.PI / 2));
    }
    b.add(new THREE.CylinderGeometry(0.088, 0.088, 0.14, 12), brass, at(-1.57, 1.32, hz, 0, 0, Math.PI / 2));
    b.add(new THREE.CylinderGeometry(0.027, 0.043, 0.24, 12), brass, at(-1.55, 0.94, hz + 0.18, Math.PI / 2));
    b.solid(-half, 0.82, hz - 0.43, -1.5, 1.74, hz + 0.43, 'metal');

    // The same enamel destination plate reads from either approach.
    for (const s of [-1, 1]) {
      const z = s * threshold;
      const label = s === 1 ? 'LAUNDRY' : 'CREW QTRS';
      const map = textTexture([label], 640, 144, '#1c2221', '#f2e2bd', 'bold 95px Arial, sans-serif');
      const face = std(0xffffff, 0.53, 0.07, { map, emissive: 0x70644c, emissiveMap: map, emissiveIntensity: 0.52 });
      b.add(rounded(1.49, 0.34, 0.052, 0.018, 2), dark, at(0, 2.615, z));
      b.add(new THREE.PlaneGeometry(1.444, 0.302), face, at(0, 2.615, z + s * 0.032, 0, s > 0 ? 0 : Math.PI));
      for (const x of [-0.683, 0.683]) b.add(bolt, brass, at(x, 2.615, z + s * 0.037, Math.PI / 2));
    }
    const hazard = textTexture([''], 512, 64, '#000', '#151515', '12px monospace', true);
    b.add(new THREE.PlaneGeometry(2, 0.24).rotateX(-Math.PI / 2), decal(hazard, 0.95), at(0, 0.005, threshold + 0.14));
    for (const x of [-0.93, -0.47, 0, 0.47, 0.93]) b.add(bolt, tray, at(x, 0.003, threshold + 0.31));
    // Damp tread marks fade away from Laundry. The pattern breaks up across the brushed floor plates.
    const tread = canvasTexture(256, 1024, (ctx) => {
      ctx.fillStyle = '#09121b';
      for (let i = 0; i < 7; i++) {
        ctx.save();
        ctx.globalAlpha = 1 - i * 0.13;
        ctx.translate(178 + (i % 2 ? 24 : -24) - i * 15, 52 + i * 153);
        ctx.rotate(Math.PI + (i % 2 ? 0.16 : -0.08));
        for (let row = 0; row < 13; row++) {
          if (row === 8 || row === 9) continue;
          const w = row < 2 || row > 10 ? 9 : 13;
          for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(side, -30 + row * 5);
            ctx.rotate(-side * 0.23);
            ctx.fillRect(0, 0, side * w, 3);
            ctx.restore();
          }
        }
        for (let k = 0; k < 120; k++) ctx.clearRect(rng.range(-16, 16), rng.range(-32, 32), 2, 2);
        ctx.restore();
      }
    });
    const prints = decal(tread, 0.41);
    prints.roughness = 0.19;
    b.add(new THREE.PlaneGeometry(1.12, 4.48).rotateX(-Math.PI / 2), prints, at(-0.31, 0.004, threshold + 2.7));
    for (const z of [L / 2 - 2, 0, -L / 2 + 2]) {
      const cage = addCageLamp(b, at(0, H - 0.22, z, Math.PI / 2), 0xd6e4ea, 2);
      // Keep lighting the rib faces on tiers where a bare custom cone would leave only the luminous bulb.
      b.light([0, cage.pos.y - 0.14, z], 'ceiling', 0, undefined,
        { embedded: true, emissive: cage.bulb, aim: [0, -1, 0], cone: 76, fill: true, optics: { penumbra: 0.46 } });
    }
    b.add(rounded(0.26, 0.21, 0.06, 0.01, 1), rib, at(0.92, 2.6, threshold - 0.009));
    const lamp = addCageLamp(b, at(0.92, 2.6, threshold + 0.02, 0, 0, -Math.PI / 2), 0xff4a32, 2.2);
    b.light([lamp.pos.x, lamp.pos.y, lamp.pos.z + 0.11], 'wall', 0, undefined,
      { aim: [-0.3, -0.94, 0.16], emissive: lamp.bulb, embedded: true, cone: 56, fill: { ahead: 0.22, share: 0.34 } });
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

const lockInteriorPiece: PieceDef = {
  id: 'ops_lock_interior',
  family: 'prop',
  footprint: [0, 0],
  generate(_p, rng) {
    const b = new PieceBuilder();
    const half = 1.75;
    const steel = std(0x5d666b, 0.45, 0.8);
    const dark = std(0x1d2226, 0.55, 0.6);
    const slat = std(0x6a4a32, 0.55, 0.05);
    const cream = std(0xd3cbb3, 0.5, 0.08);
    const brass = std(0xb08a4e, 0.32, 0.9);
    const gaugeFace = std(0xe8e2cf, 0.4, 0, { emissive: 0xfff0d0, emissiveIntensity: 0.12 });
    const amber = glow(0xffad45, 2.4, 0x3a2208);
    const green = glow(0x5cff8c, 1.8, 0x0a2210);
    // Bench on the north wall: steel brackets, walnut-stained slats.
    const bz = -half + 0.24;
    for (const x of [-0.9, 0.9]) {
      b.add(new THREE.BoxGeometry(0.05, 0.45, 0.42), steel, at(x, 0.225, bz));
      b.add(new THREE.BoxGeometry(0.05, 0.05, 0.42), steel, at(x, 0.43, bz));
    }
    for (let k = 0; k < 4; k++) b.add(new THREE.BoxGeometry(2.3, 0.035, 0.09), slat, at(0, 0.47, bz - 0.15 + k * 0.1));
    b.solid(-1.2, 0, -half, 1.2, 0.5, bz + 0.22, 'metal');
    // Coat hooks above it; one coverall hangs there, a hard hat on the next hook.
    b.add(new THREE.BoxGeometry(2.2, 0.08, 0.03), dark, at(0, 1.75, -half + 0.015));
    for (let k = 0; k < 5; k++) b.add(cylinderBetween(new THREE.Vector3(-0.88 + k * 0.44, 1.75, -half + 0.03), new THREE.Vector3(-0.88 + k * 0.44, 1.8, -half + 0.12), 0.01, 6), steel);
    const cloth = clothMaterials();
    addCoverall(b, cloth, at(-0.44, 1.83, -half + 0.19, 0, 0.12, 0.02), { near: true, leg: 0.5, phase: 1.3, hanger: false }, rng);
    const hat = std(0xd8b02c, 0.45, 0.05);
    b.add(new THREE.SphereGeometry(0.13, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat, at(0.45, 1.72, -half + 0.16, -0.25, 0, 0));
    b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 18), hat, at(0.45, 1.72, -half + 0.17, -0.25, 0, 0));
    // Equalisation panel on the south wall: two gauges, a lit CYCLE COMPLETE tell-tale, an intercom.
    const pz = half - 0.03;
    b.add(rounded(1.1, 0.8, 0.06, 0.02), cream, at(-0.3, 1.5, pz));
    for (const [i, x] of [-0.62, -0.32].entries()) {
      b.add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 20), brass, at(x, 1.62, pz - 0.04, Math.PI / 2, 0, 0));
      b.add(new THREE.CircleGeometry(0.095, 20), gaugeFace, at(x, 1.62, pz - 0.066, 0, Math.PI, 0));
      b.add(new THREE.BoxGeometry(0.006, 0.08, 0.004), dark, at(x, 1.64, pz - 0.07, 0, 0, i ? 0.4 : -0.9));
    }
    const cycle = textTexture(['CYCLE', 'COMPLETE'], 256, 128, '#2a1a06', '#ffb050', 'bold 40px ui-monospace, Menlo, Consolas, monospace');
    const tell = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), new THREE.MeshStandardMaterial({ map: cycle, emissiveMap: cycle, emissive: 0xffffff, emissiveIntensity: 1.1 }));
    tell.applyMatrix4(at(0.02, 1.64, pz - 0.034, 0, Math.PI, 0));
    tell.userData['noShadow'] = true;
    b.dynamic(tell);
    for (const [k, mat] of [amber, green, green].entries()) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), mat);
      l.position.set(-0.6 + k * 0.12, 1.3, pz - 0.035);
      l.userData['noShadow'] = true;
      b.dynamic(l);
    }
    b.add(new THREE.BoxGeometry(0.2, 0.26, 0.05), dark, at(0.42, 1.42, pz - 0.03));
    for (let k = 0; k < 6; k++) b.add(new THREE.BoxGeometry(0.15, 0.01, 0.01), steel, at(0.42, 1.47 + k * 0.025 - 0.07, pz - 0.058));
    // Sign over the panel, toward the operations door.
    const sign = textTexture(['STATION OPERATIONS', '▶  AUTHORISED CREW'], 1024, 256, '#e4e9ec', '#16324a', 'bold 74px Georgia, "Times New Roman", serif');
    b.add(new THREE.BoxGeometry(1.5, 0.4, 0.03), dark, at(0.6, 2.45, pz - 0.015));
    b.add(new THREE.PlaneGeometry(1.44, 0.36), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.6, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.15 }), at(0.6, 2.45, pz - 0.032, 0, Math.PI, 0));
    // Hazard bands at both thresholds.
    const hazard = textTexture([''], 512, 64, '#000', '#151515', '12px monospace', true);
    for (const s of [-1, 1]) b.add(new THREE.PlaneGeometry(0.3, 2.4).rotateX(-Math.PI / 2), decal(hazard, 0.9), at(s * (half - 0.2), 0.004, 0));
    // Warm caged lamp over the panel: this is the quiet room.
    const lamp = addCageLamp(b, at(-1.3, 2.4, half, 0, Math.PI, 0), 0xffc070, 2.4);
    const aim = new THREE.Vector3(0.3, -0.8, -0.5).normalize();
    b.light([lamp.pos.x, lamp.pos.y - 0.05, lamp.pos.z - 0.05], 'wall', 0, undefined, { aim: [aim.x, aim.y, aim.z], emissive: lamp.bulb, embedded: true, cone: 70 });
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

const fauxDoorPiece: PieceDef = {
  id: 'upper_faux_door',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const label = strParam(p, 'label', 'SEALED');
    const frame = std(0x2c3337, 0.5, 0.75);
    const leaf = std(0x4f5b62, 0.42, 0.8);
    const rib = std(0x3c464c, 0.45, 0.8);
    const glassDark = std(0x05090c, 0.08, 0.3);
    const redLamp = glow(0xff3a28, 2.6, 0x2a0604);
    // Jambs and header, proud of the wall by 0.1 m.
    for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.3, 2.72, 0.1), frame, at(s * 1.15, 1.36, 0.05));
    b.add(new THREE.BoxGeometry(2.6, 0.32, 0.1), frame, at(0, 2.56, 0.05));
    // Leaf: two halves meeting in the middle, horizontal ribs, wired viewports.
    for (const s of [-1, 1]) {
      b.add(new THREE.BoxGeometry(0.99, 2.4, 0.04), leaf, at(s * 0.5, 1.2, 0.03));
      for (const y of [0.35, 0.95, 1.95]) b.add(new THREE.BoxGeometry(0.85, 0.06, 0.03), rib, at(s * 0.5, y, 0.06));
      b.add(new THREE.BoxGeometry(0.26, 0.4, 0.01), glassDark, at(s * 0.5, 1.5, 0.052));
      b.add(new THREE.BoxGeometry(0.3, 0.44, 0.012), rib, at(s * 0.5, 1.5, 0.048));
    }
    b.add(new THREE.BoxGeometry(0.03, 2.4, 0.06), frame, at(0, 1.2, 0.05));
    // Hazard chevrons along the foot.
    const hazard = textTexture([''], 512, 64, '#000', '#151515', '12px monospace', true);
    b.add(new THREE.PlaneGeometry(1.98, 0.18), decal(hazard, 0.95), at(0, 0.12, 0.052));
    // Status: a red lamp and a plaque naming where it goes.
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.03), redLamp);
    lamp.position.set(1.15, 1.75, 0.115);
    lamp.userData['noShadow'] = true;
    b.dynamic(lamp);
    const plaque = textTexture([label, 'SEALED'], 512, 160, '#e6ecef', '#1a2a36', 'bold 52px ui-monospace, Menlo, Consolas, monospace');
    b.add(new THREE.PlaneGeometry(1.1, 0.34), new THREE.MeshStandardMaterial({ map: plaque, roughness: 0.6, emissiveMap: plaque, emissive: 0xffffff, emissiveIntensity: 0.2 }), at(0, 2.56, 0.102));
    return b.build();
  },
};

export const UPPER_INDUSTRY_PIECES: PieceDef[] = [...UPPER_LAUNDRY_PIECES, ...UPPER_OPERATIONS_PIECES, servicePassagePiece, lockInteriorPiece, fauxDoorPiece];
