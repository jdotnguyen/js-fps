import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PieceBuilder, type PieceDef } from './types.ts';

/**
 * The Surface Relay's working equipment (openspec ep03-relay-finale-polish D1-D4), beside the pieces in `skybridge.ts`:
 * - `relay_gallery_ribs`: the bridge's ribs carried into the gallery as four faceted frames, three bays, with chamfered
 *   corner facets. Static: merged with the room.
 * - `relay_intercom_station`: Hale's desk: gooseneck intercom, manual override lever under a guard, the Halcyon
 *   departure display and a shielded work lamp, with a headset hung off its side as a waterline mark.
 * - `relay_booth_vent`: the duct grille above the booth's ocean window; it bursts when the Stalker comes through.
 *
 * Piece space: +z is the side a person uses (stands at, looks out of). Rotations follow the kit's `rot`.
 */

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.Texture {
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
  const fb = new THREE.DataTexture(new Uint8Array([10, 28, 34, 255]), 1, 1);
  fb.needsUpdate = true;
  return fb;
}

/** Gallery span (m) across x and the frames' z offsets from the room centre: three 4 m bays. */
export const GALLERY_RIB_SPAN = 12;
export const GALLERY_RIB_Z = [5.65, 2, -2, -5.65] as const;
/** Frame post top and the chamfer's top (the ceiling beam's underside). */
const POST_TOP = 3.7;
const BEAM_Y = 4.78;
const CHAMFER_IN = 1.35;

const relayGalleryRibsPiece: PieceDef = {
  id: 'relay_gallery_ribs',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const rib = new THREE.MeshStandardMaterial({ color: 0x384a56, roughness: 0.46, metalness: 0.78 });
    const facet = new THREE.MeshStandardMaterial({ color: 0x1c262d, roughness: 0.64, metalness: 0.55 });
    const bolt = new THREE.MeshStandardMaterial({ color: 0x55666f, roughness: 0.4, metalness: 0.85 });
    const half = GALLERY_RIB_SPAN / 2;
    const postX = half - 0.22;
    const chamferLen = Math.hypot(CHAMFER_IN, BEAM_Y - POST_TOP);
    const chamferAngle = Math.atan2(BEAM_Y - POST_TOP, CHAMFER_IN);
    const m4 = (x: number, y: number, z: number, rz = 0): THREE.Matrix4 =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)), new THREE.Vector3(1, 1, 1));

    for (const z of GALLERY_RIB_Z) {
      // West post only: the east end of every frame is the booth partition's own mullion.
      b.add(new THREE.BoxGeometry(0.34, POST_TOP, 0.4), rib, m4(-postX, POST_TOP / 2, z));
      b.add(new THREE.BoxGeometry(0.42, 0.22, 0.48), rib, m4(-postX, 0.11, z));
      // Chamfered haunches at both top corners, then the beam across.
      for (const s of [-1, 1]) {
        const cx = s * (postX - CHAMFER_IN / 2);
        b.add(new THREE.BoxGeometry(chamferLen + 0.2, 0.3, 0.36), rib, m4(cx, (POST_TOP + BEAM_Y) / 2, z, s < 0 ? chamferAngle : -chamferAngle));
      }
      b.add(new THREE.BoxGeometry(2 * (postX - CHAMFER_IN) + 0.3, 0.3, 0.36), rib, m4(0, BEAM_Y, z));
      for (const y of [0.6, 1.6, 2.6, 3.4]) b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 8), bolt, m4(-postX + 0.2, y, z, Math.PI / 2));
      b.solid(-postX - 0.17, 0, z - 0.2, -postX + 0.17, POST_TOP, z + 0.2, 'metal');
    }
    // The faceted corner plates between the frames along the west wall and the partition header.
    const depth = GALLERY_RIB_Z[0] - GALLERY_RIB_Z[GALLERY_RIB_Z.length - 1]!;
    for (const s of [-1, 1]) {
      const cx = s * (postX - CHAMFER_IN / 2 + 0.12);
      b.add(new THREE.BoxGeometry(chamferLen, 0.06, depth), facet, m4(cx, (POST_TOP + BEAM_Y) / 2 + 0.12, 0, s < 0 ? chamferAngle : -chamferAngle));
    }
    return b.build();
  },
};

