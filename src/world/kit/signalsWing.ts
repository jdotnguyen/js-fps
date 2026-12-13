import * as THREE from 'three';
import { BREAKER_HOLD_S, CALL_LINES, type BreakerId, type CallLine } from '../setpieces/signalsWing/steps.ts';
import { canvasTex, hash } from './conservatory.ts';
import { at, cylinderBetween, MergeBuilder, pipe, rounded } from './geom.ts';
import { slab } from './shapes.ts';
import { signalsInteriors } from './signalsInteriors.ts';
import { PieceBuilder, type PieceDef, type PieceParams } from './types.ts';

/**
 * The Signals wing's own pieces (openspec ep03-left-outside D3, D7, D8, D11): the patch board with its seven held lines,
 * the bridge transfer, Hale's one-person lift door, the dead guard's pistol and the places Okafor can treat Mina or Elias.
 *
 * A piece sends what the player does with it as `signals:use { what, id }`; the set piece (`setpieces/signalsWing.ts`)
 * answers with `signals:board`, `signals:breaker`, `signals:breakers`, `signals:pistol` and `signals:step`. Wall pieces
 * have their back on z = 0 and face -Z, as the kit's other wall props do.
 */

declare module '../../core/events.ts' {
  interface EventMap {
    /** The player used one of the wing's pieces: a line (1..7), a breaker, the pistol, the lift, Mina or Elias. */
    'signals:use': { what: 'line' | 'breaker' | 'pistol' | 'lift' | 'mina' | 'elias'; id?: number | string };
    /** What the board shows: lines lit and waiting, lines patched, and the one speaking (null: none). */
    'signals:board': { lit: readonly number[]; patched: readonly number[]; playing: number | null };
    'signals:breaker': { id: string; thrown: boolean; instant?: boolean };
    /** The breakers can be thrown (or not); `open`, when given, names the ones that can be thrown now (the hall's first). */
    'signals:breakers': { armed: boolean; open?: readonly string[] };
    /** The pistol by the guard: shown, takeable, and where Okafor has put it down (null: by the guard). */
    'signals:pistol': { shown: boolean; offered: boolean; at?: { x: number; y: number; z: number } | null };
    /** Who can be used: Mina to treat, Elias to ask. */
    'signals:people': { mina: boolean; elias: boolean };
  }
}

const cache = new Map<string, THREE.MeshStandardMaterial>();
function paint(key: string, color: number, roughness = 0.55, metalness = 0.25): THREE.MeshStandardMaterial {
  let mat = cache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    mat.name = `signals-${key}`;
    mat.userData['flat'] = true;
    cache.set(key, mat);
  }
  return mat;
}

const lampMaterial = (name: string, color: number): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.35, metalness: 0.1, emissive: color, emissiveIntensity: 0 });
  m.name = name;
  return m;
};

const face = (name: string, map: THREE.Texture, glow = 0): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0.1, ...(glow > 0 ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) });
  m.name = name;
  return m;
};

/** A flat label on a wall piece's front (facing -Z). */
function label(b: PieceBuilder, w: number, h: number, x: number, y: number, z: number, mat: THREE.Material): void {
  b.add(new THREE.PlaneGeometry(w, h), mat, at(x, y, z, 0, Math.PI, 0));
}

/** Who each held line came from, and when (D3). They match `ep03_hale_override_log`. */
export const LINE_LABELS: Readonly<Record<CallLine, readonly [from: string, time: string]>> = {
  1: ['STATION OPS', '09:21'],
  2: ['HYDROPONICS', '09:24'],
  3: ['DIVE BAY', '09:27'],
  4: ['MEDBAY', '09:29'],
  5: ['GALLEY', '09:33'],
  6: ['TRANSIT', '09:38'],
  7: ['FRONT OFFICE', '09:43'],
};

const BOARD_W = 3.7;
const COL = 0.5;
/** Local x of a line's column. Seen from the front, line 01 is on the left: that is the piece's +X side. */
const colX = (line: number): number => (4 - line) * COL;
const SOCKET_Y = 1.62;

