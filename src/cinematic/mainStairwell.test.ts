/** Headless player lifecycle, audio routing, skip, and disposal tests for Main Stairwell. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BodyModelLibrary, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { FakeAudioContext, installFakeWebAudio } from '../audio/testing/fakeWebAudio.ts';
import { PLAYER_TUNING } from '../actors/player.ts';
import { OpeningRun, type OpeningDeps } from '../app/openingCinematic.ts';
import { EventBus } from '../core/events.ts';
import episode from '../data/episodes/ep03/episode.json' with { type: 'json' };
import manifest from '../data/kit-manifest.json' with { type: 'json' };
import { readLevel } from '../data/levels/readLevel.ts';
import { levelValidator } from '../data/types/level.ts';
import { benchPlayerDouble, currentAct } from '../game/playerActs.ts';
import type { Materials } from '../render/materials.ts';
import { KitRegistry, validateKitManifest } from '../world/registry.ts';
import { createStairwellChase } from '../world/setpieces/stairwellChase.ts';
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
    clips: {
      ambience: buf(8),
      deep: buf(8),
      lift: buf(8),
      groan: [buf(3)],
      drip: [buf(1)],
      static: buf(2),
      panel: buf(0.4),
      power: buf(0.3),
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

const kits = new KitRegistry(validate(validateKitManifest, manifest, 'kit'), undefined);
const level = validate(levelValidator(kits.ids()), readLevel('stairwell'), 'stairwell');
const film = loadMainStairwellData().scene;

test('the last shot, spawn, checkpoint and work mark agree', () => {
  const start = level.playerStart;
  const cp = level.checkpoints.find((c) => c.id === 'cp_stairwell_start')!;
  assert.deepEqual({ room: cp.room, pos: cp.pos, yaw: cp.yaw }, start);
  assert.deepEqual(start.pos, film.handoff.position);
  assert.equal(start.yaw, film.handoff.yaw);
  const key = film.shots.at(-1)!.camera.keys.at(-1)!;
  const [x, y, z] = start.pos;
  assert.deepEqual(key.position, [x, y + PLAYER_TUNING.eyeHeight, z]);
  const yaw = Math.atan2(x - key.target[0], z - key.target[2]);
  assert.ok(Math.abs(THREE.MathUtils.radToDeg(yaw) - start.yaw) < 0.1);
  assert.deepEqual(level.squadStart?.engineer, film.staging.cast.giles!.position);
  const lobby = level.rooms.find((r) => r.id === start.room)!;
  assert.deepEqual(lobby.anchors?.find((a) => a.id === 'stair_panel')?.pos, level.squadStart?.engineer);
  for (const trigger of lobby.triggers ?? []) {
    if (!trigger.box || trigger.on !== 'enter') continue;
    const [min, max] = trigger.box;
    const box = new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));
    for (const height of [0, PLAYER_TUNING.eyeHeight]) {
      assert.ok(!box.containsPoint(new THREE.Vector3(x, y + height, z)), trigger.id + ' fires at spawn');
    }
  }
});

for (const outcome of ['ended', 'skipped', 'dropped'] as const) {
  test(`opening ${outcome} releases the same playable stairwell once, with no second medic or skip listener`, async () => {
    const ctx = new FakeAudioContext();
    const { win, stepFrame } = fakeWindow();
    const deps: OpeningDeps = {
      renderer: { domElement: null } as unknown as THREE.WebGLRenderer,
      audio: { ctx: ctx as unknown as AudioContext, out: new GainNode(ctx as unknown as AudioContext), volumes: { voice: 1, music: 1, sfx: 1 } },
      quality: 'medium',
      reducedMotion: () => outcome === 'skipped',
      reducedFlashing: () => outcome === 'skipped',
      subtitles: () => true,
    };
    let disposed = () => outcome === 'dropped';
    let skip: (() => void) | undefined;
    const run = new OpeningRun({
      id: episode.additionalLevels.find(v => v.level === 'stairwell')!.cinematic,
      deps: () => deps,
      factories: {
        main_stairwell: async (opts) => new MainStairwell({
          ...opts, parent: fakeDom(),
          deps: {
            win,
            createPicture: fakeCreatePicture,
            loadAssets: async (files) => {
              if (outcome === 'dropped') throw new Error('opening audio unavailable');
              const f = fakeAssets(files);
              disposed = f.disposed;
              return f.assets;
            },
          },
        }),
      },
      skip: { arm(fn) { skip = fn; }, disarm() { skip = undefined; } },
      black: { raise() {}, async fadeOut() {} },
      warn() {},
    });
    const events = new EventBus();
    const lobby = new THREE.Group();
    const piece = createStairwellChase({ loadModel: async () => null }).attach({
      id: level.id, materials: {} as Materials, events,
      roomGroup: (id) => id === level.playerStart.room ? lobby : null,
      setLight: () => true,
    })!;
    const states: string[] = [];
    events.on('stairwell:state', ({ state }) => states.push(state));
    const benched: string[] = [];
    benchPlayerDouble(level.acts, { bench: (id) => benched.push(id) });
    assert.equal(currentAct(level.acts, {})?.body, 'okafor');
    assert.deepEqual(benched, ['medic']);
    let releases = 0;
    try {
      assert.equal(await run.prepare(), outcome !== 'dropped');
      const playing = run.play(() => {
        releases++;
        assert.equal(skip, undefined);
        assert.ok(disposed(), 'film freed before the first tick');
        piece.update?.(1 / 60, new THREE.Vector3(...level.playerStart.pos));
      });
      await Promise.resolve();
      await Promise.resolve();
      if (outcome !== 'dropped') {
        assert.equal(releases, 0);
        assert.ok(skip);
        ctx.currentTime = 5;
        stepFrame();
        if (outcome === 'skipped') skip();
        else {
          for (const t of [film.powerAt, film.standAt, film.cut, film.cut + film.blackSeconds + 1]) {
            ctx.currentTime = t;
            stepFrame();
          }
        }
      }
      assert.equal(await playing, outcome);
      assert.equal(releases, 1);
      assert.deepEqual(states, ['inspect']);
    } finally {
      run.dispose();
      piece.dispose();
    }
  });
}
