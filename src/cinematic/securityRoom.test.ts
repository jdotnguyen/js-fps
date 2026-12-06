import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// ep02-ending-and-credits D2, D4-D6, D8: the Security Room as the credits play it. Its states (loading, ready, failed),
// a cut it is not ready for, a load that fails, Escape in either shot, and the office radio that outlives them.
// ep02-security-room-hails D2-D5, D9-D13: Heins's calls (in the shots and over the roll), the door, the card and the beat.
// Headless: stub 2D canvases (the monitor's screen); the body is Priya's real model without textures.
const noop = (): void => undefined;
const ctx2d = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, style: {} }) };

const { loadWithoutTextures } = await import('../actors/castModelTestKit.ts');
const { MocapLibrary } = await import('../actors/mocap.ts');
const { FakeAudioContext, FakeNode, FakeSource, installFakeWebAudio, reaches } = await import('../audio/testing/fakeWebAudio.ts');
const { startOfficeRadio } = await import('../audio/radio.ts');
const { default: core } = await import('../data/mocapCore.ts');
const { default: priyaPack } = await import('../data/cast/priya/mocap.json', { with: { type: 'json' } });
const { createMaterials } = await import('../render/materials.ts');
const { SecurityRoom } = await import('./securityRoom.ts');
const { loadSecurityRoomAssets } = await import('./securityRoomAssets.ts');
const { createSecurityRoomRadio, OFFICE_RADIO_BARS, OFFICE_RADIO_LEVEL } = await import('./securityRoomAudio.ts');
const { CCTV_FEED, SecurityRoomStage } = await import('./securityRoomStage.ts');
const { loadSecurityRoom, loadSecurityRoomHails, midRollSeconds, preludeSeconds } = await import('./securityRoomData.ts');
const { mp3Seconds } = await import('../audio/mp3TestKit.ts');
const { PREPARE_CEILING_MS } = await import('./player.ts');

type Radio = ReturnType<typeof createSecurityRoomRadio>;
type FakeNodeT = InstanceType<typeof FakeNode>;
type FakeSourceT = InstanceType<typeof FakeSource>;
type RawMocap = ConstructorParameters<typeof MocapLibrary>[0];

const restoreAudio = installFakeWebAudio();
after(restoreAudio);

const PUBLIC = new URL('../../public/', import.meta.url);
const data = loadSecurityRoom();
const FRAME = 1 / 60;
const hails = loadSecurityRoomHails();
/** A call's length as the game's voice reports it: its recording and the radio's closing squelch. */
const callSeconds = (id: string): number => mp3Seconds(new URL(hails.get(id)!.audio as string, PUBLIC)) + 0.16;
const captionOf = (id: string): string => `Heins [radio]: ${hails.get(id)!.text}`;

class FakeCanvas {
  className = '';
  hidden = false;
  removed = false;
  textContent = '';
  readonly style: Record<string, string> = {};
  readonly children: FakeCanvas[] = [];
  readonly ownerDocument = { createElement: () => new FakeCanvas() };
  setAttribute(): void {}
  append(...c: FakeCanvas[]): void {
    this.children.push(...c);
  }
  replaceChildren(...c: FakeCanvas[]): void {
    this.children.length = 0;
    this.children.push(...c);
  }
  /** What a caption reads: its rows' spans, joined. */
  get text(): string {
    return this.children.map((row) => row.children.map((span) => span.textContent).join('')).join('\n');
  }
  remove(): void {
    this.removed = true;
  }
}

class FakeParent {
  readonly children: FakeCanvas[] = [];
  readonly ownerDocument = { createElement: () => new FakeCanvas() };
  appendChild(c: FakeCanvas): void {
    this.children.push(c);
  }
}

/** A window whose frames and timers run when the test says. */
class FakeWin {
  innerWidth = 1280;
  innerHeight = 720;
  devicePixelRatio = 1;
  now = 0;
  private frames = new Map<number, (t: number) => void>();
  private timers = new Map<number, { at: number; fn: () => void }>();
  private next = 1;
  resizeListeners = 0;
  requestAnimationFrame(fn: (t: number) => void): number {
    this.frames.set(this.next, fn);
    return this.next++;
  }
  cancelAnimationFrame(id: number): void {
    this.frames.delete(id);
  }
  setTimeout(fn: () => void, ms: number): number {
    this.timers.set(this.next, { at: this.now + ms, fn });
    return this.next++;
  }
  clearTimeout(id: number): void {
    this.timers.delete(id);
  }
  addEventListener(): void {
    this.resizeListeners++;
  }
  removeEventListener(): void {
    this.resizeListeners--;
  }
  get pending(): number {
    return this.frames.size;
  }
  /** Run one frame `dt` s after the last, and any timer now due. */
  frame(dt = FRAME): void {
    this.now += dt * 1000;
    const due = [...this.frames.values()];
    this.frames.clear();
    for (const fn of due) fn(this.now);
    for (const [id, t] of this.timers) {
      if (t.at <= this.now) {
        this.timers.delete(id);
        t.fn();
      }
    }
  }
}

function deferred<T = void>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}