function patchBoard(): ReturnType<PieceBuilder['build']> {
  const b = new PieceBuilder();
  const body = paint('board-body', 0x34494a, 0.43, 0.35);
  const trim = paint('board-trim', 0x23292a, 0.5, 0.5);
  const brass = paint('brass', 0xca9159, 0.33, 0.63);
  const wood = paint('board-shelf', 0x795239, 0.39, 0.05);
  const rubber = paint('board-rubber', 0x17191a, 0.85, 0.05);

  b.add(rounded(BOARD_W, 1.5, 0.22, 0.03), body, at(0, 1.55, -0.11));
  b.add(rounded(BOARD_W + 0.08, 0.1, 0.28, 0.02), trim, at(0, 2.33, -0.12));
  b.add(rounded(BOARD_W, 0.06, 0.56, 0.02), wood, at(0, 0.82, -0.28));
  b.add(rounded(BOARD_W - 0.1, 0.78, 0.4, 0.02), body, at(0, 0.39, -0.2));
  for (const s of [-1, 1]) b.add(rounded(0.06, 0.82, 0.56, 0.015), trim, at(s * (BOARD_W / 2 - 0.02), 0.41, -0.28));
  b.solid(-BOARD_W / 2, 0, -0.56, BOARD_W / 2, 0.86, 0, 'metal');
  b.solid(-BOARD_W / 2, 0.86, -0.24, BOARD_W / 2, 2.4, 0, 'metal');

  // The hood and trunking stand above the paper tabs. Shielded conduits run out to
  // the banks of receivers on either side of the frame.
  const porcelain = paint('board-ceramic', 0xb9ad93, 0.56, 0.1);
  const orange = paint('board-orange', 0xdf6429, 0.52, 0.05);
  for (const s of [-1, 1]) {
    b.add(slab(0.056, 1.48, 0.065), brass, at(s * 1.81, 1.57, -0.226));
    b.add(rounded(0.42, 0.24, 0.17, 0.016), body, at(s * 1.57, 2.5, -0.109));
    for (let n = 0; n < 8; n++) b.add(slab(0.025, 0.137, 0.013), rubber, at(s * (1.424 + n * 0.042), 2.5, -0.201));
    for (let n = 0; n < 5; n++) {
      const y = 2.85 + n * 0.093;
      b.add(pipe([new THREE.Vector3(s * (1.35 - n * 0.088), 2.56, -0.08),
        new THREE.Vector3(s * (1.35 - n * 0.088), y - 0.16, -0.15),
        new THREE.Vector3(s * 1.67, y, -0.185), new THREE.Vector3(s * 3.06, y - 0.07, -0.2),
        new THREE.Vector3(s * (3.77 + n * 0.085), y - 0.05, -0.18),
        new THREE.Vector3(s * (3.91 + n * 0.085), 2.7, -0.1)], 0.029, 1, 7), n === 1 ? orange : n === 4 ? brass : rubber);
    }
    for (const x of [1.95, 2.98, 3.6]) b.add(slab(0.064, 0.55, 0.063), body, at(s * x, 2.976, -0.24));
  }
  b.add(slab(3.61, 0.016, 0.042), brass, at(0, 0.82, -0.561));
  b.add(slab(3.64, 0.06, 0.33), trim, at(0, 2.313, -0.285));
  b.add(slab(3.53, 0.013, 0.032), brass, at(0, 2.29, -0.452));
  const downlight = lampMaterial('signals-board-cones', 0xffb562);
  const bulbs = new MergeBuilder();
  for (const x of [-1.5, -0.5, 0.5, 1.5]) {
    b.add(new THREE.CylinderGeometry(0.065, 0.124, 0.079, 16), trim, at(x, 2.344, -0.439));
    b.add(new THREE.CylinderGeometry(0.123, 0.123, 0.013, 16), brass, at(x, 2.304, -0.439));
    bulbs.add(new THREE.CylinderGeometry(0.112, 0.104, 0.017, 16), downlight, at(x, 2.292, -0.439));
  }
  b.dynamic(bulbs.build('signals-board-shades'));

  // The strip over the sockets: the queue's name, and each line's number, origin and time.
  const strip = canvasTex(1792, 224, (ctx) => {
    ctx.fillStyle = '#1a2524';
    ctx.fillRect(0, 0, 1792, 224);
    for (const l of CALL_LINES) {
      const x = (l - 1) * 256;
      ctx.fillStyle = '#b59668';
      ctx.fillRect(x + 6, 7, 244, 209);
      ctx.fillStyle = l === 7 ? '#efc38f' : '#e2d8b9';
      ctx.fillRect(x + 12, 14, 232, 195);
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = `rgba(70,58,34,${0.03 + hash(i) * 0.05})`;
      ctx.fillRect(hash(i + 300) * 1792, hash(i + 700) * 224, 4 + hash(i + 41) * 60, 1 + hash(i + 9) * 3);
    }
    ctx.textAlign = 'center';
    for (const l of CALL_LINES) {
      const cx = (l - 0.5) * 256;
      ctx.strokeStyle = '#675941';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - 122, 8, 244, 208);
      ctx.fillStyle = '#262a26';
      ctx.font = 'bold 74px "Arial Narrow", Arial, sans-serif';
      ctx.fillText(String(l).padStart(2, '0'), cx, 78);
      ctx.font = 'bold 34px "Arial Narrow", Arial, sans-serif';
      ctx.fillText(LINE_LABELS[l][0], cx, 132, 228);
      ctx.font = '40px ui-monospace, Consolas, monospace';
      ctx.fillText(LINE_LABELS[l][1], cx, 190);
    }
  }, [217, 210, 189]);
  const stripMat = face('signals-board-strip', strip, 0.28);
  b.dynamic(b.add(new THREE.PlaneGeometry(COL * 7, 0.4375), stripMat, at(0, 2.02, -0.237, 0, Math.PI)));
  const head = canvasTex(1024, 72, (ctx) => {
    ctx.fillStyle = '#191d1e';
    ctx.fillRect(0, 0, 1024, 72);
    ctx.fillStyle = '#d8c48a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 42px "Arial Narrow", Arial, sans-serif';
    ctx.fillText('SIGNALS EXCHANGE  ·  CALLS HELD FOR SURFACE RELEASE', 512, 51, 980);
  }, [25, 29, 30]);
  const headerMat = face('signals-board-head', head, 0.45);
  b.dynamic(b.add(new THREE.PlaneGeometry(2.56, 0.18), headerMat, at(0, 2.5, -0.16, 0, Math.PI)));
  b.add(rounded(2.64, 0.24, 0.12, 0.02), trim, at(0, 2.5, -0.095));

  // The speaker the calls come from, on the wall side of line 07.
  b.add(rounded(0.18, 0.5, 0.03, 0.012), trim, at(-1.75, 1.3, -0.23));
  for (let k = 0; k < 9; k++) b.add(rounded(0.13, 0.012, 0.012, 0.003), brass, at(-1.75, 1.11 + k * 0.047, -0.248));

  const lit = new Set<number>();
  const patched = new Set<number>();
  let playing: number | null = null;
  const lamps = new Map<CallLine, { ring: THREE.MeshStandardMaterial; lamp: THREE.MeshStandardMaterial }>();
  const cords = new Map<CallLine, { home: THREE.Object3D; in: THREE.Object3D }>();
  const charcoal = paint('board-charcoal', 0x252e31, 0.49, 0.1);
  let dark = false;

  for (const line of CALL_LINES) {
    const x = colX(line);
    b.add(rounded(0.459, 0.87, 0.032, 0.01, 1), trim, at(x, 1.348, -0.233));
    b.add(slab(0.426, 0.836, 0.012), body, at(x, 1.348, -0.251));
    b.add(rounded(0.432, 0.586, 0.026, 0.011, 1), trim, at(x, 0.414, -0.409));
    for (let n = 0; n < 6; n++) b.add(slab(0.287, 0.014, 0.015), rubber, at(x, 0.243 + 0.035 * n, -0.427));
    for (const s of [-1, 1]) {
      for (const y of [0.976, 1.726]) b.add(new THREE.CylinderGeometry(0.013, 0.013, 0.014, 6), brass, at(x + s * 0.179, y, -0.26, Math.PI / 2));
      b.add(slab(0.021, 0.046, 0.081), brass, at(x + s * 0.055, 0.59, -0.444));
    }
    b.add(slab(0.13, 0.021, 0.022), brass, at(x, 0.594, -0.484));
    const mount = (dx: number, y: number, r: number, z: number, mat: THREE.Material) =>
      b.add(new THREE.CylinderGeometry(r, r, 0.034, 16), mat, at(x + dx, y, z, Math.PI / 2));
    mount(0, SOCKET_Y, 0.108, -0.269, rubber);
    mount(0, SOCKET_Y, 0.096, -0.279, brass);
    mount(0, SOCKET_Y, 0.052, -0.286, rubber);
    mount(0, SOCKET_Y, 0.041, -0.294, brass);
    mount(0, SOCKET_Y, 0.028, -0.297, rubber);
    const ring = lampMaterial(`signals-line-ring-${line}`, 0xff932e);
    const halo = b.dynamic(new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.013, 8, 30), ring));
    halo.position.set(x, SOCKET_Y, -0.302);
    mount(0, 1.455, 0.046, -0.269, brass);
    mount(0, 1.455, 0.039, -0.277, rubber);
    const lamp = lampMaterial(`signals-line-lamp-${line}`, 0x66eb91);
    lamps.set(line, { ring, lamp });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 7), lamp);
    bulb.position.set(x, 1.455, -0.288);
    b.dynamic(bulb);
    // Aux jacks, gain wheel and a ceramic toggle, below the call jack. Only the large ring is active.
    for (const dx of [-0.144, -0.048, 0.048, 0.144]) {
      for (const y of [1.36, 1.292, 1.11]) {
        mount(dx, y, 0.026, -0.265, brass);
        mount(dx, y, 0.017, -0.271, rubber);
      }
    }
    mount(0.092, 1.203, 0.069, -0.268, porcelain);
    mount(0.092, 1.203, 0.056, -0.302, rubber);
    b.add(slab(0.009, 0.034, 0.008), porcelain, at(x + 0.085, 1.224, -0.322, 0, 0, 0.27));
    mount(-0.095, 1.203, 0.04, -0.271, brass);
    b.add(new THREE.CylinderGeometry(0.016, 0.01, 0.089, 8), porcelain, at(x - 0.095, 1.222, -0.313, -1.1));
    mount(0, 1.014, 0.052, -0.27, brass);
    mount(0, 1.014, 0.035, -0.279, rubber);
    const color = line % 2 ? orange : charcoal;
    const cord = (inserted: boolean) => {
      const mb = new MergeBuilder();
      const y = inserted ? SOCKET_Y : 1.014;
      const z = inserted ? -0.315 : -0.298;
      const length = inserted ? 0.131 : 0.114;
      mb.add(new THREE.CylinderGeometry(0.022, 0.022, length, 12), rubber, at(x, y, z - length / 2, Math.PI / 2));
      for (const offset of [0.014, 0.036, length - 0.009]) {
        mb.add(new THREE.CylinderGeometry(0.025, 0.025, 0.009, 12), brass, at(x, y, z - offset, Math.PI / 2));
      }
      const dx = (line % 2 === 0 ? 1 : -1) * (0.074 + hash(line) * 0.049);
      const low = (inserted ? 0.643 : 0.362) - 0.14 * hash(100 + line);
      const loop = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, y, z - length), new THREE.Vector3(x + dx * 0.15, y - 0.038, -0.553),
        new THREE.Vector3(x + dx * 0.52, 0.876, -0.65), new THREE.Vector3(x + dx, low + 0.104, -0.664),
        new THREE.Vector3(x, low, -0.635), new THREE.Vector3(x - dx, low + 0.11, -0.607),
        new THREE.Vector3(x - dx, 0.777, -0.588), new THREE.Vector3(x - dx, 0.796, -0.552),
      ]);
      mb.add(new THREE.TubeGeometry(loop, 30, 0.016, 8, false), color);
      return b.dynamic(mb.build(`signals-cord-${line}-${inserted ? 'patched' : 'parked'}`));
    };
    cords.set(line, { home: cord(false), in: cord(true) });

    b.interact({
      id: `signals_line_${line}`,
      prompt: () => `Patch line ${String(line).padStart(2, '0')}  ·  ${LINE_LABELS[line][0]} ${LINE_LABELS[line][1]}`,
      box: { min: [x - COL / 2 + 0.01, 0.8, -0.62], max: [x + COL / 2 - 0.01, 2.3, 0] },
      hold: 0.45,
      enabled: () => lit.has(line),
      use: (emit) => emit('signals:use', { what: 'line', id: line }),
    });
  }

  const draw = (): void => {
    for (const line of CALL_LINES) {
      const c = cords.get(line)!;
      c.in.visible = patched.has(line);
      c.home.visible = !patched.has(line);
    }
  };
  b.on('signals:board', (payload) => {
    const p = payload as { lit: readonly number[]; patched: readonly number[]; playing: number | null };
    lit.clear();
    patched.clear();
    for (const l of p.lit) lit.add(l);
    for (const l of p.patched) patched.add(l);
    playing = p.playing;
    draw();
  });
  b.on('level:reset', () => {
    dark = false;
    lit.clear();
    patched.clear();
    playing = null;
    draw();
  });
  b.on('signals:dark', (p) => { dark = (p as { dark: boolean }).dark; });
  // Amber is an available socket. The green pilot stays on once the plug is seated.
  b.tick((t) => {
    downlight.emissiveIntensity = dark ? 0 : 2.45;
    stripMat.emissiveIntensity = dark ? 0 : 0.28;
    headerMat.emissiveIntensity = dark ? 0 : 0.45;
    for (const line of CALL_LINES) {
      const { lamp, ring } = lamps.get(line)!;
      ring.emissiveIntensity = !dark && lit.has(line) ? 1.78 + 0.36 * Math.sin(t * 2.1 + line * 0.74) : 0;
      lamp.emissiveIntensity = dark ? 0 : playing === line ? 3.2 : patched.has(line) ? 1.36 : 0;
    }
  });
  draw();
  return b.build();
}

