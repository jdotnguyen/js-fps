import * as THREE from 'three';
import { at, cylinderBetween, rounded } from '../../geom.ts';
import { AoMergeBuilder } from '../../merge.ts';
import type { PieceBuilder } from '../../types.ts';
import { type Finish, unwrap } from './finish.ts';

// The shared door still owns both jamb displays, the moving leaves and the collision.
// These shallow cast returns only occupy the service side of the frame.
export function portal(f: Finish, label: string, panelSide: number) {
  const root = new THREE.Group();
  const north = label === 'DECONTAMINATION';
  const post = label === 'SECTOR COMMS';
  const run = north ? 8 : post ? 3 : 5;
  function block(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    const geo = r ? rounded(w, h, d, r, 1) : new THREE.BoxGeometry(w, h, d);
    if (mat === f.enamel || mat === f.rail) unwrap(geo, x + run, y);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  }
  function bolt(x: number, y: number, depth = 0.376) {
    root.add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.017, 6)
      .rotateX(Math.PI / 2).translate(x, y, depth), f.edge));
  }
  const lintel = block(f.enamel, 0, 2.91, 0.287, 3.5, 0.98, 0.068);
  if (north && f.enamel.map) {
    // The closing ribs and endplate light up around the amber pilot even
    // when all pooled sources have been claimed by the burning lobby.
    const canvas = document.createElement('canvas');
    canvas.width = 448;
    canvas.height = 126;
    const ctx = canvas.getContext('2d')!;
    const glow = ctx.createRadialGradient(224, 44, 4, 224, 44, 143);
    glow.addColorStop(0, '#ff9e35');
    glow.addColorStop(0.31, '#9b5122');
    glow.addColorStop(1, '#474539');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 448, 126);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(f.enamel.map.image as HTMLCanvasElement, 800, 77, 448, 126, 0, 0, 448, 126);
    const warm = f.enamel.clone();
    warm.emissiveMap = new THREE.CanvasTexture(canvas);
    warm.emissiveMap.colorSpace = THREE.SRGBColorSpace;
    warm.emissiveMap.repeat.set(12 / 3.5, 4 / 0.98);
    warm.emissiveMap.offset.set(-6.25 / 3.5, -2.42 / 0.98);
    warm.emissive.set(0xffffff);
    warm.emissiveIntensity = 0.74;
    lintel.material = warm;
  }
  block(f.iron, 0, 3.337, 0.346, 3.46, 0.1, 0.062, 0.015);
  block(f.edge, 0, 3.29, 0.381, 3.33, 0.013, 0.023);
  block(f.rubber, 0, 2.429, 0.319, 2.13, 0.054, 0.034);
  block(f.iron, 0, 2.476, 0.335, 2.285, 0.12, 0.068, 0.024);
  block(f.edge, 0, 2.417, 0.364, 2.012, 0.013, 0.028);
  block(f.iron, 0, 0.005, 0.312, 2.026, 0.009, 0.19);
  for (const z of [0.249, 0.387]) block(f.edge, 0, 0.01, z, 1.991, 0.004, 0.029);
  for (let j = 0; j < 4; j++) block(f.rubber, 0, 0.01, 0.272 + j * 0.028, 1.955, 0.003, 0.008);
  for (const x of [-0.88, -0.42, 0, 0.42, 0.88]) bolt(x, 2.48);
  for (const s of [-1, 1]) {
    const x = s * 1.38;
    block(f.rail, x, 0.375, 0.286, 0.73, 0.75, 0.063);
    block(f.enamel, x, 1.592, 0.28, 0.73, 1.68, s === panelSide ? 0.052 : 0.071);
    // Step back at the status display, including room for a sightline from
    // the centre of the doorway. Otherwise the cast flange masks the text.
    const spans = s === panelSide ? [[0, 1.31], [1.69, 2.47]] as const : [[0, 2.47]] as const;
    for (const [lo, hi] of spans) {
      const mid = (lo + hi) / 2;
      block(f.rubber, s * 1.014, mid, 0.318, 0.028, hi - lo, 0.032);
      block(f.iron, s * 1.045, mid, 0.337, 0.084, hi - lo, 0.067, 0.013);
      block(f.edge, s * 1.008, mid, 0.35, 0.012, hi - lo, 0.018);
    }
    block(f.iron, s * 1.105, 2.407, 0.34, 0.195, 0.081, 0.06, 0.014).rotation.z = s * 0.79;
    for (const y of [0.125, 0.68, 1.08, 1.84, 2.28]) bolt(s * 1.045, y);
    block(f.iron, x, 0.066, 0.32, 0.71, 0.13, 0.038);
    block(f.edge, x, 0.756, 0.317, 0.714, 0.012, 0.02);
    block(f.iron, s * 1.704, 1.619, 0.329, 0.079, 3.207, 0.038, 0.009);
    for (const y of [0.22, 0.72, 1.59, 2.361, 3.1]) bolt(s * 1.704, y, 0.354);
    // Wide cast shoes tied into the threshold. Keep the pressure display
    // area clear, including its reverse approach from inside W7.
    block(f.iron, s * 1.074, 0.122, 0.372, 0.145, 0.243, 0.056, 0.017);
    block(f.edge, s * 1.075, 0.241, 0.382, 0.139, 0.018, 0.055);
    block(f.iron, s * 1.064, 2.422, 0.372, 0.127, 0.159, 0.019, 0.009);
    if (s === panelSide) {
      block(f.iron, s * 1.034, 1.5, 0.297, 0.066, 0.38, 0.032, 0.005);
      for (const sign of [-1, 1]) {
        block(f.iron, s * 1.16, 1.5 + sign * 0.147, 0.327, 0.25, 0.035, 0.041, 0.005);
      }
    }
  }
  if (label) {
    const width = label === 'SECTOR COMMS' ? 1.93 : 1.82;
    let map: THREE.Texture | null = null;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 160;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#132827';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#967c57';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, 1016, 152);
      ctx.font = 'bold 105px Arial';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f3dfba';
      ctx.fillText(label, 512, 118, 920);
      map = new THREE.CanvasTexture(c);
      map.anisotropy = 8;
      map.colorSpace = THREE.SRGBColorSpace;
    }
    block(f.iron, 0, 2.727, 0.347, width + 0.022, 0.302, 0.047, 0.013);
    const text = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.283), new THREE.MeshStandardMaterial({
      color: 0xdfd7c9, map, emissiveMap: map, emissive: 0xffe4bd, emissiveIntensity: north ? 0.14 : 0.21, roughness: 0.68,
    }));
    text.position.set(0, 2.727, 0.373);
    root.add(text);
    for (const s of [-1, 1]) for (const y of [2.622, 2.829]) bolt(s * (width / 2 - 0.038), y);
  }
  return root;
}

