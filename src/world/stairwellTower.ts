import * as THREE from 'three';

/**
 * Canonical Episode 3 Main Stairwell tower geometry, open metal-grate switchback flights,
 * always-closed LIFT 01 shaft doors, corner power appliances, and angled down-and-across
 * per-deck dynamic lighting (openspec ep03-opening-and-cold-open & ep03-stairwell-chase).
 *
 * Shared by the Episode 3 opening cutscene (`MainStairwellStage`) and the playable stairwell chase
 * so the room layout, deck heights, lift doors, grates, and breaker placements stay 1-to-1 identical.
 */

export const TOWER_WIDTH = 12.0; // X: -6..+6 (3 modular cells)
export const TOWER_DEPTH = 12.0; // Z: -6..+6 (3 modular cells)
export const DECK_COUNT = 8; // 8 full climbable stories (Deck 1 y=0 -> Top Conservatory Deck y=32)
export const DECK_HEIGHT = 4.0; // Modular DECK_H
export const HALF_DECK_HEIGHT = 2.0;
export const TOWER_CEILING_Y = DECK_COUNT * DECK_HEIGHT + 4.0; // 36.0 m

export const STEPS_PER_FLIGHT = 10;
export const STEP_RISE = HALF_DECK_HEIGHT / STEPS_PER_FLIGHT; // 0.20 m (<= 0.35 m player stepHeight)
export const FLIGHT_Z_NORTH = -3.2;
export const FLIGHT_Z_SOUTH = 1.6;
export const FLIGHT_RUN = FLIGHT_Z_SOUTH - FLIGHT_Z_NORTH; // 4.8 m -> 22.6 deg sprintable slope
export const STEP_TREAD = FLIGHT_RUN / STEPS_PER_FLIGHT; // 0.48 m
export const SLAB_THICKNESS = 0.14;
export const CLEAR_HEADROOM = DECK_HEIGHT - SLAB_THICKNESS; // 3.86 m everywhere

export const FLIGHT_WIDTH = 2.2;
export const FLIGHT_A_CENTER_X = 2.2; // Inner flight (X: +1.1..+3.3), climbs South (y -> y+2)
export const FLIGHT_B_CENTER_X = 4.8; // Outer flight (X: +3.7..+5.9), climbs North (y+2 -> y+4)
export const LIFT_CENTER_X = -2.0; // Closed LIFT 01 shaft centered on North wall (Z = -6)
export const LIFT_WALL_Z = -5.94;

export interface PowerApplianceMount {
  /** 1-based deck number (1..8). */
  readonly deck: number;
  readonly kind: 'breaker_cabinet' | 'transformer_box';
  readonly position: readonly [number, number, number];
  /** World Y rotation in radians so the front face points into the landing. */
  readonly yaw: number;
  readonly group: THREE.Group;
}

export interface DeckLightSpec {
  readonly deck: number;
  readonly lights: readonly THREE.SpotLight[];
  readonly baseIntensities: readonly number[];
  readonly emissiveMaterials: readonly THREE.MeshStandardMaterial[];
  readonly baseEmissives: readonly number[];
}

export interface StairwellTowerOptions {
  /** Which 1-based decks cast real shadows from their primary angled spots (default [1, 2, 3]). */
  shadowDecks?: readonly number[];
  /** Include the Deck 1 lobby hero angled key spot for character lighting (default true). */
  includeLobbyHeroLight?: boolean;
}

export interface StairwellTower {
  readonly root: THREE.Group;
  readonly lights: readonly THREE.Light[];
  readonly decks: readonly DeckLightSpec[];
  readonly appliances: readonly PowerApplianceMount[];
  readonly liftFaultLight: THREE.SpotLight;
  /** Set a deck's power level in [0, 1] (0 = pitch black, 1 = full angled dynamic lighting). */
  setDeckPower(deck: number, level: number): void;
  /** Get the current power level of a 1-based deck. */
  getDeckPower(deck: number): number;
  /** Dispose every geometry, material, texture, and light created by the tower. */
  dispose(): void;
}

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true): THREE.Texture {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      draw(ctx);
      const tex = new THREE.CanvasTexture(canvas);
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
  }
  const fallback = new THREE.DataTexture(new Uint8Array([140, 148, 156, 255]), 1, 1);
  fallback.needsUpdate = true;
  return fallback;
}