type Departure = 'hold' | 'denied';

function departureTexture(state: Departure): THREE.Texture {
  return canvasTexture(512, 256, (ctx) => {
    const denied = state === 'denied';
    ctx.fillStyle = '#05100f';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = denied ? '#e0473a' : '#e8b24a';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 244);
    ctx.fillStyle = '#cfe6ea';
    ctx.font = 'bold 22px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('TOPSIDE EXTRACTION // DIRECTOR', 22, 42);
    ctx.font = 'bold 40px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = denied ? '#ff5a46' : '#f0c060';
    ctx.fillText('HALCYON', 22, 104);
    ctx.font = 'bold 28px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(denied ? 'DEPARTURE DENIED' : 'BERTH 2 · HOLDING', 22, 150);
    ctx.font = '19px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = '#9ab8bf';
    ctx.fillText(denied ? 'AUTH: TOKYO · NO PERSONNEL RECOVERY' : 'AWAITING SECTOR STABILIZATION', 22, 196);
    ctx.fillText(denied ? 'VESSEL REMAINS DOCKED' : 'PRIORITY SEAT: HALE, R.', 22, 226);
  });
}

/** How far the intercom desk's solid stops short of its user side (m). */
export const STATION_USER_CLEAR = 0.16;

const relayIntercomStationPiece: PieceDef = {
  id: 'relay_intercom_station',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const body = new THREE.MeshStandardMaterial({ color: 0x232c31, roughness: 0.55, metalness: 0.62 });
    const top = new THREE.MeshStandardMaterial({ color: 0x3a464c, roughness: 0.48, metalness: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a969c, roughness: 0.34, metalness: 0.9 });
    const black = new THREE.MeshStandardMaterial({ color: 0x0c0f11, roughness: 0.7, metalness: 0.2 });
    const red = new THREE.MeshStandardMaterial({ color: 0xa3241b, roughness: 0.5, metalness: 0.3 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xc8a23a, roughness: 0.5, metalness: 0.3 });
    const W = 1.3;
    const H = 0.95;
    const D = 0.62;
    // Desk: a sloped-front console, its user side +z.
    b.add(new THREE.BoxGeometry(W, H - 0.05, D), body, new THREE.Matrix4().makeTranslation(0, (H - 0.05) / 2, 0));
    b.add(new THREE.BoxGeometry(W + 0.06, 0.05, D + 0.06), top, new THREE.Matrix4().makeTranslation(0, H - 0.025, 0));
    // Intercom grille and gooseneck microphone, front left of the user (piece -x is his left).
    b.add(new THREE.BoxGeometry(0.26, 0.16, 0.12), black, new THREE.Matrix4().makeTranslation(-0.42, H + 0.08, -0.16));
    for (let i = 0; i < 4; i++) b.add(new THREE.BoxGeometry(0.2, 0.012, 0.01), steel, new THREE.Matrix4().makeTranslation(-0.42, H + 0.04 + i * 0.03, -0.098));
    const neck = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.3, H, 0.02), new THREE.Vector3(-0.3, H + 0.22, 0.02), new THREE.Vector3(-0.26, H + 0.34, 0.14)]);
    b.add(new THREE.TubeGeometry(neck, 10, 0.012, 6, false), steel);
    b.add(new THREE.CylinderGeometry(0.03, 0.022, 0.09, 10), black, new THREE.Matrix4().compose(new THREE.Vector3(-0.25, H + 0.35, 0.18), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.0, 0, 0)), new THREE.Vector3(1, 1, 1)));
    b.add(new THREE.BoxGeometry(0.09, 0.025, 0.09), red, new THREE.Matrix4().makeTranslation(-0.42, H + 0.012, 0.14));
    // Manual override: a guarded lever on the user's right, hazard-striped base.
    b.add(new THREE.BoxGeometry(0.22, 0.08, 0.26), yellow, new THREE.Matrix4().makeTranslation(0.44, H + 0.04, 0.02));
    b.add(new THREE.BoxGeometry(0.05, 0.22, 0.03), steel, new THREE.Matrix4().makeTranslation(0.33, H + 0.16, 0.02));
    b.add(new THREE.BoxGeometry(0.05, 0.22, 0.03), steel, new THREE.Matrix4().makeTranslation(0.55, H + 0.16, 0.02));
    b.add(new THREE.BoxGeometry(0.27, 0.03, 0.03), steel, new THREE.Matrix4().makeTranslation(0.44, H + 0.27, 0.02));
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), steel);
    lever.position.set(0.44, H + 0.14, 0.05);
    lever.rotation.x = -0.35;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), red);
    knob.position.set(0.44, H + 0.235, 0.085);
    knob.userData['noShadow'] = true;
    b.dynamic(lever);
    b.dynamic(knob);
    // Departure display, tilted up toward the user, with a repeater facing the other way.
    let state: Departure = 'hold';
    let tex = departureTexture(state);
    const screenMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.23), screenMat);
    screen.position.set(0.02, H + 0.16, -0.12);
    screen.rotation.x = -0.55;
    b.add(new THREE.BoxGeometry(0.52, 0.29, 0.06), black, new THREE.Matrix4().compose(new THREE.Vector3(0.02, H + 0.155, -0.15), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0, 0)), new THREE.Vector3(1, 1, 1)));
    b.dynamic(screen);
    // A repeater on the back of the same housing, toward the glass: the gallery reads what Hale reads.
    const housing = new THREE.Group();
    housing.position.set(0.02, H + 0.155, -0.15);
    housing.rotation.x = -0.55;
    const repeater = new THREE.Mesh(screen.geometry, screenMat);
    repeater.position.set(0, 0, -0.032);
    repeater.rotation.y = Math.PI;
    housing.add(repeater);
    b.dynamic(housing);
    // Shielded work lamp at the back corner, its hood turned toward the user's face.
    b.add(new THREE.CylinderGeometry(0.06, 0.08, 0.03, 12), black, new THREE.Matrix4().makeTranslation(0.5, H + 0.015, -0.22));
    const arm = new THREE.CatmullRomCurve3([new THREE.Vector3(0.5, H, -0.22), new THREE.Vector3(0.52, H + 0.38, -0.24), new THREE.Vector3(0.42, H + 0.55, -0.12)]);
    b.add(new THREE.TubeGeometry(arm, 10, 0.012, 6, false), black);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffc98a, emissiveIntensity: 3.2 });
    const hoodAt = new THREE.Matrix4().compose(new THREE.Vector3(0.4, H + 0.55, -0.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(-2.2, 0, 0.35)), new THREE.Vector3(1, 1, 1));
    b.add(new THREE.ConeGeometry(0.09, 0.14, 12, 1, true), black, hoodAt);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), bulbMat);
    bulb.position.set(0.39, H + 0.52, -0.07);
    bulb.userData['noShadow'] = true;
    b.dynamic(bulb);
    // The lamp's light shapes his face from below and in front: the room's `wall` slot (`hale_booth_lamp`).
    b.light([0.39, H + 0.5, -0.05], 'wall', 0, undefined, { aim: [-0.35, 0.22, 0.62], emissive: bulbMat, cone: 0.95 });
    // A headset hung off the desk's left side: the water climbs past it.
    const turn = (x: number, y: number, z: number, ex: number, ey: number): THREE.Matrix4 =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(ex, ey, 0)), new THREE.Vector3(1, 1, 1));
    b.add(new THREE.TorusGeometry(0.085, 0.01, 6, 16, Math.PI), black, turn(-W / 2 - 0.03, H - 0.12, 0.05, 0, Math.PI / 2));
    for (const dz of [-0.085, 0.085]) b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 12), black, turn(-W / 2 - 0.03, H - 0.13, 0.05 + dz, Math.PI / 2, 0));
    // Stops short of the user side: Hale stands closer to the desk than a walker's radius, and nobody else can reach it
    // in the sealed booth, so a full-depth solid would only shove him off his mark as he leaves it.
    b.solid(-W / 2, 0, -D / 2, W / 2, H, D / 2 - STATION_USER_CLEAR, 'metal');

    const setDeparture = (next: Departure): void => {
      if (next === state) return;
      state = next;
      const t = departureTexture(state);
      screenMat.map = t;
      screenMat.needsUpdate = true;
      tex.dispose();
      tex = t;
    };
    b.on('relay:departure', (p) => setDeparture((p as { denied?: boolean } | undefined)?.denied ? 'denied' : 'hold'));
    b.on('level:reset', () => setDeparture('hold'));
    return b.build();
  },
};

