import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Rng } from '../../core/rng.ts';
import { layoutWord } from '../../render/logo.ts';
import { SIGN_GLYPHS } from '../../render/signLetters.ts';
import { at, cylinderBetween, pipe, rounded } from './geom.ts';
import { PieceBuilder, boolParam, numParam, strParam, type PieceDef } from './types.ts';
import { COVERALL_HOOK, addCageLamp, addCoverall, canvasTexture, clothMaterials, glow, lcg, mul, std, type ClothSink } from './upperIndustryShared.ts';
import { steam } from './upperSteam.ts';

/**
 * The Laundry, U12 (openspec ep04-upper-deck-art D4, `docs/ep04-map.md`): the painting `laundry.png` built at body
 * scale. A long rail of coveralls on the left of the aisle, front-loading dryers on the right, a wire linen trolley, a
 * trench drain in wet paint, foil ducting overhead and one blue caged lamp at the far end, under which a row of hems
 * leaves a gap at shoe height.
 *
 * - `laundry_coverall_rail`: an overhead conveyor rail with coveralls, `length` along local x. `sway` of them stir in
 *   the draught from the ducts; `hold` is a local x with no gap within 0.6 m (where someone stands behind the hems).
 * - `laundry_dryer_bank`: `count` industrial dryers, back on z = 0, doors facing +z.
 * - `laundry_linen_trolley`: low towel cart, or tall linen cage with `loaded`.
 * - `laundry_store_frame`, `laundry_mending_bench`: two open bays and the lit worktop in F2, facing +z.
 * - `laundry_wet_floor`: trench drain along local x, puddles and flaking paint around it. Flush, no collision.
 * - `laundry_overhead`: foil flex duct and black pipework hung `height` up, along local x. Above head height.
 * - `laundry_cage_lamp`: the blue caged bulkhead lamp, wall-mounted; its `wall` slot aims down the aisle. `halo`
 *   (0 none) hangs a glow round the cage and a faint beam in the damp air along its aim.
 */

/** Collects a part's meshes and merges them per material into one group, so a moving garment costs a few draws. */
class MergedBatch implements ClothSink {
  private readonly parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(geometry: THREE.BufferGeometry, material: THREE.Material, matrix?: THREE.Matrix4): void {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    if (matrix) g.applyMatrix4(matrix);
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    g.clearGroups();
    const list = this.parts.get(material);
    if (list) list.push(g);
    else this.parts.set(material, [g]);
  }

  into(group: THREE.Group): void {
    for (const [mat, list] of this.parts) {
      const merged = list.length > 1 ? mergeGeometries(list, false) : list[0]!;
      if (merged && merged !== list[0]) for (const g of list) g.dispose();
      for (const g of merged ? [merged] : list) {
        const mesh = new THREE.Mesh(g, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    this.parts.clear();
  }
}

/** A soft round glow, white at the centre: tinted by the material that uses it. */
let haloTex: THREE.Texture | null = null;
function haloTexture(): THREE.Texture {
  haloTex ??= canvasTexture(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }, [0, 0, 0]);
  return haloTex;
}

/** Bright at the top of the UV, gone by the bottom: a beam that fades away from its lamp. */
let beamTex: THREE.Texture | null = null;
function beamTexture(): THREE.Texture {
  beamTex ??= canvasTexture(8, 128, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 128);
  }, [0, 0, 0]);
  return beamTex;
}

/** An additive glow mesh: no shadow, never hit by a ray. */
function glowMesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData['noShadow'] = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 5;
  return mesh;
}

// ---------------------------------------------------------------------------------------------------------------

/** Opaque finishes share the room's flat material buckets (ep04-laundry-stores D3). */
function finish(color: number, roughness = 0.5, metalness = 0) {
  const material = std(color, roughness, metalness);
  material.userData.flat = true;
  return material;
}

function plate(b: PieceBuilder, text: string, x: number, y: number, z: number, height: number) {
  const word = layoutWord(text, 15, SIGN_GLYPHS);
  const w = word.width + 80;
  const h = 172;
  const width = height * w / h;
  const map = canvasTexture(Math.round(w), h, (ctx) => {
    ctx.fillStyle = '#192325';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ebcf99';
    for (const letter of word.letters) {
      ctx.setTransform(1, 0, 0, 1, letter.x + 40, 36);
      ctx.fill(new Path2D(letter.d), 'evenodd');
    }
  });
  const bronze = finish(0xb18957, 0.32, 0.55);
  b.add(rounded(width + 0.024, height + 0.024, 0.045, 0.01, 1), bronze, at(x, y, z + 0.022));
  b.add(new THREE.PlaneGeometry(width, height), std(0xffffff, 0.58, 0, {
    map, emissiveMap: map, emissive: 0xffdfb0, emissiveIntensity: 0.25,
  }), at(x, y, z + 0.05));
}

/** Pressure dial, local +z out from the housing. */
function gauge(b: PieceBuilder, x: number, y: number, z: number, angle: number) {
  const brass = finish(0xb49362, 0.3, 0.6);
  const ink = finish(0x22221f);
  b.add(new THREE.CylinderGeometry(0.108, 0.108, 0.06, 24), brass, at(x, y, z + 0.03, Math.PI / 2));
  b.add(new THREE.CircleGeometry(0.094, 24), finish(0xe2d6b9), at(x, y, z + 0.064));
  for (let i = -10; i <= 10; i++) {
    const a = i * 0.23;
    b.add(new THREE.BoxGeometry(0.003, i % 5 ? 0.009 : 0.02, 0.002), ink,
      at(x - Math.sin(a) * 0.078, y + Math.cos(a) * 0.078, z + 0.067, 0, 0, a));
  }
  b.add(new THREE.BoxGeometry(0.006, 0.09, 0.004).translate(0, 0.025, 0), ink, at(x, y, z + 0.071, 0, 0, angle));
  b.add(new THREE.CircleGeometry(0.011, 10), brass, at(x, y, z + 0.075));
}

