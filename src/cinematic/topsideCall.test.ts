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
import sceneJson from '../data/episodes/ep01/cinematic/topside_call.json' with { type: 'json' };
import core from '../data/mocapCore.ts';
import { contactBodies } from '../render/contactShadows.ts';
import { shadowCasters } from '../render/shadowCasters.ts';
import { PREPARE_CEILING_MS, TopsideCall, type SceneWindow } from './topsideCall.ts';
import { LOFT_URL, loadSceneAssets, type SceneAssets, type SceneVideo } from './topsideCallAssets.ts';
import { bokehScaleFor, FOCUS_RESOLUTION, type createPicture } from './topsideCallPicture.ts';
import type { FocusSample } from './topsideCallTimeline.ts';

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

/** A loft with what the stage needs: textured walls, the glowing mesh with triangles on both shoji planes, and the table. */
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
  // The coffee table, which the stage moves toward the couch.
  loft.add(new THREE.Mesh(new THREE.BoxGeometry(1.29, 0.41, 1.87), material('Material.009')));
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

/** The tablet's video: its clock, and what the scene asked of it. */
class FakeVideo {
  currentTime = 0;
  paused = true;
  duration = 28.3;
  src: string;
  readonly calls: string[] = [];
  /** Seeks the scene made, as the times it asked for. */
  readonly seeks: number[] = [];
  constructor(src: string) {
    this.src = src;
    return new Proxy(this, {
      set: (target, key, value) => {
        if (key === 'currentTime') target.seeks.push(value as number);
        (target as unknown as Record<string | symbol, unknown>)[key] = value;
        return true;
      },
    });
  }
  play(): Promise<void> {
    this.calls.push('play');
    this.paused = false;
    return Promise.resolve();
  }
  pause(): void {
    this.calls.push('pause');
    this.paused = true;
  }
  load(): void {
    this.calls.push('load');
  }
  removeAttribute(name: string): void {
    this.calls.push(`remove ${name}`);
    if (name === 'src') this.src = '';
  }
}