export function serviceFacings(pb: PieceBuilder, f: Finish) {
  const door = f.hatch.clone();
  if (door.map) {
    const paint = door.map.image as HTMLCanvasElement;
    const c = document.createElement('canvas');
    c.width = paint.width;
    c.height = paint.height;
    const g = c.getContext('2d')!;
    // The amber bulkhead lantern rakes both leaves. Paint scuffs and the worn
    // kick strip break up the reflection across the join.
    const glow = g.createRadialGradient(768, 195, 0, 768, 195, 192);
    glow.addColorStop(0, '#ff933b');
    glow.addColorStop(0.39, '#935536');
    glow.addColorStop(1, '#463c35');
    g.fillStyle = glow;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'multiply';
    g.drawImage(paint, 0, 0);
    door.emissiveMap = new THREE.CanvasTexture(c);
    door.emissiveMap.colorSpace = THREE.SRGBColorSpace;
    door.emissive.set(0xffffff);
    door.emissiveIntensity = 0.66;
  }
  facing(pb, f, 'D_W0_W6', door, 6, 0, -6, 0);
  facing(pb, f, 'D_W6_W7', f.rail, 2.31, -2, -4, Math.PI / 2);
  facing(pb, f, 'D_W6_freight', f.hatch, 10.33, 0, 6, Math.PI);
}