const coverallRailPiece: PieceDef = {
  id: 'laundry_coverall_rail',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng) {
    const b = new PieceBuilder();
    const L = numParam(p, 'length', 6);
    const railY = numParam(p, 'rail', 2.15);
    const ceiling = numParam(p, 'ceiling', 4);
    const spacing = numParam(p, 'spacing', 0.24);
    const near = strParam(p, 'detail', 'near') !== 'far';
    const facing = numParam(p, 'facing', 1) < 0 ? -1 : 1;
    // `along`: shoulders along the rail, fronts facing +z (facing 1) or -z: a curtain of hems seen face-on.
    const along = boolParam(p, 'along', false);
    const gapChance = numParam(p, 'gaps', 0.08);
    // A crossing is a break in the clothes under a continuous rail. Leave shoulder room at either end.
    const crossing = numParam(p, 'crossing', 0);
    const hemVar = numParam(p, 'hemVar', 0.05);
    const leg = numParam(p, 'leg', 0.8);

    const cloth = clothMaterials();
    const galv = finish(0x919ea3, 0.35, 0.6);
    const dark = finish(0x25292c, 0.6, 0.6);
    const bronze = finish(0x9b7955, 0.35, 0.6);

    // Rail: square tube, end stops, drop rods to a trolley track under the ceiling, as the painting's conveyor.
    b.add(new THREE.BoxGeometry(L, 0.035, 0.035), galv, at(0, railY, 0));
    for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(0.03, 0.09, 0.06), dark, at((s * L) / 2, railY - 0.02, 0));
    const trackY = ceiling - 0.16;
    b.add(new THREE.BoxGeometry(L + 0.3, 0.012, 0.11), dark, at(0, trackY + 0.06, 0));
    b.add(new THREE.BoxGeometry(L + 0.3, 0.012, 0.11), dark, at(0, trackY - 0.06, 0));
    b.add(new THREE.BoxGeometry(L + 0.3, 0.12, 0.012), dark, at(0, trackY, 0));
    const drops = Math.max(2, Math.round(L / 1.8) + 1);
    for (let i = 0; i < drops; i++) {
      const x = -L / 2 + 0.15 + ((L - 0.3) * i) / (drops - 1);
      b.add(new THREE.CylinderGeometry(0.011, 0.011, trackY - railY - 0.1, 6), galv, at(x, (trackY - 0.07 + railY) / 2, 0));
      // Trolley carrier: two wheels on the lower flange and a yoke.
      b.add(new THREE.BoxGeometry(0.12, 0.05, 0.03), dark, at(x, trackY - 0.09, 0));
      for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(0.025, 0.025, 0.015, 10), bronze, at(x + s * 0.04, trackY - 0.045, 0, Math.PI / 2, 0, 0));
      b.add(new THREE.BoxGeometry(0.05, 0.04, 0.05), dark, at(x, railY + 0.04, 0));
      b.add(new THREE.BoxGeometry(0.12, 0.012, 0.12), dark, at(x, ceiling - 0.006, 0));
    }

    // A hooded inspection strip edges the shoulders of the transverse row.
    // The lower legs stay in silhouette against the light from the far cage.
    if (along) {
      // Suspended batch numbers break up the long rank of identical coats.
      // Leave the reveal at the far lamp and the moving hems unobstructed.
      for (const [i, x] of [-L * 0.31, 0, L * 0.31].entries()) {
        const y = railY + 0.852;
        for (const dx of [-0.311, 0.311]) {
          const span = trackY - y - 0.066;
          b.add(new THREE.CylinderGeometry(0.012, 0.012, span, 6), galv, at(x + dx, y + span / 2, 0.019));
        }
        plate(b, '0' + (i + 1), x, y, 0.04, 0.477);
        b.add(new THREE.BoxGeometry(0.816, 0.059, 0.132), bronze, at(x, y + 0.276, 0.033));
      }
      const lens = glow(0xd0f1ef, 0.96);
      lens.userData.glow = true;
      const pitch = (L - 0.3) / (drops - 1);
      for (let i = 0; i < drops - 1; i += 2) {
        const x = -L / 2 + 0.15 + pitch * (i + 0.5);
        const y = railY + 0.32;
        b.add(new THREE.BoxGeometry(pitch + 0.09, 0.087, 0.22), dark, at(x, y, 0.058));
        b.add(new THREE.BoxGeometry(pitch - 0.19, 0.042, 0.071), lens, at(x, y - 0.056, 0.129));
        for (const end of [-1, 1]) {
          b.add(new THREE.BoxGeometry(0.075, 0.156, 0.26), galv, at(x + end * pitch / 2, y, 0.059));
        }
      }
    }

    // The near rail turns west into the transverse row. Its return drops 10 cm to the shoe reveal.
    if (crossing) {
      const end = L / 2;
      for (const offset of [0, 0.105]) {
        const bend = Array.from({ length: 13 }, (_, i) => {
          const a = i * Math.PI / 24;
          return new THREE.Vector3(end + Math.sin(a), railY + offset - 0.1 * i / 12, Math.cos(a) - 1);
        });
        b.add(pipe(bend, offset ? 0.045 : 0.019), galv);
      }
      b.add(new THREE.BoxGeometry(L, 0.085, 0.075), galv, at(0, railY + 0.105, 0));
      b.add(rounded(0.4, 0.22, 0.2, 0.03), dark, at(end, railY + 0.19, 0));
      for (let i = -3; i <= 3; i++) {
        b.add(new THREE.BoxGeometry(0.016, 0.13, 0.012), galv, at(end + i * 0.04, railY + 0.19, 0.103));
      }
    }

    // Garments.
    const usable = L - 0.25;
    const n = Math.max(1, Math.floor(usable / spacing));
    const hold = p['hold'] === undefined ? null : numParam(p, 'hold', 0);
    // A few hang in the duct draught, spread along the rail, each turning on its hook at its own pace.
    const swayCount = Math.max(0, Math.min(n, Math.round(numParam(p, 'sway', 0))));
    const swaying = new Set<number>();
    for (let k = 0; k < swayCount; k++) swaying.add(Math.min(n - 1, Math.floor(((k + 0.5) / swayCount) * n) + (k % 2 ? 1 : 0)));
    for (let i = 0; i < n; i++) {
      const x = -usable / 2 + spacing * (i + 0.5) + rng.range(-0.03, 0.03);
      if (crossing && Math.abs(x) < crossing / 2 + 0.16) continue;
      const roll = rng.next();
      const held = hold !== null && Math.abs(x - hold) < 0.6;
      if (roll < gapChance && !held && !swaying.has(i)) {
        // A gap: sometimes a bare hanger left swinging.
        if (roll < gapChance * 0.45) {
          const yaw = along ? (facing > 0 ? 0 : Math.PI) : facing > 0 ? Math.PI / 2 : -Math.PI / 2;
          const m4 = at(x, railY + 0.03, 0, 0, yaw + rng.range(-0.5, 0.5), 0);
          b.add(new THREE.TorusGeometry(0.028, 0.0035, 4, 8, Math.PI * 1.35), cloth.hanger, mul(m4, at(0.004, -0.028, 0, 0, 0, -0.5)));
          b.add(cylinderBetween(new THREE.Vector3(-0.2, -COVERALL_HOOK + 0.02, 0), new THREE.Vector3(0.2, -COVERALL_HOOK + 0.02, 0), 0.0035, 4), cloth.hanger, m4);
          b.add(cylinderBetween(new THREE.Vector3(0, -0.055, 0), new THREE.Vector3(-0.2, -COVERALL_HOOK + 0.02, 0), 0.004, 4), cloth.hanger, m4);
          b.add(cylinderBetween(new THREE.Vector3(0, -0.055, 0), new THREE.Vector3(0.2, -COVERALL_HOOK + 0.02, 0), 0.004, 4), cloth.hanger, m4);
        }
        continue;
      }
      const base = along ? (facing > 0 ? 0 : Math.PI) : facing > 0 ? Math.PI / 2 : -Math.PI / 2;
      // The end garment has turned on its hook. Leave the route to the shoes intact.
      const turn = crossing && i === 0 ? -0.32 : crossing ? 0.63 : 0;
      const yaw = base + turn + rng.range(-0.22, 0.22);
      if (crossing) {
        b.add(new THREE.CylinderGeometry(0.047, 0.047, 0.1, 14), dark, at(x, railY + 0.11, 0, Math.PI / 2));
        b.add(new THREE.CylinderGeometry(0.023, 0.023, 0.115, 10), bronze, at(x, railY + 0.11, 0, Math.PI / 2));
        b.add(new THREE.BoxGeometry(0.03, 0.11, 0.02), galv, at(x, railY + 0.056, 0.05));
      }
      // Face-on rows overlap by half a garment: alternate them front and back so they layer like a curtain.
      const z = along ? (i % 2 ? 0.065 : -0.065) + rng.range(-0.02, 0.02) : rng.range(-0.025, 0.025);
      const place = at(x, railY + 0.03, z, rng.range(-0.025, 0.025), yaw, rng.range(-0.02, 0.02));
      const opts = { near, leg: leg + rng.range(-hemVar, hemVar), phase: rng.range(0, Math.PI * 2) };
      if (!swaying.has(i)) {
        addCoverall(b, cloth, place, opts, rng);
        continue;
      }
      const batch = new MergedBatch();
      addCoverall(batch, cloth, new THREE.Matrix4(), opts, rng);
      const hook = new THREE.Group();
      place.decompose(hook.position, hook.quaternion, hook.scale);
      const swing = new THREE.Group();
      hook.add(swing);
      batch.into(swing);
      b.dynamic(hook);
      const period = rng.range(3.4, 5.2);
      const amp = rng.range(0.038, 0.055);
      const off = rng.range(0, Math.PI * 2);
      const w = (Math.PI * 2) / period;
      b.tick((t) => {
        // Sideways on the hook, a little fore and aft, and a slow twist: air, not a hand.
        swing.rotation.z = amp * (Math.sin(t * w + off) + 0.4 * Math.sin(t * w * 0.43 + off * 1.7));
        swing.rotation.x = amp * 0.45 * Math.sin(t * w * 0.71 + off * 0.6);
        swing.rotation.y = amp * 1.6 * Math.sin(t * w * 0.29 + off * 2.1);
      });
    }

    // Keep the light path under the cuffs. Without a shadow spot the pool needs an explicit fill for a cone.
    if (hold !== null) {
      b.light([hold + 0.64, 0.18, 0.42], 'wall', 0, undefined, {
        embedded: true, aim: [-0.46, -0.09, -0.88], cone: 34, optics: { near: 0.05, penumbra: 0.85 },
        fill: { share: 0.22, ahead: 0.12 },
      });
    }
    // Hanging cloth stops the player only: Priya and the infected push through, shots pass.
    if (boolParam(p, 'block', true)) {
      const half = along ? 0.2 : 0.24;
      if (crossing) {
        b.playerOnlySolid(-L / 2, 0.15, -half, -crossing / 2, railY, half);
        b.playerOnlySolid(crossing / 2, 0.15, -half, L / 2, railY, half);
      } else {
        b.playerOnlySolid(-L / 2, 0.15, -half, L / 2, railY, half);
      }
    }
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

