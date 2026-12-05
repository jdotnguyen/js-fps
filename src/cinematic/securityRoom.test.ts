import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// ep02-ending-and-credits D2, D4-D6, D8: the Security Room as the credits play it. Its states (loading, ready, failed),
// a cut it is not ready for, a load that fails, Escape in either shot, and the office radio that outlives them.
// Headless: stub 2D canvases (the monitor's screen); the body is Priya's real model without textures.
const noop = (): void => undefined;
const ctx2d = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx2d, style: {} }) };

const { loadWithoutTextures } = await import('../actors/castModelTestKit.ts');
const { MocapLibrary } = await import('../actors/mocap.ts');
const { FakeAudioContext, FakeNode, FakeSource, installFakeWebAudio } = await import('../audio/testing/fakeWebAudio.ts');
const { startOfficeRadio } = await import('../audio/radio.ts');
const { default: core } = await import('../data/mocapCore.ts');
const { default: priyaPack } = await import('../data/cast/priya/mocap.json', { with: { type: 'json' } });
const { createMaterials } = await import('../render/materials.ts');
const { SecurityRoom } = await import('./securityRoom.ts');
const { loadSecurityRoomAssets } = await import('./securityRoomAssets.ts');
const { createSecurityRoomRadio, OFFICE_RADIO_BARS, OFFICE_RADIO_LEVEL } = await import('./securityRoomAudio.ts');
const { SecurityRoomStage } = await import('./securityRoomStage.ts');
const { loadSecurityRoom, midRollSeconds, preludeSeconds } = await import('./securityRoomData.ts');
const { PREPARE_CEILING_MS } = await import('./player.ts');

type Radio = ReturnType<typeof createSecurityRoomRadio>;
type RawMocap = ConstructorParameters<typeof MocapLibrary>[0];

const restoreAudio = installFakeWebAudio();
after(restoreAudio);

const PUBLIC = new URL('../../public/', import.meta.url);
const data = loadSecurityRoom();
const FRAME = 1 / 60;

class FakeCanvas {
  className = '';
  hidden = false;
  removed = false;
  textContent = '';
  readonly style: Record<string, string> = {};
  readonly children: FakeCanvas[] = [];
  append(...c: FakeCanvas[]): void {
    this.children.push(...c);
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
  /** Hold the room's load until this resolves. */
  gate?: Promise<void>;
  failAssets?: boolean;
  radioGate?: Promise<void>;
}

function rig(opts: RigOptions = {}) {
  const ctx = new FakeAudioContext();
  const music = new FakeNode(ctx, 'music bus');
  const win = new FakeWin();
  const parent = new FakeParent();
  const seen = {
    renders: 0,
    /** The blur of each frame drawn. */
    bokeh: [] as number[],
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
    starts: [] as Array<{ at: number; level: number; fadeIn: number }>,
    stage: null as InstanceType<typeof SecurityRoomStage> | null,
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
    quality: 'medium',
    reducedMotion: () => false,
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
        return (seen.stage = stage);
      },
      createView: () => ({
        draw: { scene: noop, look: noop },
        compile: async () => undefined,
        render: (focus) => {
          seen.renders++;
          seen.bokeh.push(focus.bokeh);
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
            seen.starts.push({ at: c.currentTime, level: p.level, fadeIn: p.fadeIn });
            return startOfficeRadio(c, o, b, p);
          },
        })),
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
    await settle(() => card?.hidden === false);
    while (card && !card.hidden) {
      seenOpacity.push(Number(card.style['opacity']));
      seen.rendersUnderCard = seen.renders;
      win.frame();
      ctx.advance(FRAME);
      await settle();
    }
    return seenOpacity;
  };
  return { room, ctx, music, win, canvas, card, seen, playOut, throughCard };
}

/**
 * The prelude as the radio times it: every shot drawn, the last stretched by half a bar at most, then the cut to black on
 * a bar line of the radio's track, and a bar of black before the cards.
 */
function assertOnTheBeat(r: ReturnType<typeof rig>, frames: number): void {
  const shots = preludeSeconds(data.prelude) - data.prelude.black;
  const drawn = r.seen.renders * FRAME;
  assert.ok(Math.abs(drawn - shots) <= OFFICE_RADIO_BARS.bar / 2 + 2 * FRAME, `the shots run ${drawn.toFixed(2)} s, authored ${shots.toFixed(2)}`);
  const track = r.seen.blackAt! - r.seen.starts[0]!.at;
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
  assert.equal(r.room.fadeIn, data.prelude.fadeIn, 'the credits fade to black before it');
  assert.equal(r.card!.children[0]!.textContent, data.prelude.card!.title);
  const opacity = await r.throughCard();
  assert.equal(r.seen.rendersUnderCard, 0, 'no shot under the card');
  assert.ok(Math.abs(opacity.length * FRAME - data.prelude.card!.seconds) < 0.1, `the card up for ${(opacity.length * FRAME).toFixed(2)} s`);
  assert.ok(opacity[0]! < 0.1 && Math.max(...opacity) === 1 && opacity.at(-1)! < 0.1, 'it fades in and out');
  await settle(() => r.seen.renders > 0);
  assert.equal(r.canvas.hidden, false, 'the canvas shows once its first frame is drawn');
  const frames = await r.playOut(prelude);
  assertOnTheBeat(r, frames);
  assert.ok(r.seen.bokeh.every((b) => b === 0), 'no depth of field');
  const preludeHidden = r.seen.hiddenFrames;
  assert.equal(r.canvas.hidden, true, 'a hard cut out');
  assert.ok(r.room.midRoll, 'the snap-cut is offered');
  assert.equal(r.room.midRoll!.at, data.midRoll.at);
  const mid = r.room.midRoll!.play(ac.signal);
  assert.equal(r.canvas.hidden, false);
  const midFrames = await r.playOut(mid);
  assert.equal(r.seen.hiddenFrames, preludeHidden, 'the mid-roll has no blackout');
  assert.ok(Math.abs(midFrames * FRAME - midRollSeconds(data.midRoll)) < 0.1);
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
  await settle(() => r.seen.renders > 0);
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
    if (shot === 'prelude') await r.throughCard();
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