// The shallow service-side facings occupy the existing pockets. The pressure
// slide owns all interactions, collision and opening state. Use its 0.9 s
// smoothstep and actual start progress for reversals and checkpoint restores.
function facing(pb: PieceBuilder, f: Finish, id: string, door: THREE.Material, u: number, x: number, z: number, yaw: number) {
  const runner = pb.dynamic(new THREE.Group());
  runner.position.set(x, 0, z);
  runner.rotation.y = yaw;
  runner.name = 'W6-pocket-' + id;
  const leaves = [-1, 1].map(s => {
    const mb = new AoMergeBuilder();
    const panel = unwrap(rounded(0.994, 2.37, 0.036, 0.014, 1), u + s * 0.5, 1.2);
    mb.add(panel, door, at(0, 1.2, 0.128));
    mb.add(new THREE.BoxGeometry(0.98, 0.085, 0.018), f.iron, at(0, 0.079, 0.153));
    mb.add(new THREE.BoxGeometry(0.012, 2.34, 0.017), f.brass, at(-s * 0.486, 1.2, 0.154));
    if (id === 'D_W6_freight') {
      for (const y of [0.54, 1.87]) {
        mb.add(rounded(0.932, 0.112, 0.034, 0.012, 1), f.iron, at(0, y, 0.161));
        for (const x of [-0.366, 0, 0.366]) {
          mb.add(new THREE.CylinderGeometry(0.017, 0.017, 0.017, 6), f.edge, at(x, y, 0.183, Math.PI / 2));
        }
      }
    } else if (id === 'D_W6_W7') {
      mb.add(rounded(0.595, 0.163, 0.026, 0.012, 1), f.iron, at(0, 0.411, 0.158));
      for (const y of [0.372, 0.413, 0.454]) {
        mb.add(new THREE.BoxGeometry(0.528, 0.013, 0.022), f.edge, at(0, y, 0.174, 0.39));
      }
    }
    const x = -s * 0.401;
    mb.add(rounded(0.068, 0.45, 0.014, 0.006, 1), f.iron, at(x, 1.18, 0.152));
    mb.add(new THREE.CylinderGeometry(0.022, 0.022, 0.404, 12), f.edge, at(x, 1.18, 0.219));
    for (const y of [0.998, 1.362]) {
      mb.add(cylinderBetween(new THREE.Vector3(x, y, 0.14), new THREE.Vector3(x, y, 0.22), 0.018), f.iron);
      mb.add(new THREE.CylinderGeometry(0.036, 0.036, 0.021, 8), f.brass, at(x, y, 0.156, Math.PI / 2));
    }
    for (const y of [0.25, 1.998]) {
      mb.add(rounded(0.112, 0.216, 0.027, 0.009, 1), f.iron, at(0.417 * s, y, 0.158));
      mb.add(new THREE.CylinderGeometry(0.018, 0.018, 0.176, 10), f.edge, at(0.453 * s, y, 0.183));
      for (const dy of [-0.071, 0.071]) {
        mb.add(new THREE.CylinderGeometry(0.013, 0.013, 0.018, 6), f.brass, at(0.393 * s, y + dy, 0.182, Math.PI / 2));
      }
    }
    const obj = mb.build('W6-pressure-facing', null);
    runner.add(obj);
    return { obj, s };
  });
  let fraction = 0;
  let target = 0;
  let last = -1;
  function update() {
    for (const { obj, s } of leaves) {
      obj.visible = fraction < 1;
      obj.position.x = s * (0.5 + 0.98 * THREE.MathUtils.smoothstep(fraction, 0, 1));
    }
  }
  update();
  pb.on('door:state', payload => {
    const d = payload as { id: string; state: string };
    if (d.id !== id) return;
    target = fraction = d.state === 'open' ? 1 : 0;
    update();
  });
  pb.on('door:move', payload => {
    const d = payload as { id: string; progress: number; dir: string };
    if (d.id !== id) return;
    target = d.dir === 'open' ? 1 : 0;
    fraction = d.progress;
    last = -1;
  });
  pb.on('level:reset', () => {
    target = fraction = 0;
    update();
  });
  pb.tick((t, dt) => {
    if (target === fraction) return;
    const step = (last < 0 ? dt : Math.max(dt, t - last)) / 0.9;
    last = t;
    fraction = THREE.MathUtils.clamp(target, fraction - step, fraction + step);
    update();
  });
}
