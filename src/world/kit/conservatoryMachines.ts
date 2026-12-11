import * as THREE from 'three';
import { flashingState } from '../../render/flashing.ts';
import { BREAKER_CONDUIT, breakerCoverBoxes, canvasTex, DOME_BREAKER, DOME_CONSOLE, DOME_IRRIGATION_VALVE, DOME_O2_MANIFOLD, hash, makeLabelTexture, PAD_HEIGHT } from './conservatory.ts';
import { at, cylinderBetween, MergeBuilder, pipe, rounded } from './geom.ts';
import { lathe } from './shapes.ts';
import { PieceBuilder, type PieceDef, type Vec3 } from './types.ts';

/**
 * The Conservatory's machinery (openspec ep03-conservatory-overhaul task 3.5, ep03-conservatory-blackout D3, D7): the
 * climate console with its one button, the oxygen tank with its red lamp and sign, the tank's valve, the breaker behind
 * its blast shield with the conduit to the tank, the irrigation valve and the electrical box's overload handle.
 *
 * Each is its own piece, placed at the dome's origin, so an objective can glow the one machine it names. Their colliders
 * and pads belong to `conservatory_dome`. A machine sends what the player does with it as `conservatory:use`; the
 * encounter answers with `conservatory:step` (which machine works now), `conservatory:machine` (what one is doing) and
 * `conservatory:tank_blast`. Only the machine of the current step shows a lit screen or lamp, but for the tank, whose
 * warning lamp and sign are lit from the start.
 */

type Machine = { pos: Vec3; yaw: number };

/** Piece-space matrix for a part of a machine at `m` (local x right, local -z the machine's front). */
function onMachine(m: Machine, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  return at(m.pos[0], m.pos[1], m.pos[2], 0, m.yaw).multiply(at(x, y, z, rx, ry, rz));
}

/** A point of a machine in piece space. */
const machinePoint = (m: Machine, x: number, y: number, z: number): Vec3 => {
  const p = new THREE.Vector3(x, y, z).applyMatrix4(onMachine(m, 0, 0, 0));
  return [p.x, p.y, p.z];
};

/** Fog for an additive material (a spray, a jet): it fades to nothing with distance instead of toward the fog colour. */
const ADDITIVE_FOG_FRAGMENT = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb *= 1.0 - fogFactor;
#endif`;

interface MachineView {
  /** The step the stealth is in, or null outside it. */
  step: string | null;
  blasted: boolean;
  /** This machine has been used since the last reset (the two optional ones). */
  used: boolean;
}

/** Follow the encounter: the returned view holds what the machine shows, `refresh` redraws it after each change. */
function follow(b: PieceBuilder, refresh: (silent: boolean) => void): MachineView {
  const view: MachineView = { step: null, blasted: false, used: false };
  b.on('conservatory:step', (payload) => {
    const p = payload as { step?: string; silent?: boolean } | undefined;
    view.step = p?.step ?? null;
    refresh(p?.silent === true);
  });
  b.on('conservatory:state', (payload) => {
    const p = payload as { state?: string; silent?: boolean } | undefined;
    if (p?.state === 'stealth' || p?.state === 'tank_blast') return;
    view.step = null;
    refresh(p?.silent === true);
  });
  b.on('conservatory:tank_blast', (payload) => {
    view.blasted = true;
    refresh((payload as { instant?: boolean } | undefined)?.instant === true);
  });
  const clear = (): void => {
    view.step = null;
    view.blasted = false;
    view.used = false;
    refresh(true);
  };
  b.on('conservatory:machines_reset', clear);
  b.on('level:reset', clear);
  return view;
}

/** What the encounter says `machine` is doing. */
function onMachineAct(b: PieceBuilder, machine: string, fn: (act: string) => void): void {
  b.on('conservatory:machine', (payload) => {
    const p = payload as { machine?: string; act?: string } | undefined;
    if (p?.machine === machine && p.act !== undefined) fn(p.act);
  });
}

/** The tank's lit sign: white on red, read across the dark dome. */
function makeDangerSignTexture(): THREE.Texture {
  return canvasTex(512, 192, (ctx) => {
    ctx.fillStyle = '#7c0d06';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#ffd9cf';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 172);
    ctx.fillStyle = '#ffe9e2';
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px "Arial Narrow", Arial, sans-serif';
    ctx.fillText('HIGH PRESSURE', 256, 88);
    ctx.font = 'bold 48px "Arial Narrow", Arial, sans-serif';
    ctx.fillText('OXYGEN', 256, 152);
  }, [160, 24, 14]);
}