/** Let loads and promise chains run: until `done` holds, or for a few turns. */
async function settle(done?: () => boolean): Promise<void> {
  for (let i = 0; i < (done ? 4000 : 8); i++) {
    if (done?.()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  if (done) assert.ok(done(), 'timed out');
}

interface RigOptions {
  /** Whether subtitles are on (default yes). */
  subtitles?: boolean;
  /** The calls whose recording loaded (default all of them). */
  recordings?: ReadonlySet<string>;
  /** Hold the room's load until this resolves. */
  gate?: Promise<void>;
  failAssets?: boolean;
  radioGate?: Promise<void>;
  /** The door's sound fails to load. */
  noDoor?: boolean;
  /** Reduced motion is on (default no). */
  reducedMotion?: boolean;
}

/** The door's decoded sound, as the scene's loader returns it. */
const DOOR_BUFFER = { duration: 1, length: 8000, numberOfChannels: 1, sampleRate: 8000 } as unknown as AudioBuffer;

function rig(opts: RigOptions = {}) {
  const ctx = new FakeAudioContext();
  const music = new FakeNode(ctx, 'music bus');
  const sfx = new FakeNode(ctx, 'sfx bus');
  const win = new FakeWin();
  const parent = new FakeParent();
  const seen = {
    renders: 0,
    /** The blur of each frame drawn through the film's lens. */
    bokeh: [] as number[],
    /** The feed of each frame drawn as a camera feed over the whole view instead. */
    overlays: [] as string[],
    /** Frames played with the canvas hidden (a blackout). */
    hiddenFrames: 0,
    /** Shots drawn while the card was up. */
    rendersUnderCard: 0,
    /** The audio clock at the frame the canvas first went black in a shot. */
    blackAt: null as number | null,
    viewDisposed: 0,
    warnings: [] as string[],
    radio: null as Radio | null,
    /** Each time the radio sounded: when, at what level, and over what fade. */
    starts: [] as Array<{ at: number; level: number; fadeIn: number; offset: number }>,
    /** The radio's track time (s) at the first frame a shot drew, null before it sounded. */
    firstRenderTrack: undefined as number | null | undefined,
    doorLoads: 0,
    stage: null as InstanceType<typeof SecurityRoomStage> | null,
    /** Every call the voice was asked to play: which, when (the audio clock) and how it was stopped. */
    calls: [] as Array<{ id: string; at: number; duration: number; gain: number; keyUp?: number; stopped: 'ended' | 'cut' | null }>,
    voiceLoaded: [] as string[],
    voiceDisposed: 0,
    /** Every disposable the room loaded or built, until it is disposed. */
    live: new Map<object, string>(),
  };
  const track = (thing: { addEventListener(type: 'dispose', fn: () => void): void }, name: string): void => {
    if (seen.live.has(thing)) return;
    seen.live.set(thing, name);
    thing.addEventListener('dispose', () => seen.live.delete(thing));
  };
  const trackTree = (root: THREE.Object3D, what: string): void => {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      track(mesh.geometry as never, `${what} geometry ${o.name}`);
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) track(m as never, `${what} material ${m.name}`);
    });
  };
  const room = new SecurityRoom({
    parent: parent as unknown as HTMLElement,
    audio: { ctx: ctx as unknown as BaseAudioContext, out: music as unknown as AudioNode },
    voice: { ctx: ctx as unknown as BaseAudioContext, out: music as unknown as AudioNode },
    sfx: { ctx: ctx as unknown as BaseAudioContext, out: sfx as unknown as AudioNode },
    subtitles: () => opts.subtitles ?? true,
    quality: 'medium',
    reducedMotion: () => opts.reducedMotion ?? false,
    deps: {
      win,
      loadAssets: async (d, signal) => {
        await opts.gate;
        if (opts.failAssets) throw new Error('HTTP 404 for assets/models/squad/priya.glb');
        const assets = await loadSecurityRoomAssets(
          {
            baseUrl: '',
            gltf: async () => ({ loadAsync: async (url: string) => ({ scene: await loadWithoutTextures(new URL(url, PUBLIC)) }) }),
            mocap: async () => {
              const lib = new MocapLibrary(core as unknown as RawMocap);
              lib.addPack('priya', priyaPack as unknown as RawMocap);
              return lib;
            },
            materials: async () => {
              const m = createMaterials(16, 1);
              for (const mat of new Set(Object.values(m))) {
                track(mat as never, `finish ${mat.name}`);
                for (const v of Object.values(mat)) if ((v as THREE.Texture | null)?.isTexture) track(v as never, `finish texture ${mat.name}`);
              }
              return m;
            },
          },
          d,
          signal,
        );
        return assets;
      },
      createStage: (d, assets, draw) => {
        const stage = new SecurityRoomStage(d, assets, draw);
        trackTree(stage.scene, 'stage');
        const feed = stage.feeds.get(d.feed.monitor)!;
        track(feed.raw as never, 'feed raw');
        track(feed.output as never, 'feed output');
        const cctv = stage.feeds.get(CCTV_FEED);
        if (cctv) {
          track(cctv.raw as never, 'cctv raw');
          track(cctv.output as never, 'cctv output');
        }
        return (seen.stage = stage);
      },
      createView: () => ({
        draw: { scene: noop, look: noop },
        compile: async () => undefined,
        render: (focus) => {
          seen.firstRenderTrack ??= seen.radio?.trackTime() ?? null;
          seen.renders++;
          seen.bokeh.push(focus.bokeh);
        },
        overlay: (feed) => {
          seen.firstRenderTrack ??= seen.radio?.trackTime() ?? null;
          seen.renders++;
          seen.overlays.push(feed.id);
        },
        setSize: noop,
        dispose: () => void seen.viewDisposed++,
      }),
      loadRadio: async () => {
        await opts.radioGate;
        return { duration: 64, length: 64 * 8000, numberOfChannels: 2, sampleRate: 8000 } as unknown as AudioBuffer;
      },
      createRadio: (out, deps) =>
        (seen.radio = createSecurityRoomRadio(out, {
          ...deps,
          start: (c, o, b, p) => {
            seen.starts.push({ at: c.currentTime, level: p.level, fadeIn: p.fadeIn, offset: p.offset ?? 0 });
            return startOfficeRadio(c, o, b, p);
          },
        })),
      loadDoor: async () => {
        seen.doorLoads++;
        if (opts.noDoor) throw new Error('HTTP 404 for assets/audio/doors/door-pressure-open.mp3');
        return DOOR_BUFFER;
      },
      createVoice: () => ({
        load: async (lines) => void seen.voiceLoaded.push(...lines.map((l) => l.id)),
        has: (line) => opts.recordings?.has(line.id) ?? true,
        play: (line, gain = 1) => {
          // The recording's length and the radio's closing squelch, as the game's voice reports it.
          const call = { id: line.id, at: ctx.currentTime, duration: callSeconds(line.id), gain, stopped: null as 'ended' | 'cut' | null };
          seen.calls.push(call);
          return { duration: call.duration, stop: (interrupted) => void (call.stopped ??= interrupted ? 'cut' : 'ended') };
        },
        keyUp: (seconds, gain = 1) => {
          // The squelches and the static between them, with the radio's closing squelch, as the game's voice reports it.
          const call = { id: 'keyUp', at: ctx.currentTime, duration: seconds + 0.16, gain, keyUp: seconds, stopped: null as 'ended' | 'cut' | null };
          seen.calls.push(call);
          return { duration: call.duration, stop: (interrupted) => void (call.stopped ??= interrupted ? 'cut' : 'ended') };
        },
        dispose: () => void seen.voiceDisposed++,
      }),
      warn: (m) => void seen.warnings.push(m),
    },
  });
  const canvas = parent.children[0]!;
  /** Play frames until `p` settles (or `limit` frames), the audio clock keeping step. */
  const playOut = async (p: Promise<void>, limit = 2000): Promise<number> => {
    let done = false;
    void p.then(() => (done = true));
    let frames = 0;
    while (!done && frames < limit) {
      const at = ctx.currentTime;
      win.frame();
      ctx.advance(FRAME);
      frames++;
      await settle();
      if (!done && canvas.hidden) {
        seen.hiddenFrames++;
        seen.blackAt ??= at;
      }
    }
    assert.ok(done, 'the shot ended');
    return frames;
  };
  const card = parent.children[1];
  /** Play frames while the card is up (it shows before the shots), and return its opacities. */
  const throughCard = async (): Promise<number[]> => {
    const seenOpacity: number[] = [];
    // The card comes after its black (`prelude.card.before`).
    for (let i = 0; i < 4000 && card?.hidden !== false; i++) {
      win.frame();
      ctx.advance(FRAME);
      await settle();
    }
    assert.equal(card?.hidden, false, 'the card shows');
    while (card && !card.hidden) {
      seenOpacity.push(Number(card.style['opacity']));
      seen.rendersUnderCard = seen.renders;
      win.frame();
      ctx.advance(FRAME);
      await settle();
    }
    return seenOpacity;
  };
  const captions = parent.children[2]!;
  /** Play frames until `done` holds. */
  const playUntil = async (done: () => boolean, limit = 4000): Promise<void> => {
    for (let i = 0; i < limit && !done(); i++) {
      win.frame();
      ctx.advance(FRAME);
      await settle();
    }
    assert.ok(done(), 'reached');
  };
  const staticEl = parent.children[3]!;
  return { room, ctx, music, sfx, win, canvas, card, captions, staticEl, seen, playOut, playUntil, throughCard };
}

