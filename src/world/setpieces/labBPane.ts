import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Vec3Like } from '../../script/types.ts';
import type { SetPiece } from './types.ts';

declare module '../../core/events.ts' {
  interface EventMap {
    'labb:blackout': Record<string, never>;
    'labb:settled': Record<string, never>;
    'labb:clear': Record<string, never>;
  }
}

// Inside the rounded aperture of galleryGlassFrame. Contacts arrive in world metres
// on the lab face (the same projection as the blood marks in KillDirector).
const HALF_WIDTH = 1.74;
const BOTTOM = 0.5;
const TOP = 2.45;
const FACE = 0.06;
const PALM = 0.21;
const BREATH = 0.39;
const FOG_OPACITY = 0.4;

// A broken film of condensation. Leave gaps between the pads and heel so the
// impressions read by the scattered light on their edges, even without bloom.
function moisture(palm: boolean): THREE.DataTexture {
  const n = 96;
  const pixels = new Uint8Array(n * n * 4);
  // Centre and radii in fractions of the patch. The thumb is mirrored for the other hand.
  const pads = palm ? [
    [-0.115, -0.08, 0.094, 0.15], [0.065, -0.075, 0.113, 0.155],
    [0, 0.045, 0.19, 0.077], [0.225, -0.011, 0.059, 0.077], [0.275, 0.086, 0.047, 0.072],
    [-0.186, 0.226, 0.037, 0.095], [-0.091, 0.27, 0.038, 0.142],
    [0.02, 0.301, 0.041, 0.16], [0.13, 0.264, 0.038, 0.136],
  ] as const : [[0, 0, 0.45, 0.39]] as const;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n - 0.5;
    const y = j / n - 0.5;
    let d = 2;
    for (const [cx, cy, rx, ry] of pads) {
      d = Math.min(d, Math.hypot((x - cx) / rx, (y - cy) / ry));
    }
    const grain = Math.random();
    d += 0.05 * Math.sin(33 * x + 11 * y) + 0.05 * Math.cos(39 * y) + 0.1 * grain;
    const film = 1 - THREE.MathUtils.smoothstep(d, palm ? 0.52 : 0.02, 1);
    const rim = palm && d > 0.69 && d < 1 && grain > 0.48;
    const p = (j * n + i) * 4;
    pixels[p] = rim ? 255 : 180;
    pixels[p + 1] = rim ? 255 : 217;
    pixels[p + 2] = 255;
    pixels[p + 3] = rim ? 255 : Math.round(255 * film * (0.48 + 0.52 * grain));
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// One glint and a fine tail per bead, confined to the wet face. A burst dies before
// the next forward stroke, so both fans can reuse the same buffers on every hit.
function droplets(pane: Vec3Like) {
  const rng = new Rng('labb-pane');
  const drops = Array.from({ length: 112 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, radius: 0, life: 0, trail: 0 }));
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(drops.length * 12), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(drops.length * 16), 4).setUsage(THREE.DynamicDrawUsage);
  const indices: number[] = [];
  for (let i = 0; i < positions.count; i += 4) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  geometry.setIndex(indices);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  material.forceSinglePass = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'labb-droplets';
  mesh.renderOrder = 2;
  mesh.position.set(pane.x, 0, pane.z + FACE);
  mesh.frustumCulled = false;
  mesh.visible = false;
  let age = 0;
  function update(dt: number) {
    if (!mesh.visible) return;
    age += dt;
    let n = 0;
    for (const d of drops) {
      if (age >= d.life) continue;
      const x = d.x + d.vx * age;
      const y = d.y + d.vy * age - 4.9 * age * age;
      const vy = d.vy - 9.8 * age;
      const tail = Math.min(age, d.trail);
      const tx = x - d.vx * tail;
      const ty = y - vy * tail;
      if (Math.abs(x) + d.radius > HALF_WIDTH || Math.abs(tx) > HALF_WIDTH ||
          y - d.radius < BOTTOM || y + d.radius > TOP || ty < BOTTOM || ty > TOP) continue;
      const scale = d.radius / Math.max(0.01, Math.hypot(d.vx, vy));
      positions.setXYZ(n, tx, ty, 0);
      positions.setXYZ(n + 1, x - vy * scale, y + d.vx * scale, 0);
      positions.setXYZ(n + 2, x + vy * scale, y - d.vx * scale, 0);
      positions.setXYZ(n + 3, x + d.vx * scale, y + vy * scale, 0);
      const alpha = 1 - THREE.MathUtils.smoothstep(age / d.life, 0.28, 1);
      colors.setXYZW(n, 0.23, 0.17, 0.18, 0);
      colors.setXYZW(n + 1, 0.68, 0.46, 0.34, alpha * 0.56);
      colors.setXYZW(n + 2, 0.44, 0.53, 0.65, alpha * 0.38);
      colors.setXYZW(n + 3, 1, 0.94, 0.85, alpha);
      n += 4;
    }
    geometry.setDrawRange(0, n / 4 * 6);
    mesh.visible = n > 0;
    positions.needsUpdate = colors.needsUpdate = true;
  }
  function splash(left: Vec3Like, right: Vec3Like) {
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]!;
      const wrist = i % 2 ? left : right;
      const angle = rng.range(-1.25, 2.2);
      const speed = rng.range(0.35, 2.65);
      d.x = wrist.x - pane.x;
      d.y = wrist.y;
      d.vx = Math.sign(d.x) * Math.cos(angle) * speed;
      d.vy = Math.sin(angle) * speed;
      d.radius = rng.range(0.002, 0.007);
      d.life = rng.range(0.16, 0.4);
      d.trail = rng.range(0.004, 0.021);
    }
    age = 0;
    mesh.visible = true;
    update(0.016);
  }
  return { mesh, update, splash };
}