/** Alpha-cutout industrial bar/grid metal grate texture pair (color + alphaMap). */
function makeOpenGrateTextures(repeatX: number, repeatY: number): { map: THREE.Texture; alphaMap: THREE.Texture } {
  const map = canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#38444f';
    ctx.fillRect(0, 0, 128, 128);
    // Steel crossbars with highlight bevels
    ctx.fillStyle = '#5a6a78';
    for (let i = 0; i < 128; i += 16) {
      ctx.fillRect(i, 0, 4, 128);
      ctx.fillRect(0, i, 128, 4);
    }
    ctx.fillStyle = '#252f38';
    for (let i = 0; i < 128; i += 16) {
      ctx.fillRect(i + 4, 0, 2, 128);
      ctx.fillRect(0, i + 4, 128, 2);
    }
  });
  const alphaMap = canvasTex(
    128,
    128,
    (ctx) => {
      // Black = transparent opening, White = solid metal bar
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 128; i += 16) {
        ctx.fillRect(i, 0, 5, 128);
        ctx.fillRect(0, i, 128, 5);
      }
      // Subtle diagonal brace bar every second cell
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(128, 128);
      ctx.moveTo(0, 64);
      ctx.lineTo(64, 128);
      ctx.moveTo(64, 0);
      ctx.lineTo(128, 64);
      ctx.stroke();
    },
    false,
  );
  for (const t of [map, alphaMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  }
  return { map, alphaMap };
}

function makeLobbyFloorTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#202830';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#151b21';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.fillStyle = '#2a3540';
    for (let y = 16; y < 512; y += 64) {
      for (let x = 16; x < 512; x += 64) {
        ctx.fillRect(x, y, 8, 8);
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function makeShaftWallTexture(): THREE.Texture {
  const tex = canvasTex(512, 512, (ctx) => {
    ctx.fillStyle = '#2d3741';
    ctx.fillRect(0, 0, 512, 316);
    ctx.fillStyle = '#b48224';
    ctx.fillRect(0, 316, 512, 14);
    ctx.fillStyle = '#182027';
    ctx.fillRect(0, 330, 512, 8);
    ctx.fillStyle = '#202830';
    ctx.fillRect(0, 338, 512, 174);
    ctx.strokeStyle = '#161d23';
    ctx.lineWidth = 4;
    for (let x = 0; x <= 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    ctx.strokeStyle = '#3b4854';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 148);
    ctx.lineTo(512, 148);
    ctx.stroke();
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 8);
  return tex;
}

function makeSignTexture(top: string, bottom: string, accent = '#c88c22', bg = '#162028'): THREE.Texture {
  return canvasTex(512, 128, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillRect(0, 116, 512, 12);
    ctx.fillStyle = '#e7f0f6';
    ctx.font = 'bold 34px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(top, 256, 50);
    ctx.fillStyle = '#a5bccb';
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(bottom, 256, 88);
  });
}

function makeLiftPanelTexture(): THREE.Texture {
  return canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#14191e';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#4c5a66';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 244);
    ctx.fillStyle = '#24140a';
    ctx.fillRect(24, 24, 208, 76);
    ctx.fillStyle = '#ff9830';
    ctx.font = 'bold 40px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FAULT', 128, 62);
    ctx.fillStyle = '#cfdce5';
    ctx.font = 'bold 21px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('LIFT 01 · HUNG UP', 128, 140);
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 20px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('DOORS SEALED', 128, 178);
    ctx.fillStyle = '#8fa3b0';
    ctx.font = 'bold 16px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('USE MAIN STAIRWELL', 128, 214);
  });
}

function makeDeckStencilTexture(deck: number): THREE.Texture {
  return canvasTex(256, 128, (ctx) => {
    ctx.fillStyle = '#19232c';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#c88c22';
    ctx.fillRect(0, 0, 14, 128);
    ctx.fillStyle = '#dce8f0';
    ctx.font = 'bold 44px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DECK ${deck}`, 134, 52);
    ctx.fillStyle = '#8ba3b5';
    ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(deck === DECK_COUNT + 1 ? 'CONSERVATORY' : 'MAIN STAIRWELL', 134, 96);
  });
}