/** The transfer's plate (ep03-rootworks-to-relay D5: one local transfer). */
const BREAKER_LABEL: Readonly<Record<BreakerId, string>> = { hall: 'LOCAL TRANSFER' };

function breaker(p: PieceParams): ReturnType<PieceBuilder['build']> {
  const b = new PieceBuilder();
  const id = String(p['id'] ?? 'hall') as BreakerId;
  const body = paint('breaker-body', 0x4b5357, 0.5, 0.5);
  const dark = paint('breaker-dark', 0x202527, 0.6, 0.4);
  const red = paint('breaker-handle', 0xa62a1c, 0.45, 0.2);
  const steel = paint('breaker-steel', 0x8c9498, 0.35, 0.85);

  b.add(rounded(0.78, 1.3, 0.24, 0.02), body, at(0, 1.45, -0.12));
  b.add(rounded(0.6, 0.72, 0.03, 0.012), dark, at(0, 1.36, -0.245));
  b.add(rounded(0.07, 0.56, 0.02, 0.006), steel, at(0, 1.36, -0.262));
  for (const s of [-1, 1]) {
    b.add(cylinderBetween(new THREE.Vector3(s * 0.22, 2.1, -0.11), new THREE.Vector3(s * 0.22, 3.1, -0.11), 0.035, 12), steel);
    for (const y of [0.88, 2.02]) b.add(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 8), steel, at(s * 0.33, y, -0.244, Math.PI / 2, 0, 0));
  }
  b.solid(-0.39, 0.8, -0.26, 0.39, 2.1, 0, 'metal');
  const plate = canvasTex(512, 176, (ctx) => {
    ctx.fillStyle = '#d8b12e';
    ctx.fillRect(0, 0, 512, 176);
    ctx.fillStyle = '#15130c';
    ctx.textAlign = 'center';
    ctx.font = 'bold 60px "Arial Narrow", Arial, sans-serif';
    ctx.fillText('SKYBRIDGE', 256, 74);
    ctx.font = 'bold 48px "Arial Narrow", Arial, sans-serif';
    ctx.fillText(BREAKER_LABEL[id] ?? id, 256, 138);
  }, [216, 177, 46]);
  label(b, 0.5, 0.172, 0, 1.9, -0.246, face(`signals-breaker-plate-${id}`, plate, 0.08));

  // The lever: up is off, down is on. It comes down with the hold and stays where it is left.
  const lever = new THREE.Group();
  lever.position.set(0, 1.36, -0.262);
  const arm = new THREE.Mesh(rounded(0.05, 0.3, 0.035, 0.01), steel);
  arm.position.set(0, 0.15, -0.03);
  const grip = new THREE.Mesh(rounded(0.3, 0.07, 0.07, 0.025), red);
  grip.position.set(0, 0.31, -0.06);
  lever.add(arm, grip);
  b.dynamic(lever);
  const waiting = lampMaterial(`signals-breaker-red-${id}`, 0xff3a22);
  const live = lampMaterial(`signals-breaker-green-${id}`, 0x5dff8a);
  for (const [x, m] of [[0.2, waiting], [-0.2, live]] as const) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), m);
    bulb.position.set(x, 1.79 - 0.02, -0.25);
    b.dynamic(bulb);
  }

  const kept = { held: 0 };
  let armed = false;
  let thrown = false;
  let shown = 0;
  b.interact({
    id: `signals_breaker_${id}`,
    prompt: 'Engage the bridge transfer',
    box: { min: [-0.42, 0.85, -0.6], max: [0.42, 2.0, 0] },
    hold: BREAKER_HOLD_S,
    kept,
    enabled: () => armed && !thrown,
    use: (emit) => {
      b.soundAt('conservatoryBreakerThrow', [0, 1.4, -0.3], { gain: 0.9, maxDist: 30 });
      emit('signals:use', { what: 'breaker', id });
    },
  });
  b.on('signals:breakers', (payload) => {
    const e = payload as { armed: boolean; open?: readonly string[] };
    armed = e.armed && (e.open?.includes(id) ?? true);
  });
  b.on('signals:breaker', (payload) => {
    const e = payload as { id: string; thrown: boolean; instant?: boolean };
    if (e.id !== id) return;
    thrown = e.thrown;
    kept.held = 0;
    if (e.instant) shown = thrown ? 1 : 0;
  });
  b.on('level:reset', () => {
    armed = false;
    thrown = false;
    kept.held = 0;
    shown = 0;
  });
  b.tick((t, dt) => {
    const want = thrown ? 1 : (kept.held / BREAKER_HOLD_S) * 0.75;
    shown += (want - shown) * Math.min(1, dt * (thrown ? 22 : 12));
    lever.rotation.x = -shown * Math.PI * 0.86;
    waiting.emissiveIntensity = armed && !thrown ? 1.4 + 1.2 * Math.sin(t * 5) : 0;
    live.emissiveIntensity = thrown ? 2.2 : 0;
  });
  return b.build();
}

