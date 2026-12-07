import * as THREE from 'three';
import { PieceBuilder, type BoxSpec, type PieceDef, type SurfaceMaterial, type Vec3 } from './types.ts';

/**
 * Episode 3 Conservatory circular geodesic ocean-glass arboretum dome (`conservatory_dome`,
 * openspec ep03-conservatory D1).
 *
 * Fits a 7x7 cell (28m x 28m) room centered at piece origin (0, 0, 0), height 14m:
 * - 360-degree circular curved ocean-glass dome ribs & glass panels (outer radius 13.5m)
 * - Outer circular perimeter walkway (radius 10.8..13.4m, metal/grate) with South (S02_vestibule)
 *   and North (B01 Skybridge) bulkhead openings
 * - Central ~21m diameter wooded forest soil bed crossed by gravel/stone stealth pathways
 * - Overhead circular mist-sprinkler ring (15s white-noise mist clouds & spray cones)
 * - Pressurized O2/heater tank manifold (NW) + Climate & Bulkhead Console (NE, 3 interactive hotspots)
 */

export const DOME_RADIUS = 13.5;
export const WALKWAY_INNER_RADIUS = 10.8;
export const DOME_HEIGHT = 13.4;
export const DOME_SEGMENTS = 24;

export interface ConservatoryColliderSpec {
  readonly min: Vec3;
  readonly max: Vec3;
  readonly surface: SurfaceMaterial;
  readonly tag: string;
}

export interface ConservatoryWaypoint {
  readonly id: string;
  readonly ring: 'perimeter' | 'forest' | 'clearing';
  readonly pos: Vec3;
}

/** Pure perimeter wall & floor colliders for the 28m circular dome (piece space). */
export function conservatoryDomeCollision(): ConservatoryColliderSpec[] {
  const out: ConservatoryColliderSpec[] = [];
  // Solid floor disk spanning the full 28m x 28m room
  out.push({ min: [-14, -0.25, -14], max: [14, 0, 14], surface: 'concrete', tag: 'conservatory:floor' });
  // Circular dome perimeter wall segments around radius DOME_RADIUS (leaving 2.8m N & S doorways open!)
  const wallH = 6.0;
  const colSegs = 36;
  for (let i = 0; i < colSegs; i++) {
    const mid = ((i + 0.5) / colSegs) * Math.PI * 2;
    const cx = Math.sin(mid) * (DOME_RADIUS + 0.45);
    const cz = Math.cos(mid) * (DOME_RADIUS + 0.45);
    // Keep South entry (z > 12, |x| < 1.8) and North exit (z < -12, |x| < 1.8) clear for doors
    if (Math.abs(cx) < 1.8 && Math.abs(cz) > 12.0) continue;
    const hx = 0.65;
    const hz = 0.65;
    out.push({
      min: [cx - hx, 0, cz - hz],
      max: [cx + hx, wallH, cz + hz],
      surface: 'metal',
      tag: `conservatory:wall_${i}`,
    });
  }
  // North-East Climate Console plinth & North-West O2 Tank manifold plinth
  out.push({ min: [4.5, 0, -10.4], max: [5.9, 1.35, -9.2], surface: 'metal', tag: 'conservatory:console' });
  out.push({ min: [-5.4, 0, -7.2], max: [-3.8, 2.4, -5.6], surface: 'metal', tag: 'conservatory:o2_tank' });
  return out;
}