/**
 * The prelude as the radio times it: every shot drawn, the last stretched by half a bar at most, then the cut to black on
 * a bar line of the radio's track, and a bar of black before the cards.
 */
function assertOnTheBeat(r: ReturnType<typeof rig>, frames: number): void {
  const shots = preludeSeconds(data.prelude) - data.prelude.black;
  const drawn = r.seen.renders * FRAME;
  assert.ok(Math.abs(drawn - shots) <= OFFICE_RADIO_BARS.bar / 2 + 2 * FRAME, `the shots run ${drawn.toFixed(2)} s, authored ${shots.toFixed(2)}`);
  const track = r.seen.blackAt! - r.seen.starts[0]!.at + r.seen.starts[0]!.offset;
  const offBar = Math.abs(track / OFFICE_RADIO_BARS.bar - Math.round(track / OFFICE_RADIO_BARS.bar)) * OFFICE_RADIO_BARS.bar;
  assert.ok(offBar <= FRAME + 1e-9, `black at ${track.toFixed(3)} s of the track, ${(offBar * 1000).toFixed(0)} ms off its bar line`);
  assert.ok(Math.abs(r.seen.hiddenFrames * FRAME - OFFICE_RADIO_BARS.bar) <= 1.5 * FRAME, `black for ${(r.seen.hiddenFrames * FRAME).toFixed(2)} s, a bar`);
  assert.ok(Math.abs(frames - r.seen.renders - r.seen.hiddenFrames) <= 2, 'nothing drawn in the blackout');
}