/** Hale's private lift: a narrow shut door with a brass plate. It only ever says that it has no power (D11). */
function liftDoor(): ReturnType<PieceBuilder['build']> {
  const b = new PieceBuilder();
  const brass = paint('lift-brass', 0x8f7238, 0.32, 0.85);
  const steel = paint('lift-door', 0x565d60, 0.38, 0.7);
  const dark = paint('lift-dark', 0x0c0e0f, 0.7, 0.2);
  b.add(rounded(1.02, 2.3, 0.08, 0.012), dark, at(0, 1.15, -0.04));
  for (const s of [-1, 1]) {
    b.add(rounded(0.44, 2.18, 0.05, 0.01), steel, at(s * 0.224, 1.1, -0.085));
    b.add(rounded(0.1, 2.4, 0.14, 0.015), brass, at(s * 0.56, 1.2, -0.07));
    b.add(rounded(0.022, 2.0, 0.012, 0.004), brass, at(s * 0.06, 1.1, -0.114));
  }
  b.add(rounded(1.22, 0.14, 0.16, 0.015), brass, at(0, 2.42, -0.08));
  const plate = canvasTex(640, 160, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 640, 160);
    g.addColorStop(0, '#8f7238');
    g.addColorStop(0.5, '#c8a85c');
    g.addColorStop(1, '#86692f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 640, 160);
    ctx.strokeStyle = 'rgba(40,28,8,0.6)';
    ctx.lineWidth = 5;
    ctx.strokeRect(12, 12, 616, 136);
    ctx.fillStyle = '#2a1e08';
    ctx.textAlign = 'center';
    ctx.font = '600 56px Georgia, "Times New Roman", serif';
    ctx.fillText('DIRECTOR  ·  ONE PERSON', 320, 98, 570);
  }, [160, 130, 70]);
  label(b, 0.72, 0.18, 0, 2.63, -0.052, face('signals-lift-plate', plate, 0.06));
  b.add(rounded(0.78, 0.22, 0.04, 0.01), brass, at(0, 2.63, -0.028));
  // The call plate: one dead button.
  b.add(rounded(0.13, 0.22, 0.03, 0.01), brass, at(-0.78, 1.2, -0.02));
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16), dark, at(-0.78, 1.2, -0.042, Math.PI / 2, 0, 0));
  b.solid(-0.62, 0, -0.15, 0.62, 2.5, 0, 'metal');
  b.interact({
    id: 'signals_lift',
    prompt: 'Call the lift',
    box: { min: [-0.95, 0.5, -0.5], max: [0.62, 2.2, 0] },
    use: (emit) => {
      b.soundAt('signalsDeadButton', [-0.78, 1.2, -0.05], { gain: 0.7, maxDist: 8 });
      emit('signals:use', { what: 'lift' });
    },
  });
  return b.build();
}