export const labBPane: SetPiece = {
  id: 'labBPane',
  attach(level) {
    if (level.id !== 'slice01') return null;
    const pane = level.anchor?.('labb_glass')?.pos;
    const leftMark = level.anchor?.('labb_palm_L')?.pos;
    const rightMark = level.anchor?.('labb_palm_R')?.pos;
    const room = level.roomGroup('R03');
    if (!pane || !room || !leftMark || !rightMark) return null;
    const geometry = new THREE.PlaneGeometry(1, 1);
    const print = moisture(true);
    const fog = moisture(false);
    const patch = (name: string, map: THREE.DataTexture) => {
      const material = new THREE.MeshStandardMaterial({
        map, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.42,
      });
      material.forceSinglePass = true;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name;
      mesh.renderOrder = 2; // behind the gallery glass
      mesh.visible = false;
      room.add(mesh);
      return mesh;
    };
    const palms = { L: patch('labb-palm-L', print), R: patch('labb-palm-R', print) };
    const breath = patch('labb-breath', fog);
    // A thin cloud scatters the lab light. It clears before the alarm.
    breath.material.emissive.setHex(0xa3c8d4);
    const prints = [palms.L, palms.R];
    const patches = [...prints, breath];
    const spray = droplets(pane);
    room.add(spray.mesh);
    let impactsOver = false;
    let age = 0;
    const inside = (p: Vec3Like) => Math.abs(p.z - pane.z - FACE) < 0.005 &&
      Math.abs(p.x - pane.x) <= HALF_WIDTH && p.y >= BOTTOM && p.y <= TOP;
    const place = (mesh: typeof breath, p: Vec3Like, size: number, dy: number) => {
      const edge = HALF_WIDTH - size / 2;
      mesh.position.set(
        THREE.MathUtils.clamp(p.x, pane.x - edge, pane.x + edge),
        THREE.MathUtils.clamp(p.y + dy, BOTTOM + size / 2, TOP - size / 2),
        p.z,
      );
      mesh.visible = true;
    };
    function imprint(hand: 'L' | 'R', at: Vec3Like, settled: boolean) {
      const mark = palms[hand];
      place(mark, at, PALM, 0.035);
      mark.scale.set(hand === 'L' ? PALM : -PALM, PALM, 1);
      mark.material.opacity = settled ? 0.21 : 0.39;
      mark.material.emissive.setHex(settled ? 0x677980 : 0);
    }
    const off = level.events.on('kill:palm', ({ npc, glass, hand, at, mouth }) => {
      if (impactsOver || npc !== 'researcher_b' || glass !== 'anchor:labb_glass' || !inside(at)) return;
      imprint(hand, at, false);
      if (!inside(mouth)) return;
      place(breath, mouth, BREATH, -0.048);
      breath.scale.set(BREATH * 0.65, BREATH * 0.49, 1);
      breath.material.opacity = FOG_OPACITY;
      age = 0;
    });
    const offHit = level.events.on('creature:glassHit', ({ npc, glass, left, right }) => {
      if (impactsOver || npc !== 'researcher_b_creature' || glass !== 'anchor:labb_glass') return;
      if (inside(left) && inside(right)) spray.splash(left, right);
    });
    const stopImpacts = () => {
      impactsOver = true;
      spray.mesh.visible = breath.visible = false;
    };
    const offDark = level.events.on('labb:blackout', stopImpacts);
    const offSettled = level.events.on('labb:settled', () => {
      stopImpacts();
      // Use the same targets as Voss's hand solves, even when the kill was instant.
      imprint('L', leftMark, true);
      imprint('R', rightMark, true);
    });
    const reset = () => {
      impactsOver = false;
      spray.mesh.visible = false;
      age = 0;
      for (const mesh of patches) mesh.visible = false;
    };
    // A death restart replays quiet_restore without rebuilding the level.
    const offClear = level.events.on('labb:clear', () => {
      reset();
      for (const group of ['labb_bench', 'labb_cart', 'labb_cart_load']) level.resetPropGroup?.(group);
    });
    return {
      update(dt) {
        if (impactsOver) return;
        spray.update(dt);
        for (const mark of prints) {
          if (mark.visible) mark.material.opacity = Math.max(0.16, mark.material.opacity - dt * 0.22);
        }
        if (!breath.visible) return;
        age += dt;
        const size = BREATH * (0.65 + 0.35 * THREE.MathUtils.smoothstep(age, 0, 0.9));
        breath.scale.set(size, size * 0.76, 1);
        breath.material.opacity = FOG_OPACITY * (1 - THREE.MathUtils.smoothstep(age, 0.24, 1.75));
        if (age >= 1.75) breath.visible = false;
      },
      reset,
      dispose() {
        off();
        offHit();
        offDark();
        offSettled();
        offClear();
        spray.mesh.removeFromParent();
        spray.mesh.geometry.dispose();
        spray.mesh.material.dispose();
        for (const mesh of patches) {
          mesh.removeFromParent();
          mesh.material.dispose();
        }
        geometry.dispose();
        print.dispose();
        fog.dispose();
      },
    };
  },
};