test('ready: the prelude shows its card on black, cuts in on its first frame, plays its shots and a blackout, and cuts out; the mid-roll plays from the same framing', async () => {
  const r = rig();
  assert.equal(r.canvas.className, 'credits-scene');
  assert.equal(r.canvas.hidden, true, 'nothing shows until a shot plays');
  r.room.carry.start(0.5);
  await r.room.prepare();
  assert.equal(r.room.state, 'ready');
  const ac = new AbortController();
  const prelude = r.room.prelude(ac.signal);
  // First the card naming the room, on black: it fades in, holds and fades out before any shot is drawn.
  assert.equal(r.room.fadeIn, undefined, 'the credits cut to black, with no fade from the platform');
  assert.equal(r.card!.children[0]!.textContent, data.prelude.card!.title);
  const opacity = await r.throughCard();
  assert.equal(r.seen.rendersUnderCard, 0, 'no shot under the card');
  assert.ok(Math.abs(opacity.length * FRAME - data.prelude.card!.seconds) < 0.1, `the card up for ${(opacity.length * FRAME).toFixed(2)} s`);
  assert.ok(opacity[0]! < 0.1 && Math.max(...opacity) === 1 && opacity.at(-1)! < 0.1, 'it fades in and out');
  await r.playUntil(() => r.seen.renders > 0);
  assert.equal(r.canvas.hidden, false, 'the canvas shows once its first frame is drawn');
  const frames = await r.playOut(prelude);
  assertOnTheBeat(r, frames);
  assert.ok(r.seen.bokeh.every((b) => b === 0), 'no depth of field');
  assert.deepEqual(r.seen.overlays, [], 'the prelude is the film\'s lens, never the office camera');
  const preludeHidden = r.seen.hiddenFrames;
  assert.equal(r.canvas.hidden, true, 'a hard cut out');
  assert.ok(r.room.midRoll, 'the snap-cut is offered');
  assert.equal(r.room.midRoll!.at, data.midRoll.at);
  const mid = r.room.midRoll!.play(ac.signal);
  assert.equal(r.canvas.hidden, false);
  const midFrames = await r.playOut(mid);
  assert.equal(r.seen.hiddenFrames, preludeHidden, 'the mid-roll has no blackout');
  assert.ok(r.seen.overlays.length > 0 && r.seen.overlays.every((id) => id === CCTV_FEED), 'the snap-cut is seen through the office camera');
  assert.equal(r.seen.stage!.feeds.get(CCTV_FEED)!.look, 'surveillance', 'in its dark look');
  assert.ok(Math.abs(midFrames * FRAME - midRollSeconds(data.midRoll)) <= OFFICE_RADIO_BARS.bar / 2 + 0.1, 'the shot runs its length, fitted by half a bar at most');
  assert.equal(r.seen.radio!.state, 'playing', 'the radio carried on through both shots');
  assert.ok(r.seen.live.size > 100, `${r.seen.live.size} things loaded and built`);
  r.room.carry.fadeOut(3);
  r.room.dispose();
  assert.deepEqual([...r.seen.live.values()], [], 'everything the room loaded and built is freed');
  assert.equal(r.seen.viewDisposed, 1);
  assert.equal(r.canvas.removed, true);
  assert.equal(r.seen.radio!.state, 'fading', 'disposing leaves the radio to finish its fade');
  assert.equal(r.win.pending, 0);
  assert.equal(r.win.resizeListeners, 0);
});

test('not ready at the cut: black with the radio playing until it is, then the whole prelude', async () => {
  const gate = deferred();
  const r = rig({ gate: gate.promise });
  r.room.carry.start(0.5);
  void r.room.prepare().catch(noop);
  await settle(() => r.seen.radio!.state === 'playing');
  const ac = new AbortController();
  let done = false;
  const prelude = r.room.prelude(ac.signal).then(() => void (done = true));
  for (let i = 0; i < 30; i++) {
    r.win.frame();
    await settle();
  }
  assert.equal(r.room.state, 'loading');
  assert.equal(r.seen.renders, 0);
  assert.equal(r.canvas.hidden, true, 'black: the overlay shows through');
  assert.equal(done, false, 'the credits wait');
  gate.resolve();
  await r.throughCard();
  await r.playUntil(() => r.seen.renders > 0);
  const frames = await r.playOut(prelude);
  assertOnTheBeat(r, frames);
  r.room.dispose();
  assert.deepEqual([...r.seen.live.values()], []);
});

test('a load that fails: no shot, no snap-cut, no error on screen, and the radio plays on', async () => {
  const r = rig({ failAssets: true });
  r.room.carry.start(0.5);
  await assert.rejects(r.room.prepare());
  assert.equal(r.room.state, 'failed');
  assert.equal(r.room.midRoll, undefined, 'the roll runs without the snap-cut');
  await r.room.prelude(new AbortController().signal);
  assert.equal(r.seen.renders, 0);
  assert.equal(r.canvas.hidden, true);
  assert.equal(r.seen.warnings.length, 1, 'one console warning');
  await settle(() => r.seen.radio!.state === 'playing');
  r.room.carry.fadeOut(3);
  r.room.dispose();
  assert.equal(r.seen.radio!.state, 'fading');
});

test('a load still running at the snap-cut: the roll goes on without it', async () => {
  const gate = deferred();
  const r = rig({ gate: gate.promise });
  void r.room.prepare().catch(noop);
  await settle();
  assert.equal(r.room.state, 'loading');
  await r.room.midRoll!.play(new AbortController().signal);
  assert.equal(r.seen.renders, 0, 'nothing drawn, nothing waited for');
  r.room.dispose();
  gate.resolve();
  await settle();
  assert.deepEqual([...r.seen.live.values()], [], 'what arrives after the close is freed at once');
});

test('loading that never ends gives up at the ceiling, and the credits go on', async () => {
  const r = rig({ gate: new Promise<void>(() => undefined) });
  void r.room.prepare().catch(noop);
  let done = false;
  void r.room.prelude(new AbortController().signal).then(() => (done = true));
  await r.throughCard();
  r.win.frame(PREPARE_CEILING_MS / 1000 + 0.1);
  await settle(() => done);
  assert.equal(r.seen.renders, 0);
  r.room.dispose();
});

