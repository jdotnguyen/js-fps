// Episode 2's opening cinematic, the Sub Descent (openspec ep02-sub-descent-cinematic, tasks 4.4, 6.3-6.5, 7.2-7.3, 9.2,
// 11.1, 13.1-13.9, 14.1-14.5, 15.1-15.7, 16.1-16.2; specs opening-cinematic and sub-descent-scene). Its data and rules
// (his face hidden until the docking, the pictures never repeating his words, no focus pulls, him sharp while he
// speaks), its clock, the phone's screen, the papers, the scrolling ocean and the station's approach, the set's budgets
// and marks, the last shot's light, and the whole scene played headless: the real loaders, stage, Josh's body, timeline
// and sound graph, with stand-ins for the WebGL picture, the window and the DOM.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { BodyModelLoader } from '../actors/bodyModelLibrary.ts';
import { loadWithoutTextures } from '../actors/castModelTestKit.ts';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { mp3Seconds } from '../audio/mp3TestKit.ts';
import { FakeAudioContext, FakeSource, installFakeWebAudio, reaches, type FakeNode } from '../audio/testing/fakeWebAudio.ts';
import { SAMPLE_URLS } from '../audio/sounds.ts';
import { validate } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep02/cinematic/sub_descent.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep02/dialogue/sub_descent.json' with { type: 'json' };
import core from '../data/mocapCore.ts';
import { posesJson } from '../data/poseFiles.ts';
import { exteriorUniforms } from '../render/fx/exteriorLight.ts';
import { SUB_ONE_SHOTS, TAIL_MAX, validateSubDescent, type SubDescentScene } from '../data/types/cinematic.ts';
import type { createPicture } from './picture.ts';
import type { SceneWindow } from './player.ts';
import { loadSubDescentData, SubDescent } from './subDescent.ts';
import { loadSubDescentAssets, type SubDescentAssets } from './subDescentAssets.ts';
import { CabinSet } from './subDescentCabin.ts';
import { descentCues, DescentOcean } from './subDescentOcean.ts';
import { SWELL } from './subDescentAudio.ts';
import { CallPhone, Earbud, SealedCase } from './subDescentProps.ts';
import { TEXTURE_MAX } from './subDescentTextures.ts';
import { subDescentSchedule } from './subDescentTimeline.ts';
import { blurAt, type FocusSample } from './timeline.ts';

after(installFakeWebAudio());

const PUBLIC = new URL('../../public/', import.meta.url);
const raw = sceneJson as unknown as SubDescentScene;
const names = {
  lines: new Map(chapterJson.lines.map((l) => [l.id, l.speaker])),
  poses: new Set(Object.keys(posesJson.poses)),
  sounds: new Set(Object.keys(SAMPLE_URLS)),
};
const check = (scene: unknown): SubDescentScene => validate(validateSubDescent(names), scene, 'sub_descent.json');
const edit = (change: (s: SubDescentScene) => void): SubDescentScene => {
  const copy = structuredClone(raw);
  change(copy);
  return copy;
};

// ---------------------------------------------------------------- data and rules

