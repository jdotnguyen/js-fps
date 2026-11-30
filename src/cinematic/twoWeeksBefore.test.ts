// The post-credits scene module (openspec post-credits-two-weeks-before, task 5.1; spec post-credits-scene "The scene frees
// everything it loaded", "The scene loads without a visible stall"). The real loaders, stage, bodies, timeline and audio
// graph run headless; the WebGL renderer, the window and the DOM are stand-ins.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import { loadWithoutTextures } from '../actors/castModelTestKit.ts';
import { Humanoid } from '../actors/humanoid.ts';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { mp3Seconds } from '../audio/mp3TestKit.ts';
import { FakeAudioContext, FakeSource, installFakeWebAudio, reaches, type FakeNode } from '../audio/testing/fakeWebAudio.ts';
import halePack from '../data/cast/hale/mocap.json' with { type: 'json' };
import sceneJson from '../data/cinematic/two_weeks_before.json' with { type: 'json' };
import core from '../data/mocapCore.ts';
import { contactBodies } from '../render/contactShadows.ts';
import { shadowCasters } from '../render/shadowCasters.ts';
import { PREPARE_CEILING_MS, TwoWeeksBefore, type SceneWindow } from './twoWeeksBefore.ts';
import { LOFT_URL, loadSceneAssets, type SceneAssets } from './twoWeeksBeforeAssets.ts';
import { bokehScaleFor, FOCUS_RESOLUTION, type createPicture } from './twoWeeksBeforePicture.ts';
import type { FocusSample } from './twoWeeksBeforeTimeline.ts';

after(installFakeWebAudio());

const PUBLIC = new URL('../../public/', import.meta.url);
const HIT = sceneJson.bassHit.at;
const END = HIT + sceneJson.blackSeconds;
const shot = (id: string): number => sceneJson.shots.find((s) => s.id === id)!.start;

// ---------------------------------------------------------------- stand-ins

class El {
  className = '';
  textContent = '';
  id = '';
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  children: El[] = [];
  parent: El | null = null;
  readonly ownerDocument = { createElement: () => new El() };
  readonly classList = { add: (c: string) => void (this.className = `${this.className} ${c}`.trim()) };
  setAttribute(k: string, v: string): void {
    this.attrs[k] = v;
  }
  append(...nodes: El[]): void {
    for (const n of nodes) {
      n.parent = this;
      this.children.push(n);
    }
  }
  replaceChildren(...nodes: El[]): void {
    this.children = [];
    this.append(...nodes);
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  find(className: string): El | undefined {
    if (this.className === className) return this;
    for (const c of this.children) {
      const hit = c.find(className);
      if (hit) return hit;
    }
    return undefined;
  }
  get text(): string {
    return this.textContent + this.children.map((c) => c.text).join('');
  }
}

class FakeWindow implements SceneWindow {
  innerWidth = 1280;
  innerHeight = 720;
  devicePixelRatio = 1;
  readonly frames = new Map<number, (t: number) => void>();
  readonly timers = new Map<number, { fn: () => void; ms: number }>();
  readonly listeners = new Set<() => void>();
  private id = 0;
  requestAnimationFrame(fn: (t: number) => void): number {
    this.frames.set(++this.id, fn);
    return this.id;
  }
  cancelAnimationFrame(id: number): void {
    this.frames.delete(id);
  }
  setTimeout(fn: () => void, ms: number): number {
    this.timers.set(++this.id, { fn, ms });
    return this.id;
  }
  clearTimeout(id: number): void {
    this.timers.delete(id);
  }
  addEventListener(_type: 'resize', fn: () => void): void {
    this.listeners.add(fn);
  }
  removeEventListener(_type: 'resize', fn: () => void): void {
    this.listeners.delete(fn);
  }
  runFrames(): void {
    const due = [...this.frames.values()];
    this.frames.clear();
    for (const fn of due) fn(0);
  }
  runTimers(maxMs: number): void {
    for (const [id, t] of [...this.timers]) {
      if (t.ms > maxMs) continue;
      this.timers.delete(id);
      t.fn();
    }
  }
}

/** A loft with what the stage needs: textured walls and the glowing mesh, with triangles on both shoji planes. */
function fakeLoft(): THREE.Group {
  const loft = new THREE.Group();
  const material = (name: string): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ map: new THREE.DataTexture(new Uint8Array(4), 1, 1) });
    m.name = name;
    return m;
  };
  const glow = new THREE.BufferGeometry();
  glow.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-1, 0, 2.55, 1, 0, 2.55, 0, 2, 2.55, -2.78, 0, -3, -2.78, 0, -2, -2.78, 2, -2.5, -1, 3.4, -3, 1, 3.4, -3, 0, 3.4, -2], 3),
  );
  loft.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material('Material.003')), new THREE.Mesh(glow, material('Material.005')));
  return loft;
}

