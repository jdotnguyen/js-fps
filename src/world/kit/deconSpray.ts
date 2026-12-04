import * as THREE from 'three';
import type { Rng } from '../../core/rng.ts';
import { fixtureMaterial, type Materials } from '../../render/materials.ts';
import { at, cylinderBetween, pipe } from './geom.ts';
import { MISTER_CLOUD_FRAG, MISTER_CLOUD_VERT, MISTER_CONE_FRAG, MISTER_CONE_VERT } from './slice.ts';
import { PieceBuilder, numParam, strParam, type PieceDef, type PieceParams } from './types.ts';

/**
 * The dock decontamination room's overhead spray bars (research-wing spec, "The dock decontamination room cycles"): a
 * stainless manifold hung under the ceiling along X, `length` m long, with a nozzle head every 0.45 m. Idle, its valve
 * lamp glows dim teal. `decon:spray` { id, state: on|off } for its `id` param opens or shuts it: a hard downward jet from
 * every nozzle down to the floor and a thick mist that fills the room and hangs a few seconds after the valves shut.
 * `level:reset` shuts it at once. The sequence plays the spray's sound once for the room, not each bar.
 *
 * Origin on the floor under the bar's centre; `ceiling` is the room height (default 4). The spray reuses the Grow Hall
 * mister's GPU point shaders, with a longer fall, a wider spread and denser mist.
 */

const PI = Math.PI;
const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** Flat light stainless and its darker fittings: the photo steels read near black in a white room with no reflections. */
const flat = (key: string, color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial => {
  let mat = mats.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    mat.name = `decon-${key}`;
    mat.userData['flat'] = true;
    mats.set(key, mat);
  }
  return mat;
};
const STAINLESS = (): THREE.MeshStandardMaterial => flat('stainless', 0xd4d9dc, 0.38, 0.35);
const FITTING = (): THREE.MeshStandardMaterial => flat('fitting', 0x8e969b, 0.45, 0.4);

/** Seconds the jet takes to open and to shut, and the mist to fill the room and to clear after. */
export const DECON_SPRAY_RAMP = { open: 0.25, shut: 0.4, fill: 1.2, clear: 3.5 };

/** The event that opens and shuts a bar. */
export const DECON_SPRAY_EVENT = 'decon:spray';

/** Step `v` toward `target` at `1 / seconds` per second. */
function approach(v: number, target: number, seconds: number, dt: number): number {
  const step = dt / Math.max(1e-3, seconds);
  return v < target ? Math.min(target, v + step) : Math.max(target, v - step);
}