test('the rules turn away a scene that breaks them', () => {
  const reveal = raw.shots.at(-1)!;
  const cases: Array<[string, (s: SubDescentScene) => void, RegExp]> = [
    ['a shot outside', (s) => void ((s.shots[0] as { set?: string }).set = 'exterior'), /never leaves the cabin/],
    ['no fade in', (s) => void delete (s.shots[0] as { fadeIn?: number }).fadeIn, /fading in/],
    ['too short', (s) => void (s.cut = s.shots.at(-1)!.start + 0.5 - 10), /./],
    ['the shape outlasts the call', (s) => void (s.cues.shape.duration = 20), /shape's pass/],
    ['a line after the dropout', (s) => void (s.call.dropout = 40), /after the call drops|flicker/],
    ['the flicker far from the dropout', (s) => void (s.cues.flicker.at = s.call.dropout - 3), /flicker/],
    ['the scroll slowing after the docking', (s) => void (s.cues.scroll.slowFrom = s.cues.docking.at + 0.5), /scroll/],
    ['Thalassa armed after the slow', (s) => void (s.cues.station.at = s.cues.scroll.slowFrom + 0.2), /armed/],
    ['the docking before the last shot', (s) => void (s.cues.docking.at = s.shots.at(-2)!.start + 1), /docking/],
    ['his face before the docking', (s) => void (s.shots[3]!.camera = { ...structuredClone(reveal.camera), keys: [structuredClone(reveal.camera.keys[0]!)] }), /shows his face before the last shot/],
    ['no face at the end', (s) => void (s.shots.at(-1)!.camera = { ...structuredClone(s.shots[3]!.camera), keys: [{ ...s.shots[3]!.camera.keys[0]!, t: 0 }] }), /must show his face/],
    ['a one-shot after the cut', (s) => void s.oneShots.push({ at: s.cut + 0.5, sound: 'creak' }), /after the cut to black/],
    ['an unknown sound', (s) => void (s.sounds.ambience = 'noSuchSound'), /sound/],
    ['a long black', (s) => void (s.blackSeconds = TAIL_MAX + 1), /./],
    ['a focus pull', (s) => void s.shots[1]!.focus.keys.push({ t: 1, on: 'eyes', range: 0.1, bokeh: 4 }), /pulls focus/],
    ['a cut just before his line', (s) => void (s.shots.find((x) => x.lines.some((l) => l.id === 'sub_descent_josh_02'))!.lines.find((l) => l.id === 'sub_descent_josh_02')!.at = 0.3), /before "sub_descent_josh_02"/],
    ['a turn to an unknown mark', (s) => void (s.shots.find((x) => x.id === 'glance')!.cast['josh']!.lookTo!.mark = 'nowhere'), /unknown mark/],
    ['a turn past the shot', (s) => void (s.shots.find((x) => x.id === 'glance')!.cast['josh']!.lookTo!.duration = 9), /past the end/],
  ];
  for (const [what, change, message] of cases) assert.throws(() => check(edit(change)), message, what);
});

test('blurAt follows the depth of field shader: sharp at the focus, half blurred at half the range, full past it', () => {
  const focus = { distance: 2, range: 0.4, bokeh: 3 };
  assert.equal(blurAt(focus, 2), 0);
  assert.ok(Math.abs(blurAt(focus, 2.2) - 0.5) < 1e-9);
  assert.ok(Math.abs(blurAt(focus, 1.8) - 0.5) < 1e-9);
  assert.equal(blurAt(focus, 2.4), 1);
  assert.equal(blurAt(focus, 9), 1);
});

// ---------------------------------------------------------------- the set

function count(root: THREE.Object3D): { triangles: number; textures: Set<THREE.Texture> } {
  let triangles = 0;
  const textures = new Set<THREE.Texture>();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh | THREE.InstancedMesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    const tris = (g.index ? g.index.count : g.getAttribute('position').count) / 3;
    triangles += tris * ((mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh).count : 1);
    for (const m of [mesh.material].flat()) for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) textures.add(v as THREE.Texture);
  });
  return { triangles, textures };
}

test('the cabin, its props and the ocean stay inside their budgets, with two shadow casters', () => {
  const cabin = new CabinSet();
  const phone = new CallPhone(() => null);
  const box = new SealedCase();
  const bud = new Earbud();
  const ocean = new DescentOcean(descentCues(raw));
  try {
    const inside = new THREE.Group().add(cabin.group, phone.group, box.group, bud.group);
    const casters: string[] = [];
    cabin.rig.traverse((o) => void ((o as THREE.Light).isLight && o.castShadow && casters.push(o.type)));
    assert.deepEqual(casters, ['SpotLight', 'SpotLight'], 'the panel key and the docking light cast shadows, nothing else');
    assert.ok(cabin.lights.key.castShadow && cabin.lights.docking.castShadow);
    const a = count(inside);
    const b = count(ocean.group);
    // Josh's body is about 40k more (measured in the whole-scene test below).
    assert.ok(a.triangles <= 110_000, `cabin and props: ${a.triangles} triangles`);
    assert.ok(b.triangles <= 100_000, `ocean, shape and station: ${b.triangles} triangles`);
    for (const t of [...a.textures, ...b.textures]) {
      const [w, h] = (t.userData['size'] as [number, number] | undefined) ?? [(t.image as { width?: number } | null)?.width ?? 1, (t.image as { height?: number } | null)?.height ?? 1];
      assert.ok(w <= TEXTURE_MAX && h <= TEXTURE_MAX, `${t.name}: ${w} x ${h}`);
    }
    // Nothing outside is drawn in the cabin's own lights' program set: the ocean adds no three.js light.
    let oceanLights = 0;
    ocean.group.traverse((o) => void ((o as THREE.Light).isLight && oceanLights++));
    assert.equal(oceanLights, 0);
  } finally {
    cabin.dispose();
    phone.dispose();
    box.dispose();
    bud.dispose();
    ocean.dispose();
  }
});