interface Gate {
  promise: Promise<void>;
  open: () => void;
}
function gate(): Gate {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => (open = resolve));
  return { promise, open };
}

interface RigOptions {
  /** Held back until opened. */
  slowClip?: { match: string; gate: Gate };
  failClip?: string;
  /** The session never lets the canvas go. */
  canvasNever?: boolean;
  subtitles?: boolean;
}

function rig(opts: RigOptions = {}) {
  const ctx = new FakeAudioContext();
  const out = new GainNode(ctx as unknown as AudioContext) as unknown as FakeNode;
  const win = new FakeWindow();
  const parent = new El();
  const canvas = new El();
  const seen = {
    loft: null as THREE.Group | null,
    assets: null as SceneAssets | null,
    scene: null as THREE.Scene | null,
    camera: null as THREE.PerspectiveCamera | null,
    targets: new Set<THREE.WebGLRenderTarget>(),
    frames: [] as FocusSample[],
    picturesMade: 0,
    picturesDisposed: 0,
  };
  const loader: BodyModelLoader = {
    loadAsync: async (url) => {
      if (url === LOFT_URL) return { scene: (seen.loft = fakeLoft()) };
      return { scene: await loadWithoutTextures(new URL(url, PUBLIC)) };
    },
  };
  const fakePicture: typeof createPicture = (_canvas, _quality, scene, camera) => {
    seen.picturesMade++;
    seen.scene = scene;
    seen.camera = camera;
    return {
      renderer: { setRenderTarget: (target) => void (target && seen.targets.add(target as THREE.WebGLRenderTarget)), render: () => undefined },
      compile: async () => undefined,
      render: (focus) => void seen.frames.push(focus),
      setSize: () => undefined,
      dispose: () => void seen.picturesDisposed++,
    };
  };
  const casters = shadowCasters.size;
  const contacts = contactBodies.size;
  const scene = new TwoWeeksBefore({
    canvas: () => (opts.canvasNever ? new Promise<never>(() => undefined) : Promise.resolve(canvas as unknown as HTMLCanvasElement)),
    audio: { ctx: ctx as unknown as AudioContext, out: out as unknown as AudioNode, volumes: { voice: 0.9, music: 0.5, sfx: 0.7 } },
    quality: 'medium',
    reducedMotion: () => false,
    subtitles: () => opts.subtitles ?? true,
    parent: parent as unknown as HTMLElement,
    deps: {
      win,
      createPicture: fakePicture,
      loadAssets: async (files, signal) =>
        (seen.assets = await loadSceneAssets(
          {
            baseUrl: '',
            gltf: async () => loader,
            mocap: async () => {
              const lib = new MocapLibrary(core as unknown as RawMocapFile);
              lib.addPack('hale', halePack as unknown as RawMocapFile);
              return lib;
            },
            audio: async (url) => {
              if (opts.failClip && url.includes(opts.failClip)) throw new Error(`HTTP 404 for ${url}`);
              if (opts.slowClip && url.includes(opts.slowClip.match)) await opts.slowClip.gate.promise;
              return { url, duration: url.includes('/vo/') ? mp3Seconds(new URL(url, PUBLIC)) : 4.5 } as unknown as AudioBuffer;
            },
          },
          files,
          signal,
        )),
    },
  });
  /** The sources the scene started, by a part of their clip's URL. */
  const sources = (part: string): FakeSource[] => ctx.nodes.filter((n): n is FakeSource => n instanceof FakeSource && (n.buffer as { url: string }).url.includes(part));
  /** Play on until `time` seconds of scene time, in frames of `step` seconds. */
  const runTo = async (time: number, step = 0.25): Promise<void> => {
    const t0 = 0.1;
    while (ctx.currentTime < t0 + time - 1e-9) {
      ctx.advance(Math.min(step, t0 + time - ctx.currentTime));
      win.runFrames();
    }
    await settle();
  };
  return { scene, ctx, out, win, parent, canvas, seen, sources, runTo, baseline: { casters, contacts } };
}

