/** Headless player lifecycle, audio routing, skip, and disposal tests for Main Stairwell. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BodyModelLibrary, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { FakeAudioContext, installFakeWebAudio } from '../audio/testing/fakeWebAudio.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import mocapCore from '../data/mocapCore.ts';
import { MainStairwell, loadMainStairwellData } from './mainStairwell.ts';
import type { MainStairwellAssets, MainStairwellFiles } from './mainStairwellAssets.ts';
import type { createPicture } from './picture.ts';
import type { SceneWindow } from './player.ts';

after(installFakeWebAudio());

function fakeDom(): HTMLElement {
  const make = (tag: string): Record<string, unknown> => {
    const children: Array<Record<string, unknown>> = [];
    const el: Record<string, unknown> = {
      tag,
      className: '',
      textContent: '',
      style: {},
      children,
      classList: { add() {}, remove() {} },
      setAttribute() {},
      append(...xs: Array<Record<string, unknown>>) {
        children.push(...xs);
      },
      replaceChildren(...xs: Array<Record<string, unknown>>) {
        children.length = 0;
        children.push(...xs);
      },
      remove() {},
    };
    el['ownerDocument'] = { createElement: make };
    return el;
  };
  return make('body') as unknown as HTMLElement;
}

function fakeAssets(files: MainStairwellFiles): { assets: MainStairwellAssets; disposed: () => boolean } {
  let freed = false;
  const bodies = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts'), {
    loader: async () => ({ loadAsync: async () => ({ scene: new THREE.Group() }) }),
    info: () => undefined,
  });
  const buf = (duration = 2.0): AudioBuffer => ({ duration, sampleRate: 24000, length: duration * 24000, numberOfChannels: 1 }) as unknown as AudioBuffer;
  const lines = new Map([...files.lines.keys()].map((id) => [id, buf(2.0)]));
  const assets: MainStairwellAssets = {
    bodies,
    mocap: new MocapLibrary(mocapCore as unknown as RawMocapFile),
    stalker: null,
    clips: {
      ambience: buf(8),
      deep: buf(8),
      groan: [buf(3)],
      drip: [buf(1)],
      rumble: buf(3),
      static: buf(2),
      chirp: buf(0.6),
      stinger: buf(3),
      slam: [buf(1.5)],
      heavySlam: buf(1.5),
      roar: [buf(2.5)],
      paChime: buf(0.5),
      beacon: buf(2),
      lines,
    },
    dispose: () => {
      freed = true;
      bodies.dispose();
    },
  };
  return { assets, disposed: () => freed };
}

function fakeWindow(): { win: SceneWindow; stepFrame(): void } {
  let nextId = 1;
  const rafs = new Map<number, (t: number) => void>();
  const win: SceneWindow = {
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    requestAnimationFrame: (fn) => {
      const id = nextId++;
      rafs.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => void rafs.delete(id),
    setTimeout: () => nextId++,
    clearTimeout: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  return {
    win,
    stepFrame: () => {
      const entries = [...rafs.entries()];
      rafs.clear();
      for (const [, fn] of entries) fn(0);
    },
  };
}

const fakeCreatePicture: typeof createPicture = () => ({
  renderer: { setRenderTarget() {}, render() {} } as unknown as THREE.WebGLRenderer,
  compile: async () => undefined,
  render: () => undefined,
  setSize: () => undefined,
  dispose: () => undefined,
});

test('loadMainStairwellData labels radio-filtered overlap lines with [radio] subtitle names', () => {
  const data = loadMainStairwellData();
  const jay = data.lines.get('stairwell_overlap_jay_01')!;
  const heins = data.lines.get('stairwell_overlap_heins_01')!;
  const okafor = data.lines.get('stairwell_overlap_okafor_01')!;
  assert.equal(data.names[jay.speaker], 'Jay [radio]');
  assert.equal(data.names[heins.speaker], 'Heins [radio]');
  assert.equal(data.names[okafor.speaker], 'Okafor');
});

test('MainStairwell prepares, plays to completion, schedules audio, and frees assets on finish', async () => {
  const ctx = new FakeAudioContext();
  const out = new GainNode(ctx as unknown as AudioContext);
  const { win, stepFrame } = fakeWindow();
  let disposedFn: () => boolean = () => false;
  const scene = new MainStairwell({
    renderer: { domElement: null } as unknown as THREE.WebGLRenderer,
    audio: { ctx: ctx as unknown as AudioContext, out: out as unknown as AudioNode, volumes: { voice: 1, music: 1, sfx: 1 } },
    quality: 'medium',
    reducedMotion: () => false,
    reducedFlashing: () => false,
    subtitles: () => true,
    parent: fakeDom(),
    deps: {
      win,
      createPicture: fakeCreatePicture,
      loadAssets: async (files) => {
        const f = fakeAssets(files);
        disposedFn = f.disposed;
        return f.assets;
      },
    },
  });

  await scene.prepare();
  const abort = new AbortController();
  const playing = scene.play(abort.signal);
  await Promise.resolve();
  await Promise.resolve();

  // Advance across the scene to completion (`cut + blackSeconds = 56.9`).
  for (const t of [1, 10, 31.5, 42.5, 45.0, 53.2, 57.2]) {
    ctx.currentTime = t;
    stepFrame();
  }
  await playing;
  assert.equal(disposedFn(), true, 'assets are freed once the cinematic ends');
});

test('aborting MainStairwell (skip) stops cleanly and disposes everything', async () => {
  const ctx = new FakeAudioContext();
  const out = new GainNode(ctx as unknown as AudioContext);
  const { win, stepFrame } = fakeWindow();
  let disposedFn: () => boolean = () => false;
  const scene = new MainStairwell({
    renderer: { domElement: null } as unknown as THREE.WebGLRenderer,
    audio: { ctx: ctx as unknown as AudioContext, out: out as unknown as AudioNode, volumes: { voice: 1, music: 1, sfx: 1 } },
    quality: 'medium',
    reducedMotion: () => true,
    reducedFlashing: () => true,
    subtitles: () => true,
    parent: fakeDom(),
    deps: {
      win,
      createPicture: fakeCreatePicture,
      loadAssets: async (files) => {
        const f = fakeAssets(files);
        disposedFn = f.disposed;
        return f.assets;
      },
    },
  });

  await scene.prepare();
  const abort = new AbortController();
  const playing = scene.play(abort.signal);
  await Promise.resolve();
  await Promise.resolve();
  ctx.currentTime = 5;
  stepFrame();
  abort.abort();
  await playing;
  assert.equal(disposedFn(), true, 'assets are freed on skip');
});
