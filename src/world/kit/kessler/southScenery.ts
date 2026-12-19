import * as THREE from 'three';
import { cageLamp, fittings, type KesslerSurfaces } from './fittings.ts';
import { FREIGHT_STOPS } from './southScreens.ts';

/**
 * Fixed dressing and moving parts the South Line set piece adds to K12, K14 and K15. Builders
 * take a `still` parent, merged by the caller, and a `live` parent for what moves or lights;
 * both share one frame. Every face stands clear of the surface it meets.
 */

/** The service branch frames the animal from the main aisle. Keep the
 * walkable opening free down to the tide marks on the wall. */
export function passageFrames(still: THREE.Group, s: KesslerSurfaces) {
  const { box, pipe } = fittings(still);
  for (const sign of [-1, 1]) {
    for (const [y, r] of [[0.48, 0.056], [2.54, 0.086], [2.76, 0.068]] as const) {
      pipe(s.steel, -3.83, y, sign * 1.55, r, 3.52, 'x', 12);
      for (const x of [-5.32, -3.6, -2.18]) {
        pipe(s.dark, x, y, sign * 1.55, r + 0.019, 0.11, 'x', 12);
        pipe(s.ochre, x + 0.09, y, sign * 1.55, r + 0.004, 0.05, 'x', 12);
      }
    }
    box(s.trim, -3.88, 0.25, sign * 1.68, 3.68, 0.41, 0.09);
    box(s.ochre, -3.88, 0.32, sign * 1.63, 3.67, 0.035, 0.012);
    for (const x of [-5.48, -3.78, -2.04]) {
      box(s.paint, x, 1.57, sign * 1.65, 0.16, 3.06, 0.16);
      box(s.steel, x + 0.089, 1.57, sign * 1.65, 0.03, 3, 0.22);
      box(s.dark, x, 2.76, sign * 1.48, 0.16, 0.64, 0.18).rotation.x = -sign * Math.PI / 4;
      for (const y of [0.72, 1.33, 2.19]) pipe(s.dark, x + 0.11, y, sign * 1.65, 0.025, 0.039, 'x', 6);
    }
  }
  for (const x of [-5.48, -3.78, -2.04]) box(s.steel, x, 2.99, 0, 0.17, 0.11, 3.3);
  for (let i = 0; i < 6; i++) {
    const z = (i < 3 ? -1 : 1) * (0.65 + i % 3 * 0.21);
    pipe(i % 3 === 0 ? s.trim : s.dark, -3.87, 2.86, z, 0.062, 3.68, 'x');
  }
}

/** Diagonal warning stripes along X, facing +Z. */
function stripes(w: number, h: number) {
  const shapes: THREE.Shape[] = [];
  for (let x = -w / 2; x + h * 2 <= w / 2; x += h * 2) {
    shapes.push(new THREE.Shape([
      new THREE.Vector2(x, -h / 2), new THREE.Vector2(x + h, -h / 2),
      new THREE.Vector2(x + h * 2, h / 2), new THREE.Vector2(x + h, h / 2),
    ]));
  }
  return new THREE.ShapeGeometry(shapes);
}

/** Indicator lamp faces, one material each, swapped onto the lamps as they change. */
export function signalLamps() {
  const lamp = (hex: number, power: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(power) });
  const set = {
    off: lamp(0x2c1d0c, 1),
    amber: lamp(0xffa53a, 2.4),
    red: lamp(0xff3322, 2.4),
    blue: lamp(0x6fd2ff, 2.2),
    green: lamp(0x63ff9a, 2.2),
  };
  return { ...set, dispose() { for (const m of Object.values(set)) m.dispose(); } };
}
export type SignalLamps = ReturnType<typeof signalLamps>;

/**
 * K12's window wall: a riveted pressure bulkhead in the plane of the colony window, closing off
 * the space round the trench model. Frame: the colony's (X along the wall, +Z into the room);
 * the opening is the window's 8 x 3.4 m outline from `base`, lapped 2 cm under its rim.
 */