const DRYER_W = 1.7;
const DRYER_D = 1.15;
const DRYER_H = 2.35;

// A towel caught by a rib rides up the shell, falls back and rolls into the next rib.
// Keep the door, reflections, glass grime and hinges stationary.
function tumblingLoad(b: PieceBuilder, x: number, y: number, z: number, phase: number) {
  const rotor = b.dynamic(new THREE.Group());
  rotor.position.set(x, y, z - 0.27);
  const fins = new MergedBatch();
  const nickel = std(0xa0a8a9, 0.38, 0.6, { emissive: 0x594c36 });
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    fins.add(rounded(0.059, 0.063, 0.49, 0.017, 1), nickel, at(0.39 * Math.sin(a), -0.39 * Math.cos(a), 0, 0, 0, a));
  }
  fins.into(rotor);
  const towel = new THREE.SphereGeometry(1, 36, 22);
  const v = towel.getAttribute('position');
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i), h = v.getY(i), d = v.getZ(i);
    const fold = Math.sin(u * 12 + 3 * d) * 0.017 + Math.cos(d * 17 + 5 * h) * 0.014;
    v.setXYZ(i, u * (0.208 + fold), h * (0.112 + fold) + 0.03 * u * u, d * (0.193 + fold));
  }
  towel.computeVertexNormals();
  const load = b.dynamic(new THREE.Mesh(towel, std(0xcfbea3, 0.94, 0, {
    map: clothMaterials().cloth[0]!.map, emissive: 0x79563c, emissiveIntensity: 0.65,
  })));
  load.userData.noShadow = rotor.userData.noShadow = true;
  const period = 1.08;
  const speed = 2 * Math.PI / (3 * period);
  b.tick(t => {
    rotor.rotation.z = (t + phase) * speed;
    const age = (t + phase) % period;
    const angle = Math.min(age, 0.76) * speed;
    const drop = Math.max(0, (age - 0.76) / (period - 0.76));
    load.position.set(x + 0.23 * Math.sin(angle) * (1 - drop),
      y - 0.23 * (Math.cos(angle) * (1 - drop * drop) + drop * drop), z - 0.237);
    load.rotation.z = angle * (1 - drop);
  });
  b.soundLoop({ sound: 'ventFan', pos: [x, y, z], gain: 0.36, rate: 0.75 + phase * 0.14, maxDist: 10, reverb: 0.27 });
  steam(b, [x, DRYER_H + 0.2, 0.94], false);
}

let lintMap: THREE.Texture | undefined;
function dryerStreaks() {
  return lintMap ??= canvasTexture(256, 256, ctx => {
    const r = lcg(0x44b6);
    for (let i = 0; i < 150; i++) {
      const x = 25 + r() * 206;
      const start = r() * 42;
      const end = 62 + r() * 192;
      const streak = ctx.createLinearGradient(0, start, 0, end);
      streak.addColorStop(0, 'rgba(255,255,255,0)');
      streak.addColorStop(0.18, 'rgba(255,255,255,0.35)');
      streak.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = streak;
      ctx.fillRect(x, start, 1 + r() * 7, end - start);
    }
  });
}

const dryerBankPiece: PieceDef = {
  id: 'laundry_dryer_bank',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng) {
    const b = new PieceBuilder();
    const count = Math.max(1, Math.round(numParam(p, 'count', 2)));
    const steel = std(0x9ca8aa, 0.39, 0.58);
    const steelDark = std(0x4b5357, 0.42, 0.82);
    const chrome = std(0xc9d0d4, 0.12, 1);
    const seam = std(0x14181b, 0.8, 0.3);
    const glass = std(0x193138, 0.095, 0.22, { transparent: true, opacity: 0.29, depthWrite: false });
    const drum = std(0x6f777c, 0.3, 0.9, { side: THREE.BackSide });
    const drumBack = std(0x23292c, 0.5, 0.8);
    const panel = std(0x202629, 0.5, 0.5);
    const grime = std(0x30231a, 0.95, 0.1, { map: dryerStreaks(), transparent: true, opacity: 0.72, depthWrite: false });
    const bronze = finish(0xb29568, 0.28, 0.65);
    const ledGreen = glow(0x88be9d, 1.1, 0x0a1a10);
    const ledAmber = glow(0xffa53a, 1.8, 0x1a1006);
    const W = DRYER_W * count;
    // Shared plinth and header so the bank reads as one installation.
    b.add(new THREE.BoxGeometry(W, 0.12, DRYER_D - 0.1), seam, at(0, 0.06, (DRYER_D - 0.1) / 2));
    b.add(rounded(W + 0.04, 0.18, DRYER_D + 0.02, 0.02), steelDark, at(0, DRYER_H + 0.09, DRYER_D / 2));
    for (let u = 0; u < count; u++) {
      const cx = -W / 2 + DRYER_W * (u + 0.5);
      const front = DRYER_D;
      // The drum must actually be visible through the glass. Leave the front of the case open.
      const hw = DRYER_W / 2 - 0.015;
      const fascia = new THREE.Shape();
      fascia.moveTo(-hw, 0.12);
      fascia.lineTo(-hw, DRYER_H);
      fascia.lineTo(hw, DRYER_H);
      fascia.lineTo(hw, 0.12);
      fascia.closePath();
      const opening = new THREE.Path();
      opening.absarc(0, 1.3, 0.42, 0, 2 * Math.PI, false);
      fascia.holes.push(opening);
      b.add(new THREE.ShapeGeometry(fascia, 20), steel, at(cx, 0, front));
      for (const s of [-1, 1]) {
        b.add(new THREE.BoxGeometry(0.02, DRYER_H - 0.12, DRYER_D), steelDark,
          at(cx + s * (hw - 0.01), (DRYER_H + 0.12) / 2, front / 2));
      }
      // Panel seams.
      b.add(new THREE.BoxGeometry(DRYER_W - 0.06, 0.01, 0.004), seam, at(cx, 0.72, front + 0.002));
      b.add(new THREE.BoxGeometry(DRYER_W - 0.06, 0.01, 0.004), seam, at(cx, 1.92, front + 0.002));
      // Door: dark flange, chrome rim, domed glass over a perforated drum with three lifters.
      const dy = 1.3;
      const dz = front + 0.01;
      b.add(new THREE.RingGeometry(0.415, 0.59, 48), steelDark, at(cx, dy, dz));
      for (let k = 0; k < 12; k++) {
        const a = k * Math.PI / 6;
        b.add(new THREE.CylinderGeometry(0.017, 0.017, 0.017, 6), bronze,
          at(cx + Math.cos(a) * 0.565, dy + Math.sin(a) * 0.565, dz + 0.01, Math.PI / 2));
      }
      b.add(new THREE.TorusGeometry(0.49, 0.055, 12, 48), chrome, at(cx, dy, dz + 0.05));
      b.add(new THREE.TorusGeometry(0.43, 0.02, 8, 40), chrome, at(cx, dy, dz + 0.07));
      b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.55, 28, 1, true), drum, at(cx, dy, dz - 0.27, Math.PI / 2, 0, 0));
      b.add(new THREE.CircleGeometry(0.42, 28), drumBack, at(cx, dy, dz - 0.54));
      if (u === 0) {
        tumblingLoad(b, cx, dy, dz, rng.next());
      } else {
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + rng.range(0, 1);
          b.add(new THREE.BoxGeometry(0.06, 0.06, 0.5), steelDark, at(cx + Math.cos(a) * 0.39, dy + Math.sin(a) * 0.39, dz - 0.27, 0, 0, a));
        }
        if (rng.chance(0.6)) b.add(rounded(0.5, 0.16, 0.36, 0.07, 2), std(0xb4b1a8, 0.95), at(cx + rng.range(-0.08, 0.08), dy - 0.3, dz - 0.3, 0, 0, rng.range(-0.15, 0.15)));
      }
      const dome = new THREE.SphereGeometry(1.25, 32, 4, 0, Math.PI * 2, 0, Math.asin(0.43 / 1.25));
      const glassMesh = new THREE.Mesh(dome, glass);
      glassMesh.applyMatrix4(at(cx, dy, dz + 0.07 - 1.25 * Math.cos(Math.asin(0.43 / 1.25)), Math.PI / 2, 0, 0));
      glassMesh.userData['noShadow'] = true;
      b.dynamic(glassMesh);
      // Hinge on the left, pull handle on the right.
      for (const hy of [-0.22, 0.22]) b.add(rounded(0.1, 0.12, 0.08, 0.015), chrome, at(cx - 0.56, dy + hy, dz + 0.03));
      b.add(rounded(0.13, 0.44, 0.1, 0.015), steelDark, at(cx + 0.57, dy, dz + 0.05));
      const handle = [[-0.17, 0.085], [-0.15, 0.18], [0.15, 0.18], [0.17, 0.085]] as const;
      b.add(pipe(handle.map(([y, z]) => new THREE.Vector3(cx + 0.57, dy + y, dz + z)), 0.023), bronze);
      // Mechanical gauge and cycle selectors.
      b.add(new THREE.BoxGeometry(DRYER_W - 0.16, 0.26, 0.03), panel, at(cx, 2.08, front + 0.015));
      gauge(b, cx - 0.49, 2.08, front + 0.03, rng.range(-1.1, 0.75));
      for (const [k, x] of [-0.05, 0.12, 0.29].entries()) {
        b.add(new THREE.CylinderGeometry(0.045, 0.05, 0.035, 18), chrome, at(cx + x, 2.08, front + 0.045, Math.PI / 2, 0, 0));
        b.add(new THREE.BoxGeometry(0.008, 0.035, 0.008), seam, at(cx + x, 2.1, front + 0.065, 0, 0, k * 0.7 - 0.4));
      }
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), u % 2 ? ledAmber : ledGreen);
      led.position.set(cx + 0.55, 2.08, front + 0.035);
      led.userData['noShadow'] = true;
      b.dynamic(led);
      // Lint drawer with a recessed pull and louvres.
      b.add(new THREE.BoxGeometry(DRYER_W - 0.3, 0.38, 0.02), steelDark, at(cx, 0.42, front + 0.006));
      b.add(new THREE.BoxGeometry(0.34, 0.04, 0.03), seam, at(cx, 0.55, front + 0.02));
      for (let k = 0; k < 6; k++) b.add(new THREE.BoxGeometry(DRYER_W - 0.42, 0.014, 0.02), seam, at(cx, 0.28 + k * 0.035, front + 0.018));
      // A tall grime run under the door and a rust-dark kick line, so the steel isn't showroom clean.
      b.add(new THREE.PlaneGeometry(0.5, 0.5), grime, at(cx + rng.range(-0.2, 0.2), 0.42, front + 0.031));
      b.add(new THREE.PlaneGeometry(DRYER_W - 0.06, 0.1), grime, at(cx, 0.17, front + 0.004));
      // Divider strip.
      if (u > 0) b.add(new THREE.BoxGeometry(0.04, DRYER_H - 0.12, 0.02), steelDark, at(cx - DRYER_W / 2, 0.12 + (DRYER_H - 0.12) / 2, front + 0.005));
    }
    // Rear exhaust stubs up into the duct.
    for (let u = 0; u < count; u++) {
      const cx = -W / 2 + DRYER_W * (u + 0.5);
      b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 14), steelDark, at(cx, DRYER_H + 0.43, 0.3));
    }
    b.solid(-W / 2, 0, 0, W / 2, DRYER_H + 0.18, DRYER_D + 0.2, 'metal');
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