for (const shot of ['prelude', 'midRoll'] as const) {
  test(`Escape during the ${shot === 'prelude' ? 'pre-credits shot' : 'snap-cut'}: the shot stops, the radio fades, everything is freed`, async () => {
    const r = rig();
    r.room.carry.start(0.5);
    await r.room.prepare();
    await settle(() => r.seen.radio!.state === 'playing');
    const ac = new AbortController();
    const playing = shot === 'prelude' ? r.room.prelude(ac.signal) : r.room.midRoll!.play(ac.signal);
    if (shot === 'prelude') {
      await r.throughCard();
      await r.playUntil(() => r.seen.renders > 0);
    }
    for (let i = 0; i < 60; i++) {
      r.win.frame();
      await settle();
    }
    assert.equal(r.canvas.hidden, false);
    assert.ok(r.seen.live.size > 100);
    const drawn = r.seen.renders;
    // What the credits do on a close: abort the shot, fade the carry, free the scene.
    ac.abort();
    await playing;
    assert.equal(r.canvas.hidden, true);
    r.room.carry.fadeOut(3);
    r.room.dispose();
    r.win.frame();
    assert.equal(r.seen.renders, drawn, 'no frame after the close');
    assert.equal(r.win.pending, 0);
    assert.deepEqual([...r.seen.live.values()], []);
    assert.equal(r.seen.radio!.state, 'fading');
    assert.equal(r.seen.stage!.priya.group.parent, null, 'Priya\'s body freed');
  });
}

test('the radio: a start before the track decodes comes in when it does, faded from the start it was asked', async () => {
  const radioGate = deferred();
  const r = rig({ radioGate: radioGate.promise });
  r.room.carry.start(0.5);
  await settle();
  assert.equal(r.seen.radio!.state, 'waiting');
  r.ctx.advance(0.3);
  radioGate.resolve();
  await settle(() => r.seen.radio!.state === 'playing');
  assert.deepEqual(r.seen.starts.map((x) => x.level), [OFFICE_RADIO_LEVEL]);
  const [late] = r.seen.starts;
  assert.ok(Math.abs(late!.at + late!.fadeIn - 0.5) < 1e-6, `the fade ends where it was asked to (${late!.at} + ${late!.fadeIn})`);
  r.room.dispose();
  assert.equal(r.seen.radio!.state, 'fading', 'freed without a fade-out, it fades quickly');
});

test('the radio: closed before it ever started, it never starts', async () => {
  const radioGate = deferred();
  const r = rig({ radioGate: radioGate.promise });
  r.room.carry.start(0.5);
  r.room.carry.fadeOut(3);
  r.room.dispose();
  radioGate.resolve();
  await settle();
  assert.equal(r.seen.radio!.state, 'done');
  assert.equal(r.ctx.nodes.filter((n) => n instanceof FakeSource).length, 0);
  assert.deepEqual(r.seen.starts, []);
});

// ep02-security-room-hails D2-D5, D9-D13: Heins's calls over the desk radio, made from each shot's cues and the roll's, captioned.

/** Run the prelude to the point its first shot is drawn: the card is over and the shot clock starts. */
async function startPrelude(r: ReturnType<typeof rig>) {
  r.room.carry.start(0.5);
  await r.room.prepare();
  await settle(() => r.seen.radio!.state === 'playing');
  // The credits cut to the card as the radio's lead-in ends.
  r.ctx.advance(0.5);
  const ac = new AbortController();
  const playing = r.room.prelude(ac.signal);
  await r.throughCard();
  await r.playUntil(() => r.seen.renders > 0);
  return { ac, playing, shotStart: r.ctx.currentTime };
}

/** Play on to the cut to black (the first frame the canvas hides) and return the audio clock then. */
async function toTheCut(r: ReturnType<typeof rig>): Promise<number> {
  await r.playUntil(() => r.canvas.hidden);
  return r.ctx.currentTime;
}

test('the prelude: only the cued recording is loaded, and no call is made over the desk, the hand or the zoom', async () => {
  const r = rig();
  const { playing } = await startPrelude(r);
  assert.deepEqual(r.seen.voiceLoaded.sort(), ['secroom_heins_02'], 'the one cued recording (over the credits), not the retired ones');
  assert.equal(r.captions.hidden, true, 'no caption before the first call');
  assert.equal(data.prelude.lines.length, 0, 'the shots carry no call');
  await r.playUntil(() => r.seen.renders > 200);
  assert.deepEqual(r.seen.calls, [], 'only the music, over the desk, the hand and the zoom');
  assert.equal(r.captions.hidden, true);
  assert.equal(r.canvas.hidden, false, 'the picture is still on the monitor, before the cut to black');
  await r.playOut(playing);
  assert.equal(r.seen.radio!.state, 'playing', 'the music was not touched by the calls');
  r.room.carry.fadeOut(3);
  r.room.dispose();
  assert.equal(r.seen.voiceDisposed, 1, 'the voice and its recordings are freed with the scene');
  assert.equal(r.captions.removed, true);
});