export function galleryWall(still: THREE.Group, s: KesslerSurfaces, base: number, height: number, half: number) {
  const { box, pipe, put } = fittings(still);
  const top = base + 3.4;
  const lap = 0.02;
  const inner = 4 - lap;
  const outer = half + 0.02;
  for (const sign of [-1, 1]) box(s.paint, (sign * (inner + outer)) / 2, height / 2, -0.01, outer - inner, height, 0.12);
  box(s.paint, 0, (top - lap + height) / 2, -0.01, 2 * inner, height - top + lap, 0.12);
  box(s.dark, 0, (base + lap) / 2, -0.01, 2 * inner, base + lap, 0.12);
  // heavy ribs: two framing the glass, two at the corners
  for (const u of [-half + 0.55, -4.36, 4.36, half - 0.55]) {
    box(s.dark, u, height / 2, 0.16, 0.2, height, 0.22);
    box(s.paint, u, height / 2, 0.3, 0.36, height, 0.06);
    box(s.trim, u, 0.13, 0.25, 0.52, 0.26, 0.4);
    for (const y of [0.55, 2.3, 3.3]) pipe(s.steel, u + 0.11, y, 0.345, 0.035, 0.03, 'z', 6);
  }
  // header and sill, a worn hazard kick plate under the glass
  box(s.dark, 0, top + 0.2, 0.15, 8.3, 0.32, 0.2);
  for (let i = 0; i < 17; i++) pipe(s.steel, -4 + i * 0.5, top + 0.2, 0.262, 0.022, 0.025, 'z', 6);
  box(s.steel, 0, base - 0.035, 0.2, 8.3, 0.06, 0.3);
  box(s.dark, 0, 0.09, 0.06, 8.3, 0.14, 0.02);
  put(stripes(8.2, 0.12), s.ochre, 0, 0.09, 0.072);
  // seams, bolt rows and a caged lamp on each side panel
  const mid = (4.46 + half - 0.65) / 2;
  const span = half - 0.65 - 4.46;
  for (const sign of [-1, 1]) {
    for (const y of [1.2, 2.45, 3.7]) {
      box(s.dark, sign * mid, y, 0.06, span, 0.04, 0.02);
      for (const du of [-0.3, 0, 0.3]) pipe(s.steel, sign * (mid + du), y, 0.075, 0.018, 0.016, 'z', 6);
    }
    const lamp = cageLamp(s);
    lamp.position.set(sign * mid, 2.85, 0.05);
    still.add(lamp);
  }
  // service runs through the ribs, and a conduit down to a junction box
  pipe(s.trim, 0, height - 0.3, 0.3, 0.085, half * 2, 'x');
  for (const u of [-2.5, 2.5]) pipe(s.dark, u, height - 0.3, 0.3, 0.12, 0.1, 'x');
  pipe(s.steel, -mid - 0.25, height / 2 + 0.3, 0.1, 0.03, height - 0.6, 'y', 8);
  box(s.dark, -mid - 0.25, 1.45, 0.12, 0.26, 0.34, 0.14);
}

/** A flood's beam into the water: a soft cone from its lamp head to what it lights, and the head's glare. */
export function floodBeam(live: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, radius: number, dot: THREE.Texture) {
  const length = from.distanceTo(to) * 1.2;
  const g = new THREE.CylinderGeometry(0.07, radius, length, 20, 6, true).translate(0, -length / 2, 0);
  const pos = g.getAttribute('position');
  const color = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = (1 - Math.min(1, -pos.getY(i) / length)) ** 1.8;
    color.set([k, k, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const beam = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const cone = new THREE.Mesh(g, beam);
  cone.position.copy(from);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(from).normalize());
  cone.renderOrder = 2;
  const glare = new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const head = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), glare);
  head.position.copy(from);
  head.renderOrder = 2;
  live.add(cone, head);
  return {
    beam, glare,
    dispose() {
      g.dispose();
      head.geometry.dispose();
      beam.dispose();
      glare.dispose();
    },
  };
}