function makeHazardStripeTexture(): THREE.Texture {
  const tex = canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#c99322';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1a1e22';
    for (let i = -128; i < 256; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 16, 0);
      ctx.lineTo(i - 112, 128);
      ctx.lineTo(i - 128, 128);
      ctx.closePath();
      ctx.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

/** Build a cylinder bar aligned directly between two 3D points (avoids Euler sign errors). */
function barBetween(a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Build a mounted electrical power appliance (breaker cabinet or transformer box) with separable parts. */
function buildPowerAppliance(
  kind: 'breaker_cabinet' | 'transformer_box',
  darkSteel: THREE.Material,
  trim: THREE.Material,
  hazard: THREE.Material,
  statusLedMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = `power_${kind}`;
  if (kind === 'breaker_cabinet') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.18, 0.34), darkSteel);
    body.position.set(0, 0, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    // Separable front breaker door + handle (ready for Rapier PhysicsProps.release in chase)
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.06, 0.05), trim);
    door.name = 'appliance_door';
    door.position.set(0, 0, 0.185);
    door.castShadow = true;
    door.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.02), hazard);
    stripe.position.set(0, -0.38, 0.215);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.02), statusLedMat);
    led.position.set(0.22, 0.42, 0.215);
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.4, 8), trim);
    conduit.position.set(-0.24, 1.15, -0.04);
    conduit.castShadow = true;
    g.add(body, door, stripe, led, conduit);
  } else {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.46), darkSteel);
    housing.name = 'appliance_housing';
    housing.castShadow = true;
    housing.receiveShadow = true;
    // Cooling fins + ceramic coils on top
    for (const ox of [-0.24, 0, 0.24]) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.28, 10), trim);
      coil.name = 'appliance_coil';
      coil.position.set(ox, 0.48, 0.02);
      coil.castShadow = true;
      g.add(coil);
    }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.11, 0.02), hazard);
    stripe.position.set(0, -0.22, 0.24);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.02), statusLedMat);
    led.position.set(-0.26, 0.24, 0.24);
    g.add(housing, stripe, led);
  }
  return g;
}