// ---------------------------------------------------------------- the shape's pass and its sound

// ---------------------------------------------------------------- the whole scene, headless

class El {
  className = '';
  textContent = '';
  readonly style: Record<string, string> = {};
  readonly attrs: Record<string, string> = {};
  children: El[] = [];
  parent: El | null = null;
  readonly ownerDocument = { createElement: () => new El() };
  readonly classList = {
    add: (c: string) => void (this.className = `${this.className} ${c}`.trim()),
    remove: (c: string) => void (this.className = this.className.split(' ').filter((x) => x !== c).join(' ')),
  };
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

async function settle(done?: () => boolean): Promise<void> {
  for (let i = 0; i < (done ? 2000 : 5); i++) {
    if (done?.()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  if (done) assert.ok(done(), 'timed out');
}

function rig(opts: { reducedFlashing?: boolean; failClip?: string } = {}) {
  const ctx = new FakeAudioContext();
  const out = new GainNode(ctx as unknown as AudioContext) as unknown as FakeNode;
  const win = new FakeWindow();
  const parent = new El();
  const canvas = new El();
  const seen = {
    assets: null as SubDescentAssets | null,
    scene: null as THREE.Scene | null,
    frames: [] as FocusSample[],
    picturesMade: 0,
    picturesDisposed: 0,
    /** What was visible at each frame drawn: the cabin, the ocean and Thalassa. */
    shown: [] as Array<{ cabin: boolean; ocean: boolean; station: boolean }>,
    revealed: [] as Array<{ cabin: boolean; ocean: boolean; shape: boolean; station: boolean }>,
    /** The lights the renderer would count at each compile and frame (three.js builds a program per light set). */
    lights: [] as string[],
    /** Meshes the warm-up's unseen frame would leave out for being off camera (their buffers then upload on a later cut). */
    culledAtWarm: [] as number[],
  };
  const lightSet = (): string => {
    const lights: string[] = [];
    seen.scene?.traverseVisible((o) => {
      if ((o as THREE.Light).isLight) lights.push(`${o.type}${(o as THREE.Light).castShadow ? '+shadow' : ''}`);
    });
    return lights.sort().join(',');
  };
  const loader: BodyModelLoader = { loadAsync: async (url) => ({ scene: await loadWithoutTextures(new URL(url, PUBLIC)) }) };
  const visible = (name: string): boolean => {
    const o = seen.scene?.getObjectByName(name);
    return o ? o.visible : false;
  };
  const fakePicture: typeof createPicture = (_surface, _quality, scene) => {
    seen.picturesMade++;
    seen.scene = scene;
    return {
      renderer: { setRenderTarget: () => undefined, render: () => undefined },
      compile: async () => {
        seen.revealed.push({ cabin: visible('sub-cabin'), ocean: visible('descent-ocean'), shape: visible('the-shape'), station: visible('thalassa') });
        seen.lights.push(lightSet());
        let culled = 0;
        scene.traverseVisible((o) => void (o.frustumCulled && ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) && culled++));
        seen.culledAtWarm.push(culled);
      },
      render: (focus) => {
        seen.frames.push(focus);
        seen.shown.push({ cabin: visible('sub-cabin'), ocean: visible('descent-ocean'), station: visible('thalassa') });
        seen.lights.push(lightSet());
      },
      setSize: () => undefined,
      dispose: () => void seen.picturesDisposed++,
    };
  };
  const renderer = { domElement: canvas } as unknown as THREE.WebGLRenderer;
  const scene = new SubDescent({
    renderer,
    audio: { ctx: ctx as unknown as AudioContext, out: out as unknown as AudioNode, volumes: { voice: 0.9, music: 0.5, sfx: 0.7 } },
    quality: 'medium',
    reducedMotion: () => false,
    reducedFlashing: () => opts.reducedFlashing ?? false,
    subtitles: () => true,
    parent: parent as unknown as HTMLElement,
    deps: {
      win,
      createPicture: fakePicture,
      loadAssets: async (files, signal) =>
        (seen.assets = await loadSubDescentAssets(
          {
            baseUrl: '',
            gltf: async () => loader,
            mocap: async () => new MocapLibrary(core as unknown as RawMocapFile),
            audio: async (url) => {
              if (opts.failClip && url.includes(opts.failClip)) throw new Error(`HTTP 404 for ${url}`);
              return { url, duration: url.includes('/vo/') ? mp3Seconds(new URL(url, PUBLIC)) : 3 } as unknown as AudioBuffer;
            },
          },
          files,
          signal,
        )),
    },
  });
  const sources = (part: string): FakeSource[] => ctx.nodes.filter((n): n is FakeSource => n instanceof FakeSource && ((n.buffer as { url?: string }).url ?? '').includes(part));
  const runTo = async (time: number, step = 0.25): Promise<void> => {
    const t0 = 0.1;
    while (ctx.currentTime < t0 + time - 1e-9) {
      ctx.advance(Math.min(step, t0 + time - ctx.currentTime));
      win.runFrames();
    }
    await settle();
  };
  return { scene, ctx, out, win, parent, canvas, seen, sources, runTo };
}

function assertFreed(r: ReturnType<typeof rig>): void {
  r.win.runTimers(1000);
  assert.equal(r.parent.children.length, 0, 'the overlay is gone');
  assert.equal(r.canvas.className, '', 'the borrowed canvas is put back under the black');
  assert.equal(r.win.frames.size, 0, 'no frame is pending');
  assert.equal(r.win.timers.size, 0, 'no timer is pending');
  assert.equal(r.win.listeners.size, 0, 'no listener is left');
  assert.equal(r.seen.picturesDisposed, r.seen.picturesMade, 'every picture is disposed');
  if (r.seen.assets) {
    assert.equal(r.seen.assets.bodies.get('josh'), undefined, 'Josh\'s model is freed');
    assert.equal(r.seen.assets.clips.lines.size, 0, 'the voice clips are dropped');
  }
  for (const node of r.ctx.nodes) {
    if (node === r.ctx.destination || node === r.out) continue;
    assert.equal(reaches(node, r.out), false, `a ${node.kind} node still reaches the output`);
    if (node instanceof FakeSource) assert.notEqual(node.stopAt, null, 'every source was stopped');
  }
}

/** Every disposable in the scene now, with whether it has been disposed since. */
function watch(r: ReturnType<typeof rig>): () => string[] {
  const live = new Map<object, string>();
  const track = (thing: THREE.BufferGeometry | THREE.Material | THREE.Texture, label: string): void => {
    if (live.has(thing)) return;
    live.set(thing, label);
    (thing as THREE.EventDispatcher<{ dispose: object }>).addEventListener('dispose', () => live.delete(thing));
  };
  r.seen.scene!.traverse((o) => {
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
    if (!mesh.isMesh && !(o as THREE.Points).isPoints) return;
    track(mesh.geometry, `geometry of ${o.name || o.parent?.name}`);
    for (const m of [mesh.material].flat()) {
      track(m, `material ${m.name} of ${o.name || o.parent?.name}`);
      for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture) track(v as THREE.Texture, `texture of ${m.name}`);
      const uniforms = (m as THREE.ShaderMaterial).uniforms ?? {};
      for (const u of Object.values(uniforms)) if ((u.value as THREE.Texture | null)?.isTexture) track(u.value as THREE.Texture, `uniform texture of ${m.name}`);
    }
  });
  return () => [...live.values()];
}


test('the whole scene: one set drawn whole, the warm-up sees everything, the beds from first picture to cut, and all of it freed', async () => {
  // The station's exterior uniforms, which the ocean writes while it plays, as the session left them.
  const station = { water: exteriorUniforms.uWaterColor.value.getHex(), density: exteriorUniforms.uWaterDensity.value, lamps: exteriorUniforms.uLampCount.value };
  const r = rig();
  const abort = new AbortController();
  const done = r.scene.play(abort.signal);
  await settle(() => r.win.frames.size > 0);
  const left = watch(r);
  assert.ok(left().length > 60, `watching ${left().length} resources`);
  assert.deepEqual(r.seen.revealed, [{ cabin: true, ocean: true, shape: true, station: true }], 'the warm-up compiles the cabin, the ocean, the shape and Thalassa');
  assert.deepEqual(r.seen.culledAtWarm, [0], 'the warm-up draws everything, on camera or not');
  assert.equal(r.canvas.className, 'cinematic-picture', 'the borrowed canvas is raised over the black');

  const plan = subDescentSchedule(raw);
  await r.runTo(raw.cut - 0.1);
  assert.ok(r.seen.shown.length > 100);
  // Every frame draws the one set, the cabin and the ocean together; Thalassa only once armed (and in the warm-up).
  assert.ok(r.seen.shown.every((s) => s.cabin && s.ocean), 'the cabin and the ocean in every frame');
  // Every frame counts the lights the warm-up compiled with, so no shot builds a program of its own.
  assert.deepEqual([...new Set(r.seen.lights)], [r.seen.lights[0]], 'one light set from the first frame to the last');

  // Every line is played; every sound the scene names is played, but a one-shot no cue uses (the ballast hiss, cut
  // after the user's note, 2026-12-03).
  for (const { id } of plan.lines) assert.equal(r.sources(`/vo/${id}.mp3`).length, 1, id);
  const cued = new Set<string>(raw.oneShots.map((o) => o.sound));
  for (const [role, name] of Object.entries(raw.sounds)) {
    if ((SUB_ONE_SHOTS as readonly string[]).includes(role) && !cued.has(role)) continue;
    const urls = [SAMPLE_URLS[name as keyof typeof SAMPLE_URLS]].flat();
    assert.ok(urls.some((url) => r.sources(url).length > 0), `${name} is heard`);
  }
  // The beds run from the first picture and stop dead on the cut; the clamps start on it.
  const t0 = 0.1;
  for (const bed of ['sub-deep-sea', 'sub-motor-hum', 'sub-hull-water']) {
    const [s, more] = r.sources(bed);
    assert.ok(s && !more, `${bed} plays once`);
    assert.ok(Math.abs(s.started![0]! - (t0 + plan.pictureAt)) < 1e-6, `${bed} starts with the first picture`);
    assert.ok(s.loop, `${bed} loops`);
    assert.ok(s.stopAt! <= t0 + raw.cut + 0.05 && s.stopAt! >= t0 + raw.cut, `${bed} stops on the cut`);
  }
  const [clamps] = r.sources('docking-clamps');
  assert.ok(Math.abs(clamps!.started![0]! - (t0 + raw.cut)) < 1e-6);
  // The swell, made in the scene, leads the shape's pass and is stopped by the cut.
  const made = r.ctx.nodes.filter((n): n is FakeSource => n instanceof FakeSource && (n.buffer as { url?: string } | null)?.url === undefined && n.buffer !== null);
  assert.equal(made.length, 1, 'one swell');
  assert.ok(Math.abs(made[0]!.started![0]! - (t0 + raw.cues.shape.at - SWELL.lead)) < 1e-6, 'it starts a second before the pass');
  assert.ok(made[0]!.stopAt! <= t0 + raw.cut + 0.05);

  await r.runTo(raw.cut + raw.blackSeconds + 0.05, 0.05);
  await done;
  assert.deepEqual(left(), [], 'everything the scene made is freed');
  assert.deepEqual(
    { water: exteriorUniforms.uWaterColor.value.getHex(), density: exteriorUniforms.uWaterDensity.value, lamps: exteriorUniforms.uLampCount.value },
    station,
    "the station's shared exterior uniforms are given back",
  );
  // The clamps ring out over whatever follows; once they have, the graph lets go.
  r.ctx.advance(4);
  for (const s of r.ctx.nodes) if (s instanceof FakeSource && s.stopAt === null) s.stop(r.ctx.currentTime);
  r.ctx.advance(0.01);
  assertFreed(r);
});

test('skipping mid-scene frees everything at once', async () => {
  const r = rig();
  const abort = new AbortController();
  const done = r.scene.play(abort.signal);
  await settle(() => r.win.frames.size > 0);
  const left = watch(r);
  await r.runTo(raw.cues.shape.at + 1);
  abort.abort();
  await done;
  assert.deepEqual(left(), []);
  assert.ok(r.sources('').every((s) => s.stopAt! <= r.ctx.currentTime + 0.05), 'the sound stops at once');
  assertFreed(r);
});

test('a clip that fails rejects the scene and frees the rest', async () => {
  const r = rig({ failClip: 'sub_descent_josh_04' });
  await assert.rejects(r.scene.play(new AbortController().signal), /HTTP 404/);
  assert.equal(r.seen.picturesMade, 0);
  assertFreed(r);
});

test('the scene module is what the opening registry loads', async () => {
  assert.equal(loadSubDescentData().scene.shots.length, raw.shots.length);
  const { OPENING_SCENES } = await import('../app/openingCinematic.ts');
  assert.ok('sub_descent' in OPENING_SCENES);
});