/** The freight car indicator on the shaft's right jamb (north wall frame), one lamp a stop, top to bottom. */
export function freightIndicator(still: THREE.Group, live: THREE.Group, s: KesslerSurfaces, off: THREE.Material) {
  const { box, put } = fittings(still);
  const u = -3.01;
  const y0 = 2.62;
  box(s.dark, u, y0, 0.415, 0.3, 1.36, 0.03);
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 576;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1d2a29';
  ctx.fillRect(0, 0, 128, 576);
  ctx.strokeStyle = '#a69c82';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, 118, 566);
  ctx.fillStyle = '#f5e7c2';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('FREIGHT 02', 12, 24, 104);
  ctx.font = 'bold 14px Arial, sans-serif';
  const row = (i: number) => 76 + i * 85;
  FREIGHT_STOPS.forEach((name, i) => ctx.fillText(name, 12, row(i), 64));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshStandardMaterial({
    map, roughness: 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.12,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1.26), face);
  plate.position.set(u, y0, 0.431);
  live.add(plate);
  const disc = new THREE.CircleGeometry(0.034, 18);
  const lamps = FREIGHT_STOPS.map((_, i) => {
    const y = y0 + 0.63 - (row(i) / 576) * 1.26;
    put(new THREE.TorusGeometry(0.043, 0.008, 6, 18), s.steel, u + 0.08, y, 0.434);
    const lamp = new THREE.Mesh(disc, off);
    lamp.position.set(u + 0.08, y, 0.436);
    live.add(lamp);
    return lamp;
  });
  return { lamps, dispose() { map.dispose(); face.dispose(); disc.dispose(); plate.geometry.dispose(); } };
}

/**
 * A ceiling service hatch with its grille torn down and hanging: the overhead opening the
 * Shepherd comes through. Origin at the ceiling, centred on the opening, sealed above by a void.
 */
export function ceilingHatch(still: THREE.Group, live: THREE.Group, s: KesslerSurfaces) {
  const { box } = fittings(still);
  for (const sign of [-1, 1]) {
    box(s.dark, 0, -0.08, sign * 0.575, 1.3, 0.16, 0.15);
    box(s.dark, sign * 0.575, -0.08, 0, 0.15, 0.16, 1.0);
    box(s.ochre, 0, -0.165, sign * 0.53, 1.1, 0.01, 0.05);
    box(s.ochre, sign * 0.53, -0.165, 0, 0.05, 0.01, 1.0);
  }
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x020303 });
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0).rotateX(Math.PI / 2), voidMat);
  hole.position.y = -0.03;
  live.add(hole);
  // hinged on its east edge; the caller swings it about Z
  const grille = new THREE.Group();
  grille.position.set(0.5, -0.16, 0);
  const g = fittings(grille);
  for (const z of [-0.46, 0.46]) g.box(s.steel, -0.48, 0, z, 0.96, 0.03, 0.04);
  g.box(s.steel, -0.94, 0, 0, 0.04, 0.03, 0.96);
  for (let k = 0; k < 8; k++) g.box(s.steel, -0.08 - k * 0.11, 0, 0, 0.025, 0.03, 0.9);
  live.add(grille);
  return {
    grille,
    dispose() {
      voidMat.dispose();
      hole.geometry.dispose();
      grille.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    },
  };
}

