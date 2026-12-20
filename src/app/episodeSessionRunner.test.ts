import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SessionHooks, SessionLevel, SessionModuleEntry, SessionServices, SessionStart } from './episodeSession.ts';
import { EpisodeSessionRunner } from './episodeSessionRunner.ts';
import type { LaunchPlan } from './launch.ts';

const start = {} as SessionStart;
const launch = {} as LaunchPlan;
const levelWith = (id: string, rooms: string[] = []): SessionLevel => ({ source: { id, rooms: rooms.map((r) => ({ id: r })) } }) as unknown as SessionLevel;
const services = {} as SessionServices;

/** A fake module that applies to one level and records its loads and calls. */
function fake(id: string, onLevel: string, log: string[], hooks: (log: string[]) => SessionHooks = () => ({})): SessionModuleEntry & { loads: number } {
  const entry = {
    id,
    loads: 0,
    applies: (level: SessionLevel) => level.source.id === onLevel,
    load: async () => {
      entry.loads++;
      return { wire: () => hooks(log) };
    },
  };
  return entry;
}

const recording = (id: string) => (log: string[]): SessionHooks => ({
  beforeGuidance: () => log.push(`${id}.beforeGuidance`),
  afterEnemies: () => log.push(`${id}.afterEnemies`),
  beforeActors: () => log.push(`${id}.beforeActors`),
  afterGameRender: () => log.push(`${id}.afterGameRender`),
  afterJump: jump => log.push(`${id}.${jump}`),
  beforeGame: () => log.push(`${id}.beforeGame`),
  physics: () => log.push(`${id}.physics`),
  update: () => log.push(`${id}.update`),
  afterActors: () => log.push(`${id}.afterActors`),
  view: () => void log.push(`${id}.view`),
  dispose: () => log.push(`${id}.dispose`),
});

test('a module is selected and wired by level, and one that does not apply is never loaded', async () => {
  const log: string[] = [];
  const wing = fake('wing', 'research_wing', log);
  const deck = fake('deck', 'upper_deck', log);
  const runner = EpisodeSessionRunner.select([wing, deck], levelWith('research_wing'), launch);
  assert.deepEqual(runner.entries.map((e) => e.id), ['wing']);
  await runner.load(start);
  runner.wire(services);
  assert.equal(wing.loads, 1);
  assert.equal(deck.loads, 0);

  const other = EpisodeSessionRunner.select([wing, deck], levelWith('upper_deck'), launch);
  await other.load(start);
  assert.equal(wing.loads, 1);
  assert.equal(deck.loads, 1);
  assert.deepEqual(EpisodeSessionRunner.select([wing, deck], null, launch).entries, []);
});

test('each hook is called for every active module in registration order, and dispose runs once', async () => {
  const log: string[] = [];
  const runner = EpisodeSessionRunner.select(
    [fake('a', 'lvl', log, recording('a')), fake('skip', 'other', log, recording('skip')), fake('b', 'lvl', log, recording('b'))],
    levelWith('lvl'),
    launch,
  );
  await runner.load(start);
  runner.wire(services);
  runner.beforeGuidance();
  runner.afterJump('landing');
  runner.beforeGame(0.016);
  runner.physics(0.016);
  runner.afterEnemies(0.016);
  runner.beforeActors(0.016);
  runner.update(0.016);
  runner.afterActors();
  runner.afterGameRender();
  runner.view({ dt: 0.016, time: 1, flying: false });
  runner.dispose();
  runner.dispose();
  assert.deepEqual(log, [
    'a.beforeGuidance', 'b.beforeGuidance',
    'a.landing', 'b.landing',
    'a.beforeGame', 'b.beforeGame',
    'a.physics', 'b.physics',
    'a.afterEnemies', 'b.afterEnemies',
    'a.beforeActors', 'b.beforeActors',
    'a.update', 'b.update',
    'a.afterActors', 'b.afterActors',
    'a.afterGameRender', 'b.afterGameRender',
    'a.view', 'b.view',
    'a.dispose', 'b.dispose',
  ]);
  // Disposed modules are no longer called.
  runner.update(0.016);
  assert.equal(log.length, 22);
});

test('a module that throws on dispose does not keep the others from going', async () => {
  const log: string[] = [];
  const runner = new EpisodeSessionRunner([
    fake('a', 'lvl', log, () => ({ dispose: () => { throw new Error('boom'); } })),
    fake('b', 'lvl', log, recording('b')),
  ]);
  await runner.load(start);
  runner.wire(services);
  const error = console.error;
  console.error = () => {};
  try {
    runner.dispose();
  } finally {
    console.error = error;
  }
  assert.deepEqual(log, ['b.dispose']);
});