test('over the credits: the radio call is made at its cue after the cut to black, later than the first card, captioned with the canvas hidden', async () => {
  const r = rig();
  const { playing } = await startPrelude(r);
  let preludeDone = false;
  void playing.then(() => (preludeDone = true));
  const cut = await toTheCut(r);
  const [danny] = data.roll.lines;
  assert.equal(danny!.id, 'secroom_heins_02');
  assert.ok(danny!.at >= 5, 'well after the first card shows');
  assert.equal(r.seen.calls.some((c) => c.id === danny!.id), false, 'not before its time');
  await r.playUntil(() => r.seen.calls.some((c) => c.id === danny!.id));
  const call = r.seen.calls.find((c) => c.id === danny!.id)!;
  assert.ok(Math.abs(call.at - cut - danny!.at) <= 3 * FRAME, `at ${(call.at - cut).toFixed(2)} s after the cut, authored ${danny!.at}`);
  assert.equal(call.gain, danny!.gain);
  assert.equal(preludeDone, true, 'the black is over: the overlay shows the first card');
  assert.equal(r.canvas.hidden, true, 'nothing of the room is drawn');
  assert.equal(r.captions.hidden, false);
  assert.equal(r.captions.text, captionOf(danny!.id!), 'captioned over the cards');
  await r.playUntil(() => call.stopped !== null);
  assert.equal(call.stopped, 'ended');
  assert.equal(r.captions.hidden, true, 'the caption goes with the line');
  assert.equal(r.win.pending, 0, 'the roll\'s clock has stopped');
  assert.equal(r.seen.radio!.state, 'playing');
  r.room.carry.fadeOut(3);
  r.room.dispose();
});

test('over the credits: with subtitles off the call is made and nothing is captioned; a recording that did not load leaves it silent', async () => {
  const quiet = rig({ subtitles: false });
  const a = await startPrelude(quiet);
  const cut = await toTheCut(quiet);
  const shown: boolean[] = [];
  await quiet.playUntil(() => {
    shown.push(quiet.captions.hidden);
    return quiet.seen.calls.some((c) => c.id === 'secroom_heins_02' && c.stopped === 'ended');
  });
  assert.ok(shown.every(Boolean), 'the caption never showed');
  assert.ok(quiet.ctx.currentTime - cut > data.roll.lines[0]!.at);
  void a;
  quiet.room.dispose();

  const missing = rig({ recordings: new Set(['secroom_heins_04']) });
  await startPrelude(missing);
  const cut2 = await toTheCut(missing);
  let captioned = '';
  await missing.playUntil(() => {
    captioned += missing.captions.text;
    return missing.ctx.currentTime - cut2 > data.roll.lines[0]!.at + 3;
  });
  assert.deepEqual(missing.seen.calls.map((c) => c.id), [], 'the call was never made');
  assert.equal(captioned, '', 'and never captioned');
  assert.equal(missing.seen.warnings.length, 0, 'no error on screen or in the console');
  missing.room.dispose();
});

test('a call that is more than a moment late is skipped, and the roll goes on', async () => {
  const r = rig();
  const { playing } = await startPrelude(r);
  const cut = await toTheCut(r);
  await r.playUntil(() => r.ctx.currentTime - cut >= data.roll.lines[0]!.at - 0.5);
  // A stall: the audio clock runs on past the cue before the next frame.
  r.ctx.advance(1);
  r.win.frame();
  await settle();
  assert.equal(r.seen.calls.length, 0, 'the call is not made late');
  await r.playOut(playing);
  for (let i = 0; i < 600; i++) {
    r.win.frame();
    r.ctx.advance(FRAME);
  }
  assert.equal(r.seen.calls.length, 0);
  r.room.dispose();
});

test("the snap-cut's office camera loses its signal over its last moments (its own pale green static, not the grey overlay), with the radio squelch as it starts, then cuts to black", async () => {
  const r = rig();
  r.room.carry.start(0.5);
  await r.room.prepare();
  assert.equal(r.staticEl.className, 'credits-scene-static');
  assert.equal(r.staticEl.hidden, true, 'no static at first');
  const ac = new AbortController();
  const mid = r.room.midRoll!.play(ac.signal);
  let captioned = false;
  let staticBefore = false;
  await r.playUntil(() => {
    captioned ||= !r.captions.hidden;
    staticBefore ||= !r.staticEl.hidden && !r.seen.calls.some((c) => c.id === 'keyUp');
    return r.seen.calls.some((c) => c.id === 'keyUp');
  });
  const call = r.seen.calls.find((c) => c.id === 'keyUp')!;
  assert.equal(r.seen.calls.length, 1, 'the one squelch, and no other call in the snap-cut');
  assert.equal(call.gain, 1);
  assert.equal(r.staticEl.hidden, true, 'no grey static over the picture');
  assert.equal(r.seen.stage!.feeds.get(CCTV_FEED)!.state, 'static', 'the office camera has lost its signal as it sounds');
  assert.equal(r.seen.overlays.at(-1), CCTV_FEED, 'still drawn through the camera');
  const begun = r.ctx.currentTime;
  const frames = await r.playOut(mid);
  assert.ok(Math.abs(frames * FRAME - 0.45) <= 4 * FRAME, `${(frames * FRAME).toFixed(2)} s of static, then the cut`);
  assert.equal(call.stopped, null, 'the squelch ran its course before the cut: nothing is cut off');
  assert.ok(r.ctx.currentTime - begun < 0.6);
  assert.equal(captioned, false, 'a squelch and static have no caption');
  assert.equal(r.staticEl.hidden, true, 'nothing over the black');
  assert.equal(r.canvas.hidden, true);
  r.room.dispose();
  assert.equal(r.staticEl.removed, true);
});