/** The glazed booth comes on: a warm interior, two status lamps, and later the crazed front pane. West wall frame. */
export function boothParts(live: THREE.Group, off: THREE.Material) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const fall = ctx.createLinearGradient(0, 0, 0, 64);
  fall.addColorStop(0, 'rgba(255,255,255,1)');
  fall.addColorStop(1, 'rgba(255,255,255,.15)');
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, 64, 64);
  const side = ctx.createLinearGradient(0, 0, 64, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.2, 'rgba(0,0,0,0)');
  side.addColorStop(0.8, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, 64, 64);
  const wash = new THREE.CanvasTexture(canvas);
  const glow = new THREE.MeshBasicMaterial({
    map: wash, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x000000,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
  const interior = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.7), glow);
  interior.position.set(5.2, 5.55, 0.388);
  live.add(interior);
  const lampBox = new THREE.BoxGeometry(0.08, 0.05, 0.02);
  const lamps = [3.55, 6.85].map(u => {
    const lamp = new THREE.Mesh(lampBox, off);
    lamp.position.set(u, 4.9, 1.7);
    live.add(lamp);
    return lamp;
  });
  // crazing from two impacts on the front pane
  const crack = document.createElement('canvas');
  crack.width = 1024;
  crack.height = 320;
  const cc = crack.getContext('2d')!;
  let seed = 4711;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  cc.strokeStyle = 'rgba(235,245,245,.85)';
  cc.lineCap = 'round';
  for (const [cx, cy, n] of [[300, 210, 15], [690, 120, 11]] as const) {
    for (let i = 0; i < n; i++) {
      let x: number = cx;
      let y: number = cy;
      let a = (i / n) * Math.PI * 2 + rnd() * 0.4;
      cc.lineWidth = 1.2 + rnd() * 1.6;
      cc.beginPath();
      cc.moveTo(x, y);
      for (let step = 0; step < 9; step++) {
        a += (rnd() - 0.5) * 0.5;
        x += Math.cos(a) * (14 + rnd() * 26);
        y += Math.sin(a) * (14 + rnd() * 26);
        cc.lineTo(x, y);
      }
      cc.stroke();
    }
    for (const r of [22, 48]) {
      cc.lineWidth = 1;
      cc.beginPath();
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const rr = r * (0.8 + rnd() * 0.4);
        if (k) cc.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        else cc.moveTo(cx + rr, cy);
      }
      cc.stroke();
    }
  }
  const crazing = new THREE.CanvasTexture(crack);
  crazing.colorSpace = THREE.SRGBColorSpace;
  const pane = new THREE.MeshBasicMaterial({
    map: crazing, transparent: true, opacity: 0, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  });
  const cracks = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.1), pane);
  cracks.position.set(5.2, 5.78, 1.652);
  cracks.renderOrder = 4;
  live.add(cracks);
  return {
    glow, lamps, pane,
    dispose() {
      wash.dispose(); glow.dispose(); interior.geometry.dispose(); lampBox.dispose();
      crazing.dispose(); pane.dispose(); cracks.geometry.dispose();
    },
  };
}

/** Sixteen flood lamps round the transfer lock (west wall frame), clockwise from the floor. */
export function lockLamps(live: THREE.Group, off: THREE.Material) {
  const g = new THREE.BoxGeometry(0.06, 0.06, 0.03);
  const lamps: THREE.Mesh[] = [];
  for (let k = 0; k < 16; k++) {
    const a = -Math.PI / 2 - (k * Math.PI) / 8;
    const lamp = new THREE.Mesh(g, off);
    lamp.position.set(Math.cos(a) * 1.72, 1.75 + Math.sin(a) * 1.72, 0.095);
    lamp.rotation.z = a;
    live.add(lamp);
    lamps.push(lamp);
  }
  return { lamps, dispose() { g.dispose(); } };
}

/** Docking Control's exterior feed: a wall monitor on a bracket, its face tipped down to the desk. Faces +Z. */
export function feedMonitor(still: THREE.Group, live: THREE.Group, s: KesslerSurfaces, screen: THREE.Material) {
  const TILT = 0.14;
  const { box, pipe } = fittings(still);
  box(s.steel, 0, 0, 0.015, 0.34, 0.3, 0.03);
  for (const x of [-0.12, 0.12]) for (const y of [-0.1, 0.1]) pipe(s.dark, x, y, 0.034, 0.014, 0.01, 'z', 6);
  box(s.dark, 0, 0, 0.07, 0.09, 0.09, 0.08);
  const housing = new THREE.Group();
  housing.position.set(0, 0, 0.19);
  housing.rotation.x = TILT;
  still.add(housing);
  const h = fittings(housing);
  h.box(s.dark, 0, 0, 0, 0.92, 0.6, 0.16);
  for (const y of [-0.27, 0.27]) h.box(s.gasket, 0, y, 0.09, 0.86, 0.06, 0.02);
  for (const x of [-0.41, 0.41]) h.box(s.gasket, x, 0, 0.09, 0.06, 0.48, 0.02);
  h.box(s.ochre, 0, -0.335, 0.03, 0.4, 0.05, 0.02);
  const tube = new THREE.Group();
  tube.position.copy(housing.position);
  tube.rotation.x = TILT;
  live.add(tube);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.48), screen);
  face.position.z = 0.085;
  tube.add(face);
  return { dispose() { face.geometry.dispose(); } };
}