/** Folds carry around the rounded front edge of a bundle. The two woven stripes wrap with them. */
function foldedLinen(b: PieceBuilder, rng: Rng, x: number, y: number, z: number, count: number, h: number) {
  const sheet = [finish(0xf1e7d2, 0.94), finish(0xded7c7, 0.96), finish(0xe9e1d3, 0.95)];
  const ticking = finish(0x3a5167, 0.9);
  for (let i = 0; i < count; ++i) {
    const width = rng.range(0.51, 0.55);
    const depth = rng.range(0.62, 0.68);
    const place = at(x + rng.range(-0.012, 0.012), y + (i + 0.5) * h, z + rng.range(-0.018, 0.018), 0, rng.range(-0.045, 0.045));
    const fabric = rng.pick(sheet);
    b.add(rounded(width, h, depth, 0.033, 1), fabric, place);
    b.add(rounded(width - 0.03, h * 0.45, 0.05, 0.017, 1), fabric, mul(place, at(0, h * 0.19, depth / 2 - 0.019)));
    if (i % 3 === 0 || i === count - 1) {
      for (const offset of [-0.16, -0.135]) {
        b.add(rounded(0.012, h + 0.006, depth + 0.016, 0.005, 1), ticking, mul(place, at(offset, 0, 0)));
      }
    }
  }
}

/** Cloth follows a section in the y/z plane, with gathered folds widening below the support. */
function drapeCloth(b: PieceBuilder, x: number, width: number, section: [number, number][], color: number) {
  const cloth = new THREE.PlaneGeometry(width, 1, 24, 28);
  const path = new THREE.CatmullRomCurve3(section.map(([y, z]) => new THREE.Vector3(0, y, z)));
  const pos = cloth.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const t = 0.5 - pos.getY(i);
    const p = path.getPoint(t);
    const fold = Math.sin(u * 42 + t) * 0.013 + Math.sin(u * 77 - t * 2) * 0.007;
    pos.setXYZ(i, u * (0.92 + 0.13 * t) + x, p.y + fold * (1 - t) + u * t * 0.08, p.z + fold * (0.2 + t));
  }
  cloth.computeVertexNormals();
  const fabric = finish(color, 0.95);
  fabric.side = THREE.DoubleSide;
  b.add(cloth, fabric);
}

function jacketAndRoll(b: PieceBuilder, top: number, front: number) {
  const navy = finish(0x1f2b3e, 0.96);
  const edge = finish(0x37455d, 0.94);
  // The roll sits back from the shoulders. Crossing the gap separates the two contours.
  b.add(new THREE.CylinderGeometry(0.126, 0.126, 0.54, 22), navy, at(0.26, top + 0.12, -0.01, Math.PI / 2));
  for (const r of [0.04, 0.075, 0.108]) {
    b.add(new THREE.TorusGeometry(r, 0.008, 5, 20), edge, at(0.26, top + 0.12, 0.264));
  }
  b.add(rounded(0.54, 0.095, 0.65, 0.045), navy, at(0.24, top - 0.04, 0.055));
  drapeCloth(b, 0.25, 0.51, [[top, 0.17], [top + 0.025, front], [top - 0.1, front + 0.055],
    [top - 0.33, front + 0.06], [top - 0.7, front + 0.095]], 0x1f2b3e);
  drapeCloth(b, 0.062, 0.16, [[top, 0.12], [top + 0.04, front], [top - 0.08, front + 0.1],
    [top - 0.38, front + 0.15], [top - 0.61, front + 0.22]], 0x253144);
  b.add(rounded(0.15, 0.115, 0.012, 0.005, 1), edge, at(0.33, top - 0.31, front + 0.08));
  b.add(rounded(0.16, 0.04, 0.014, 0.005, 1), navy, at(0.33, top - 0.26, front + 0.091));
}