test('under reduced motion the snap-cut keeps its squelch but draws no static', async () => {
  const r = rig({ reducedMotion: true });
  r.room.carry.start(0.5);
  await r.room.prepare();
  const mid = r.room.midRoll!.play(new AbortController().signal);
  let shown = false;
  await r.playUntil(() => {
    shown ||= !r.staticEl.hidden;
    return r.seen.calls.some((c) => c.id === 'keyUp');
  });
  await r.playOut(mid);
  assert.equal(shown, false, 'no flicker');
  assert.equal(r.seen.calls.length, 1, 'the squelch still sounds');
  r.room.dispose();
});

for (const shot of ['roll', 'midRoll'] as const) {
  const what = { roll: 'the radio call over the credits', midRoll: "the snap-cut's key-up" }[shot];
  test(`Escape during ${what}: the voice is cut, the caption goes, nothing plays on`, async () => {
    const r = rig();
    r.room.carry.start(0.5);
    await r.room.prepare();
    await settle(() => r.seen.radio!.state === 'playing');
    const ac = new AbortController();
    r.ctx.advance(0.5);
    const playing = shot === 'midRoll' ? r.room.midRoll!.play(ac.signal) : r.room.prelude(ac.signal);
    if (shot !== 'midRoll') {
      await r.throughCard();
      await r.playUntil(() => r.seen.renders > 0);
    }
    if (shot === 'roll') await toTheCut(r);
    const wanted = { roll: 'secroom_heins_02', midRoll: 'keyUp' }[shot];
    await r.playUntil(() => r.seen.calls.some((c) => c.id === wanted));
    assert.equal(r.captions.hidden, shot === 'midRoll', shot === 'midRoll' ? 'a key-up has no caption' : 'mid-call');
    // What the credits do on a close: abort what plays, fade the carry, free the scene.
    ac.abort();
    await playing;
    assert.equal(r.seen.calls.find((c) => c.id === wanted)!.stopped, 'cut', 'the voice is cut off');
    assert.equal(r.captions.hidden, true);
    r.room.carry.fadeOut(3);
    r.room.dispose();
    const made = r.seen.calls.length;
    for (let i = 0; i < 1200; i++) {
      r.win.frame();
      r.ctx.advance(FRAME);
    }
    assert.equal(r.seen.calls.length, made, 'no further call after the close');
    assert.equal(r.seen.voiceDisposed, 1);
    assert.equal(r.win.pending, 0);
  });
}

test('Escape over the cards after the prelude ended: the roll\'s clock stops with the close and the call is not made', async () => {
  const r = rig();
  const { ac, playing } = await startPrelude(r);
  await toTheCut(r);
  await r.playOut(playing);
  assert.equal(r.win.pending > 0, true, 'the roll\'s clock is running over the cards');
  ac.abort();
  assert.equal(r.win.pending, 0, 'and stops at once');
  r.room.carry.fadeOut(3);
  r.room.dispose();
  for (let i = 0; i < 600; i++) {
    r.win.frame();
    r.ctx.advance(FRAME);
  }
  assert.deepEqual(r.seen.calls.map((c) => c.id), [], 'no call was made');
});

test('the snap-cut ends on a downbeat of the radio, and the roll comes back with no fade', async () => {
  const r = rig();
  r.room.carry.start(0.5);
  await r.room.prepare();
  await settle(() => r.seen.radio!.state === 'playing');
  // Start the shot off the bar, as a roll that reaches its point at any moment would.
  r.ctx.advance(0.37);
  const ac = new AbortController();
  const mid = r.room.midRoll!.play(ac.signal);
  const begin = r.seen.radio!.trackTime()!;
  await r.playOut(mid);
  const end = r.seen.radio!.trackTime()!;
  const off = Math.abs(end / OFFICE_RADIO_BARS.bar - Math.round(end / OFFICE_RADIO_BARS.bar)) * OFFICE_RADIO_BARS.bar;
  assert.ok(off <= 2 * FRAME + 1e-9, `cut back to the roll ${(off * 1000).toFixed(0)} ms off a bar line (shot ${begin.toFixed(2)} to ${end.toFixed(2)} s of the track)`);
  assert.equal(r.canvas.hidden, true, 'a hard cut out');
  assert.ok(r.seen.calls.every((c) => c.stopped !== 'cut'), 'no call was cut off by the cut');
  r.room.dispose();
});

// ep02-security-room-hails D13: the cut to the card lands on a downbeat, the card runs two bars, and the room follows on the next one.

test('the carried radio starts a bar less its lead-in into the track, so the cut half a second later is on a bar line', async () => {
  const r = rig();
  r.room.carry.start(0.5);
  await settle(() => r.seen.radio!.state === 'playing');
  assert.deepEqual(r.seen.starts.map((x) => [x.fadeIn, x.offset]), [[0.5, OFFICE_RADIO_BARS.bar - 0.5]]);
  r.ctx.advance(0.5);
  assert.ok(Math.abs(r.seen.radio!.trackTime()! - OFFICE_RADIO_BARS.bar) < 1e-9, 'on the first bar line when the lead-in is over');
  r.room.dispose();
});

test('a track that decodes late still has the cut on a bar line, at the moment the lead-in was to end', async () => {
  const radioGate = deferred();
  const r = rig({ radioGate: radioGate.promise });
  r.room.carry.start(0.5);
  r.ctx.advance(0.3);
  radioGate.resolve();
  await settle(() => r.seen.radio!.state === 'playing');
  const [late] = r.seen.starts;
  assert.ok(Math.abs(late!.offset - (OFFICE_RADIO_BARS.bar - 0.2)) < 1e-9, `${late!.offset} s in`);
  r.ctx.advance(0.2);
  assert.ok(Math.abs(r.seen.radio!.trackTime()! - OFFICE_RADIO_BARS.bar) < 1e-9, 'the cut, 0.5 s after it was asked, is on the bar line');
  r.room.dispose();
});