const relayBoothVentPiece: PieceDef = {
  id: 'relay_booth_vent',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const frame = new THREE.MeshStandardMaterial({ color: 0x2c363c, roughness: 0.5, metalness: 0.75 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x030405, roughness: 0.9 });
    const W = 1.1;
    const H = 0.7;
    // Duct mouth: a black throat with a heavy flange, flush on a wall (+z faces into the room).
    b.add(new THREE.BoxGeometry(W, H, 0.05), dark, new THREE.Matrix4().makeTranslation(0, 0, 0.01));
    for (const [w, h, x, y] of [[W + 0.16, 0.08, 0, H / 2 + 0.04], [W + 0.16, 0.08, 0, -H / 2 - 0.04], [0.08, H, -W / 2 - 0.04, 0], [0.08, H, W / 2 + 0.04, 0]] as const) {
      b.add(new THREE.BoxGeometry(w, h, 0.1), frame, new THREE.Matrix4().makeTranslation(x, y, 0.05));
    }
    // The grille, hinged at its top edge; it slams open and hangs when the Stalker comes through.
    const grille = new THREE.Group();
    grille.name = 'relay_vent_grille';
    grille.position.set(0, H / 2, 0.08);
    const slatMat = new THREE.MeshStandardMaterial({ color: 0x4a565c, roughness: 0.45, metalness: 0.8 });
    // One mesh for all seven slats: the grille swings as one piece.
    const slats = [];
    for (let i = 0; i < 7; i++) {
      slats.push(new THREE.BoxGeometry(W - 0.04, 0.05, 0.02).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, -0.06 - i * 0.095, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, 0)), new THREE.Vector3(1, 1, 1))));
    }
    grille.add(new THREE.Mesh(mergeGeometries(slats, false)!, slatMat));
    for (const g of slats) g.dispose();
    b.dynamic(grille);
    let target = 0;
    let angle = 0;
    let vel = 0;
    const setOpen = (open: boolean, instant: boolean): void => {
      target = open ? -1.95 : 0;
      if (instant) {
        angle = open ? -1.7 : 0;
        vel = 0;
        grille.rotation.x = angle;
      }
    };
    b.on('relay:vent', (p) => {
      const e = p as { open?: boolean; instant?: boolean } | undefined;
      setOpen(e?.open === true, e?.instant === true);
      if (e?.open && !e.instant) vel = -9;
    });
    b.on('level:reset', () => setOpen(false, true));
    b.tick((_t, dt) => {
      // A damped swing on the hinge: thrown open, it overshoots and settles hanging.
      if (Math.abs(angle - target) < 1e-3 && Math.abs(vel) < 1e-3) return;
      const k = 60;
      const c = 4.5;
      vel += (-(angle - target) * k - vel * c) * dt;
      angle += vel * dt;
      if (angle < -2.3) {
        angle = -2.3;
        vel = -vel * 0.3;
      }
      grille.rotation.x = angle;
    });
    return b.build();
  },
};

export const RELAY_STATION_PROPS: readonly PieceDef[] = [relayGalleryRibsPiece, relayIntercomStationPiece, relayBoothVentPiece];