/** Build the canonical 8-deck, 12m x 12m open-grate switchback Main Stairwell tower. */
export function buildStairwellTower(options: StairwellTowerOptions = {}): StairwellTower {
  const shadowDeckSet = new Set(options.shadowDecks ?? [1, 2, 3]);
  const includeLobbyHeroLight = options.includeLobbyHeroLight ?? true;

  const root = new THREE.Group();
  root.name = 'main_stairwell_tower';

  const lights: THREE.Light[] = [];
  const decks: DeckLightSpec[] = [];
  const deckPower = new Map<number, number>();
  const appliances: PowerApplianceMount[] = [];

  // Shared materials
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x202932, roughness: 0.68, metalness: 0.58 });
  const brushedSteel = new THREE.MeshStandardMaterial({ color: 0x52616e, roughness: 0.42, metalness: 0.76 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x3b4854, roughness: 0.54, metalness: 0.68 });
  const yellowRail = new THREE.MeshStandardMaterial({ color: 0xd09b2c, roughness: 0.48, metalness: 0.32 });
  const shaftWall = new THREE.MeshStandardMaterial({ map: makeShaftWallTexture(), roughness: 0.76, metalness: 0.22 });
  const lobbyFloorMat = new THREE.MeshStandardMaterial({ map: makeLobbyFloorTexture(), roughness: 0.68, metalness: 0.3 });
  const hazardMat = new THREE.MeshStandardMaterial({ map: makeHazardStripeTexture(), roughness: 0.55, metalness: 0.25 });

  const treadGrateTex = makeOpenGrateTextures(4, 1);
  const treadGrateMat = new THREE.MeshStandardMaterial({
    map: treadGrateTex.map,
    alphaMap: treadGrateTex.alphaMap,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.5,
    metalness: 0.72,
  });

  const landingGrateTex = makeOpenGrateTextures(8, 5);
  const landingGrateMat = new THREE.MeshStandardMaterial({
    map: landingGrateTex.map,
    alphaMap: landingGrateTex.alphaMap,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.5,
    metalness: 0.72,
  });

  const halfW = TOWER_WIDTH / 2; // 6.0
  const halfD = TOWER_DEPTH / 2; // 6.0

  // 1. Deck 1 solid lobby floor + top ceiling + 4 perimeter tower walls (12m x 12m x 36m)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(TOWER_WIDTH, TOWER_DEPTH), lobbyFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(TOWER_WIDTH, TOWER_DEPTH), darkSteel);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = TOWER_CEILING_Y;
  root.add(floor, ceiling);

  const addWall = (w: number, h: number, x: number, y: number, z: number, ry: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), shaftWall);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    root.add(m);
  };
  addWall(TOWER_WIDTH, TOWER_CEILING_Y, 0, TOWER_CEILING_Y / 2, -halfD - 0.1, 0); // North
  addWall(TOWER_WIDTH, TOWER_CEILING_Y, 0, TOWER_CEILING_Y / 2, halfD + 0.1, 0); // South
  addWall(TOWER_DEPTH, TOWER_CEILING_Y, -halfW - 0.1, TOWER_CEILING_Y / 2, 0, Math.PI / 2); // West
  addWall(TOWER_DEPTH, TOWER_CEILING_Y, halfW + 0.1, TOWER_CEILING_Y / 2, 0, Math.PI / 2); // East

  // Tall vertical structural I-beams & vertical utility risers running up the open West/North shaft
  const ribGeo = new THREE.BoxGeometry(0.28, TOWER_CEILING_Y, 0.34);
  const ribCoords: [number, number][] = [
    [-5.86, -4.0],
    [-5.86, 0.0],
    [-5.86, 4.0],
    [5.86, -4.0],
    [5.86, 0.0],
    [5.86, 4.0],
    [-4.0, 5.86],
    [0.0, 5.86],
    [4.0, 5.86],
    [0.85, -5.86],
  ];
  const ribs = new THREE.InstancedMesh(ribGeo, trim, ribCoords.length);
  const m4 = new THREE.Matrix4();
  ribCoords.forEach(([x, z], i) => {
    m4.makeTranslation(x, TOWER_CEILING_Y / 2, z);
    ribs.setMatrixAt(i, m4);
  });
  ribs.castShadow = true;
  ribs.receiveShadow = true;
  root.add(ribs);

  // Heavy industrial vertical shaft pipes rising up the open NW/W corner
  for (const [px, pz, rad] of [
    [-5.45, -5.45, 0.16],
    [-5.05, -5.52, 0.1],
    [-5.52, -4.95, 0.09],
    [-5.55, 5.45, 0.15],
    [-5.15, 5.52, 0.09],
  ] as const) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, TOWER_CEILING_Y, 10), trim);
    pipe.position.set(px, TOWER_CEILING_Y / 2, pz);
    pipe.castShadow = true;
    pipe.receiveShadow = true;
    root.add(pipe);
  }

  // Central vertical steel stair-support columns anchoring the inner edge of Flight A (X = +1.05) all the way up
  for (const cz of [FLIGHT_Z_NORTH, FLIGHT_Z_SOUTH]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.2, TOWER_CEILING_Y, 0.2), darkSteel);
    col.position.set(1.05, TOWER_CEILING_Y / 2, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    root.add(col);
  }

  // 2. Always-closed LIFT 01 shaft column & sealed double doors on North wall (Decks 1..8)
  const liftColumnFrame = new THREE.Mesh(new THREE.BoxGeometry(2.68, TOWER_CEILING_Y, 0.26), darkSteel);
  liftColumnFrame.position.set(LIFT_CENTER_X, TOWER_CEILING_Y / 2, LIFT_WALL_Z);
  liftColumnFrame.castShadow = true;
  liftColumnFrame.receiveShadow = true;
  root.add(liftColumnFrame);

  for (let d = 1; d <= DECK_COUNT + 1; d++) {
    const baseY = (d - 1) * DECK_HEIGHT;
    // Closed twin brushed-steel lift doors (flush & tightly shut with a thin center seam!)
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.55, 0.09), brushedSteel);
    doorL.position.set(LIFT_CENTER_X - 0.52, baseY + 1.275, LIFT_WALL_Z + 0.12);
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.55, 0.09), brushedSteel);
    doorR.position.set(LIFT_CENTER_X + 0.52, baseY + 1.275, LIFT_WALL_Z + 0.12);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.56, 0.11), darkSteel);
    seam.position.set(LIFT_CENTER_X, baseY + 1.28, LIFT_WALL_Z + 0.12);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.22, 0.24), trim);
    lintel.position.set(LIFT_CENTER_X, baseY + 2.66, LIFT_WALL_Z + 0.14);
    for (const m of [doorL, doorR, lintel]) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
    root.add(doorL, doorR, seam, lintel);

    if (d === 1) {
      const mainSign = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 0.65),
        new THREE.MeshStandardMaterial({
          map: makeSignTexture('MAIN STAIRWELL · DECK 1', '↑ DECKS 2–8 · SURFACE RELAY'),
          roughness: 0.45,
          metalness: 0.15,
        }),
      );
      mainSign.position.set(LIFT_CENTER_X, 3.25, LIFT_WALL_Z + 0.24);
      mainSign.receiveShadow = true;
      root.add(mainSign);

      const liftPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.52, 0.52),
        new THREE.MeshStandardMaterial({
          map: makeLiftPanelTexture(),
          emissive: 0x3b1f08,
          emissiveIntensity: 0.35,
          roughness: 0.4,
        }),
      );
      liftPanel.position.set(LIFT_CENTER_X + 1.62, 1.55, LIFT_WALL_Z + 0.16);
      liftPanel.receiveShadow = true;
      root.add(liftPanel);

      const stairDirSign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.42),
        new THREE.MeshStandardMaterial({
          map: makeSignTexture('STAIRS UP ↑', 'DECKS 2–8 · CONSERVATORY'),
          roughness: 0.45,
          metalness: 0.15,
        }),
      );
      stairDirSign.position.set(FLIGHT_A_CENTER_X, 2.45, -5.82);
      stairDirSign.receiveShadow = true;
      root.add(stairDirSign);
    } else {
      const stencil = new THREE.Mesh(
        new THREE.PlaneGeometry(1.2, 0.6),
        new THREE.MeshStandardMaterial({
          map: makeDeckStencilTexture(d),
          roughness: 0.5,
          metalness: 0.15,
        }),
      );
      stencil.position.set(LIFT_CENTER_X, baseY + 3.12, LIFT_WALL_Z + 0.2);
      stencil.receiveShadow = true;
      root.add(stencil);
    }
  }

  // 3. Instanced open metal-grate treads, yellow nosings, and balusters for all 8 decks (16 flights!)
  const totalTreads = DECK_COUNT * 2 * STEPS_PER_FLIGHT;
  const treadMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(FLIGHT_WIDTH - 0.14, STEP_TREAD - 0.04), treadGrateMat, totalTreads);
  const nosingMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(FLIGHT_WIDTH - 0.1, 0.032, 0.045), yellowRail, totalTreads);
  const treadFrameL = new THREE.InstancedMesh(new THREE.BoxGeometry(FLIGHT_WIDTH - 0.1, 0.04, 0.035), darkSteel, totalTreads);
  treadMesh.castShadow = true;
  treadMesh.receiveShadow = true;
  nosingMesh.castShadow = true;
  nosingMesh.receiveShadow = true;
  treadFrameL.castShadow = true;

  const postTransforms: THREE.Matrix4[] = [];
  const rotXNeg90 = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  let treadIdx = 0;

  const addLandingFrameAndGrate = (
    xMin: number,
    xMax: number,
    zMin: number,
    zMax: number,
    y: number,
    rails: { north?: boolean; south?: boolean; west?: boolean; east?: boolean; railGapNorthX?: [number, number] },
  ): void => {
    const w = xMax - xMin;
    const d = zMax - zMin;
    const cx = (xMin + xMax) / 2;
    const cz = (zMin + zMax) / 2;

    // Open-grate walking surface
    const grate = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.12, d - 0.12), landingGrateMat);
    grate.rotation.x = -Math.PI / 2;
    grate.position.set(cx, y, cz);
    grate.castShadow = true;
    grate.receiveShadow = true;
    root.add(grate);

    // Solid steel perimeter frame beams (under the grate edge so it reads structurally grounded)
    const beamH = SLAB_THICKNESS;
    const beamT = 0.09;
    const nBeam = new THREE.Mesh(new THREE.BoxGeometry(w, beamH, beamT), darkSteel);
    nBeam.position.set(cx, y - beamH / 2, zMin + beamT / 2);
    const sBeam = new THREE.Mesh(new THREE.BoxGeometry(w, beamH, beamT), darkSteel);
    sBeam.position.set(cx, y - beamH / 2, zMax - beamT / 2);
    const wBeam = new THREE.Mesh(new THREE.BoxGeometry(beamT, beamH, d), darkSteel);
    wBeam.position.set(xMin + beamT / 2, y - beamH / 2, cz);
    const eBeam = new THREE.Mesh(new THREE.BoxGeometry(beamT, beamH, d), darkSteel);
    eBeam.position.set(xMax - beamT / 2, y - beamH / 2, cz);
    for (const b of [nBeam, sBeam, wBeam, eBeam]) {
      b.castShadow = true;
      b.receiveShadow = true;
    }
    root.add(nBeam, sBeam, wBeam, eBeam);

    // Safety railings along open drop edges
    const addEdgeRail = (a: THREE.Vector3, b: THREE.Vector3): void => {
      root.add(barBetween(new THREE.Vector3(a.x, y + 1.02, a.z), new THREE.Vector3(b.x, y + 1.02, b.z), 0.028, yellowRail));
      root.add(barBetween(new THREE.Vector3(a.x, y + 0.52, a.z), new THREE.Vector3(b.x, y + 0.52, b.z), 0.016, trim));
      const dist = a.distanceTo(b);
      const segs = Math.max(1, Math.round(dist / 1.25));
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const px = THREE.MathUtils.lerp(a.x, b.x, t);
        const pz = THREE.MathUtils.lerp(a.z, b.z, t);
        postTransforms.push(new THREE.Matrix4().makeTranslation(px, y + 0.51, pz));
      }
    };
    if (rails.west) addEdgeRail(new THREE.Vector3(xMin + 0.06, 0, zMin + 0.06), new THREE.Vector3(xMin + 0.06, 0, zMax - 0.06));
    if (rails.east) addEdgeRail(new THREE.Vector3(xMax - 0.06, 0, zMin + 0.06), new THREE.Vector3(xMax - 0.06, 0, zMax - 0.06));
    if (rails.south) addEdgeRail(new THREE.Vector3(xMin + 0.06, 0, zMax - 0.06), new THREE.Vector3(xMax - 0.06, 0, zMax - 0.06));
    if (rails.north) addEdgeRail(new THREE.Vector3(xMin + 0.06, 0, zMin + 0.06), new THREE.Vector3(xMax - 0.06, 0, zMin + 0.06));
  };

  // Build each of the 8 decks
  for (let d = 1; d <= DECK_COUNT; d++) {
    const baseY = (d - 1) * DECK_HEIGHT;
    const midY = baseY + HALF_DECK_HEIGHT;
    const topY = baseY + DECK_HEIGHT;

    // --- Flight A (inner, X = +2.2): climbs South from (Z = -3.2, baseY) to (Z = +1.6, midY) ---
    for (let s = 0; s < STEPS_PER_FLIGHT; s++) {
      const y = baseY + (s + 0.5) * STEP_RISE;
      const z = FLIGHT_Z_NORTH + (s + 0.5) * STEP_TREAD;
      m4.makeTranslation(FLIGHT_A_CENTER_X, y, z).multiply(rotXNeg90);
      treadMesh.setMatrixAt(treadIdx, m4);
      m4.makeTranslation(FLIGHT_A_CENTER_X, y + 0.008, z - STEP_TREAD * 0.45);
      nosingMesh.setMatrixAt(treadIdx, m4);
      m4.makeTranslation(FLIGHT_A_CENTER_X, y - 0.012, z + STEP_TREAD * 0.44);
      treadFrameL.setMatrixAt(treadIdx, m4);
      treadIdx++;

      if (s % 2 === 0 || s === STEPS_PER_FLIGHT - 1) {
        postTransforms.push(new THREE.Matrix4().makeTranslation(FLIGHT_A_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, y + 0.51, z));
        postTransforms.push(new THREE.Matrix4().makeTranslation(FLIGHT_A_CENTER_X + FLIGHT_WIDTH / 2 - 0.06, y + 0.51, z));
      }
    }
    // Flight A stringers & yellow handrails (exact vector alignment!)
    for (const edgeX of [FLIGHT_A_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, FLIGHT_A_CENTER_X + FLIGHT_WIDTH / 2 - 0.06]) {
      root.add(
        barBetween(
          new THREE.Vector3(edgeX, baseY - 0.06, FLIGHT_Z_NORTH),
          new THREE.Vector3(edgeX, midY - 0.06, FLIGHT_Z_SOUTH),
          0.065,
          darkSteel,
        ),
      );
      root.add(
        barBetween(
          new THREE.Vector3(edgeX, baseY + 1.02, FLIGHT_Z_NORTH),
          new THREE.Vector3(edgeX, midY + 1.02, FLIGHT_Z_SOUTH),
          0.028,
          yellowRail,
        ),
      );
      root.add(
        barBetween(
          new THREE.Vector3(edgeX, baseY + 0.52, FLIGHT_Z_NORTH),
          new THREE.Vector3(edgeX, midY + 0.52, FLIGHT_Z_SOUTH),
          0.015,
          trim,
        ),
      );
    }

    // --- South Mid-Landing (y = midY, X: +1.1..+5.9, Z: +1.6..+4.4) ---
    addLandingFrameAndGrate(1.1, 5.9, FLIGHT_Z_SOUTH, 4.4, midY, { west: true, south: true });

    // --- Flight B (outer, X = +4.8): climbs North from (Z = +1.6, midY) to (Z = -3.2, topY) ---
    for (let s = 0; s < STEPS_PER_FLIGHT; s++) {
      const y = midY + (s + 0.5) * STEP_RISE;
      const z = FLIGHT_Z_SOUTH - (s + 0.5) * STEP_TREAD;
      m4.makeTranslation(FLIGHT_B_CENTER_X, y, z).multiply(rotXNeg90);
      treadMesh.setMatrixAt(treadIdx, m4);
      m4.makeTranslation(FLIGHT_B_CENTER_X, y + 0.008, z + STEP_TREAD * 0.45);
      nosingMesh.setMatrixAt(treadIdx, m4);
      m4.makeTranslation(FLIGHT_B_CENTER_X, y - 0.012, z - STEP_TREAD * 0.44);
      treadFrameL.setMatrixAt(treadIdx, m4);
      treadIdx++;

      if (s % 2 === 0 || s === STEPS_PER_FLIGHT - 1) {
        postTransforms.push(new THREE.Matrix4().makeTranslation(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, y + 0.51, z));
      }
    }
    // Flight B inner handrail + both stringers
    for (const edgeX of [FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, FLIGHT_B_CENTER_X + FLIGHT_WIDTH / 2 - 0.06]) {
      root.add(
        barBetween(
          new THREE.Vector3(edgeX, midY - 0.06, FLIGHT_Z_SOUTH),
          new THREE.Vector3(edgeX, topY - 0.06, FLIGHT_Z_NORTH),
          0.065,
          darkSteel,
        ),
      );
    }
    root.add(
      barBetween(
        new THREE.Vector3(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, midY + 1.02, FLIGHT_Z_SOUTH),
        new THREE.Vector3(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, topY + 1.02, FLIGHT_Z_NORTH),
        0.028,
        yellowRail,
      ),
    );
    root.add(
      barBetween(
        new THREE.Vector3(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, midY + 0.52, FLIGHT_Z_SOUTH),
        new THREE.Vector3(FLIGHT_B_CENTER_X - FLIGHT_WIDTH / 2 + 0.06, topY + 0.52, FLIGHT_Z_NORTH),
        0.015,
        trim,
      ),
    );

    // --- Upper North Main Deck Landing (y = topY = Deck d+1) + Open-Grate Lift Access Bridge ---
    addLandingFrameAndGrate(1.1, 5.9, -5.9, FLIGHT_Z_NORTH, topY, {});
    addLandingFrameAndGrate(-3.6, 1.1, -5.9, -3.4, topY, { west: true, south: true });

    // --- Mounted Power Appliance on every deck's hairpin corner (ready for Rapier destruction in chase) ---
    const appLedMat = new THREE.MeshStandardMaterial({
      color: 0xffc668,
      emissive: 0xffa634,
      emissiveIntensity: 1.8,
      roughness: 0.3,
    });
    const appKind: 'breaker_cabinet' | 'transformer_box' = d % 2 === 1 ? 'breaker_cabinet' : 'transformer_box';
    const appPos: [number, number, number] =
      d === 1
        ? [5.72, 1.25, -4.65] // Deck 1 main breaker cabinet near Flight 1A entry
        : d % 2 === 1
          ? [5.72, baseY + 1.25, -4.65] // Odd decks: North Main Landing east wall
          : [5.7, midY + 1.18, 3.25]; // Even decks: South Mid-Landing east hairpin wall
    const appYaw = -Math.PI / 2;
    const appGroup = buildPowerAppliance(appKind, darkSteel, trim, hazardMat, appLedMat);
    appGroup.position.fromArray(appPos);
    appGroup.rotation.y = appYaw;
    root.add(appGroup);
    appliances.push({ deck: d, kind: appKind, position: appPos, yaw: appYaw, group: appGroup });

    // --- Per-deck Angled Down-and-Across Dynamic Lighting (tight range so killed lower decks drop to black!) ---
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0xdff2ff,
      emissive: 0x9bd2f2,
      emissiveIntensity: 2.2,
      roughness: 0.25,
    });
    const deckLights: THREE.SpotLight[] = [];
    const deckBaseIntensities: number[] = [];
    const deckEmissives: THREE.MeshStandardMaterial[] = [tubeMat, appLedMat];
    const deckBaseEmissives: number[] = [2.2, 1.8];

    const addDeckSconce = (
      at: [number, number, number],
      aim: [number, number, number],
      color: number,
      intensity: number,
      distance: number,
      angle: number,
      castShadow: boolean,
    ): THREE.SpotLight => {
      // Baffled wall-mounted industrial sconce housing + glowing diffuser strip
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.92), darkSteel);
      hood.position.set(at[0] + (at[0] > 0 ? 0.14 : -0.14), at[1] + 0.08, at[2]);
      hood.castShadow = true;
      const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.78), tubeMat);
      diffuser.position.set(at[0] + (at[0] > 0 ? 0.04 : -0.04), at[1], at[2]);
      root.add(hood, diffuser);

      const spot = new THREE.SpotLight(color, intensity, distance, angle, 0.62, 1.8);
      spot.position.fromArray(at);
      spot.target.position.fromArray(aim);
      root.add(spot, spot.target);
      if (castShadow) {
        spot.castShadow = true;
        spot.shadow.mapSize.set(1024, 1024);
        spot.shadow.radius = 3.0;
        spot.shadow.bias = -0.0005;
        spot.shadow.normalBias = 0.02;
        spot.shadow.camera.near = 0.25;
        spot.shadow.camera.far = distance;
      }
      lights.push(spot);
      deckLights.push(spot);
      deckBaseIntensities.push(intensity);
      return spot;
    };

    const shadowsOn = shadowDeckSet.has(d);
    // 1. Primary stairwell sconce on East wall aimed diagonally down-and-across (~-38 deg) across both open-grate flights
    addDeckSconce(
      [5.72, baseY + 3.15, -0.8],
      [1.15, baseY + 0.35, -0.8],
      d % 2 === 1 ? 0xa6d2ee : 0xc0dbf0,
      d === 1 ? 68 : 64,
      9.6, // tight range: physically attenuates to 0 before reaching 2 decks below
      1.04,
      shadowsOn,
    );

    // 2. Secondary mid-landing angled sconce on South-East corner aimed across Flight B & South Mid-Landing
    addDeckSconce(
      [5.72, midY + 2.55, 3.45],
      [1.55, midY - 0.15, 1.25],
      0xffd296,
      46,
      8.6,
      0.98,
      false,
    );

    // 3. North elevator-bridge angled sconce (lights DECK 2..8 stencils, closed lift doors & underside grate silhouette)
    if (d >= 2) {
      addDeckSconce(
        [0.4, baseY + 3.25, -3.55],
        [-2.0, baseY + 0.9, -5.85],
        0x9cc8e6,
        42,
        8.2,
        1.02,
        false,
      );
    }

    // Deck 1 hero angled down-and-across lobby key & counter-fill (illuminates Giles, Okafor, closed LIFT 01 & armored door)
    if (d === 1 && includeLobbyHeroLight) {
      addDeckSconce(
        [-5.65, 3.65, 2.35],
        [-1.35, 1.05, -1.25],
        0xb4d8f2,
        72,
        12.5,
        1.05,
        true,
      );
      addDeckSconce(
        [0.85, 3.45, 2.85],
        [-2.45, 1.25, -1.65],
        0xffd8a8,
        52,
        11.0,
        1.02,
        false,
      );
    }

    decks.push({
      deck: d,
      lights: deckLights,
      baseIntensities: deckBaseIntensities,
      emissiveMaterials: deckEmissives,
      baseEmissives: deckBaseEmissives,
    });
    deckPower.set(d, 1);
  }

  treadMesh.instanceMatrix.needsUpdate = true;
  nosingMesh.instanceMatrix.needsUpdate = true;
  treadFrameL.instanceMatrix.needsUpdate = true;
  root.add(treadMesh, nosingMesh, treadFrameL);

  const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 1.02, 6), trim, postTransforms.length);
  postTransforms.forEach((mat, i) => postMesh.setMatrixAt(i, mat));
  postMesh.castShadow = true;
  postMesh.receiveShadow = true;
  postMesh.instanceMatrix.needsUpdate = true;
  root.add(postMesh);

  // Warm amber fault wash right over Deck 1's closed LIFT 01 doors & sign (tracks liftLamp flicker)
  const liftFaultLight = new THREE.SpotLight(0xffa94a, 14, 9.5, 0.85, 0.68, 1.7);
  liftFaultLight.position.set(LIFT_CENTER_X + 0.5, 3.85, -3.25);
  liftFaultLight.target.position.set(LIFT_CENTER_X, 1.35, LIFT_WALL_Z);
  root.add(liftFaultLight, liftFaultLight.target);
  lights.push(liftFaultLight);

  const setDeckPower = (deck: number, level: number): void => {
    const clamped = Math.max(0, Math.min(1, level));
    deckPower.set(deck, clamped);
    const spec = decks.find((x) => x.deck === deck);
    if (!spec) return;
    spec.lights.forEach((l, i) => {
      l.intensity = spec.baseIntensities[i]! * clamped;
    });
    spec.emissiveMaterials.forEach((m, i) => {
      m.emissiveIntensity = spec.baseEmissives[i]! * clamped;
    });
  };

  const getDeckPower = (deck: number): number => deckPower.get(deck) ?? 0;

  const dispose = (): void => {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    root.traverse((o) => {
      const mObj = o as THREE.Mesh;
      if (!mObj.isMesh) return;
      geometries.add(mObj.geometry);
      for (const m of Array.isArray(mObj.material) ? mObj.material : [mObj.material]) {
        if (!m) continue;
        materials.add(m);
        for (const v of Object.values(m)) {
          if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
        }
      }
    });
    for (const g of geometries) g.dispose();
    for (const t of textures) t.dispose();
    for (const m of materials) m.dispose();
    for (const l of lights) l.dispose();
    root.clear();
  };

  return {
    root,
    lights,
    decks,
    appliances,
    liftFaultLight,
    setDeckPower,
    getDeckPower,
    dispose,
  };
}
