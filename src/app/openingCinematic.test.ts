/** The opening cinematic's run (opening-cinematic spec; openspec ep02-sub-descent-cinematic D1, D3). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FADE_INTO_PLAY, OpeningRun, type OpeningDeps, type OpeningScene, type OpeningSkip } from './openingCinematic.ts';

interface Rig {
  run: OpeningRun;
  log: string[];
  scene: { disposed: number };
  skipNow(): void;
  finish(): void;
  warnings: string[];
}

function rig(opts: { prepare?: 'ok' | 'fail' | 'none'; play?: 'ok' | 'fail' | 'wait' } = {}): Rig {
  const log: string[] = [];
  const warnings: string[] = [];
  const scene = { disposed: 0 };
  let armed: (() => void) | null = null;
  let finish!: () => void;
  const fake: OpeningScene = {
    prepare: async () => {
      log.push('scene:prepare');
      if (opts.prepare === 'fail') throw new Error('asset 404');
    },
    play: (signal) => {
      log.push('scene:play');
      if (opts.play === 'fail') return Promise.reject(new Error('gl lost'));
      if (opts.play === 'wait') return new Promise<void>((resolve) => ((finish = resolve), signal.addEventListener('abort', () => resolve(), { once: true })));
      return Promise.resolve();
    },
    dispose: () => {
      scene.disposed++;
      log.push('scene:dispose');
    },
  };
  const skip: OpeningSkip = { arm: (fn) => ((armed = fn), void log.push('skip:arm')), disarm: () => void log.push('skip:disarm') };
  const run = new OpeningRun({
    id: 'sub_descent',
    factories: opts.prepare === 'none' ? {} : { sub_descent: async () => fake },
    deps: () => ({}) as OpeningDeps,
    skip,
    black: { raise: () => log.push('black:raise'), fadeOut: async (s) => void log.push(`black:fade:${s}`) },
    warn: (m) => warnings.push(m),
  });
  return { run, log, scene, skipNow: () => armed!(), finish: () => finish(), warnings };
}

test('prepared during loading: the scene is made, built and warmed, and waits', async () => {
  const r = rig();
  assert.equal(await r.run.prepare(), true);
  assert.deepEqual(r.log, ['scene:prepare']);
  assert.equal(r.run.ready, true);
  assert.equal(await r.run.prepare(), true, 'a second call changes nothing');
  assert.deepEqual(r.log, ['scene:prepare']);
});

test('played at the handoff: black up, the scene, its assets freed, the game released under the black, then the fade into play', async () => {
  const r = rig();
  await r.run.prepare();
  r.log.length = 0;
  assert.equal(await r.run.play(() => r.log.push('release')), 'ended');
  assert.deepEqual(r.log, ['black:raise', 'skip:arm', 'scene:play', 'skip:disarm', 'scene:dispose', 'release', `black:fade:${FADE_INTO_PLAY}`]);
});

test('a skip goes to play, not to the next thing: the scene stops, is freed, and the game fades in', async () => {
  const r = rig({ play: 'wait' });
  await r.run.prepare();
  r.log.length = 0;
  const played = r.run.play(() => r.log.push('release'));
  await Promise.resolve();
  r.skipNow();
  assert.equal(await played, 'skipped');
  assert.deepEqual(r.log.slice(-4), ['skip:disarm', 'scene:dispose', 'release', `black:fade:${FADE_INTO_PLAY}`]);
  assert.equal(r.scene.disposed, 1);
});

test('a failed load drops the cinematic without failing the session', async () => {
  const r = rig({ prepare: 'fail' });
  assert.equal(await r.run.prepare(), false);
  assert.equal(r.scene.disposed, 1, 'what it loaded is freed');
  assert.match(r.warnings[0]!, /could not be prepared/);
  let released = 0;
  assert.equal(await r.run.play(() => released++), 'dropped');
  assert.equal(released, 1, 'the session still starts');
  assert.ok(!r.log.includes('scene:play'));
});

test('a scene the registry does not know is dropped the same way', async () => {
  const r = rig({ prepare: 'none' });
  assert.equal(await r.run.prepare(), false);
  assert.match(r.warnings[0]!, /no scene "sub_descent"/);
});

test('a scene that fails while playing is freed and the game starts anyway', async () => {
  const r = rig({ play: 'fail' });
  await r.run.prepare();
  let released = 0;
  assert.equal(await r.run.play(() => released++), 'dropped');
  assert.equal(released, 1);
  assert.equal(r.scene.disposed, 1);
  assert.match(r.warnings.at(-1)!, /failed while playing/);
});

test('quitting while loading frees the prepared scene once, and again is harmless', async () => {
  const r = rig();
  await r.run.prepare();
  r.run.dispose();
  r.run.dispose();
  assert.equal(r.scene.disposed, 1);
  let released = 0;
  assert.equal(await r.run.play(() => released++), 'dropped');
  assert.equal(released, 1);
});

test('only a new game of an episode that names a cinematic plays it', async () => {
  const { openingCinematicFor } = await import('./openingCinematic.ts');
  const episode = (id: string) => (id === 'ep02' ? { openingCinematic: 'sub_descent' } : id === 'ep01' ? {} : null);
  assert.equal(openingCinematicFor({ kind: 'newGame', episode: 'ep02' }, episode, 'ep01'), 'sub_descent');
  assert.equal(openingCinematicFor({ kind: 'newGame', episode: 'ep01' }, episode, 'ep01'), null, 'Episode 1 names none');
  assert.equal(openingCinematicFor({ kind: 'newGame' }, episode, 'ep02'), 'sub_descent', 'the default episode');
  assert.equal(openingCinematicFor({ kind: 'transition', cinematic: 'second' }, episode, 'ep02'), 'second');
  assert.equal(openingCinematicFor({ kind: 'transition' }, episode, 'ep02'), null);
  for (const kind of ['load', 'nextEpisode', 'autoLoad']) {
    assert.equal(openingCinematicFor({ kind, episode: 'ep02' }, episode, 'ep01'), null, `${kind}: Continue, Load game, death restarts, Continue from credits, developer URLs`);
  }
});

test('every episode\'s opening cinematic is a scene the registry can make', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const { OPENING_SCENES } = await import('./openingCinematic.ts');
  const root = new URL('../data/episodes/', import.meta.url);
  const named = readdirSync(root).flatMap((dir) => {
    const manifest = JSON.parse(readFileSync(new URL(`${dir}/episode.json`, root), 'utf8')) as import('../data/types/episode.ts').EpisodeManifest;
    const scenes = [manifest.openingCinematic, ...(manifest.additionalLevels ?? []).map(v => v.cinematic)];
    return scenes.flatMap(scene => scene ? [[manifest.id, scene] as const] : []);
  });
  for (const [id, scene] of named) assert.ok(scene in OPENING_SCENES, `${id} names "${scene}", which no scene registers`);
});