/** The dead guard's pistol, on the floor by his hand until Okafor takes it, and where he puts it down at the end. */
function guardPistol(): ReturnType<PieceBuilder['build']> {
  const b = new PieceBuilder();
  const slide = paint('pistol-slide', 0x1d2022, 0.36, 0.75);
  const frame = paint('pistol-frame', 0x121415, 0.7, 0.2);
  const gun = new THREE.Group();
  gun.name = 'prop:signals_pistol';
  const barrel = new THREE.Mesh(rounded(0.026, 0.03, 0.19, 0.005), slide);
  barrel.position.set(0, 0, 0);
  const under = new THREE.Mesh(rounded(0.024, 0.022, 0.14, 0.004), frame);
  under.position.set(0, -0.024, 0.02);
  const grip = new THREE.Mesh(rounded(0.026, 0.11, 0.046, 0.008), frame);
  grip.position.set(0, -0.075, 0.07);
  grip.rotation.x = -0.28;
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0035, 6, 14, Math.PI), frame);
  guard.position.set(0, -0.034, 0.026);
  guard.rotation.set(0, Math.PI / 2, Math.PI);
  const laid = new THREE.Group();
  laid.add(barrel, under, grip, guard);
  laid.rotation.z = Math.PI / 2; // on its side
  laid.position.y = 0.016;
  gun.add(laid);
  b.dynamic(gun);
  const home = gun.position.clone();
  let offered = false;
  b.interact({
    id: 'signals_pistol',
    prompt: 'Take the pistol',
    box: { min: [-0.32, 0, -0.32], max: [0.32, 0.4, 0.32] },
    enabled: () => offered && gun.visible,
    use: (emit) => emit('signals:use', { what: 'pistol' }),
  });
  b.on('signals:pistol', (payload) => {
    const e = payload as { shown: boolean; offered: boolean; at?: { x: number; y: number; z: number } | null };
    gun.visible = e.shown;
    offered = e.offered;
    if (e.at) {
      gun.parent?.updateWorldMatrix(true, false);
      gun.position.copy(gun.parent ? gun.parent.worldToLocal(new THREE.Vector3(e.at.x, e.at.y, e.at.z)) : home);
    } else gun.position.copy(home);
  });
  b.on('level:reset', () => {
    gun.visible = true;
    offered = false;
    gun.position.copy(home);
  });
  return b.build();
}