test('gates take the most restrictive answer across modules', async () => {
  const log: string[] = [];
  let armed = true;
  const runner = new EpisodeSessionRunner([
    fake('allows', 'lvl', log, () => ({ gates: { sidearm: () => true, paFree: () => true, squad: () => 'with', playerBody: () => true } })),
    fake('blocks', 'lvl', log, () => ({ gates: { sidearm: () => armed, paFree: () => false, tutorials: () => false, markers: () => false, squadReady: () => false, squadVisible: () => false, squad: () => 'hidden' } })),
    fake('none', 'lvl', log),
  ]);
  await runner.load(start);
  runner.wire(services);
  assert.equal(runner.sidearm(), true);
  armed = false;
  assert.equal(runner.sidearm(), false);
  assert.equal(runner.paFree(), false);
  assert.equal(runner.squad(), 'hidden');
  assert.equal(runner.playerBody(), true);
  assert.equal(runner.tutorials(), false);
  assert.equal(runner.markers(), false);
  assert.equal(runner.squadReady(), false);
  assert.equal(runner.squadVisible(), false);
});

test('with no module every gate allows, and a static squad rule holds before wiring', async () => {
  const empty = new EpisodeSessionRunner([]);
  assert.equal(empty.sidearm(), true);
  assert.equal(empty.paFree(), true);
  assert.equal(empty.squad(), 'with');
  assert.equal(empty.playerBody(), true);
  assert.equal(empty.tutorials(), true);
  assert.equal(empty.markers(), true);
  assert.equal(empty.squadReady(), true);
  assert.equal(empty.squadVisible(), true);
  assert.equal(empty.menuButtons(), null);
  assert.deepEqual(empty.view({ dt: 0, time: 0, flying: false }), {});

  const solo = new EpisodeSessionRunner([{ ...fake('solo', 'lvl', []), squad: 'hidden' }]);
  assert.equal(solo.squad(), 'hidden');
});

test('the first module to ask sets the field of view and claims a prop impact', async () => {
  const log: string[] = [];
  const runner = new EpisodeSessionRunner([
    fake('quiet', 'lvl', log, () => ({ view: () => {}, propImpact: () => false })),
    fake('zoom', 'lvl', log, () => ({ view: () => ({ fov: 40 }), propImpact: () => { log.push('zoom.impact'); return true; } })),
    fake('late', 'lvl', log, () => ({ view: () => ({ fov: 90 }), propImpact: () => { log.push('late.impact'); return true; } })),
  ]);
  await runner.load(start);
  runner.wire(services);
  assert.deepEqual(runner.view({ dt: 0.016, time: 0, flying: false }), { fov: 40 });
  assert.equal(runner.propImpact({} as never), true);
  assert.deepEqual(log, ['zoom.impact']);
});

test('jumps are found in the active entries only', () => {
  const table = { clearFlags: [], takeItems: [], jumps: { wing_dock: { anchor: 'wing_dock_jump', flags: {} } } };
  const wing = { ...fake('wing', 'research_wing', []), jumps: table };
  assert.equal(EpisodeSessionRunner.select([wing], levelWith('research_wing'), launch).jump('wing_dock')?.jump.anchor, 'wing_dock_jump');
  assert.equal(EpisodeSessionRunner.select([wing], levelWith('slice01'), launch).jump('wing_dock'), null);
  assert.equal(EpisodeSessionRunner.select([wing], levelWith('research_wing'), launch).jump('r05'), null);
});

test('late services are read at their stage and frame hooks retain registration order', async () => {
  const log: string[] = [];
  const runner = new EpisodeSessionRunner((['scenes', 'systems', 'speech'] as const).map(stage => ({
    id: stage, applies: () => true,
    load: async () => ({
      stage,
      wire() {
        log.push(stage);
        return { update: () => log.push(stage + '.frame'), dispose: () => log.push(stage + '.dispose') };
      },
    }),
  })));
  await runner.load(start);
  runner.wire(services);
  assert.deepEqual(log, ['systems']);
  runner.wire(services, 'speech');
  runner.wire(services, 'speech');
  runner.wire(services, 'scenes');
  runner.update(0.1);
  runner.dispose();
  assert.deepEqual(log, [
    'systems', 'speech', 'scenes',
    'scenes.frame', 'systems.frame', 'speech.frame',
    'scenes.dispose', 'systems.dispose', 'speech.dispose',
  ]);
});

test('wiring before loading is refused', () => {
  assert.throws(() => new EpisodeSessionRunner([fake('a', 'lvl', [])]).wire(services), /loaded before/);
});