/** Walkable patrol & player-verification waypoints around the circular walkway and forest clearing (piece space). */
export function conservatoryDomeWaypoints(): ConservatoryWaypoint[] {
  return [
    { id: 'entry_south', ring: 'perimeter', pos: [0, 0, 12.0] },
    { id: 'ring_se', ring: 'perimeter', pos: [8.4, 0, 8.4] },
    { id: 'ring_e', ring: 'perimeter', pos: [12.0, 0, 0] },
    { id: 'ring_ne_console', ring: 'perimeter', pos: [6.8, 0, -9.6] },
    { id: 'exit_north', ring: 'perimeter', pos: [0, 0, -12.0] },
    { id: 'ring_nw_tank', ring: 'perimeter', pos: [-6.8, 0, -9.6] },
    { id: 'ring_w', ring: 'perimeter', pos: [-12.0, 0, 0] },
    { id: 'ring_sw', ring: 'perimeter', pos: [-8.4, 0, 8.4] },
    { id: 'forest_south', ring: 'forest', pos: [0, 0, 6.2] },
    { id: 'clearing_center', ring: 'clearing', pos: [0, 0, 0] },
    { id: 'forest_east', ring: 'forest', pos: [6.2, 0, 0] },
    { id: 'forest_west', ring: 'forest', pos: [-6.2, 0, 0] },
    { id: 'forest_north', ring: 'forest', pos: [0, 0, -6.2] },
    { id: 'tank_lure', ring: 'forest', pos: [-4.2, 0, -5.0] },
  ];
}

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.Texture {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) {
      draw(ctx);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
  }
  const fb = new THREE.DataTexture(new Uint8Array([42, 64, 42, 255]), 1, 1);
  fb.needsUpdate = true;
  return fb;
}

function makeSoilTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#252d1f';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 650; i++) {
      const x = (i * 97 + (i % 7) * 19) % 512;
      const y = (i * 151 + (i % 5) * 23) % 512;
      const r = 14 + (i % 34);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      const col = i % 3 === 0 ? 'rgba(54,76,40,0.32)' : i % 3 === 1 ? 'rgba(30,36,24,0.36)' : 'rgba(62,72,44,0.26)';
      grad.addColorStop(0, col);
      grad.addColorStop(1, 'rgba(37,45,31,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function makeMistSprayTexture(): THREE.Texture {
  const tex = canvasTex(128, 256, (ctx) => {
    ctx.clearRect(0, 0, 128, 256);
    const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
    vGrad.addColorStop(0, 'rgba(255,255,255,0)');
    vGrad.addColorStop(0.18, 'rgba(220,248,255,0.55)');
    vGrad.addColorStop(0.65, 'rgba(205,240,248,0.28)');
    vGrad.addColorStop(1, 'rgba(195,235,245,0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 128, 256);
    // Feather left & right seam softly + add fine misty streaks
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
    hGrad.addColorStop(0, 'rgba(255,255,255,0.25)');
    hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
    hGrad.addColorStop(1, 'rgba(255,255,255,0.25)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 128, 256);
  });
  return tex;
}

function makeGravelPathTexture(): THREE.Texture {
  const tex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#5a5e56';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#6e7269' : '#434842';
      ctx.fillRect((i * 53) % 256, (i * 89) % 256, 6, 4);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 14);
  return tex;
}

function makeConsoleScreenTexture(stateLabel: string, mistOn: boolean, pressurized: boolean, blasted: boolean): THREE.Texture {
  return canvasTex(512, 256, (ctx) => {
    ctx.fillStyle = '#071b16';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = mistOn ? '#4ce8d0' : '#3ea870';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 244);
    ctx.fillStyle = '#b9f5dc';
    ctx.font = 'bold 26px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('CONSERVATORY CLIMATE & BULKHEAD', 24, 44);
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = mistOn ? '#4ef2d8' : '#94b8a8';
    ctx.fillText(`[1] MIST SPRINKLERS: ${mistOn ? 'ACTIVE (WHITE NOISE)' : 'STANDBY'}`, 24, 102);
    ctx.fillStyle = pressurized ? '#62f088' : '#e8b650';
    ctx.fillText(`[2] SKYBRIDGE BULKHEAD: ${pressurized ? 'PRIMED' : 'SEALED'}`, 24, 146);
    ctx.fillStyle = blasted ? '#ff5538' : pressurized ? '#ff9d3b' : '#657a70';
    ctx.fillText(`[3] O2 HEATER MANIFOLD: ${blasted ? 'RUPTURED' : pressurized ? 'PURGE READY' : 'LOCKED'}`, 24, 190);
    ctx.fillStyle = '#d8eee4';
    ctx.font = 'bold 17px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(stateLabel, 24, 230);
  });
}