for (const offBar of [0, 0.37]) {
  test(`the card runs two bars from the cut and the first shot cuts in on the next downbeat${offBar ? ' (a hitch has put it off the beat)' : ''}`, async () => {
    const r = rig();
    r.room.carry.start(0.5);
    await r.room.prepare();
    await settle(() => r.seen.radio!.state === 'playing');
    // The credits cut to the card as the lead-in ends: the track is on a bar line (and a hitch may have put it off).
    r.ctx.advance(0.5 + offBar);
    const cutAt = r.seen.radio!.trackTime()!;
    assert.ok(Math.abs(cutAt - OFFICE_RADIO_BARS.bar - offBar) < 1e-9);
    const prelude = r.room.prelude(new AbortController().signal);
    const opacity = await r.throughCard();
    assert.ok(Math.abs(opacity.length * FRAME - 2 * OFFICE_RADIO_BARS.bar) < 0.1, `the card up for ${(opacity.length * FRAME).toFixed(2)} s, two bars`);
    await r.playUntil(() => r.seen.renders > 0);
    const first = r.seen.firstRenderTrack!;
    const off = Math.abs(first / OFFICE_RADIO_BARS.bar - Math.round(first / OFFICE_RADIO_BARS.bar)) * OFFICE_RADIO_BARS.bar;
    assert.ok(off <= 2 * FRAME, `the room first drawn ${first.toFixed(3)} s into the track, ${(off * 1000).toFixed(0)} ms off a bar line`);
    // On the beat the card ends on, the shot follows at once; off it, on the next bar line.
    const expected = cutAt + (data.prelude.card!.before ?? 0) + 2 * OFFICE_RADIO_BARS.bar + (offBar ? OFFICE_RADIO_BARS.bar - offBar : 0);
    assert.ok(Math.abs(first - expected) <= 3 * FRAME, `${first.toFixed(2)} s, expected ${expected.toFixed(2)} s`);
    r.room.dispose();
    await prelude;
  });
}

// ep02-security-room-hails D11: the station door a bar before the snap-cut.

/** The door's sound sources the scene has started. */
const doorSources = (r: ReturnType<typeof rig>): FakeSourceT[] => r.ctx.nodes.filter((n): n is FakeSourceT => n instanceof FakeSource && n.buffer === DOOR_BUFFER);

test('the door: loaded with the room, played from the roll\'s lead-in through a low-pass and a quiet gain on the sfx bus, and freed with the scene', async () => {
  const r = rig();
  r.room.carry.start(0.5);
  await r.room.prepare();
  assert.equal(r.seen.doorLoads, 1, 'fetched once, with the room');
  const lead = r.room.midRoll!.lead!;
  assert.equal(lead.seconds, OFFICE_RADIO_BARS.bar * 1.5, 'a bar and a half before the snap-cut');
  assert.equal(doorSources(r).length, 0, 'nothing before the lead-in');
  lead.cue();
  const [door] = doorSources(r);
  assert.ok(door, 'the door sounds');
  assert.notEqual(door!.started, null);
  const muffle = [...door!.outputs][0] as unknown as { kind: string; type: string; frequency: { value: number } };
  assert.deepEqual([muffle.kind, muffle.type], ['biquad', 'lowpass'], 'muffled, as heard from another room');
  assert.ok(muffle.frequency.value >= 1500 && muffle.frequency.value <= 3000, `${muffle.frequency.value} Hz`);
  const level = [...(muffle as unknown as FakeNodeT).outputs][0] as unknown as { kind: string; gain: { value: number }; outputs: Set<FakeNodeT> };
  assert.equal(level.kind, 'gain');
  assert.ok(level.gain.value > 0 && level.gain.value <= 0.5, 'quiet');
  assert.ok(level.outputs.has(r.sfx), 'on the menu engine\'s sfx bus, not the music or the voice bus');
  assert.equal(reaches(door as unknown as FakeNodeT, r.music), false, 'with no radio filter and no music bus');
  // The snap-cut then plays as usual.
  await r.playOut(r.room.midRoll!.play(new AbortController().signal));
  r.room.dispose();
  assert.notEqual(door!.stopAt, null, 'stopped with the scene');
  assert.equal(door!.outputs.size, 0, 'and cut from the graph');
});

test('the door: a close while it sounds stops it; a room that is not ready or a door that did not load stays quiet, the snap-cut unaffected', async () => {
  const sounding = rig();
  await sounding.room.prepare();
  sounding.room.midRoll!.lead!.cue();
  const [door] = doorSources(sounding);
  assert.equal(door!.stopAt, null);
  sounding.room.carry.fadeOut(3);
  sounding.room.dispose();
  assert.notEqual(door!.stopAt, null);

  const gate = deferred();
  const early = rig({ gate: gate.promise });
  void early.room.prepare().catch(noop);
  await settle();
  early.room.midRoll!.lead!.cue();
  assert.equal(doorSources(early).length, 0, 'no room, no door');
  early.room.dispose();
  gate.resolve();
  await settle();

  const lost = rig({ noDoor: true });
  await lost.room.prepare();
  assert.equal(lost.room.state, 'ready');
  lost.room.midRoll!.lead!.cue();
  assert.equal(doorSources(lost).length, 0, 'no door sound to play');
  assert.equal(lost.seen.warnings.length, 1, 'one console warning');
  await lost.playOut(lost.room.midRoll!.play(new AbortController().signal));
  assert.ok(lost.seen.renders > 0, 'the snap-cut plays as authored');
  lost.room.dispose();
});