function deconSprayBar(p: PieceParams, rng: Rng, _m: Materials, pb: PieceBuilder): void {
  const L = Math.max(1, numParam(p, 'length', 3.6));
  const ceil = numParam(p, 'ceiling', 4);
  const id = strParam(p, 'id', '');
  const y = ceil - 0.42;

  // Manifold: a stainless header with end caps, hung from the slab on drop rods with flanges and clamps.
  pb.add(pipe([V(-L / 2, y, 0), V(L / 2, y, 0)], 0.032, 1, 12), STAINLESS());
  for (const sx of [-L / 2, L / 2]) pb.add(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 12), FITTING(), at(sx, y, 0, 0, 0, PI / 2));
  const hangers = L > 4.5 ? [-L / 2 + 0.35, 0, L / 2 - 0.35] : [-L / 2 + 0.3, L / 2 - 0.3];
  for (const hx of hangers) {
    pb.add(cylinderBetween(V(hx, y + 0.03, 0), V(hx, ceil - 0.01, 0), 0.011, 6), FITTING());
    pb.add(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 12), FITTING(), at(hx, ceil - 0.01, 0));
    pb.add(new THREE.TorusGeometry(0.04, 0.009, 6, 14), FITTING(), at(hx, y, 0, 0, PI / 2, 0));
  }

  // Feed riser into the ceiling at the east end, with a solenoid valve body and its lamp.
  const valveX = L / 2 - 0.16;
  pb.add(pipe([V(valveX, y + 0.03, 0), V(valveX, ceil, 0)], 0.022, 1, 8), STAINLESS());
  pb.add(new THREE.BoxGeometry(0.12, 0.1, 0.1), FITTING(), at(valveX, y + 0.12, 0));
  pb.add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), FITTING(), at(valveX, y + 0.2, 0));
  const lampMat = fixtureMaterial(0x1c6660, 0.6);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.012), lampMat);
  lamp.position.set(valveX, y + 0.12, -0.056);
  pb.dynamic(lamp);

  // Nozzle heads under the header: a collar, a brass stem and a fan tip, each pair angled a little apart.
  const n = Math.max(2, Math.round(L / 0.45));
  const xs: number[] = [];
  for (let i = 0; i < n; i++) {
    const nx = -L / 2 + (L / n) * (i + 0.5);
    xs.push(nx);
    const tilt = (i % 2 === 0 ? 1 : -1) * 0.18;
    pb.add(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10), FITTING(), at(nx, y - 0.03, 0));
    pb.add(new THREE.CylinderGeometry(0.014, 0.016, 0.05, 8), STAINLESS(), at(nx, y - 0.065, 0, tilt, 0, 0));
    pb.add(new THREE.ConeGeometry(0.02, 0.03, 8), FITTING(), at(nx, y - 0.1, -Math.sin(tilt) * 0.035, PI + tilt, 0, 0));
  }

  const pxRatio = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const uTime = { value: 0 };
  const uSpray = { value: 0 };
  const uCloud = { value: 0 };
  const fall = y - 0.15;

  const points = (count: number, seed: (i: number, s: Float32Array) => void, yOff: number): THREE.BufferGeometry => {
    const pos = new Float32Array(count * 3);
    const s = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = xs[i % n]!;
      pos[i * 3 + 1] = y - yOff;
      pos[i * 3 + 2] = 0;
      seed(i, s);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(s, 4));
    return g;
  };
  const shader = (vertexShader: string, fragmentShader: string, uniforms: Record<string, { value: number }>): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({ uniforms: { ...uniforms, uPixelRatio: { value: pxRatio } }, vertexShader, fragmentShader, transparent: true, depthWrite: false });
  const finish = (pts: THREE.Points, name: string): void => {
    pts.name = name;
    pts.userData['skipGtao'] = true;
    pts.frustumCulled = false;
    pts.renderOrder = 2;
    pb.dynamic(pts);
  };

  // The jets: fast, pressurised, falling the whole height of the room and fanning out on the way down.
  const jets = new THREE.Points(
    points(n * 44, (i, s) => {
      s[i * 4] = rng.range(0, 1);
      s[i * 4 + 1] = rng.range(1.1, 1.7);
      s[i * 4 + 2] = rng.range(0, PI * 2);
      s[i * 4 + 3] = rng.range(1.2, 2.4);
    }, 0.12),
    shader(MISTER_CONE_VERT, MISTER_CONE_FRAG, { uTime, uSpray, uDrop: { value: fall }, uOpacity: { value: 0.7 } }),
  );
  finish(jets, 'decon-spray-jets');

  // The mist: slow billows that sink through the room and linger after the valves shut.
  const mist = new THREE.Points(
    points(n * 30, (i, s) => {
      s[i * 4] = rng.range(0, 1);
      s[i * 4 + 1] = rng.range(0.2, 0.38);
      s[i * 4 + 2] = rng.range(0, PI * 2);
      s[i * 4 + 3] = rng.range(1.0, 1.8);
    }, 0.1),
    shader(MISTER_CLOUD_VERT, MISTER_CLOUD_FRAG, { uTime, uCloud, uDrop: { value: fall - 0.3 }, uOpacity: { value: 0.5 } }),
  );
  finish(mist, 'decon-spray-mist');
  jets.visible = mist.visible = false;

  let on = false;
  const setLamp = (): void => {
    lampMat.emissive.setHex(on ? 0x44f4ff : 0x1c6660);
    lampMat.emissiveIntensity = on ? 2.6 : 0.55;
  };
  pb.tick((t, dt) => {
    uTime.value = t;
    uSpray.value = approach(uSpray.value, on ? 1 : 0, on ? DECON_SPRAY_RAMP.open : DECON_SPRAY_RAMP.shut, dt);
    uCloud.value = approach(uCloud.value, on ? 1 : 0, on ? DECON_SPRAY_RAMP.fill : DECON_SPRAY_RAMP.clear, dt);
    jets.visible = uSpray.value > 0;
    mist.visible = uCloud.value > 0;
  });
  pb.on(DECON_SPRAY_EVENT, (payload) => {
    const e = (payload ?? {}) as { id?: unknown; state?: unknown };
    if (id && e.id !== id) return;
    if (e.state !== 'on' && e.state !== 'off') return;
    on = e.state === 'on';
    setLamp();
  });
  pb.on('level:reset', () => {
    on = false;
    uSpray.value = uCloud.value = 0;
    jets.visible = mist.visible = false;
    setLamp();
  });
}

export const DECON_SPRAY_PIECES: PieceDef[] = [
  {
    id: 'decon_spray_bar',
    family: 'prop',
    footprint: [0, 0],
    generate(params, rng, m) {
      const pb = new PieceBuilder();
      deconSprayBar(params, rng, m, pb);
      return pb.build();
    },
  },
];