interface RigOptions {
  /** The video fails to load. */
  failVideo?: boolean;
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
    video: null as FakeVideo | null,
    /** Every model URL the scene asked for. */
    models: [] as string[],
    mocap: null as MocapLibrary | null,
  };
  const loader: BodyModelLoader = {
    loadAsync: async (url) => {
      seen.models.push(url);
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
  const scene = new TopsideCall({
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
            mocap: async () => (seen.mocap = new MocapLibrary(core as unknown as RawMocapFile)),
            audio: async (url) => {
              if (opts.failClip && url.includes(opts.failClip)) throw new Error(`HTTP 404 for ${url}`);
              if (opts.slowClip && url.includes(opts.slowClip.match)) await opts.slowClip.gate.promise;
              return { url, duration: url.includes('/vo/') ? mp3Seconds(new URL(url, PUBLIC)) : 4.5 } as unknown as AudioBuffer;
            },
            video: async (urls) => {
              if (opts.failVideo) throw new Error(`topside call: the feed would not load (${urls[0]})`);
              return (seen.video = new FakeVideo(urls[0]!)) as unknown as SceneVideo;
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
  for (const part of r.seen.assets!.bodies.get('topside')!.parts) track(part.geometry, `topside model ${part.surface}`);
  return () => [...live.values()];
}

/** Nothing of the scene is left: the page, the window, the registries, the loads and the sound graph. */
function assertFreed(r: ReturnType<typeof rig>): void {
  r.win.runTimers(1000); // the audio graph lets go once its short fade is over
  if (r.seen.video) {
    // The tablet's video stops and lets its media go.
    assert.equal(r.seen.video.paused, true, 'the video is paused');
    assert.equal(r.seen.video.src, '', 'the video has no source');
    assert.equal(r.seen.video.calls.at(-1), 'load', 'the emptied video is loaded, so its decoder goes');
  }
  assert.equal(r.parent.children.length, 0, 'the overlay is gone');
  assert.equal(r.win.frames.size, 0, 'no frame is pending');
  assert.equal(r.win.timers.size, 0, 'no timer is pending');
  assert.equal(r.win.listeners.size, 0, 'no listener is left');
  assert.equal(shadowCasters.size, r.baseline.casters, 'no shadow caster is left');
  assert.equal(contactBodies.size, r.baseline.contacts, 'no contact body is left');
  assert.equal(r.seen.picturesDisposed, r.seen.picturesMade, 'every renderer is disposed');
  if (r.seen.assets) {
    assert.equal(r.seen.assets.bodies.get('topside'), undefined);
    assert.equal(r.seen.assets.clips.lines.size, 0, 'the voice clips are dropped');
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
  assert.equal(r.canvas.className, 'topside-call-picture');
  assert.equal(r.parent.children.length, 1);
  assert.equal(r.win.listeners.size, 1);
  await r.runTo(shot('phoneLow') + 1.5);
  assert.ok(r.seen.frames.length > 0);
  assert.ok(r.sources('/vo/').length > 0);
  // One man on screen: Hale is a voice, so neither his body nor any mocap pack is loaded (design D2).
  assert.equal(r.seen.scene!.getObjectByName('humanoid:director-hale'), undefined);
  assert.ok(!r.seen.models.some((url) => url.includes('hale')), `asked for ${r.seen.models.join(', ')}`);
  assert.equal(r.seen.mocap!.hasPack('hale'), false);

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
  const r = rig({ failClip: 'topside_call_hale_03' });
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
  const black = (): string => overlay.find('topside-call-black')!.style['opacity']!;
  const card = overlay.find('topside-call-card')!;
  const subtitles = overlay.find('subtitles')!;
  const topside = r.seen.scene!.getObjectByName('humanoid:topside')!;
  const head = topside.getObjectByName('head')!;
  /** Which way the mask faces: its pitch (down is negative) and how far it turns from +z, in degrees. */
  const mask = (): { pitch: number; yaw: number } => {
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
    return { pitch: THREE.MathUtils.radToDeg(Math.asin(ahead.y)), yaw: THREE.MathUtils.radToDeg(Math.atan2(ahead.x, ahead.z)) };
  };

  await r.runTo(1.5);
  assert.deepEqual([card.text, card.style['opacity'], black()], ['TAG HEADQUARTERSTOKYO', '1', '1']);
  assert.deepEqual([card.find('topside-call-card-text')!.text, card.find('topside-call-card-subtext')!.text], ['TAG HEADQUARTERS', 'TOKYO']);
  assert.equal(r.seen.frames.length, 1, 'only the warm-up frame so far: nothing is drawn behind the black');
  assert.equal(subtitles.text, '');

  await r.runTo(shot('wide') + 2);
  assert.equal(black(), '0');
  assert.equal(subtitles.text, '', 'nobody speaks while it rings');
  // He regards the phone from under his brow, the mask still toward the room, not his crown (fix-topside-body D3).
  assert.ok(mask().pitch < -4 && mask().pitch > -16, `he looks down at the phone (${mask().pitch.toFixed(1)} degrees)`);
  const h1 = shot('phoneLow') + sceneJson.shots.find((s) => s.id === 'phoneLow')!.lines[0]!.at;
  await r.runTo(h1 + 0.5);
  assert.equal(subtitles.text, 'Director Hale: Can you hear me? It\'s out of Lab B. It\'s in Medical. You have to pull us out.');
  await r.runTo(shot('single') + 1);
  assert.equal(subtitles.text, 'Topside: Good morning, Director.');

  // The last shot: sitting up straight, the mask square to the lens, level, then leaning toward it.
  const close = sceneJson.shots.at(-1)!;
  await r.runTo(close.start + 0.05, 0.05);
  const upright = head.getWorldPosition(new THREE.Vector3());
  for (const at of [0.05, 1, 2, close.headTilt!.at - 0.1]) {
    await r.runTo(close.start + at, 0.05);
    const m = mask();
    assert.ok(Math.abs(m.yaw) < 4 && Math.abs(m.pitch) < 6, `${at} s into the close-up the mask faces ${m.yaw.toFixed(1)} yaw, ${m.pitch.toFixed(1)} pitch`);
    assert.ok(head.getWorldPosition(new THREE.Vector3()).distanceTo(upright) < 0.05, 'already upright on the cut');
  }
  assert.ok(upright.y > 1.18, `upright head height ${upright.y.toFixed(2)}`);
  const level = mask().pitch;
  await r.runTo(HIT - 0.05, 0.05);
  assert.ok(level - mask().pitch > 3.5, `the head leans forward (${level.toFixed(1)} to ${mask().pitch.toFixed(1)})`);

  // Every one of his lines acted, once, in order; Hale's are only heard.
  assert.deepEqual(
    spoken,
    sceneJson.shots.flatMap((s) => s.lines.filter((l) => l.id.includes('_topside_')).map((l) => ({ who: 'humanoid:topside', id: l.id }))),
  );

  // The sound was all scheduled at the start, against the same clock the picture reads.
  const t0 = 0.1;
  const [music] = r.sources('tag-fm-02');
  const [crowd] = r.sources('commons-murmur');
  const [bass] = r.sources('bass-hit');
  assert.deepEqual([music!.loop, crowd!.loop, bass!.loop], [true, true, false]);
  for (const loop of [music!, crowd!]) {
    assert.ok(Math.abs(loop.started![0]! - (t0 + shot('ring'))) < 1e-9);
    assert.ok(loop.stopAt! - (t0 + HIT) <= 0.01 + 1e-9 && loop.stopAt! >= t0 + HIT, 'the room is cut within 10 ms of the hit');
  }
  assert.ok(Math.abs(bass!.started![0]! - (t0 + HIT)) < 1e-9);
  assert.equal(r.sources('/vo/').length, 13);
  // The music has its own fade, to silence by the last shot; the fake settles each ramp on its target.
  const [fade] = [...(music as unknown as FakeNode).outputs] as Array<FakeNode & { gain: { value: number } }>;
  assert.equal(fade!.gain.value, 0);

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

test('Topside keeps his arms where each shot\'s pose puts them, and makes his set movements on top of it', async () => {
  const r = rig();
  const { done, abort } = await begin(r);
  const topside = r.seen.scene!.getObjectByName('humanoid:topside')!;
  const at = (bone: string): THREE.Vector3 => {
    topside.updateWorldMatrix(true, true);
    return topside.getObjectByName(bone)!.getWorldPosition(new THREE.Vector3());
  };
  /** How far apart the left index and little fingers are, metres. */
  const spread = (): number => at('finger_L_index_3').distanceTo(at('finger_L_pinky_3'));
  /** When a lineless set movement of a shot starts, is furthest, and ends, scene time. */
  const span = (s: (typeof sceneJson.shots)[number], kind: 'lift' | 'tap'): { from: number; peak: number; to: number } | null => {
    const m = (s.moves ?? []).find((x) => (x as Record<string, unknown>)[kind] !== undefined);
    if (!m) return null;
    const from = s.start + m.at;
    return { from, peak: from + m.duration / 2, to: from + m.duration };
  };

  // Every shot up to the close-up: the arms stay at their places from the cut on, but for the lifted hand. His idle sway
  // slides them a few centimetres; a speech gesture would take a hand over 20 cm off.
  for (const s of sceneJson.shots.slice(0, -1)) {
    const end = (sceneJson.shots[sceneJson.shots.indexOf(s) + 1]?.start ?? HIT) - 0.05;
    await r.runTo(s.start + 0.1, 0.05);
    const rest = new Map(['hand_L', 'hand_R', 'foreArm_L', 'foreArm_R'].map((bone) => [bone, at(bone)]));
    const lift = span(s, 'lift');
    const before = lift && { hand: at('hand_L'), spread: spread() };
    let full: { hand: THREE.Vector3; spread: number } | null = null;
    const tap = span(s, 'tap');
    /** The index fingertip's joint in the hand's own frame: the hand's idle sway moves and turns both. */
    const fingertip = (): THREE.Vector3 => topside.getObjectByName('hand_R')!.worldToLocal(at('finger_R_index_3'));
    const finger = { rest: fingertip(), down: null as THREE.Vector3 | null };
    for (let t = s.start + 0.2; t < end; t += 0.1) {
      await r.runTo(t, 0.05);
      if (lift && Math.abs(t - lift.peak) < 0.05) full = { hand: at('hand_L'), spread: spread() };
      if (tap && Math.abs(t - tap.peak) < 0.05) finger.down = fingertip();
      for (const [bone, home] of rest) {
        if (lift && bone === 'hand_L' && t > lift.from - 0.05 && t < lift.to + 0.05) continue;
        const off = at(bone).distanceTo(home);
        assert.ok(off < 0.045, `${bone} is ${(off * 100).toFixed(1)} cm off its place ${(t - s.start).toFixed(1)} s into shot ${s.id}`);
      }
    }
    if (tap) {
      // His index finger comes down onto the phone and back: the hand itself stays on the table.
      assert.ok(finger.down, `shot ${s.id}: the tap's peak was sampled`);
      const moved = finger.down.distanceTo(finger.rest);
      assert.ok(moved > 0.01, `the finger curls ${(moved * 100).toFixed(1)} cm in shot ${s.id}`);
      await r.runTo(tap.to + 0.05, 0.02);
      const back = fingertip().distanceTo(finger.rest);
      // The hand solver's own fidget moves a finger a few millimetres.
      assert.ok(back < 0.01, `the finger is ${(back * 100).toFixed(1)} cm from where it was, after the tap in shot ${s.id}`);
    }
    if (!lift) continue;
    // The fingers lift off the armrest in the pause, spread, and settle again.
    assert.ok(full, `shot ${s.id}: the lift's peak was sampled`);
    const up = full.hand.y - before!.hand.y;
    assert.ok(up > 0.03 && up < 0.08, `the left hand lifts ${(up * 100).toFixed(1)} cm in shot ${s.id}`);
    assert.ok(full.spread - before!.spread > 0.006, `the fingers spread ${((full.spread - before!.spread) * 100).toFixed(1)} cm`);
    await r.runTo(lift.to + 0.05, 0.02);
    assert.ok(at('hand_L').distanceTo(before!.hand) < 0.02, 'back on the armrest');
  }

  abort.abort();
  await done;
});

test('closing the credits while the bass hit rings out silences it', async () => {
  const r = rig({ subtitles: false });
  const { done } = await begin(r);
  const subtitles = r.parent.children[0]!.find('subtitles')!;
  await r.runTo(shot('single') + 1);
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

test('a feed that fails to load skips the scene, and frees the rest', async () => {
  const r = rig({ failVideo: true });
  await assert.rejects(r.scene.prepare(), /the feed would not load/);
  await assert.rejects(r.scene.play(new AbortController().signal), /the feed would not load/);
  assert.equal(r.seen.picturesMade, 0);
  assertFreed(r);
});

test('the phone shakes while it buzzes and the tablet plays the feed on the timeline\'s clock; Escape stops the video', async () => {
  const r = rig();
  const { done, abort } = await begin(r);
  const video = r.seen.video!;
  const phone = r.seen.scene!.getObjectByName('phone')!;
  const tablet = r.seen.scene!.getObjectByName('tablet')!;
  const light = (): number => {
    let level = 0;
    tablet.traverse((o) => void (o instanceof THREE.RectAreaLight && (level = o.intensity)));
    return level;
  };
  const { phone: cues, feed } = sceneJson;
  const home = phone.position.clone();

  // Ringing: the phone skitters in bursts and comes back to rest between them.
  const moved: number[] = [];
  for (let t = shot('ring'); t < cues.answer - 0.1; t += 0.05) {
    await r.runTo(t, 0.05);
    moved.push(phone.position.distanceTo(home));
  }
  assert.ok(Math.max(...moved) > 0.0005, 'it shakes');
  assert.ok(moved.filter((d) => d === 0).length > 10, 'and rests between the buzzes');
  await r.runTo(cues.answer + 0.2, 0.05);
  assert.equal(phone.position.distanceTo(home), 0, 'still once answered');

  // The tablet is dark, with the video unplayed, until the cut onto it.
  await r.runTo(feed.start - 0.2, 0.25);
  assert.deepEqual([video.calls.includes('play'), light()], [false, 0]);
  await r.runTo(feed.start + 0.1, 0.05);
  assert.ok(video.calls.includes('play'), 'it plays from the cut');
  assert.ok(light() > 0, 'and lights the mask');
  // The video's own clock stands still here, so it falls behind: the scene seeks it to where the feed should be.
  await r.runTo(feed.start + 3, 0.05);
  assert.ok(Math.abs(video.seeks.at(-1)! - 2.95) < 0.15, `seeked to ${video.seeks.at(-1)} s`);
  const seeks = video.seeks.length;
  video.currentTime = feed.start + 3.05 - feed.start; // on time: no seek
  video.seeks.length = seeks;
  await r.runTo(feed.start + 3.1, 0.05);
  assert.equal(video.seeks.length, seeks, 'a video on time is left alone');

  abort.abort();
  await done;
  assertFreed(r);
});

test('Hale is heard through the phone line, Topside straight on the voice bus, and the phone\'s sounds follow its cues', async () => {
  const r = rig();
  const { done, abort } = await begin(r);
  /** The kinds of node a source's sound passes through on its way to the output. */
  const route = (source: FakeNode): string[] => {
    const kinds: string[] = [];
    for (let node: FakeNode | undefined = [...source.outputs][0]; node && node !== r.out; node = [...node.outputs][0]) kinds.push(node.kind);
    return kinds;
  };
  const lines = sceneJson.shots.flatMap((s) => s.lines.map((l) => l.id));
  for (const id of lines) {
    const [source] = r.sources(`/vo/${id}.mp3`);
    const kinds = route(source as unknown as FakeNode);
    if (id.includes('_hale_')) {
      assert.deepEqual(kinds.slice(0, 6), ['biquad', 'biquad', 'biquad', 'waveshaper', 'compressor', 'gain'], `${id} goes through the phone line`);
    } else assert.ok(!kinds.includes('waveshaper') && !kinds.includes('biquad'), `${id} is not on the phone: ${kinds.join(' > ')}`);
    assert.equal(kinds.at(-1), 'gain', `${id} reaches the master`);
  }

  // The buzz: one burst per ring, from the ring on black to the answer; then the click and, at the end, the tone.
  const t0 = 0.1;
  const { phone } = sceneJson;
  const buzzes = r.sources('phone-buzz');
  assert.ok(buzzes.length >= 5, `${buzzes.length} bursts`);
  assert.ok(Math.abs(buzzes[0]!.started![0]! - (t0 + phone.ring)) < 1e-9, 'the first buzz is on the ring');
  assert.ok(buzzes.every((b) => b.stopAt! <= t0 + phone.answer + 0.01), 'no buzz after the answer');
  const [click] = r.sources('phone-speaker');
  const [hangUp] = r.sources('phone-call-end');
  assert.ok(Math.abs(click!.started![0]! - (t0 + phone.answer)) < 1e-9);
  assert.ok(Math.abs(hangUp!.started![0]! - (t0 + phone.end)) < 1e-9);
  for (const s of [...buzzes, click!, hangUp!]) assert.ok(!route(s as unknown as FakeNode).includes('waveshaper'), 'the phone\'s own sounds are not filtered as the line');

  abort.abort();
  await done;
  assertFreed(r);
});