/** Let loads and promise chains run: until `done` holds, or for a few turns. */
async function settle(done?: () => boolean): Promise<void> {
  for (let i = 0; i < (done ? 2000 : 5); i++) {
    if (done?.()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  if (done) assert.ok(done(), 'timed out');
}

/** Every disposable the scene holds now, each with whether it has been disposed since. */
function watch(r: ReturnType<typeof rig>): () => string[] {
  const live = new Map<object, string>();
  const track = (thing: THREE.BufferGeometry | THREE.Material | THREE.Texture | THREE.WebGLRenderTarget, name: string): void => {
    if (live.has(thing)) return;
    live.set(thing, name);
    (thing as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', () => live.delete(thing));
  };
  const trackTree = (root: THREE.Object3D): void => {
    root.traverse((o) => {
      if (o instanceof THREE.Light) {
        const dispose = o.dispose.bind(o);
        live.set(o, `light ${o.type}`);
        o.dispose = () => {
          live.delete(o);
          dispose();
        };
        return;
      }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      track(mesh.geometry, `geometry of ${o.name || o.parent?.name}`);
      for (const m of [mesh.material].flat()) {
        track(m, `material ${m.name} of ${o.name}`);
        for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) track(v as THREE.Texture, `texture of ${m.name}`);
      }
    });
  };
  trackTree(r.seen.scene!);
  for (const target of r.seen.targets) track(target, 'lattice map');
  for (const id of ['topside', 'hale']) for (const part of r.seen.assets!.bodies.get(id)!.parts) track(part.geometry, `${id} model ${part.surface}`);
  return () => [...live.values()];
}

/** Nothing of the scene is left: the page, the window, the registries, the loads and the sound graph. */
function assertFreed(r: ReturnType<typeof rig>): void {
  r.win.runTimers(1000); // the audio graph lets go once its short fade is over
  assert.equal(r.parent.children.length, 0, 'the overlay is gone');
  assert.equal(r.win.frames.size, 0, 'no frame is pending');
  assert.equal(r.win.timers.size, 0, 'no timer is pending');
  assert.equal(r.win.listeners.size, 0, 'no listener is left');
  assert.equal(shadowCasters.size, r.baseline.casters, 'no shadow caster is left');
  assert.equal(contactBodies.size, r.baseline.contacts, 'no contact body is left');
  assert.equal(r.seen.picturesDisposed, r.seen.picturesMade, 'every renderer is disposed');
  if (r.seen.assets) {
    assert.equal(r.seen.assets.bodies.get('topside'), undefined);
    assert.equal(r.seen.assets.bodies.get('hale'), undefined);
    assert.equal(r.seen.assets.clips.lines.size, 0, 'the voice clips are dropped');
    // The library goes with the assets; a body that was built lets its pack go as it is disposed.
    if (r.seen.picturesMade > 0) assert.equal(r.seen.assets.mocap.hasPack('hale'), false, 'the clip pack is released');
  }
  for (const node of r.ctx.nodes) {
    if (node === r.ctx.destination || node === r.out) continue;
    assert.equal(reaches(node, r.out), false, `a ${node.kind} node still reaches the output`);
    assert.equal(node.outputs.size, 0, `a ${node.kind} node is still connected`);
    if (node instanceof FakeSource) assert.notEqual(node.stopAt, null, 'every source was stopped');
  }
}

/** Start playing and wait until the first frame is asked for. */
async function begin(r: ReturnType<typeof rig>): Promise<{ done: Promise<void>; abort: AbortController }> {
  const abort = new AbortController();
  const done = r.scene.play(abort.signal);
  await settle(() => r.win.frames.size > 0);
  return { done, abort };
}

// ---------------------------------------------------------------- tests

test('the blur covers the same share of the picture on every screen and tier', () => {
  /** Blur radius over the frame's height: `bokehScale` texels of a buffer `height × resolution` rows tall. */
  const share = (height: number, quality: 'low' | 'medium' | 'high'): number => bokehScaleFor(3, height, quality) / (height * FOCUS_RESOLUTION[quality]);
  for (const height of [720, 1080, 2160]) for (const quality of ['low', 'medium', 'high'] as const) assert.ok(Math.abs(share(height, quality) - share(1080, 'low')) < 1e-12);
  assert.equal(bokehScaleFor(3, 1080, 'low'), 3, 'as written at 1080p and half resolution');
});

test('aborting mid-scene frees every resource the scene created', async () => {
  const r = rig();
  const { done, abort } = await begin(r);
  const left = watch(r);
  assert.ok(left().length > 40, `watching ${left().length} resources`);
  assert.equal(r.seen.targets.size, 2, 'a lattice map for each shoji');
  assert.equal(r.canvas.className, 'two-weeks-picture');
  assert.equal(r.parent.children.length, 1);
  assert.equal(r.win.listeners.size, 1);
  await r.runTo(shot('B1') + 1.5);
  assert.ok(r.seen.frames.length > 0);
  assert.ok(r.sources('/vo/').length > 0);

  abort.abort();
  await done;
  assert.deepEqual(left(), []);
  assert.ok(r.sources('').every((s) => s.stopAt! <= r.ctx.currentTime + 0.05), 'the sound stops at once');
  assertFreed(r);
});

test('aborting while it loads frees what had arrived, and what arrives afterwards', async () => {
  const slow = gate();
  const r = rig({ slowClip: { match: 'bass-hit', gate: slow } });
  const abort = new AbortController();
  const done = r.scene.play(abort.signal);
  await settle(() => r.seen.loft !== null);
  let loftFreed = false;
  (r.seen.loft!.children[0] as THREE.Mesh).geometry.addEventListener('dispose', () => (loftFreed = true));
  assert.equal(r.parent.children.length, 1, 'black while it loads');
  abort.abort();
  await done;
  slow.open();
  await settle(() => loftFreed);
  assert.equal(r.seen.picturesMade, 0, 'no renderer after the abort');
  assert.equal(r.ctx.nodes.length, 2, 'no sound was made');
  assertFreed(r);
});

test('disposing before it ever plays frees the prepared scene', async () => {
  const r = rig();
  await r.scene.prepare();
  const left = watch(r);
  r.scene.dispose();
  r.scene.dispose();
  assert.deepEqual(left(), []);
  assertFreed(r);
  await r.scene.play(new AbortController().signal);
  assert.equal(r.parent.children.length, 0);
});

test('not ready within the ceiling: the scene is skipped and freed', async () => {
  const r = rig({ canvasNever: true });
  const done = r.scene.play(new AbortController().signal);
  const rejected = assert.rejects(done, /not ready after 20 s/);
  await settle(() => r.seen.assets !== null);
  r.win.runTimers(PREPARE_CEILING_MS);
  await rejected;
  assert.equal(r.seen.picturesMade, 0);
  assertFreed(r);
});

test('an asset that fails rejects prepare and play, and frees the rest', async () => {
  const r = rig({ failClip: 'two_weeks_hale_03' });
  const prepared = r.scene.prepare();
  await assert.rejects(prepared, /HTTP 404/);
  await assert.rejects(r.scene.play(new AbortController().signal), /HTTP 404/);
  assert.equal(r.seen.picturesMade, 0);
  assertFreed(r);
});

test('the whole scene: card, cuts, the upright pose and the mask, subtitles, the bass hit and the end', async (t) => {
  const spoken: Array<{ who: string; id: string }> = [];
  const speak = Humanoid.prototype.speak;
  t.mock.method(Humanoid.prototype, 'speak', function (this: Humanoid, ...args: Parameters<Humanoid['speak']>) {
    spoken.push({ who: this.group.name, id: args[3]! });
    speak.apply(this, args);
  });
  const r = rig();
  const { done } = await begin(r);
  let over = false;
  void done.then(() => (over = true));
  const overlay = r.parent.children[0]!;
  const black = (): string => overlay.find('two-weeks-black')!.style['opacity']!;
  const card = overlay.find('two-weeks-card')!;
  const subtitles = overlay.find('subtitles')!;
  const topside = r.seen.scene!.getObjectByName('humanoid:topside')!;
  const head = topside.getObjectByName('head')!;
  /** Which way the mask faces: its pitch (down is negative) and how far it turns from +z, in degrees. */
  const mask = (): { pitch: number; yaw: number } => {
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
    return { pitch: THREE.MathUtils.radToDeg(Math.asin(ahead.y)), yaw: THREE.MathUtils.radToDeg(Math.atan2(ahead.x, ahead.z)) };
  };

  await r.runTo(1.5);
  assert.deepEqual([card.textContent, card.style['opacity'], black()], ['TWO WEEKS BEFORE', '1', '1']);
  assert.equal(r.seen.frames.length, 1, 'only the warm-up frame so far: nothing is drawn behind the black');
  assert.equal(subtitles.text, '');

  await r.runTo(shot('A') + 3.5);
  assert.equal(black(), '0');
  assert.equal(subtitles.text, 'Topside: You came a long way to stand, Director.');
  assert.ok(Math.abs(mask().yaw) > 8, `the mask turns to Hale (${mask().yaw.toFixed(1)} degrees)`);
  await r.runTo(shot('A') + 6);
  assert.equal(subtitles.text, 'Director Hale: I won\'t be staying long.');

  // Shot C: sitting up straight, the mask square to the lens, level, then leaning toward it.
  await r.runTo(shot('C') + 0.05, 0.05);
  const upright = head.getWorldPosition(new THREE.Vector3());
  for (const at of [0.05, 1, 2, 3, 3.8]) {
    await r.runTo(shot('C') + at, 0.05);
    const m = mask();
    assert.ok(Math.abs(m.yaw) < 4 && Math.abs(m.pitch) < 6, `${at} s into C the mask faces ${m.yaw.toFixed(1)} yaw, ${m.pitch.toFixed(1)} pitch`);
    assert.ok(head.getWorldPosition(new THREE.Vector3()).distanceTo(upright) < 0.05, 'already upright on the cut');
  }
  assert.ok(upright.y > 1.18, `upright head height ${upright.y.toFixed(2)}`);
  const level = mask().pitch;
  await r.runTo(shot('C') + 5.6, 0.05);
  assert.ok(level - mask().pitch > 3.5, `the head leans forward (${level.toFixed(1)} to ${mask().pitch.toFixed(1)})`);

  // Every line acted by its speaker, once, in order.
  assert.deepEqual(
    spoken,
    sceneJson.shots.flatMap((s) => s.lines.map((l) => ({ who: l.id.includes('hale') ? 'humanoid:director-hale' : 'humanoid:topside', id: l.id }))),
  );

  // The sound was all scheduled at the start, against the same clock the picture reads.
  const t0 = 0.1;
  const [music] = r.sources('tag-fm-02');
  const [crowd] = r.sources('commons-murmur');
  const [bass] = r.sources('bass-hit');
  assert.deepEqual([music!.loop, crowd!.loop, bass!.loop], [true, true, false]);
  for (const loop of [music!, crowd!]) {
    assert.ok(Math.abs(loop.started![0]! - (t0 + shot('A'))) < 1e-9);
    assert.ok(loop.stopAt! - (t0 + HIT) <= 0.01 + 1e-9 && loop.stopAt! >= t0 + HIT, 'the room is cut within 10 ms of the hit');
  }
  assert.ok(Math.abs(bass!.started![0]! - (t0 + HIT)) < 1e-9);
  assert.equal(r.sources('/vo/').length, 20);

  const left = watch(r);
  await r.runTo(HIT - 0.01, 0.02);
  assert.equal(black(), '0');
  const drawn = r.seen.frames.length;
  await r.runTo(HIT + 0.02, 0.03);
  assert.equal(black(), '1');
  assert.equal(subtitles.text, '');
  await r.runTo(HIT + 1, 0.1);
  assert.equal(r.seen.frames.length, drawn, 'nothing is drawn behind the black');
  await r.runTo(END - 0.1);
  assert.equal(over, false);
  await r.runTo(END + 0.05, 0.05);
  await done;

  assert.deepEqual(left(), [], 'the picture and the assets are freed as it ends');
  assert.equal(r.parent.children.length, 0);
  assert.equal(bass!.stopAt, null, 'the bass hit rings on into the scroll');
  assert.ok(reaches(bass as unknown as FakeNode, r.out));
  bass!.stop(r.ctx.currentTime);
  r.ctx.advance(0.01);
  r.win.timers.clear();
  for (const node of r.ctx.nodes) if (node !== r.out) assert.equal(node.outputs.size, 0, `a ${node.kind} node is still connected after the ring-out`);
});

test('Topside keeps his arms on the couch as he talks, and makes his set movements on top of the pose', async () => {
  const r = rig();
  const { done, abort } = await begin(r);
  const topside = r.seen.scene!.getObjectByName('humanoid:topside')!;
  const at = (bone: string): THREE.Vector3 => {
    topside.updateWorldMatrix(true, true);
    return topside.getObjectByName(bone)!.getWorldPosition(new THREE.Vector3());
  };
  /**
   * Which way the mask faces, degrees: its pitch (up is positive), its turn from +z toward +x (his left) and its cock
   * toward the left shoulder.
   */
  const mask = (): { pitch: number; yaw: number; roll: number } => {
    const turned = topside.getObjectByName('head')!.getWorldQuaternion(new THREE.Quaternion());
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(turned);
    const side = new THREE.Vector3(1, 0, 0).applyQuaternion(turned);
    const deg = THREE.MathUtils.radToDeg;
    return { pitch: deg(Math.asin(ahead.y)), yaw: deg(Math.atan2(ahead.x, ahead.z)), roll: deg(Math.asin(side.y)) };
  };
  /** How far apart the left index and little fingers are, metres. */
  const spread = (): number => at('finger_L_index_3').distanceTo(at('finger_L_pinky_3'));
  /** A set movement of the data: its shot and the scene time it is furthest at, and half its length. */
  const move = (id: string): { from: number; peak: number; to: number } => {
    const s = sceneJson.shots.find((x) => x.id === id)!;
    const m = s.moves![0]!;
    const from = s.start + s.lines.find((l) => l.id === m.line)!.at + m.at;
    return { from, peak: from + m.duration / 2, to: from + m.duration };
  };
  const lift = move('T2');

  // The arms, through every line before the close-up: at their rest places but for the lifted hand. His idle sway slides
  // them a few centimetres along the cushions; a speech gesture would take the right hand over 20 cm off.
  await r.runTo(shot('A') + 2, 0.05);
  const rest = new Map(['hand_L', 'hand_R', 'foreArm_L', 'foreArm_R'].map((bone) => [bone, at(bone)]));
  const hold = async (to: number): Promise<void> => {
    for (let t = Math.ceil((r.ctx.currentTime - 0.1) * 10) / 10; t < to; t += 0.1) {
      await r.runTo(t, 0.05);
      for (const [bone, home] of rest) {
        if (bone === 'hand_L' && t > lift.from - 0.05 && t < lift.to + 0.05) continue;
        const off = at(bone).distanceTo(home);
        assert.ok(off < 0.045, `${bone} is ${(off * 100).toFixed(1)} cm off its place ${t.toFixed(1)} s in`);
      }
    }
  };
  /** The mask and left hand just before a movement and at its furthest. */
  const around = async (id: string) => {
    const { from, peak, to } = move(id);
    await hold(from);
    await r.runTo(from, 0.05);
    const before = { mask: mask(), hand: at('hand_L'), spread: spread() };
    await hold(peak);
    await r.runTo(peak, 0.05);
    const full = { mask: mask(), hand: at('hand_L'), spread: spread() };
    await hold(to);
    await r.runTo(to, 0.02);
    return { before, full, after: { mask: mask(), hand: at('hand_L'), spread: spread() } };
  };

  const slow = await around('T1');
  const cocked = slow.full.mask.roll - slow.before.mask.roll;
  assert.ok(cocked > 2.5 && cocked < 5.5, `the head cocks ${cocked.toFixed(1)} degrees on the monologue`);
  const toHale = await around('B2');
  const turned = toHale.full.mask.yaw - toHale.before.mask.yaw;
  assert.ok(turned > 5 && turned < 11, `the head turns ${turned.toFixed(1)} degrees toward Hale`);
  assert.ok(Math.abs(toHale.after.mask.yaw - toHale.before.mask.yaw) < 2, 'and settles');

  const raised = await around('T2');
  const up = raised.full.hand.y - raised.before.hand.y;
  assert.ok(up > 0.06 && up < 0.1, `the left hand lifts ${(up * 100).toFixed(1)} cm`);
  assert.ok(raised.full.spread - raised.before.spread > 0.008, `the fingers spread ${((raised.full.spread - raised.before.spread) * 100).toFixed(1)} cm`);
  assert.ok(raised.after.hand.distanceTo(raised.before.hand) < 0.02, 'back on the armrest');
  assert.ok(Math.abs(raised.after.spread - raised.before.spread) < 0.004, 'the fingers close again');

  const chin = await around('B3');
  assert.ok(chin.full.mask.pitch - chin.before.mask.pitch > 2.5, `the chin lifts (${chin.before.mask.pitch.toFixed(1)} to ${chin.full.mask.pitch.toFixed(1)})`);
  const lean = await around('T+2');
  assert.ok(lean.before.mask.pitch - lean.full.mask.pitch > 2, `the head leans to the lens (${lean.before.mask.pitch.toFixed(1)} to ${lean.full.mask.pitch.toFixed(1)})`);
  await hold(shot('C'));

  abort.abort();
  await done;
});

test('closing the credits while the bass hit rings out silences it', async () => {
  const r = rig({ subtitles: false });
  const { done } = await begin(r);
  const subtitles = r.parent.children[0]!.find('subtitles')!;
  await r.runTo(shot('A') + 6);
  assert.equal(subtitles.text, '', 'subtitles off');
  await r.runTo(END + 0.1, 1);
  await done;
  const [bass] = r.sources('bass-hit');
  assert.equal(bass!.stopAt, null);
  r.scene.dispose();
  assert.ok(bass!.stopAt! <= r.ctx.currentTime + 0.05);
  r.ctx.advance(0.1);
  assertFreed(r);
});