const linenTrolleyPiece: PieceDef = {
  id: 'laundry_linen_trolley',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng) {
    const b = new PieceBuilder();
    const wire = finish(0xb1b7b6, 0.35, 0.65);
    const frame = finish(0x727979, 0.35, 0.65);
    const rubber = finish(0x171817, 0.9);
    const loaded = boolParam(p, 'loaded', false);
    const jacket = boolParam(p, 'jacket', false);
    const W = loaded ? 1.24 : 1;
    const D = loaded ? 0.82 : 0.64;
    const H = loaded ? (jacket ? 1.5 : 1.82) : 1;
    const base = 0.16;
    const shelf = loaded ? 0.94 : base + 0.3;
    const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    // Frame: corner posts, top and base rails, the low shelf.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(cylinderBetween(v((sx * W) / 2, base, (sz * D) / 2), v((sx * W) / 2, H, (sz * D) / 2), 0.012, 8), frame);
    for (const y of [base, shelf, H]) {
      for (const sz of [-1, 1]) b.add(cylinderBetween(v(-W / 2, y, (sz * D) / 2), v(W / 2, y, (sz * D) / 2), 0.01, 6), frame);
      for (const sx of [-1, 1]) b.add(cylinderBetween(v((sx * W) / 2, y, -D / 2), v((sx * W) / 2, y, D / 2), 0.01, 6), frame);
    }
    // Wire mesh on four sides.
    for (let x = -W / 2 + 0.1; x < W / 2 - 0.05; x += 0.1) for (const sz of [-1, 1]) b.add(cylinderBetween(v(x, base, (sz * D) / 2), v(x, H, (sz * D) / 2), 0.0035, 4), wire);
    for (let z = -D / 2 + 0.1; z < D / 2 - 0.05; z += 0.1) for (const sx of [-1, 1]) b.add(cylinderBetween(v((sx * W) / 2, base, z), v((sx * W) / 2, H, z), 0.0035, 4), wire);
    for (let y = base + 0.1; y < H - 0.02; y += 0.1) {
      for (const sz of [-1, 1]) b.add(cylinderBetween(v(-W / 2, y, (sz * D) / 2), v(W / 2, y, (sz * D) / 2), 0.0035, 4), wire);
      for (const sx of [-1, 1]) b.add(cylinderBetween(v((sx * W) / 2, y, -D / 2), v((sx * W) / 2, y, D / 2), 0.0035, 4), wire);
    }
    // Shelf grid.
    for (const yy of [base, shelf]) for (let x = -W / 2 + 0.08; x < W / 2; x += 0.08) b.add(cylinderBetween(v(x, yy, -D / 2), v(x, yy, D / 2), 0.004, 4), wire);
    // Casters.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (W / 2 - 0.04);
      const z = sz * (D / 2 - 0.04);
      b.add(new THREE.BoxGeometry(0.05, 0.06, 0.03), frame, at(x, base - 0.04, z));
      b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 14), rubber, at(x, 0.05, z, 0, 0, Math.PI / 2));
    }
    if (loaded) {
      // Spring clips at the ends of each cage hold a linen dispatch slip.
      // Keep both the facing and back turned carts readable from the aisle.
      const stock = finish(0xe8d6a6, 0.93);
      const ink = finish(0x2b4345, 0.85);
      const stamp = finish(jacket ? 0x304864 : 0xa3492f, 0.79);
      for (const side of [-1, 1]) {
        const tag = at(side * W / 2, H - 0.24, 0.07, 0, side * Math.PI / 2);
        b.add(rounded(0.292, 0.348, 0.021, 0.009, 1), ink, mul(tag, at(0, 0, 0.006)));
        b.add(new THREE.BoxGeometry(0.26, 0.309, 0.004), stock, mul(tag, at(0, 0, 0.019)));
        b.add(new THREE.BoxGeometry(0.092, 0.05, 0.013), frame, mul(tag, at(0, 0.148, 0.023)));
        b.add(new THREE.BoxGeometry(0.223, 0.039, 0.003), stamp, mul(tag, at(0, 0.087, 0.022)));
        for (let j = 0; j < 5; j++) {
          b.add(new THREE.BoxGeometry(0.217, 0.005, 0.002), ink, mul(tag, at(0, 0.044 - j * 0.031, 0.022)));
        }
        b.add(new THREE.TorusGeometry(0.031, 0.004, 4, 12), stamp, mul(tag, at(0.068, -0.089, 0.026)));
      }
      for (const y of [base, shelf]) b.add(rounded(W, 0.045, D, 0.009, 1), frame, at(0, y, 0));
      for (const side of [-1, 1]) {
        const x = side * 0.295;
        foldedLinen(b, rng, x, base + 0.024, 0, 6, 0.12);
        foldedLinen(b, rng, x, shelf + 0.024, 0, jacket ? 4 : rng.int(7, 8), 0.101);
        b.add(rounded(0.055, 0.73, 0.75, 0.022, 1), finish(0x293748, 0.85), at(x, 0.55, 0));
        b.add(new THREE.BoxGeometry(0.074, 0.055, 0.012), frame, at(x, 0.54, 0.38));
      }
      if (jacket) jacketAndRoll(b, H, D / 2);
      b.solid(-W / 2 - 0.015, 0, -D / 2 - 0.015, W / 2 + 0.015, H, D / 2 + 0.015, 'metal');
      return b.build();
    }
    // Folded towels on the low shelf and on top, one dragged half over the rim.
    const towel = finish(0xc5c1b6, 0.97);
    const towelB = finish(0xaeb0a9, 0.97);
    const stack = (x: number, y: number, z: number, n: number): void => {
      let yy = y;
      for (let i = 0; i < n; i++) {
        const h = rng.range(0.045, 0.06);
        b.add(rounded(rng.range(0.36, 0.42), h, rng.range(0.27, 0.31), 0.02, 2), i % 3 === 1 ? towelB : towel, at(x + rng.range(-0.02, 0.02), yy + h / 2, z + rng.range(-0.015, 0.015), 0, rng.range(-0.06, 0.06), 0));
        yy += h;
      }
    };
    stack(-0.22, base + 0.31, 0, 5);
    stack(0.22, base + 0.31, -0.02, 4);
    stack(-0.2, base + 0.01, 0.05, 3);
    stack(0.2, base + 0.01, -0.05, 4);
    stack(-0.12, H + 0.005, -0.06, 4);
    const rim = D / 2;
    drapeCloth(b, 0.18, 0.34, [[H - 0.3, rim - 0.04], [H, rim - 0.04], [H + 0.045, rim],
      [H, rim + 0.04], [H - 0.58, rim + 0.07]], 0xc8c4b8);
    b.solid(-W / 2 - 0.02, 0, -D / 2 - 0.02, W / 2 + 0.02, H + 0.2, D / 2 + 0.02, 'metal');
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

/** A flat puddle outline: a few smooth harmonics, so the edge wanders like standing water rather than splashes. */
function blob(rng: () => number, rx: number, rz: number, points = 22): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  const ph = [rng() * 6.28, rng() * 6.28, rng() * 6.28, rng() * 6.28];
  const amp = [0.16 + rng() * 0.1, 0.08 + rng() * 0.08, 0.04 + rng() * 0.05, 0.02 + rng() * 0.03];
  const n = Math.max(points, 28);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.82 + amp[0]! * Math.sin(2 * a + ph[0]!) + amp[1]! * Math.sin(3 * a + ph[1]!) + amp[2]! * Math.sin(5 * a + ph[2]!) + amp[3]! * Math.sin(9 * a + ph[3]!);
    const x = Math.cos(a) * rx * k;
    const y = Math.sin(a) * rz * k;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