const conservatoryDomePiece: PieceDef = {
  id: 'conservatory_dome',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const g = new THREE.Group();
    g.name = 'conservatory_dome_root';

    const steelDark = new THREE.MeshStandardMaterial({ color: 0x243038, roughness: 0.62, metalness: 0.65 });
    const steelTrim = new THREE.MeshStandardMaterial({ color: 0x455864, roughness: 0.48, metalness: 0.72 });
    const walkwayMat = new THREE.MeshStandardMaterial({ color: 0x354046, roughness: 0.58, metalness: 0.55 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x5c645e, roughness: 0.78, metalness: 0.12 });
    const soilMat = new THREE.MeshStandardMaterial({ map: makeSoilTexture(), roughness: 0.94, metalness: 0.02 });
    const pathMat = new THREE.MeshStandardMaterial({ map: makeGravelPathTexture(), roughness: 0.88, metalness: 0.05 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x6ba8bd,
      roughness: 0.14,
      metalness: 0.1,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const growLampMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d8,
      emissive: 0xffe4a8,
      emissiveIntensity: 2.6,
      roughness: 0.2,
    });
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xb84a2a, roughness: 0.45, metalness: 0.55 });
    const mistConeMat = new THREE.MeshBasicMaterial({
      color: 0xdaf4fa,
      map: makeMistSprayTexture(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // 1. Circular outer perimeter walkway ring (radius 10.8..13.5m) + central mossy soil forest floor (radius 10.8m)
    const walkwayRing = new THREE.Mesh(new THREE.RingGeometry(WALKWAY_INNER_RADIUS, DOME_RADIUS + 0.1, 48), walkwayMat);
    walkwayRing.rotation.x = -Math.PI / 2;
    walkwayRing.position.y = 0.02;
    walkwayRing.receiveShadow = true;
    const soilDisk = new THREE.Mesh(new THREE.CircleGeometry(WALKWAY_INNER_RADIUS + 0.05, 48), soilMat);
    soilDisk.rotation.x = -Math.PI / 2;
    soilDisk.position.y = 0.01;
    soilDisk.receiveShadow = true;
    g.add(walkwayRing, soilDisk);

    // 2. Winding forest pathways crossing the central wooded bed + central sunlit clearing ring
    const nsPath = new THREE.Mesh(new THREE.PlaneGeometry(2.6, WALKWAY_INNER_RADIUS * 2), pathMat);
    nsPath.rotation.x = -Math.PI / 2;
    nsPath.position.y = 0.025;
    nsPath.receiveShadow = true;
    const ewPath = new THREE.Mesh(new THREE.PlaneGeometry(WALKWAY_INNER_RADIUS * 2, 2.4), pathMat);
    ewPath.rotation.x = -Math.PI / 2;
    ewPath.position.y = 0.024;
    ewPath.receiveShadow = true;
    const clearingDisk = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), pathMat);
    clearingDisk.rotation.x = -Math.PI / 2;
    clearingDisk.position.y = 0.026;
    clearingDisk.receiveShadow = true;
    g.add(nsPath, ewPath, clearingDisk);

    // Low planter curb ring segments (with N/S/E/W path openings)
    for (let q = 0; q < 4; q++) {
      const aStart = q * (Math.PI / 2) + 0.16;
      const aLen = Math.PI / 2 - 0.32;
      const curb = new THREE.Mesh(new THREE.TorusGeometry(WALKWAY_INNER_RADIUS, 0.16, 8, 16, aLen), curbMat);
      curb.rotation.x = Math.PI / 2;
      curb.rotation.z = aStart;
      curb.position.y = 0.14;
      curb.castShadow = true;
      curb.receiveShadow = true;
      g.add(curb);
    }

    // 3. Circular geodesic steel ribs + lower bulkhead knee-wall + 360-degree ocean-glass dome shell
    for (let i = 0; i < DOME_SEGMENTS; i++) {
      const a = (i / DOME_SEGMENTS) * Math.PI * 2;
      const cx = Math.sin(a) * DOME_RADIUS;
      const cz = Math.cos(a) * DOME_RADIUS;
      if (Math.abs(cx) < 1.8 && Math.abs(cz) > 12.0) continue;
      const baseSeg = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 0.28), steelDark);
      baseSeg.position.set(cx, 0.475, cz);
      baseSeg.rotation.y = a;
      baseSeg.castShadow = true;
      baseSeg.receiveShadow = true;
      g.add(baseSeg);
    }

    // 12 arching steel meridian dome ribs rising from radius 13.5m up to the overhead skylight oculus
    const ribCount = 12;
    for (let i = 0; i < ribCount; i++) {
      const theta = (i / ribCount) * Math.PI * 2;
      const curvePts: THREE.Vector3[] = [];
      for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        const elev = u * (Math.PI * 0.44);
        const r = Math.cos(elev) * DOME_RADIUS;
        const y = 0.9 + Math.sin(elev) * (DOME_HEIGHT - 0.9);
        curvePts.push(new THREE.Vector3(Math.sin(theta) * r, y, Math.cos(theta) * r));
      }
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.14, 6, false), steelTrim);
      rib.castShadow = true;
      g.add(rib);
    }

    // Horizontal compression rings + translucent geodesic ocean-glass dome hemisphere
    for (const elev of [0.16, 0.45, 0.78, 1.2]) {
      const r = Math.cos(elev) * DOME_RADIUS;
      const y = 0.9 + Math.sin(elev) * (DOME_HEIGHT - 0.9);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.11, 8, 48), steelTrim);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      g.add(ring);
    }
    const domeGlass = new THREE.Mesh(new THREE.SphereGeometry(DOME_RADIUS + 0.08, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), glassMat);
    domeGlass.position.y = 0.85;
    g.add(domeGlass);

    // 4. Overhead warm botanical grow-lamp fixtures & circular mist-sprinkler ring (radius 9.0m, y = 7.0m)
    const mistRing = new THREE.Mesh(new THREE.TorusGeometry(9.0, 0.06, 8, 48), steelTrim);
    mistRing.rotation.x = Math.PI / 2;
    mistRing.position.y = 7.0;
    g.add(mistRing);

    const mistCones: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const mx = Math.sin(a) * 9.0;
      const mz = Math.cos(a) * 9.0;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.3, 6.2, 12, 1, true), mistConeMat);
      cone.position.set(mx, 3.8, mz);
      cone.visible = false;
      mistCones.push(cone);
      g.add(cone);
    }

    // 8 warm grow-light fixtures around the dome ribs + 1 central oculus sun-lamp
    const growRingR = 8.4;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const lx = Math.sin(a) * growRingR;
      const lz = Math.cos(a) * growRingR;
      const ly = 8.8;
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.42), growLampMat);
      lamp.position.set(lx, ly, lz);
      lamp.rotation.y = a;
      g.add(lamp);
      b.light([lx, ly - 0.15, lz], 'ceiling', a, undefined, {
        aim: [0, -1, 0],
        cone: 68,
        emissive: growLampMat,
      });
    }
    const oculusLamp = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.18, 24), growLampMat);
    oculusLamp.position.set(0, DOME_HEIGHT - 0.5, 0);
    g.add(oculusLamp);
    b.light([0, DOME_HEIGHT - 0.7, 0], 'ceiling', 0, undefined, { aim: [0, -1, 0], cone: 72, emissive: growLampMat });

    // 5. Pressurized O2 / Heater Tank Manifold (NW at [-4.6, 0, -6.4])
    const tankGroup = new THREE.Group();
    tankGroup.name = 'conservatory_o2_tank';
    tankGroup.position.set(-4.6, 0, -6.4);
    for (const ox of [-0.42, 0.42]) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.2, 16), tankMat);
      cyl.position.set(ox, 1.15, 0);
      cyl.castShadow = true;
      cyl.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), steelTrim);
      cap.position.set(ox, 2.25, 0);
      tankGroup.add(cyl, cap);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.45), steelDark);
    header.position.set(0, 1.85, 0);
    const scorchDisc = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 24),
      new THREE.MeshStandardMaterial({ color: 0x100d0b, roughness: 0.96, metalness: 0.05 }),
    );
    scorchDisc.rotation.x = -Math.PI / 2;
    scorchDisc.position.set(0, 0.04, 0.6);
    scorchDisc.visible = false;
    tankGroup.add(header, scorchDisc);
    g.add(tankGroup);

    // 6. Climate & Bulkhead Console (NE at [5.2, 0, -9.8], facing SW into the clearing)
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(5.2, 0, -9.8);
    consoleGroup.rotation.y = -Math.PI * 0.22;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 0.68), steelDark);
    ped.position.set(0, 0.575, 0);
    ped.castShadow = true;
    ped.receiveShadow = true;
    let screenTex = makeConsoleScreenTexture('READY · PRESS [E] TO OPERATE', false, false, false);
    const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.56), screenMat);
    screen.position.set(0, 1.24, 0.22);
    screen.rotation.x = -0.35;
    consoleGroup.add(ped, screen);
    g.add(consoleGroup);

    g.traverse((o) => {
      o.userData.dynamic = true;
    });
    b.dynamic(g);

    // Register collision boxes & nav nodes
    for (const c of conservatoryDomeCollision()) {
      b.solid(c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2], c.surface);
    }
    for (const wp of conservatoryDomeWaypoints()) {
      b.nav(wp.pos[0], wp.pos[1], wp.pos[2]);
    }

    // Console live visual state + interactive [E] hotspots
    let mistActive = false;
    let pressurized = false;
    let blasted = false;

    const refreshScreen = (label: string): void => {
      const next = makeConsoleScreenTexture(label, mistActive, pressurized, blasted);
      screenMat.map = next;
      screenMat.needsUpdate = true;
      screenTex.dispose();
      screenTex = next;
    };

    const consoleBox: BoxSpec = { min: [4.2, 0.4, -10.8], max: [6.2, 1.8, -8.8] };
    b.interact({
      id: 'conservatory_mist',
      prompt: () => (mistActive ? 'Mist Sprinklers Active (Masking Noise)' : 'Activate Mist Sprinklers (15s Mask)'),
      box: consoleBox,
      enabled: () => !blasted && !mistActive,
      use: (emit) => emit('conservatory:mist_toggle', {}),
    });
    b.interact({
      id: 'conservatory_pressurize',
      prompt: 'Pressurize Skybridge Bulkhead (Loud!)',
      box: { min: [4.6, 0.4, -10.6], max: [6.4, 1.8, -9.0] },
      enabled: () => !pressurized && !blasted,
      use: (emit) => emit('conservatory:pressurize', {}),
    });
    b.interact({
      id: 'conservatory_ignite',
      prompt: 'Purge & Ignite O2 Manifold',
      box: { min: [-5.8, 0.4, -7.6], max: [-3.4, 2.2, -5.0] },
      enabled: () => pressurized && !blasted,
      use: (emit) => emit('conservatory:ignite_tank', {}),
    });

    b.on('conservatory:mist_state', (payload) => {
      const p = payload as { active?: boolean } | undefined;
      mistActive = Boolean(p?.active);
      for (const c of mistCones) c.visible = mistActive;
      refreshScreen(mistActive ? 'MIST ACTIVE · SOUND MASKED (15S)' : 'MIST STANDBY · QUIET WINDOW');
    });
    b.on('conservatory:pressurized', () => {
      pressurized = true;
      refreshScreen('BULKHEAD PRIMED · PURGE O2 TANK');
    });
    b.on('conservatory:tank_blast', (payload) => {
      const p = payload as { instant?: boolean } | undefined;
      blasted = true;
      scorchDisc.visible = true;
      if (!p?.instant) {
        b.sparkAt([-4.6, 1.4, -6.0], true);
        b.soundAt('concourseMetalTear', [-4.6, 1.4, -6.0], { gain: 1.0, maxDist: 32 });
      }
      refreshScreen('O2 MANIFOLD RUPTURED · EXIT OPEN');
    });
    b.on('level:reset', () => {
      mistActive = false;
      pressurized = false;
      blasted = false;
      scorchDisc.visible = false;
      for (const c of mistCones) c.visible = false;
      mistConeMat.opacity = 0;
      refreshScreen('READY · PRESS [E] TO OPERATE');
    });

    b.tick((t, dt) => {
      const targetOpacity = mistActive ? 0.24 + 0.05 * Math.sin(t * 6.5) : 0;
      mistConeMat.opacity = THREE.MathUtils.lerp(mistConeMat.opacity, targetOpacity, Math.min(1, dt * 6));
      if (!mistActive && mistConeMat.opacity < 0.01) {
        for (const c of mistCones) c.visible = false;
      }
    });

    return b.build();
  },
};

export const CONSERVATORY_PROPS: readonly PieceDef[] = [conservatoryDomePiece];