/** Where Okafor can use a person in a chair: `who` is `mina` or `elias`. Nothing is drawn. */
function seatedPerson(p: PieceParams): ReturnType<PieceBuilder['build']> {
  const b = new PieceBuilder();
  const who = String(p['who'] ?? 'mina') === 'elias' ? 'elias' : 'mina';
  let on = false;
  b.interact({
    id: `signals_${who}`,
    prompt: who === 'mina' ? 'Treat her wound' : 'See to him',
    box: { min: [-0.4, 0.2, -0.6], max: [0.4, 1.5, 0.35] },
    ...(who === 'mina' ? { hold: 0.6 } : {}),
    enabled: () => on,
    use: (emit) => emit('signals:use', { what: who }),
  });
  b.on('signals:people', (payload) => {
    on = (payload as { mina: boolean; elias: boolean })[who];
  });
  b.on('level:reset', () => {
    on = false;
  });
  return b.build();
}

/**
 * The duct's hatch over Hale's door (D9): hanging by its bottom hinge from the moment the bridge can be reached, its frame
 * scorched and a last glow in the bent edge, so it never changes in view. Nobody remarks on it.
 */
function scorchedVent(): ReturnType<PieceBuilder['build']> {
  const b = new PieceBuilder();
  const steel = paint('vent-steel', 0x7b858a, 0.45, 0.7);
  const soot = paint('vent-soot', 0x0a0908, 0.95, 0);
  const inside = paint('vent-inside', 0x020202, 1, 0);
  const glow = new THREE.MeshStandardMaterial({ color: 0x1a0d08, roughness: 0.9, emissive: 0xff4a14, emissiveIntensity: 0 });
  glow.name = 'signals-vent-glow';
  const w = 1.0;
  const h = 0.56;
  for (const s of [-1, 1]) {
    b.add(rounded(w + 0.16, 0.08, 0.07, 0.012), steel, at(0, s * (h / 2 + 0.04), -0.035));
    b.add(rounded(0.08, h, 0.07, 0.012), steel, at(s * (w / 2 + 0.04), 0, -0.035));
  }
  b.add(new THREE.PlaneGeometry(w, h), inside, at(0, 0, -0.006, 0, Math.PI, 0));
  // What the burning left: soot licked up the wall and over the frame.
  const burnt = new THREE.Group();
  const lick = (x: number, y: number, lw: number, lh: number, tilt: number): void => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.5, 14), soot);
    m.scale.set(lw, lh, 1);
    m.position.set(x, y, -0.074);
    m.rotation.set(0, Math.PI, tilt);
    burnt.add(m);
  };
  lick(0.34, h / 2 + 0.05, 0.36, 0.16, 0.2);
  lick(-0.2, h / 2 + 0.06, 0.5, 0.2, -0.1);
  lick(-w / 2 - 0.03, 0.06, 0.1, 0.4, 0.1);
  lick(0.1, -h / 2 - 0.04, 0.6, 0.1, 0.03);
  const seam = new THREE.Mesh(rounded(w * 0.6, 0.012, 0.012, 0.004), glow);
  seam.position.set(-0.12, h / 2 - 0.004, -0.06);
  seam.rotation.z = 0.02;
  const bend = new THREE.Mesh(rounded(0.012, h * 0.5, 0.012, 0.004), glow);
  bend.position.set(-w / 2 + 0.004, 0.08, -0.06);
  burnt.add(seam, bend);
  burnt.visible = false;
  b.dynamic(burnt);
  // The louvred cover, hinged along its bottom edge.
  const cover = new THREE.Group();
  const leaf = new THREE.Group();
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(rounded(w - 0.02, 0.05, 0.025, 0.006), steel);
    rail.position.y = h / 2 + s * (h / 2 - 0.035);
    const stile = new THREE.Mesh(rounded(0.05, h - 0.02, 0.025, 0.006), steel);
    stile.position.set(s * (w / 2 - 0.035), h / 2, 0);
    leaf.add(rail, stile);
  }
  for (let i = 1; i <= 6; i++) {
    const slat = new THREE.Mesh(rounded(w - 0.1, 0.045, 0.008, 0.003), steel);
    slat.position.y = (h * i) / 7;
    slat.rotation.x = 0.7;
    leaf.add(slat);
  }
  cover.add(leaf);
  cover.position.set(0, -h / 2, -0.06);
  b.dynamic(cover);
  const set = (open: boolean): void => {
    // Past hanging straight down, and twisted off one hinge pin.
    cover.rotation.set(open ? -2.75 : 0, 0, open ? 0.1 : 0);
    burnt.visible = open;
    glow.emissiveIntensity = open ? 1.6 : 0;
  };
  set(false);
  b.on('signals:vent', (payload) => set((payload as { open: boolean }).open));
  b.on('level:reset', () => set(false));
  return b.build();
}

const def = (id: string, generate: (p: PieceParams) => ReturnType<PieceBuilder['build']>): PieceDef => ({ id, family: 'prop', footprint: [0, 0], generate: (p) => generate(p) });

export const SIGNALS_WING_PIECES: readonly PieceDef[] = [
  ...signalsInteriors,
  def('signals_board', patchBoard),
  def('signals_breaker', breaker),
  def('signals_lift_door', liftDoor),
  def('signals_pistol', guardPistol),
  def('signals_seated', seatedPerson),
  def('signals_vent', scorchedVent),
];