const wetFloorPiece: PieceDef = {
  id: 'laundry_wet_floor',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng) {
    const b = new PieceBuilder();
    const L = numParam(p, 'length', 8);
    const spread = numParam(p, 'spread', 2.4);
    const puddles = Math.round(numParam(p, 'puddles', 9));
    const drain = boolParam(p, 'drain', true);
    const r = (): number => rng.next();
    // Standing water: a black mirror for the blue lamp and the torch. A damp margin round each pool, darker and
    // glossier than the dry paint, so the edge fades instead of cutting out like ink.
    const water = std(0x395468, 0.145, 0.28, { envMapIntensity: 1.25, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const damp = std(0x0d1318, 0.2, 0.3, { transparent: true, opacity: 0.62, depthWrite: false, envMapIntensity: 1.2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const flake = std(0x3f494e, 0.9, 0.05, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const stain = std(0x15191a, 0.75, 0.1, { transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const pool = (rx: number, rz: number, x: number, y: number, z: number, yaw: number, points = 28): void => {
      const seed = rng.next() * 1000;
      let k = seed;
      const same = (): number => {
        k = (k * 9301 + 49297) % 233280;
        return k / 233280;
      };
      // The same outline twice, the damp one larger, from one seed.
      b.add(blob(same, rx * 1.35, rz * 1.4, points), damp, at(x, y - 0.0006, z, 0, yaw, 0));
      k = seed;
      b.add(blob(same, rx, rz, points), water, at(x, y, z, 0, yaw, 0));
    };
    if (drain) {
      const iron = std(0x2b2f31, 0.5, 0.85);
      const hole = std(0x020203, 1, 0);
      const Wd = 0.32;
      b.add(new THREE.PlaneGeometry(L, Wd).rotateX(-Math.PI / 2), hole, at(0, 0.003, 0));
      for (const s of [-1, 1]) b.add(new THREE.BoxGeometry(L + 0.04, 0.012, 0.035), iron, at(0, 0.006, s * (Wd / 2 + 0.017)));
      for (let x = -L / 2 + 0.03; x < L / 2; x += 0.045) b.add(new THREE.BoxGeometry(0.014, 0.01, Wd), iron, at(x, 0.008, 0));
      for (let x = -L / 2; x <= L / 2 + 1e-6; x += L / Math.max(1, Math.round(L / 1))) b.add(new THREE.BoxGeometry(0.03, 0.012, Wd + 0.04), iron, at(x, 0.009, 0));
      // Water standing along both lips of the channel, and runnels feeding it across the floor's fall.
      for (const s of [-1, 1]) pool(L * 0.32, 0.16, rng.range(-L * 0.15, L * 0.15), 0.0045, s * (Wd / 2 + 0.12), 0, 40);
      for (let i = 0; i < Math.round(L / 1.6); i++) {
        const s = rng.chance(0.5) ? -1 : 1;
        const len = rng.range(0.4, 1.1);
        b.add(blob(r, 0.035, len / 2, 16), water, at(rng.range(-L / 2 + 0.5, L / 2 - 0.5), 0.0047, s * (Wd / 2 + 0.2 + len / 2), 0, rng.range(-0.35, 0.35), 0));
      }
    }
    for (let i = 0; i < puddles; i++) {
      const x = rng.range(-L / 2, L / 2);
      const z = rng.range(-spread / 2, spread / 2);
      pool(rng.range(0.25, 0.9), rng.range(0.15, 0.45), x, 0.004 + i * 0.0002, z, rng.range(0, Math.PI));
    }
    // Drips off the pipework land in the pools: rings spread and fade, each on its own beat.
    const ripples = Math.round(numParam(p, 'ripples', 0));
    for (let i = 0; i < ripples; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x9fbad0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const ring = glowMesh(new THREE.RingGeometry(0.9, 1, 32).rotateX(-Math.PI / 2), mat);
      const inner = glowMesh(new THREE.RingGeometry(0.88, 1, 24).rotateX(-Math.PI / 2), mat);
      inner.scale.setScalar(0.55);
      const drop = new THREE.Group();
      drop.add(ring, inner);
      drop.position.set(rng.range(-L / 2 + 0.6, L / 2 - 0.6), 0.011, (rng.chance(0.5) ? -1 : 1) * rng.range(0.3, Math.min(0.6, spread / 2)));
      pool(0.42, 0.24, drop.position.x, 0.008, drop.position.z, 0);
      const bead = glowMesh(new THREE.SphereGeometry(0.007, 6, 4), new THREE.MeshBasicMaterial({ color: 0xbdd5de }));
      bead.position.copy(drop.position);
      b.dynamic(bead);
      b.dynamic(drop);
      const period = rng.range(2.6, 4.4);
      const off = rng.range(0, period);
      let falling = false;
      b.tick((t) => {
        const elapsed = (t + off) % period;
        const fall = elapsed - period + 0.8;
        bead.visible = fall > 0;
        if (bead.visible) {
          bead.position.y = 3.15 - 4.905 * fall * fall;
          bead.scale.y = 1 + 4 * fall;
        } else if (falling && i === 0 && elapsed < 0.15) {
          b.soundAt('drip', [drop.position.x, drop.position.y, drop.position.z], { gain: 0.37 });
        }
        falling = bead.visible;
        const u = elapsed / 1.5;
        drop.visible = u < 1;
        if (!drop.visible) return;
        const s = 0.03 + u * 0.26;
        drop.scale.set(s, 1, s);
        mat.opacity = 0.32 * (1 - u) * (1 - u);
      });
    }
    for (let i = 0; i < puddles + 4; i++) {
      b.add(blob(r, rng.range(0.15, 0.6), rng.range(0.1, 0.35), 16), flake, at(rng.range(-L / 2, L / 2), 0.0035, rng.range(-spread / 2 - 0.4, spread / 2 + 0.4), 0, rng.range(0, Math.PI), 0));
    }
    for (let i = 0; i < 5; i++) b.add(blob(r, rng.range(0.6, 1.4), rng.range(0.3, 0.7), 18), stain, at(rng.range(-L / 2, L / 2), 0.003, rng.range(-spread / 2, spread / 2), 0, rng.range(0, Math.PI), 0));
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

const overheadPiece: PieceDef = {
  id: 'laundry_overhead',
  family: 'prop',
  footprint: [0, 0],
  generate(p, rng) {
    const b = new PieceBuilder();
    const L = numParam(p, 'length', 10);
    const H = numParam(p, 'height', 4);
    const duct = boolParam(p, 'duct', true);
    const foil = std(0xaab4ba, 0.3, 1);
    const black = std(0x16191b, 0.55, 0.6);
    const strap = std(0x3c4245, 0.6, 0.7);
    const drip = std(0x9fb6c4, 0.05, 0.2);
    if (duct) {
      const R = 0.3;
      const dy = H - 0.48;
      const g = new THREE.CylinderGeometry(R, R, L, 18, Math.round(L * 14), true);
      const pos = g.getAttribute('position');
      const spans = Math.max(1, Math.round(L / 2.2));
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const u = (y + L / 2) / L;
        // Corrugation (six ribs a metre), a little crumple, and a sag between straps (local +x ends up world -y).
        const k = 1 + 0.055 * Math.sin(u * L * 2 * Math.PI * 6) + 0.02 * Math.sin(u * 37 + x * 3);
        const sag = 0.07 * Math.sin(u * spans * Math.PI) ** 2;
        pos.setXYZ(i, x * k + sag, y, z * k);
      }
      g.computeVertexNormals();
      // Lay it along x: the cylinder's y onto world x, its local x onto world -y.
      b.add(g, foil, at(0, dy, 0, 0, 0, -Math.PI / 2));
      for (let i = 0; i <= spans; i++) {
        const x = -L / 2 + (L * i) / spans;
        b.add(new THREE.TorusGeometry(R + 0.015, 0.012, 4, 20), strap, at(x, dy, 0, 0, Math.PI / 2, 0));
        b.add(new THREE.BoxGeometry(0.02, H - dy - R, 0.02), strap, at(x, (H + dy + R) / 2, 0));
      }
      // End boots into the wall.
      for (const s of [-1, 1]) b.add(new THREE.CylinderGeometry(R + 0.04, R + 0.04, 0.12, 18), strap, at((s * L) / 2, dy, 0, 0, 0, Math.PI / 2));
    }
    // Black pipework: three runs at different heights, flanged every few metres, on saddle hangers.
    const runs: Array<[number, number, number]> = duct
      ? [[0.55, H - 0.22, 0.07], [0.78, H - 0.34, 0.05], [-0.5, H - 0.2, 0.09]]
      : [[0, H - 0.25, 0.1], [0.3, H - 0.4, 0.06], [-0.35, H - 0.3, 0.075]];
    for (const [z, y, r] of runs) {
      b.add(new THREE.CylinderGeometry(r, r, L, 12), black, at(0, y, z, 0, 0, Math.PI / 2));
      for (let x = -L / 2 + 0.6; x < L / 2; x += 2.4) {
        b.add(new THREE.CylinderGeometry(r + 0.025, r + 0.025, 0.05, 12), black, at(x, y, z, 0, 0, Math.PI / 2));
        b.add(new THREE.BoxGeometry(0.03, H - y, 0.03), strap, at(x + 0.3, (H + y) / 2, z));
        b.add(new THREE.TorusGeometry(r + 0.01, 0.008, 4, 12, Math.PI), strap, at(x + 0.3, y, z, 0, Math.PI / 2, Math.PI));
      }
      // Condensation beading under the coldest run.
      if (r > 0.08) {
        for (let k = 0; k < Math.round(L * 1.2); k++) {
          b.add(new THREE.SphereGeometry(0.008, 6, 4).scale(1, rng.range(1.4, 2.6), 1), drip, at(rng.range(-L / 2, L / 2), y - r - 0.012, z + rng.range(-0.02, 0.02)));
        }
      }
    }
    return b.build();
  },
};

// ---------------------------------------------------------------------------------------------------------------

const cageLampPiece: PieceDef = {
  id: 'laundry_cage_lamp',
  family: 'prop',
  footprint: [0, 0],
  generate(p) {
    const b = new PieceBuilder();
    const y = numParam(p, 'y', 2.7);
    const color = new THREE.Color(strParam(p, 'color', '#7aa2ff')).getHex();
    const fascia = boolParam(p, 'surround', false);
    if (fascia) {
      // Face the structural header and the fixed cheeks only. Leave the sliding leaves and status panel clear.
      const bone = finish(0xcfc4ad);
      const green = finish(0x325450, 0.42);
      const metal = finish(0x705c42, 0.34, 0.55);
      b.add(rounded(3.94, 0.74, 0.09), bone, at(0, 3.14, -0.035));
      plate(b, 'U12', -0.86, 3.12, 0.012, 0.32);
      for (const s of [-1, 1]) {
        b.add(rounded(0.62, 1.53, 0.09), bone, at(s * 1.63, 2.005, -0.035));
        b.add(rounded(0.62, 1.23, 0.09), green, at(s * 1.63, 0.615, -0.035));
        for (const h of [0.2, 1.16, 1.32, 2.62, 3.4]) {
          b.add(new THREE.CylinderGeometry(0.024, 0.024, 0.022, 6), metal, at(s * 1.41, h, 0.02, Math.PI / 2));
        }
      }
    }
    const lamp = addCageLamp(b, at(0, y, fascia ? 0.015 : 0), color, numParam(p, 'glow', 2.6));
    // Aim the entry light across the cloth beneath the metal carrier. Keep its cone off the wet drain.
    const rake = boolParam(p, 'rake', false);
    const aim = (rake ? new THREE.Vector3(0.54, -0.21, 0.82) : new THREE.Vector3(0, -0.5, 0.86)).normalize();
    b.light([lamp.pos.x, lamp.pos.y - 0.02, lamp.pos.z + 0.1], 'wall', 0, undefined, {
      aim: [aim.x, aim.y, aim.z], emissive: lamp.bulb, embedded: true, cone: rake ? 36 : 62,
      fill: rake ? { share: 0.68, ahead: 0.92 } : { share: 0.5, ahead: 1.2 },
    });
    const halo = numParam(p, 'halo', 0);
    if (halo > 0) {
      // The painting's lamp sits in its own bloom of wet air: a glow card round the cage, facing down the room, and a
      // faint cone along the aim. Both follow the bulb's glow, so a scene that kills the light kills them too.
      const tint = new THREE.Color(color);
      const glowMat = new THREE.MeshBasicMaterial({ color: tint.clone().multiplyScalar(0.55 * halo), map: haloTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const card = glowMesh(new THREE.PlaneGeometry(1.3 * halo, 1.3 * halo), glowMat);
      card.position.set(lamp.pos.x, lamp.pos.y, lamp.pos.z + 0.08);
      b.dynamic(card);
      const len = 2.6 + halo * 0.6;
      const beamMat = new THREE.MeshBasicMaterial({ color: tint.clone().multiplyScalar(0.07 * halo), map: beamTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const cone = new THREE.ConeGeometry(0.95 * halo + 0.25, len, 20, 1, true).translate(0, -len / 2, 0);
      const beam = glowMesh(cone, beamMat);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim);
      beam.position.copy(lamp.pos);
      b.dynamic(beam);
      // Relative to the brightest the controller has driven the bulb, whatever scale it uses.
      let peak = 1e-3;
      const k0 = glowMat.color.clone();
      const k1 = beamMat.color.clone();
      b.tick(() => {
        const e = lamp.bulb.emissiveIntensity;
        peak = Math.max(peak, e);
        const f = Math.max(0, Math.min(1, e / peak));
        glowMat.color.copy(k0).multiplyScalar(f);
        beamMat.color.copy(k1).multiplyScalar(f);
        card.visible = beam.visible = f > 0.02;
      });
    }
    return b.build();
  },
};

// The two ways through the store are open all the time. Both face the linen island (local +z).
const storeFramePiece: PieceDef = {
  id: 'laundry_store_frame',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const bone = finish(0xd8ceb9, 0.55);
    const petrol = finish(0x335551, 0.43);
    const seal = finish(0x283036, 0.78);
    const steel = finish(0x838c8b, 0.35, 0.6);
    const h = 2.52;
    for (const [left, right] of [[-3.78, -3.4], [-1.55, -0.1], [2.45, 3.78]] as const) {
      const x = (left + right) / 2;
      const w = right - left;
      b.add(new THREE.BoxGeometry(w, h, 0.28), bone, at(x, h / 2, 0));
      b.add(new THREE.BoxGeometry(w + 0.008, 1.28, 0.304), petrol, at(x, 0.64, 0));
      b.add(new THREE.BoxGeometry(w, 0.16, 0.325), seal, at(x, 0.08, 0));
      b.solid(left, 0, -0.18, right, h, 0.18, 'metal');
      for (const side of [-1, 1]) {
        for (const y of [0.25, 1.22, 1.36, 2.4]) {
          b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.33, 6), steel, at(x + side * (w / 2 - 0.12), y, 0, Math.PI / 2));
        }
      }
    }
    b.add(new THREE.BoxGeometry(7.56, 4 - h, 0.28), bone, at(0, (4 + h) / 2, 0));
    b.solid(-3.78, h, -0.14, 3.78, 4, 0.14, 'metal');
    for (const [left, right] of [[-3.4, -1.55], [-0.1, 2.45]] as const) {
      for (const z of [-0.15, 0.15]) {
        const path = new THREE.CurvePath<THREE.Vector3>();
        const v = (x: number, y: number) => new THREE.Vector3(x, y, z);
        path.add(new THREE.LineCurve3(v(left, 0), v(left, h - 0.24)));
        path.add(new THREE.QuadraticBezierCurve3(v(left, h - 0.24), v(left, h), v(left + 0.24, h)));
        path.add(new THREE.LineCurve3(v(left + 0.24, h), v(right - 0.24, h)));
        path.add(new THREE.QuadraticBezierCurve3(v(right - 0.24, h), v(right, h), v(right, h - 0.24)));
        path.add(new THREE.LineCurve3(v(right, h - 0.24), v(right, 0)));
        b.add(new THREE.TubeGeometry(path, 80, 0.042, 8), seal);
      }
    }
    plate(b, 'SERVICE WORKS', 1.175, 2.86, 0.143, 0.34);
    plate(b, 'B4', -0.8, 2.01, 0.144, 0.23);
    plate(b, 'B5', 3.1, 2.01, 0.144, 0.23);
    // Insulated steam returns run back to the wall above the carts.
    for (const x of [-1.04, -0.69, 2.98]) {
      b.add(new THREE.CylinderGeometry(0.105, 0.105, 7.6, 16), bone, at(x, 3.34, 4, Math.PI / 2));
      for (const z of [0.24, 2.25, 4.75, 7.6]) {
        b.add(new THREE.CylinderGeometry(0.133, 0.133, 0.09, 16), steel, at(x, 3.34, z, Math.PI / 2));
        b.add(new THREE.BoxGeometry(0.037, 0.6, 0.03), steel, at(x, 3.7, z));
      }
    }
    for (const x of [-0.8, 3.1]) {
      const lamp = addCageLamp(b, at(x, 2.52, 0.15), 0xffc67c, 2);
      b.light([x, 2.5, 0.5], 'wall', 0, undefined, {
        embedded: true, aim: [x > 0 ? -0.6 : 0, -0.6, x > 0 ? 0.53 : 0.8], emissive: lamp.bulb,
        cone: 60, fill: { share: 0.5, ahead: 1.15 },
      });
    }
    return b.build();
  },
};

// A cast arm with a belt wheel, take-up lever, needle and cloth still caught under the presser foot.
function sewingMachine(b: PieceBuilder) {
  const enamel = finish(0x182121, 0.3, 0.35);
  const rim = finish(0xba985f, 0.3, 0.6);
  const steel = finish(0xbabfbc, 0.28, 0.65);
  b.add(rounded(0.79, 0.062, 0.36, 0.024), enamel, at(0, 0.931, 0.45));
  b.add(rounded(0.16, 0.41, 0.206, 0.055), enamel, at(0.247, 1.15, 0.45));
  b.add(rounded(0.67, 0.156, 0.177, 0.058), enamel, at(0, 1.315, 0.45));
  b.add(rounded(0.147, 0.241, 0.19, 0.04), enamel, at(-0.261, 1.258, 0.45));
  for (const y of [1.28, 1.35]) b.add(new THREE.BoxGeometry(0.43, 0.005, 0.01), rim, at(0, y, 0.537));
  b.add(new THREE.CylinderGeometry(0.033, 0.033, 0.105, 14), steel, at(0.369, 1.312, 0.45, 0, 0, Math.PI / 2));
  b.add(new THREE.TorusGeometry(0.129, 0.022, 8, 32), enamel, at(0.4, 1.312, 0.45, 0, Math.PI / 2));
  for (let i = 0; i < 3; i++) {
    b.add(new THREE.BoxGeometry(0.012, 0.25, 0.016), rim, at(0.4, 1.312, 0.45, Math.PI * i / 3));
  }
  b.add(new THREE.CylinderGeometry(0.028, 0.028, 0.05, 12), rim, at(-0.23, 1.245, 0.563, Math.PI / 2));
  b.add(new THREE.BoxGeometry(0.012, 0.13, 0.012), steel, at(-0.275, 1.071, 0.47));
  b.add(new THREE.BoxGeometry(0.003, 0.034, 0.003), steel, at(-0.275, 0.991, 0.47));
  b.add(new THREE.BoxGeometry(0.018, 0.173, 0.02), steel, at(-0.242, 1.054, 0.458));
  b.add(rounded(0.046, 0.014, 0.083, 0.005, 1), steel, at(-0.254, 0.978, 0.476));
  b.add(new THREE.BoxGeometry(0.012, 0.069, 0.025), rim, at(-0.255, 1.421, 0.486, 0, 0, 0.35));
  b.add(new THREE.CylinderGeometry(0.032, 0.032, 0.094, 16), finish(0xdccfb4, 0.92), at(0.186, 1.438, 0.45));
  b.add(cylinderBetween(new THREE.Vector3(0.186, 1.464, 0.45), new THREE.Vector3(-0.26, 1.448, 0.49), 0.0015, 4), steel);
  drapeCloth(b, -0.295, 0.337, [[0.982, 0.135], [0.971, 0.47], [0.966, 0.623], [0.917, 0.75],
    [0.915, 0.91], [0.841, 0.963], [0.633, 0.994]], 0xe3d6be);
}

const mendingBenchPiece: PieceDef = {
  id: 'laundry_mending_bench',
  family: 'prop',
  footprint: [0, 0],
  generate(_p, rng) {
    const b = new PieceBuilder();
    const wood = finish(0x825630, 0.53);
    const edge = finish(0xab784b, 0.51);
    const green = finish(0x31504c, 0.56);
    const bone = finish(0xd4c8af, 0.65);
    const steel = finish(0x595c58, 0.35, 0.65);
    const brass = finish(0xbe945d, 0.34, 0.55);
    const paper = finish(0xf1e4cb, 0.9);
    // Full-depth cupboards behind the shutterboard carry the steam line to the gauge.
    b.add(rounded(2.82, 2.75, 1.31, 0.02, 1), green, at(0, 1.375, -0.66));
    b.add(rounded(2.8, 1.46, 0.04), bone, at(0, 1.63, 0.01));
    b.add(rounded(2.87, 0.085, 0.93, 0.02), wood, at(0, 0.8575, 0.465));
    b.add(new THREE.BoxGeometry(2.82, 0.012, 0.012), edge, at(0, 0.879, 0.93));
    b.solid(-1.41, 0, -1.315, 1.41, 2.75, 0.03, 'metal');
    b.solid(-1.43, 0, 0, 1.43, 0.9, 0.93, 'metal');
    for (const side of [-1, 1]) {
      const x = side * 1.04;
      b.add(new THREE.BoxGeometry(0.695, 0.81, 0.83), green, at(x, 0.405, 0.42));
      for (const y of [0.21, 0.45, 0.69]) {
        b.add(rounded(0.66, 0.224, 0.04, 0.012, 1), green, at(x, y, 0.85));
        b.add(rounded(0.207, 0.024, 0.045, 0.008, 1), brass, at(x, y + 0.04, 0.89));
      }
    }
    for (const y of [1.88, 2.2, 2.52]) b.add(new THREE.BoxGeometry(1.9, 0.039, 0.385), wood, at(0.43, y, 0.21));
    for (const x of [-0.5, -0.03, 0.44, 0.91, 1.38]) b.add(new THREE.BoxGeometry(0.032, 0.66, 0.39), edge, at(x, 2.2, 0.21));
    const spool = (x: number, y: number, z: number, color: number) => {
      b.add(new THREE.CylinderGeometry(0.053, 0.076, 0.165, 14), finish(color, 0.95), at(x, y + 0.09, z));
      for (const dy of [0.01, 0.18]) b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.019, 16), edge, at(x, y + dy, z));
    };
    const thread = [0xc7b490, 0xebddb7, 0x29344c, 0x565e59];
    for (const y of [1.9, 2.22]) {
      for (const x of [-0.365, -0.16, 0.102, 0.3, 0.574, 0.78, 1.04, 1.25]) {
        if (rng.chance(0.8)) spool(x, y, 0.246, rng.pick(thread));
      }
    }
    spool(0.53, 0.9, 0.27, 0x21334b);
    spool(0.683, 0.9, 0.22, 0xeaddc2);
    foldedLinen(b, rng, 1.057, 0.9, 0.484, 4, 0.087);
    for (const x of [0.36, 0.7, 1.04]) {
      b.add(rounded(0.267, 0.36, 0.024, 0.01, 1), wood, at(x, 1.551, 0.045));
      b.add(new THREE.BoxGeometry(0.239, 0.322, 0.006), paper, at(x, 1.551, 0.06));
      b.add(new THREE.BoxGeometry(0.114, 0.041, 0.02), steel, at(x, 1.714, 0.069));
      for (let k = 0; k < 7; k++) {
        b.add(new THREE.BoxGeometry(rng.range(0.065, 0.19), 0.005, 0.003), steel, at(x, 1.646 - k * 0.032, 0.066));
      }
    }
    sewingMachine(b);
    b.solid(-0.4, 0.9, 0.27, 0.435, 1.47, 0.63, 'metal');
    b.solid(0.77, 0.9, 0.12, 1.35, 1.25, 0.85);
    // Half tucked stool with a chromed foot ring.
    b.add(new THREE.CylinderGeometry(0.215, 0.208, 0.078, 24), finish(0x69432e), at(-0.12, 0.569, 1.09));
    b.add(new THREE.CylinderGeometry(0.037, 0.05, 0.51, 12), steel, at(-0.12, 0.29, 1.09));
    b.add(new THREE.CylinderGeometry(0.14, 0.205, 0.046, 18), steel, at(-0.12, 0.023, 1.09));
    b.add(new THREE.TorusGeometry(0.142, 0.012, 6, 18), steel, at(-0.12, 0.205, 1.09, Math.PI / 2));
    b.add(new THREE.BoxGeometry(0.283, 0.02, 0.02), steel, at(-0.12, 0.205, 1.09));
    b.solidC(-0.12, 0.3, 1.09, 0.43, 0.6, 0.43, 'metal');
    // A jointed brass task lamp throws a local pool across the repair.
    b.add(new THREE.CylinderGeometry(0.026, 0.026, 3.1, 10), brass, at(-1.22, 2.45, 0.12));
    gauge(b, -1.22, 2.18, 0.14, -0.7);
    const a = new THREE.Vector3(-1.22, 1.29, 0.12);
    const joint = new THREE.Vector3(-1.03, 1.93, 0.32);
    const end = new THREE.Vector3(-0.505, 1.856, 0.5);
    b.add(cylinderBetween(a, joint, 0.018), brass);
    b.add(cylinderBetween(joint, end, 0.018), brass);
    for (const v of [a, joint, end]) b.add(new THREE.CylinderGeometry(0.046, 0.046, 0.074, 12), steel, at(v.x, v.y, v.z, Math.PI / 2));
    b.add(new THREE.CylinderGeometry(0.063, 0.19, 0.185, 24, 1, true), brass, at(-0.505, 1.74, 0.5));
    b.add(new THREE.TorusGeometry(0.19, 0.009, 6, 24), brass, at(-0.505, 1.648, 0.5, Math.PI / 2));
    const bulb = glow(0xffc477, 2.8);
    const diffuser = b.dynamic(new THREE.Mesh(new THREE.SphereGeometry(0.142, 16, 8).scale(1, 0.29, 1), bulb));
    diffuser.position.set(-0.505, 1.668, 0.5);
    diffuser.userData.noShadow = true;
    b.light([-0.505, 1.615, 0.5], 'wall', 0, undefined, {
      embedded: true, emissive: bulb, aim: [0.22, -0.96, 0.17], cone: 64, fill: { share: 0.54, ahead: 0.12 },
    });
    return b.build();
  },
};

export const UPPER_LAUNDRY_PIECES: PieceDef[] = [
  coverallRailPiece, dryerBankPiece, linenTrolleyPiece, wetFloorPiece, overheadPiece, cageLampPiece,
  storeFramePiece, mendingBenchPiece,
];