/** A blast mark's alpha: solid in the middle, ragged and fading to nothing at the rim. */
function makeScorchAlpha(): THREE.Texture {
  const tex = canvasTex(256, 256, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 256, 256);
    const blot = (x: number, y: number, r: number, a: number): void => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.62, `rgba(255,255,255,${a * 0.85})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    blot(128, 128, 112, 1);
    for (let i = 0; i < 26; i++) {
      const a = hash(i + 17) * Math.PI * 2;
      const d = 34 + hash(i + 117) * 44;
      blot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 14 + hash(i + 217) * 28, 0.45);
    }
  }, [255, 255, 255]);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** A jet's streaks: bright at the nozzle, breaking up and fading along its length. */
function makeSprayTexture(): THREE.Texture {
  return canvasTex(128, 256, (ctx) => {
    ctx.clearRect(0, 0, 128, 256);
    for (let i = 0; i < 90; i++) {
      const x = hash(i + 3) * 128;
      const y0 = hash(i + 41) * 60;
      const len = 70 + hash(i + 83) * 140;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + len);
      g.addColorStop(0, 'rgba(235,248,255,0)');
      g.addColorStop(0.15, `rgba(225,245,255,${0.2 + 0.3 * hash(i + 7)})`);
      g.addColorStop(1, 'rgba(210,235,245,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y0, 1 + hash(i + 19) * 5, len);
    }
  }, [190, 210, 220]);
}

/** An open cone of spray, apex at the origin, opening along +y; hidden until used. */
function makeJet(radius: number, length: number, name: string): { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial; map: THREE.Texture } {
  const map = makeSprayTexture();
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshBasicMaterial({ name, color: 0xcfe6ee, map, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  // Scene fog would brighten an additive spray with distance (ep03-conservatory-overhaul playtest bug 4).
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', ADDITIVE_FOG_FRAGMENT);
  };
  const cone = new THREE.ConeGeometry(radius, length, 20, 5, true).rotateX(Math.PI).translate(0, length / 2, 0);
  // It thins to nothing toward its open end, which would otherwise show as a hard ring (additive: darker is fainter).
  const y = cone.attributes['position'] as THREE.BufferAttribute;
  cone.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: y.count * 3 }, (_, i) => Math.max(0, 1 - y.getY(Math.floor(i / 3)) / length) ** 1.3), 3));
  const mesh = new THREE.Mesh(cone, material);
  mesh.name = name;
  mesh.visible = false;
  mesh.userData['noShadow'] = true;
  return { mesh, material, map };
}

const safetyRed = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ name: 'cons_safety_red', color: 0xb8342a, roughness: 0.5, metalness: 0.3 });

const paints = (): { paint: THREE.MeshStandardMaterial; rib: THREE.MeshStandardMaterial; dark: THREE.MeshStandardMaterial; yellow: THREE.MeshStandardMaterial; black: THREE.MeshStandardMaterial } => ({
  paint: new THREE.MeshStandardMaterial({ name: 'cons_paint_steel', color: 0xc9cfc4, roughness: 0.5, metalness: 0.55 }),
  rib: new THREE.MeshStandardMaterial({ name: 'cons_rib_steel', color: 0x2c3438, roughness: 0.45, metalness: 0.7 }),
  dark: new THREE.MeshStandardMaterial({ name: 'cons_dark_steel', color: 0x1d2326, roughness: 0.6, metalness: 0.6 }),
  yellow: new THREE.MeshStandardMaterial({ name: 'cons_safety', color: 0xd8b02a, roughness: 0.55, metalness: 0.2 }),
  black: new THREE.MeshStandardMaterial({ name: 'cons_console_black', color: 0x0b0d0e, roughness: 0.35, metalness: 0.2 }),
});

const lampMaterial = (name: string, color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ name, color: 0x0c0c0c, emissive: color, emissiveIntensity: 0, roughness: 0.3 });

// ------------------------------------------------------------------ the climate console

type ConsoleScreen = 'standby' | 'ready' | 'dead' | 'restored';

function makeConsoleScreenTexture(ready: boolean): THREE.Texture {
  return canvasTex(512, 256, (ctx) => {
    const ink = ready ? '#ffd27a' : '#9fe0c2';
    ctx.fillStyle = ready ? '#1d1405' : '#071b16';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 244);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('CONSERVATORY', 256, 50);
    ctx.font = 'bold 52px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('GROW LIGHTS', 256, 124);
    ctx.font = 'bold 34px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(ready ? 'PRESS TO SHUT DOWN' : 'ON · AUTOMATIC', 256, 192);
  });
}

/**
 * The climate console: a sloped operator desk on a kicked plinth with side cheeks, a hooded screen and one big button
 * that shuts the grow lights down (ep03-conservatory-blackout D3).
 */
const consolePiece: PieceDef = {
  id: 'conservatory_console',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const m = DOME_CONSOLE;
    const mb = new MergeBuilder();
    const { paint, dark, yellow, black } = paints();
    const panel = new THREE.MeshStandardMaterial({ name: 'cons_console_panel', color: 0x3c4a4c, roughness: 0.5, metalness: 0.5 });
    const plate = new THREE.MeshStandardMaterial({ map: makeLabelTexture('GROW LIGHTS', 'CONSERVATORY DECK 9', '#c9cfc4', '#1d2326'), roughness: 0.5 });
    // Plinth with kick recess, body, sloped desk and cheeks.
    mb.add(rounded(1.9, 0.12, 0.9, 0.03), dark, onMachine(m, 0, 0.06, 0.05));
    mb.add(rounded(1.8, 0.86, 0.72, 0.04), paint, onMachine(m, 0, 0.55, 0.1));
    mb.add(rounded(1.84, 0.08, 0.86, 0.03), dark, onMachine(m, 0, 0.98, -0.02, -0.38));
    for (const x of [-0.96, 0.96]) mb.add(rounded(0.08, 1.3, 0.9, 0.03), dark, onMachine(m, x, 0.68, 0.02));
    // Upstand with the hooded screen.
    mb.add(rounded(1.84, 0.62, 0.18, 0.03), panel, onMachine(m, 0, 1.46, 0.36));
    mb.add(rounded(1.3, 0.08, 0.32, 0.02), dark, onMachine(m, 0, 1.8, 0.24));
    mb.add(new THREE.PlaneGeometry(1.24, 0.6), black, onMachine(m, 0, 1.47, 0.265, 0, Math.PI));
    mb.add(new THREE.PlaneGeometry(0.9, 0.24), plate, onMachine(m, 0, 0.72, -0.265, 0, Math.PI));
    // The button's hazard plate and collar in the middle of the desk, and a dead toggle row beside it.
    mb.add(new THREE.BoxGeometry(0.42, 0.02, 0.3), yellow, onMachine(m, 0, 1.035, -0.1, -0.38));
    mb.add(new THREE.CylinderGeometry(0.115, 0.125, 0.05, 24), black, onMachine(m, 0, 1.06, -0.1, -0.38));
    for (let i = 0; i < 8; i++) mb.add(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6), paint, onMachine(m, -0.78 + i * 0.06, 1.04, -0.1, -0.38));
    // Conduit into the soil and pipes behind.
    mb.add(pipe([new THREE.Vector3(0.7, 0.4, 0.46), new THREE.Vector3(0.7, 0.1, 0.7), new THREE.Vector3(0.7, -0.2, 1.1)], 0.07, 1, 8), dark, onMachine(m, 0, 0, 0));
    for (const x of [-0.5, -0.3]) mb.add(pipe([new THREE.Vector3(x, 1.4, 0.46), new THREE.Vector3(x, 1.4, 0.7), new THREE.Vector3(x, 0.4, 0.9), new THREE.Vector3(x, -0.2, 1.1)], 0.045, 1, 8), paint, onMachine(m, 0, 0, 0));
    b.dynamic(mb.build('conservatory_console'));

    const readyTex = makeConsoleScreenTexture(true);
    const standbyTex = makeConsoleScreenTexture(false);
    const screenMat = new THREE.MeshBasicMaterial({ name: 'cons_console_screen', map: standbyTex });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.56), screenMat);
    screen.applyMatrix4(onMachine(m, 0, 1.47, 0.26, 0, Math.PI));
    screen.name = 'conservatory_console_screen';
    b.dynamic(screen);
    // The button: amber while it works, dark and pressed home once used.
    const buttonMat = lampMaterial('cons_console_button', 0xffa63a);
    buttonMat.color.set(0x8a5a1c);
    const slope = new THREE.Group();
    slope.applyMatrix4(onMachine(m, 0, 1.085, -0.11, -0.38));
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.06, 24), buttonMat);
    button.name = 'conservatory_console_button';
    slope.add(button);
    b.dynamic(slope);

    const refresh = (): void => {
      const state: ConsoleScreen = view.blasted ? 'restored' : view.step === 'lights' ? 'ready' : view.step === null ? 'standby' : 'dead';
      screenMat.map = state === 'ready' ? readyTex : standbyTex;
      screenMat.color.setScalar(state === 'ready' ? 1.6 : state === 'dead' ? 0.012 : 0.3);
      buttonMat.emissiveIntensity = state === 'ready' ? 2.4 : 0;
      button.position.y = state === 'dead' || state === 'restored' ? -0.028 : 0;
    };
    const view = follow(b, refresh);
    refresh();
    const c = m.pos;
    b.interact({
      id: 'conservatory_console',
      prompt: 'Shut down the grow lights',
      box: { min: [c[0] - 1.1, c[1] + 0.5, c[2] - 1.0], max: [c[0] + 0.4, c[1] + 1.9, c[2] + 1.0] },
      enabled: () => view.step === 'lights',
      use: (emit) => emit('conservatory:use', { machine: 'console' }),
    });
    return b.build();
  },
};

// ------------------------------------------------------------------ the oxygen tank

/**
 * The O2 / heater manifold: three upright cylinders in a strapped rack, domed caps and valve heads, a header pipe with
 * gauges, a vent stack, and over it a red lamp and a lit HIGH PRESSURE sign, the only red lights in the dark dome. They
 * burn until the blast, which leaves its scorch on the pad and the soil.
 */
const tankPiece: PieceDef = {
  id: 'conservatory_o2_tank',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const m = DOME_O2_MANIFOLD;
    const mb = new MergeBuilder();
    const { paint, rib, dark } = paints();
    const tankPaint = new THREE.MeshStandardMaterial({ name: 'cons_o2_paint', color: 0x2f6e4a, roughness: 0.42, metalness: 0.35 });
    const brass = new THREE.MeshStandardMaterial({ name: 'cons_brass', color: 0xb08a3e, roughness: 0.35, metalness: 0.85 });
    const gaugeFace = new THREE.MeshStandardMaterial({ name: 'cons_gauge_face', color: 0xf0ece0, roughness: 0.4, metalness: 0 });
    const warn = new THREE.MeshStandardMaterial({ map: makeLabelTexture('O2 · HIGH PRESSURE', 'NO NAKED FLAME', '#d8b02a', '#1a1a1a'), roughness: 0.6 });
    // Plinth and rack.
    mb.add(rounded(2.4, 0.18, 1.2, 0.04), dark, onMachine(m, 0, 0.09, 0));
    for (const x of [-1.05, 1.05]) mb.add(rounded(0.1, 2.3, 0.1, 0.02), rib, onMachine(m, x, 1.24, 0.42));
    mb.add(rounded(2.3, 0.1, 0.1, 0.02), rib, onMachine(m, 0, 2.38, 0.42));
    const cylProfile: Array<[number, number]> = [[0, 0], [0.3, 0], [0.32, 0.06], [0.32, 1.6], [0.28, 1.78], [0.16, 1.9], [0.08, 1.94], [0, 1.95]];
    for (const x of [-0.7, 0, 0.7]) {
      mb.add(lathe(cylProfile, 24), tankPaint, onMachine(m, x, 0.18, 0));
      mb.add(cylinderBetween(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.22, 0), 0.06, 10), brass, onMachine(m, x, 2.13, 0));
      mb.add(new THREE.TorusGeometry(0.12, 0.018, 6, 16), brass, onMachine(m, x, 2.3, 0, Math.PI / 2));
      for (const y of [0.6, 1.4]) mb.add(new THREE.TorusGeometry(0.335, 0.02, 4, 32), dark, onMachine(m, x, 0.18 + y, 0, Math.PI / 2));
    }
    // Header pipe across the valve heads, then down and away into the floor toward the bulkhead line.
    mb.add(pipe([new THREE.Vector3(-0.9, 2.42, 0), new THREE.Vector3(0.9, 2.42, 0), new THREE.Vector3(1.15, 2.3, 0), new THREE.Vector3(1.2, 1.2, 0), new THREE.Vector3(1.25, 0.1, -0.2)], 0.06, 1, 10), paint, onMachine(m, 0, 0, 0));
    for (const x of [-0.7, 0, 0.7]) mb.add(cylinderBetween(new THREE.Vector3(x, 2.15, 0), new THREE.Vector3(x, 2.42, 0), 0.035, 8), brass, onMachine(m, 0, 0, 0));
    for (const [x, y] of [[-0.35, 2.05], [0.35, 2.05]] as const) {
      mb.add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20), brass, onMachine(m, x, y, -0.34, Math.PI / 2));
      mb.add(new THREE.CircleGeometry(0.095, 20), gaugeFace, onMachine(m, x, y, -0.375, 0, Math.PI));
    }
    mb.add(new THREE.PlaneGeometry(1.0, 0.38), warn, onMachine(m, -0.2, 0.9, -0.38, 0, Math.PI));
    // Vent stack, and the mast with the lamp and the sign box over the rack.
    mb.add(cylinderBetween(new THREE.Vector3(-1.15, 0.2, 0.3), new THREE.Vector3(-1.15, 3.1, 0.3), 0.07, 10), paint, onMachine(m, 0, 0, 0));
    mb.add(new THREE.ConeGeometry(0.14, 0.18, 10), dark, onMachine(m, -1.15, 3.2, 0.3));
    for (const x of [-0.6, 0.6]) mb.add(rounded(0.07, 0.6, 0.07, 0.015), rib, onMachine(m, x, 2.68, 0.42));
    mb.add(rounded(1.5, 0.6, 0.36, 0.03), dark, onMachine(m, 0, 3.22, 0.36));
    mb.add(cylinderBetween(new THREE.Vector3(0, 3.5, 0.36), new THREE.Vector3(0, 3.62, 0.36), 0.09, 12), dark, onMachine(m, 0, 0, 0));
    b.dynamic(mb.build('conservatory_o2_tank'));

    // The sign's lit faces, front and back. The front leans round toward the breaker so it reads from there too.
    const signMat = new THREE.MeshBasicMaterial({ name: 'cons_o2_sign', map: makeDangerSignTexture() });
    const signs = new THREE.Group();
    signs.name = 'conservatory_o2_sign';
    for (const matrix of [onMachine(m, 0, 3.22, 0.175, 0, Math.PI), onMachine(m, 0, 3.22, 0.545)]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.525), signMat);
      plane.applyMatrix4(matrix);
      signs.add(plane);
    }
    b.dynamic(signs);
    const lampMat = lampMaterial('cons_o2_lamp', 0xff2a14);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), lampMat);
    lamp.applyMatrix4(onMachine(m, 0, 3.7, 0.36));
    lamp.name = 'conservatory_o2_lamp';
    b.dynamic(lamp);

    // The scorch: a disc on the pad in front of it and a wider one on the soil round the pad.
    const burnt = new THREE.MeshStandardMaterial({ alphaMap: makeScorchAlpha(), color: 0x100d0b, roughness: 0.96, metalness: 0.05, transparent: true, opacity: 0.85, depthWrite: false });
    const scorch = new THREE.Group();
    const padDisc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), burnt);
    padDisc.applyMatrix4(onMachine(m, 0, 0.012, -1.0, -Math.PI / 2));
    const soilDisc = new THREE.Mesh(new THREE.CircleGeometry(5.6, 40), burnt);
    soilDisc.applyMatrix4(onMachine(m, 0, 0.02 - PAD_HEIGHT, -0.8, -Math.PI / 2));
    scorch.add(padDisc, soilDisc);
    scorch.visible = false;
    scorch.name = 'conservatory_o2_scorch';
    b.dynamic(scorch);

    const view = follow(b, (silent) => {
      const wasScorched = scorch.visible;
      scorch.visible = view.blasted;
      signMat.color.setScalar(view.blasted ? 0.02 : 1.5);
      if (view.blasted && !wasScorched && !silent) {
        const p = machinePoint(m, 0, 1.4, -0.6);
        b.sparkAt(p, true);
        b.soundAt('concourseMetalTear', p, { gain: 1.0, maxDist: 40 });
      }
    });
    signMat.color.setScalar(1.5);
    b.tick((t) => {
      // A slow breath, well under any flashing limit; steady with reduced flashing.
      lampMat.emissiveIntensity = view.blasted ? 0 : flashingState.reduced ? 4 : 4 + 1.6 * Math.sin(t * 2.6);
    });
    return b.build();
  },
};

/** The tank's purge valve: its handwheel, a pilot lamp lit while it works, and the jet of oxygen once it is open. */
const tankValvePiece: PieceDef = {
  id: 'conservatory_o2_valve',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const m = DOME_O2_MANIFOLD;
    const { dark } = paints();
    const red = safetyRed();
    const WHEEL: Vec3 = [0.95, 1.3, -0.5];
    const mb = new MergeBuilder();
    mb.add(cylinderBetween(new THREE.Vector3(0.95, 1.3, -0.05), new THREE.Vector3(...WHEEL), 0.045, 10), dark, onMachine(m, 0, 0, 0));
    mb.add(rounded(0.2, 0.26, 0.22, 0.04), dark, onMachine(m, 0.95, 1.3, -0.2));
    b.dynamic(mb.build('conservatory_o2_valve_body'));
    const spin = new THREE.Group();
    spin.name = 'conservatory_o2_wheel';
    spin.applyMatrix4(onMachine(m, ...WHEEL));
    const wheel = new MergeBuilder();
    wheel.add(new THREE.TorusGeometry(0.25, 0.028, 8, 32), red, at(0, 0, 0));
    for (let s = 0; s < 3; s++) wheel.add(new THREE.BoxGeometry(0.5, 0.032, 0.026), red, at(0, 0, 0, 0, 0, (s * Math.PI) / 3));
    wheel.add(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 14), dark, at(0, 0, 0, Math.PI / 2));
    const turn = wheel.build('conservatory_o2_wheel_mesh');
    spin.add(turn);
    b.dynamic(spin);
    const pilotMat = lampMaterial('cons_o2_pilot', 0xffb43c);
    const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), pilotMat);
    pilot.applyMatrix4(onMachine(m, 0.95, 1.68, -0.28));
    b.dynamic(pilot);
    // The purge port under the wheel blows forward over the pad, at the Stalker's face.
    const jet = makeJet(0.75, 3.4, 'conservatory_o2_jet');
    jet.mesh.applyMatrix4(onMachine(m, 0.95, 1.12, -0.3, -Math.PI / 2 - 0.1, 0.12));
    b.dynamic(jet.mesh);

    let openFor = -1;
    const view = follow(b, () => {
      pilotMat.emissiveIntensity = view.step === 'tank' ? 3.2 : 0;
      if (view.step !== 'breaker' || view.blasted) {
        openFor = -1;
        jet.mesh.visible = false;
        jet.material.opacity = 0;
        turn.rotation.z = 0;
      } else if (openFor < 0) openFor = 0;
    });
    b.tick((t, dt) => {
      if (openFor < 0) return;
      openFor += dt;
      // Three half turns, and the jet builds with the hiss over 3 s.
      turn.rotation.z = -Math.min(1, openFor / 0.9) * Math.PI * 3;
      const k = Math.min(1, openFor / 3);
      jet.mesh.visible = true;
      jet.material.opacity = 0.5 * k * (flashingState.reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 31));
      jet.map.offset.y = (-t * 3.1) % 1;
      jet.mesh.scale.setScalar(0.55 + 0.45 * k);
    });
    const p = machinePoint(m, ...WHEEL);
    b.interact({
      id: 'conservatory_o2_valve',
      prompt: 'Open the tank valve',
      box: { min: [p[0] - 0.5, p[1] - 0.6, p[2] - 0.9], max: [p[0] + 0.6, p[1] + 0.6, p[2] + 0.5] },
      enabled: () => view.step === 'tank',
      use: (emit) => emit('conservatory:use', { machine: 'tank' }),
    });
    return b.build();
  },
};

// ------------------------------------------------------------------ the breaker

/** How long the arc takes from the breaker to the tank (s): the blast follows it (D8). */
export const ARC_SECONDS = 0.8;

/**
 * The breaker (D3): a knife switch on a pedestal behind a waist-high blast shield, and the heater's conduit across the
 * soil to the tank. Thrown too early it trips and springs back; thrown with the Stalker at the tank it stays home and
 * an arc runs down the conduit.
 */
const breakerPiece: PieceDef = {
  id: 'conservatory_breaker',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const m = DOME_BREAKER;
    const mb = new MergeBuilder();
    const { paint, rib, dark, yellow, black } = paints();
    const red = safetyRed();
    const copper = new THREE.MeshStandardMaterial({ name: 'cons_copper', color: 0xb4683a, roughness: 0.4, metalness: 0.9 });
    const plate = new THREE.MeshStandardMaterial({ map: makeLabelTexture('HEATER · 600 V', 'MAIN BREAKER', '#d8b02a', '#1a1a1a'), roughness: 0.6 });
    // Pedestal, its sloped head and the switch board with two copper jaws.
    mb.add(rounded(0.62, 0.1, 0.46, 0.02), dark, onMachine(m, 0, 0.05, 0));
    mb.add(rounded(0.5, 0.82, 0.34, 0.03), paint, onMachine(m, 0, 0.5, 0.02));
    mb.add(rounded(0.62, 0.06, 0.46, 0.02), dark, onMachine(m, 0, 0.94, 0, -0.5));
    mb.add(new THREE.PlaneGeometry(0.42, 0.16), plate, onMachine(m, 0, 0.62, -0.155, 0, Math.PI));
    for (const x of [-0.13, 0.13]) {
      mb.add(rounded(0.05, 0.07, 0.05, 0.01), copper, onMachine(m, x, 1.06, 0.09, -0.5));
      mb.add(rounded(0.05, 0.05, 0.05, 0.01), copper, onMachine(m, x, 0.95, -0.12, -0.5));
    }
    // The blast shield: painted plate in a steel frame, with a hazard band along its top.
    for (const c of breakerCoverBoxes()) {
      const w = c.max[0] - c.min[0];
      const h = c.max[1] - c.min[1];
      const d = c.max[2] - c.min[2];
      const cx = (c.min[0] + c.max[0]) / 2;
      const cy = (c.min[1] + c.max[1]) / 2;
      const cz = (c.min[2] + c.max[2]) / 2;
      const alongX = w > d;
      mb.add(rounded(w - 0.05, h - 0.08, d - 0.05, 0.015), paint, at(cx, cy - 0.02, cz));
      mb.add(rounded(w, 0.07, d, 0.015), yellow, at(cx, c.max[1] - 0.035, cz));
      mb.add(rounded(w, 0.1, d, 0.015), dark, at(cx, c.min[1] + 0.05, cz));
      const n = Math.max(2, Math.round((alongX ? w : d) / 0.85));
      for (let i = 0; i <= n; i++) {
        const u = i / n - 0.5;
        mb.add(rounded(alongX ? 0.07 : d * 0.98, h - 0.02, alongX ? d * 0.98 : 0.07, 0.012), rib, at(cx + (alongX ? u * (w - 0.07) : 0), cy - 0.01, cz + (alongX ? 0 : u * (d - 0.07))));
      }
    }
    // The conduit to the tank, on saddles; it dips under a plate where it crosses the path.
    const run = BREAKER_CONDUIT.map((p) => new THREE.Vector3(...p));
    for (let i = 1; i < run.length; i++) {
      const a = run[i - 1]!;
      const z = run[i]!;
      mb.add(cylinderBetween(a, z, 0.05, 10), copper);
      mb.add(new THREE.SphereGeometry(0.056, 10, 8), dark, at(z.x, z.y, z.z));
      if (Math.abs(z.y - a.y) > 0.02) continue;
      const len = z.distanceTo(a);
      for (let s = 0.5; s < len; s += 1.1) {
        const q = a.clone().lerp(z, s / len);
        mb.add(rounded(0.18, 0.12, 0.18, 0.02), dark, at(q.x, q.y - 0.06, q.z));
      }
    }
    b.dynamic(mb.build('conservatory_breaker'));

    // The lever: stands up (open) at rest, thrown down onto the operator's side.
    const lever = new THREE.Group();
    lever.applyMatrix4(onMachine(m, 0, 1.03, 0.07));
    const arm = new MergeBuilder();
    for (const x of [-0.13, 0.13]) arm.add(rounded(0.03, 0.3, 0.02, 0.006), copper, at(x, 0.15, 0));
    arm.add(rounded(0.32, 0.04, 0.04, 0.01), black, at(0, 0.3, 0));
    arm.add(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), red, at(0, 0.4, 0));
    const armMesh = arm.build('conservatory_breaker_lever_arm');
    lever.add(armMesh);
    lever.name = 'conservatory_breaker_lever';
    b.dynamic(lever);
    const lampMat = lampMaterial('cons_breaker_lamp', 0xffb43c);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), lampMat);
    lamp.applyMatrix4(onMachine(m, 0.24, 1.07, 0.04));
    b.dynamic(lamp);

    // The arc: a jagged tube for each stretch of the conduit, shown as the arc passes.
    const arcMat = new THREE.MeshBasicMaterial({ name: 'cons_breaker_arc', color: new THREE.Color(0.75, 0.9, 1).multiplyScalar(6) });
    const arcs: THREE.Object3D[] = [];
    const centres: Vec3[] = [];
    let total = 0;
    for (let i = 1; i < run.length; i++) total += run[i]!.distanceTo(run[i - 1]!);
    const along = (s: number): THREE.Vector3 => {
      let left = s;
      for (let i = 1; i < run.length; i++) {
        const len = run[i]!.distanceTo(run[i - 1]!);
        if (left <= len) return run[i - 1]!.clone().lerp(run[i]!, left / len);
        left -= len;
      }
      return run.at(-1)!.clone();
    };
    const STRETCHES = 14;
    const TAIL = 4.5;
    for (let k = 0; k < STRETCHES; k++) {
      const jag = new MergeBuilder();
      let prev = along((k / STRETCHES) * total).add(new THREE.Vector3(0, 0.06, 0));
      for (let j = 1; j <= 5; j++) {
        const h = k * 10 + j;
        const next = along(((k + j / 5) / STRETCHES) * total).add(new THREE.Vector3((hash(h) - 0.5) * 0.3, 0.05 + hash(h + 50) * 0.28, (hash(h + 90) - 0.5) * 0.3));
        jag.add(cylinderBetween(prev, next, 0.012, 4), arcMat);
        prev = next;
      }
      const piece = jag.build(`conservatory_breaker_arc_${k}`);
      piece.visible = false;
      piece.traverse((o) => void (o.userData['noShadow'] = true));
      arcs.push(piece);
      b.dynamic(piece);
      const c = along(((k + 0.5) / STRETCHES) * total);
      centres.push([c.x, c.y + 0.1, c.z]);
    }

    const UP = 0.35;
    const DOWN = -1.25;
    let target = UP;
    let angle = UP;
    let springIn = 0;
    let arcClock = -1;
    let arcShown = -1;
    const setAngle = (a: number): void => {
      angle = a;
      armMesh.rotation.x = a;
    };
    setAngle(UP);
    const stopArc = (): void => {
      arcClock = -1;
      arcShown = -1;
      for (const a of arcs) a.visible = false;
    };
    const view = follow(b, (silent) => {
      lampMat.emissiveIntensity = view.step === 'breaker' && !view.blasted ? 3.2 : 0;
      target = view.blasted ? DOWN : UP;
      springIn = 0;
      if (silent) {
        setAngle(target);
        stopArc();
      }
    });
    onMachineAct(b, 'breaker', (act) => {
      target = DOWN;
      const jaw = machinePoint(m, 0, 1.08, 0.05);
      if (act === 'tripped') {
        springIn = 0.45;
        b.sparkAt(jaw, false);
      } else {
        springIn = 0;
        arcClock = 0;
        lampMat.emissiveIntensity = 0;
        b.sparkAt(jaw, true);
      }
    });
    b.tick((t, dt) => {
      if (angle !== target) setAngle(target < angle ? Math.max(target, angle - dt * 14) : Math.min(target, angle + dt * 9));
      if (springIn > 0) {
        springIn -= dt;
        if (springIn <= 0) target = UP;
      }
      if (arcClock < 0) return;
      arcClock += dt;
      const front = (arcClock / ARC_SECONDS) * STRETCHES;
      arcs.forEach((a, i) => {
        a.visible = i < front && i > front - TAIL && (flashingState.reduced || Math.sin(t * 90 + i * 2.1) > -0.3);
      });
      const reached = Math.min(STRETCHES - 1, Math.floor(front));
      if (reached > arcShown) {
        arcShown = reached;
        if (reached % 2 === 0) b.sparkAt(centres[reached]!, false);
      }
      if (front > STRETCHES + TAIL) stopArc();
    });
    const p = m.pos;
    b.interact({
      id: 'conservatory_breaker',
      prompt: 'Throw the breaker',
      box: { min: [p[0] - 0.45, p[1] + 0.6, p[2] - 0.3], max: [p[0] + 0.45, p[1] + 1.6, p[2] + 0.5] },
      enabled: () => view.step === 'breaker' && !view.blasted && arcClock < 0 && springIn <= 0,
      use: (emit) => emit('conservatory:use', { machine: 'breaker' }),
    });
    return b.build();
  },
};

// ------------------------------------------------------------------ the optional machines (D7)

/** The irrigation valve: a riser out of the soil with flanges, a big handwheel, a gauge and a branch line that bursts. */
const irrigationPiece: PieceDef = {
  id: 'conservatory_irrigation',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const m = DOME_IRRIGATION_VALVE;
    const mb = new MergeBuilder();
    const { paint, dark, yellow } = paints();
    const blue = new THREE.MeshStandardMaterial({ name: 'cons_irrigation_blue', color: 0x2f5f8a, roughness: 0.45, metalness: 0.4 });
    mb.add(cylinderBetween(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 1.0, 0), 0.09, 14), blue, onMachine(m, 0, 0, 0));
    for (const y of [0.25, 0.75]) mb.add(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16), dark, onMachine(m, 0, y, 0));
    mb.add(rounded(0.3, 0.26, 0.3, 0.05), paint, onMachine(m, 0, 0.98, 0));
    mb.add(cylinderBetween(new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(0, 1.3, 0), 0.025, 8), dark, onMachine(m, 0, 0, 0));
    mb.add(new THREE.TorusGeometry(0.26, 0.022, 6, 28), yellow, onMachine(m, 0, 1.3, 0, Math.PI / 2));
    for (let s = 0; s < 3; s++) mb.add(new THREE.BoxGeometry(0.5, 0.02, 0.02), yellow, onMachine(m, 0, 1.3, 0, 0, (s * Math.PI) / 3));
    mb.add(pipe([new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0.5, 0.5, 0), new THREE.Vector3(0.9, 0.2, 0), new THREE.Vector3(1.4, -0.1, 0)], 0.06, 1, 8), blue, onMachine(m, 0, 0, 0));
    mb.add(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16), dark, onMachine(m, 0, 0.85, -0.16, Math.PI / 2));
    b.dynamic(mb.build('conservatory_irrigation'));
    // Two low fans of water across the bed: they wet the soil and stay under eye level, so the view stays clear (D7).
    const jets = [makeJet(0.5, 2.1, 'conservatory_water_a'), makeJet(0.34, 1.7, 'conservatory_water_b')];
    jets[0]!.mesh.applyMatrix4(onMachine(m, 0.5, 0.52, 0, 0.35, 0, -1.2));
    jets[1]!.mesh.applyMatrix4(onMachine(m, 0.05, 0.75, 0, -1.25, 0, -0.3));
    for (const j of jets) b.dynamic(j.mesh);
    const wetMat = new THREE.MeshStandardMaterial({ name: 'cons_wet_soil', color: 0x0c0a07, roughness: 0.12, metalness: 0, transparent: true, opacity: 0, depthWrite: false });
    const wet = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), wetMat);
    wet.applyMatrix4(onMachine(m, 1.1, 0.014 - PAD_HEIGHT, 0, -Math.PI / 2));
    wet.visible = false;
    b.dynamic(wet);

    let running = false;
    let flow = 0;
    const view = follow(b, (silent) => {
      if (view.blasted || silent) running = false;
      if (!silent) return;
      flow = 0;
      wetMat.opacity = 0;
      wet.visible = false;
      for (const j of jets) j.mesh.visible = false;
    });
    onMachineAct(b, 'irrigation_valve', (act) => {
      view.used = true;
      running = act === 'used';
    });
    b.tick((t, dt) => {
      if (!running && flow <= 0) return;
      flow = Math.max(0, Math.min(1, flow + (running ? dt * 2.5 : -dt * 0.7)));
      for (const j of jets) {
        j.mesh.visible = flow > 0;
        j.material.opacity = 0.42 * flow;
        j.map.offset.y = (-t * 2.2) % 1;
      }
      if (running) wetMat.opacity = Math.min(0.75, wetMat.opacity + dt * 0.12);
      wet.visible = wetMat.opacity > 0;
    });
    const p = m.pos;
    b.interact({
      id: 'conservatory_irrigation',
      prompt: 'Burst the irrigation valve',
      box: { min: [p[0] - 0.5, p[1] + 0.6, p[2] - 0.5], max: [p[0] + 0.5, p[1] + 1.6, p[2] + 0.5] },
      enabled: () => (view.step === 'tank' || view.step === 'breaker') && !view.used && !view.blasted,
      use: (emit) => emit('conservatory:use', { machine: 'irrigation_valve' }),
    });
    return b.build();
  },
};

/**
 * The overload handle on the electrical box (D7), placed at the box with its rotation: the box itself is an imported
 * prop. One pull arms it; it sparks until the Stalker has been shocked, then it is burnt out.
 */
const overloadPiece: PieceDef = {
  id: 'conservatory_overload',
  family: 'prop',
  footprint: [0, 0],
  generate() {
    const b = new PieceBuilder();
    const mb = new MergeBuilder();
    const { dark, yellow } = paints();
    mb.add(rounded(0.2, 0.28, 0.06, 0.012), dark, at(0, 1.25, -0.34));
    mb.add(rounded(0.23, 0.31, 0.03, 0.01), yellow, at(0, 1.25, -0.32));
    b.dynamic(mb.build('conservatory_overload'));
    const lever = new THREE.Group();
    lever.position.set(0, 1.25, -0.38);
    const grip = new THREE.Mesh(rounded(0.05, 0.22, 0.04, 0.01), safetyRed());
    grip.position.y = 0.1;
    lever.add(grip);
    b.dynamic(lever);
    let sparking = false;
    let nextSpark = 0;
    const set = (down: boolean): void => void (lever.rotation.z = down ? Math.PI * 0.82 : 0);
    const view = follow(b, (silent) => {
      if (silent || view.blasted) sparking = false;
      if (!view.used) set(false);
    });
    onMachineAct(b, 'electrical_box', (act) => {
      view.used = true;
      set(true);
      sparking = act === 'used';
      if (act === 'shock') for (let i = 0; i < 3; i++) b.sparkAt([(i - 1) * 0.25, 0.9 + i * 0.3, -0.5], true);
    });
    b.tick((t) => {
      if (!sparking || t < nextSpark) return;
      nextSpark = t + (flashingState.reduced ? 0.5 : 0.16 + 0.22 * hash(Math.floor(t * 10)));
      b.sparkAt([(hash(t) - 0.5) * 0.5, 0.8 + hash(t + 5) * 0.8, -0.42], false);
    });
    b.interact({
      id: 'conservatory_overload',
      prompt: 'Overload the electrical box',
      box: { min: [-0.5, 0.6, -0.9], max: [0.5, 1.8, 0.1] },
      enabled: () => (view.step === 'tank' || view.step === 'breaker') && !view.used && !view.blasted,
      use: (emit) => emit('conservatory:use', { machine: 'electrical_box' }),
    });
    return b.build();
  },
};

export const CONSERVATORY_MACHINES: readonly PieceDef[] = [consolePiece, tankPiece, tankValvePiece, breakerPiece, irrigationPiece, overloadPiece];
