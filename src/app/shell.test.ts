import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLaunchPlan } from './launch.ts';
import { SessionCoordinator, type SessionLifecycleHost } from './coordinator.ts';
import type { PlaySession } from './session.ts';
import { SAVE_VERSION, type SaveData } from '../game/save.ts';

test('parseLaunchPlan stays on title menu by default and auto-loads on debug/sandbox URLs', () => {
  const plain = parseLaunchPlan('');
  assert.equal(plain.autoLoad, null);
  assert.equal(plain.vmlab, false);
  assert.equal(plain.scratch, false);

  const memScratch = parseLaunchPlan('?slot=scratch&memprobe&nosplash');
  assert.equal(memScratch.autoLoad, null, 'scratch/memprobe/nosplash stay on title screen for cold-boot tests');
  assert.equal(memScratch.scratch, true);
  assert.equal(memScratch.memprobe, true);

  const jump = parseLaunchPlan('?level=slice01&debug&jump=r11');
  assert.ok(jump.autoLoad);
  assert.equal(jump.autoLoad.levelParam, 'slice01');
  assert.equal(jump.autoLoad.jump, 'r11');

  const sandbox = parseLaunchPlan('?level=lab');
  assert.ok(sandbox.autoLoad);
  assert.equal(sandbox.autoLoad.levelParam, 'lab');

  const enemies = parseLaunchPlan('?enemies=shambler:2');
  assert.ok(enemies.autoLoad);
  assert.equal(enemies.autoLoad.enemies, 'shambler:2');

  const vmlab = parseLaunchPlan('?vmlab');
  assert.equal(vmlab.vmlab, true);
});

test('parseLaunchPlan opens the performance overlay with ?perf or ?debug only', () => {
  assert.equal(parseLaunchPlan('').perf, false);
  assert.equal(parseLaunchPlan('?perf').perf, true);
  assert.equal(parseLaunchPlan('?perf').autoLoad, null, '?perf alone stays on the title screen');
  assert.equal(parseLaunchPlan('?level=slice01&debug').perf, true);
});

test('SessionCoordinator manages title -> load -> play -> quit-to-title disposal and error recovery', async () => {
  const log: string[] = [];
  let sessionSeq = 0;
  let shouldFail = false;

  const host: SessionLifecycleHost = {
    showTitleBackdrop: () => log.push('backdrop:show'),
    hideTitleBackdrop: () => log.push('backdrop:hide'),
    showTitleMenu: () => log.push('menu:title'),
    hideMenu: () => log.push('menu:hide'),
    showLoading: (title) => log.push(`loading:show:${title}`),
    hideLoading: async () => {
      log.push('loading:hide');
    },
    showLoadError: (msg, onBack) => {
      log.push(`loading:error:${msg}`);
      onBack();
    },
    setTitleMusic: () => log.push('music:title'),
    createSession: async (intent) => {
      if (shouldFail) throw new Error('missing level');
      const id = ++sessionSeq;
      log.push(`session:create:${id}:${intent.kind}`);
      const fake: PlaySession = {
        levelId: 'slice01',
        game: {
          slot: 0,
          difficulty: 'standard',
          playTime: 0,
          location: 'Docking Ring',
          newGame: () => undefined,
          load: () => log.push(`session:${id}:inplace-load`),
          resume: () => undefined,
          setDifficulty: () => undefined,
          manualSave: () => undefined,
          quitToTitle: () => coordinator.enterTitle(),
        } as unknown as PlaySession['game'],
        resetTutorials: () => undefined,
        prepareLoad: async (save) => {
          log.push(`session:${id}:prepareLoad:${save.checkpoint}`);
        },
        dispose: () => log.push(`session:dispose:${id}`),
      };
      return fake;
    },
  };

  const coordinator = new SessionCoordinator(host);
  coordinator.enterTitle();
  assert.equal(coordinator.active, null);

  // Start New Game -> session 1 created.
  const ok1 = await coordinator.start({ kind: 'newGame', slot: 0, difficulty: 'standard' });
  assert.equal(ok1, true);
  assert.ok(coordinator.active);

  // Loading a save on the same active level restores in place without rebuilding.
  const sampleSave: SaveData = {
    version: SAVE_VERSION,
    kind: 'auto',
    slot: 0,
    savedAt: '2026-11-22T00:00:00.000Z',
    playTime: 30,
    difficulty: 'standard',
    episode: 'ep01', loadout: { weapons: ['pistol'], ammo: { pistol: { mag: 12, reserve: 36 } } }, next: null,
    level: 'slice01',
    checkpoint: 'cp_valve',
    location: 'Valve Room',
    player: { position: [0, 1.6, 0], yaw: 0, pitch: 0, health: 100, flashlightOn: false },
    flags: {},
    items: [],
    map: {},
  };
  await coordinator.start({ kind: 'load', save: sampleSave });
  assert.ok(log.includes('session:1:prepareLoad:cp_valve'), 'in-place load prepares destination audio');
  assert.ok(log.indexOf('session:1:prepareLoad:cp_valve') < log.indexOf('session:1:inplace-load'), 'prepareLoad runs before game.load');
  assert.ok(log.includes('session:1:inplace-load'));

  // Quit to title disposes session 1 and restores title backdrop & menu.
  coordinator.menuAdapter().quitToTitle();
  assert.equal(coordinator.active, null);
  assert.ok(log.includes('session:dispose:1'));

  // Second New Game creates fresh session 2.
  const ok2 = await coordinator.start({ kind: 'newGame', slot: 1, difficulty: 'survival' });
  assert.equal(ok2, true);
  assert.ok(log.includes('session:create:2:newGame'));

  // Quit to title disposes session 2, then a failed load recovers back to title.
  coordinator.enterTitle();
  assert.ok(log.includes('session:dispose:2'));
  shouldFail = true;
  const ok3 = await coordinator.start({ kind: 'newGame', slot: 0, difficulty: 'standard' });
  assert.equal(ok3, false);
  assert.equal(coordinator.active, null);
  assert.ok(log.some((e) => e.startsWith('loading:error:missing level')));
});

test('SessionCoordinator hands each title its own preload and never reuses one a session consumed', async () => {
  const { TitlePreload } = await import('./titlePreload.ts');
  const key = { levelId: 'slice01', quality: 'high', gpu: 'g' };
  const made: InstanceType<typeof TitlePreload>[] = [];
  const handed: Array<InstanceType<typeof TitlePreload> | null> = [];
  const released: string[] = [];
  let fail = false;

  const host: SessionLifecycleHost = {
    showTitleBackdrop: () => undefined,
    hideTitleBackdrop: () => undefined,
    showTitleMenu: () => undefined,
    hideMenu: () => undefined,
    showLoading: () => undefined,
    hideLoading: async () => undefined,
    showLoadError: (_msg, onBack) => onBack(),
    setTitleMusic: () => undefined,
    createPreload: () => {
      const p = new TitlePreload(key, { warn: () => undefined });
      p.start('leftover', 'shared', async () => 'x', (v) => released.push(`${made.length}:${v}`));
      made.push(p);
      return p;
    },
    createSession: async (_intent, preload) => {
      handed.push(preload);
      if (fail) throw new Error('boom');
      return { levelId: 'slice01', game: { quitToTitle: () => undefined } as unknown as PlaySession['game'], resetTutorials: () => undefined, dispose: () => undefined };
    },
  };
  const coordinator = new SessionCoordinator(host);

  coordinator.enterTitle();
  assert.equal(made.length, 1);
  await coordinator.start({ kind: 'newGame', slot: 0, difficulty: 'standard' });
  assert.equal(handed[0], made[0], 'the session gets the holder the title prepared');
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(released, ['1:x'], 'what the session did not adopt is released after the load');

  // Quit to title makes a new holder; the consumed one is not offered again.
  coordinator.enterTitle();
  assert.equal(made.length, 2);
  assert.notEqual(made[1], made[0]);

  // A failed load disposes the holder and the way back to the title makes a fresh one.
  fail = true;
  await coordinator.start({ kind: 'newGame', slot: 0, difficulty: 'standard' });
  assert.equal(handed[1], made[1]);
  assert.equal(made.length, 3, 'the error back-to-title path prepares again');

  // An auto-load (no title shown first) has no holder and loads as before.
  fail = false;
  const { createPreload: _unused, ...noPreload } = host;
  const auto = new SessionCoordinator(noPreload);
  await auto.start({ kind: 'newGame', slot: 0, difficulty: 'standard' });
  assert.equal(handed[handed.length - 1], null);
});

/** A New Game from the menu with a cold open (cold-open spec, openspec intro-cold-open D6). */
function coldOpenRig(opts: { coldOpen?: boolean; opening?: boolean; episodes?: Record<string, { level?: string; coldOpen?: boolean }> } = {}) {
  const log: string[] = [];
  const intents: unknown[] = [];
  let endCold!: (how: 'ended' | 'skipped') => void;
  let finishLoad!: () => void;
  let failLoad!: (e: Error) => void;
  const host: SessionLifecycleHost = {
    showTitleBackdrop: () => log.push('backdrop:show'),
    hideTitleBackdrop: () => log.push('backdrop:hide'),
    showTitleMenu: () => log.push('menu:title'),
    hideMenu: () => log.push('menu:hide'),
    showLoading: () => log.push('loading:show'),
    prepareLoading: () => log.push('loading:prepare'),
    revealLoading: () => log.push('loading:reveal'),
    hideLoading: async () => void log.push('loading:hide'),
    showLoadError: (msg) => log.push(`loading:error:${msg}`),
    setTitleMusic: () => log.push('music:title'),
    startColdOpen: () =>
      opts.coldOpen === false
        ? null
        : (log.push('cold:start'),
          {
            ended: new Promise<'ended' | 'skipped'>((r) => (endCold = r)),
            fadeOut: async () => void log.push('cold:fadeOut'),
            stop: () => log.push('cold:stop'),
          }),
    ...(opts.episodes ? { episode: (id: string) => opts.episodes![id] ?? null } : {}),
    createSession: (intent) => {
      intents.push(intent);
      log.push(`session:create:${intent.kind === 'newGame' && intent.held ? 'held' : 'live'}`);
      return new Promise<PlaySession>((resolve, reject) => {
        finishLoad = () =>
          resolve({
            levelId: 'slice01',
            ...(opts.opening ? { opening: true } : {}),
            game: {} as PlaySession['game'],
            resetTutorials: () => undefined,
            dispose: () => log.push('session:dispose'),
            start: () => log.push('session:start'),
          });
        failLoad = reject;
      });
    },
  };
  const coordinator = new SessionCoordinator(host);
  coordinator.enterTitle();
  log.length = 0;
  const flush = () => new Promise((r) => setTimeout(r, 0));
  return { log, intents, coordinator, endCold: (h: 'ended' | 'skipped') => endCold(h), finishLoad: () => finishLoad(), failLoad: (e: Error) => failLoad(e), flush };
}

test('Continue into the next episode starts a nextEpisode load with no cold open (cold-open spec)', async () => {
  const r = coldOpenRig({ episodes: { ep01: { level: 'slice01', coldOpen: true }, ep02: { level: 'deck02' } } });
  const save = { slot: 1, next: 'ep02' } as unknown as Parameters<ReturnType<SessionCoordinator['menuAdapter']>['continueEpisode']>[0];
  r.coordinator.menuAdapter().continueEpisode(save);
  await r.flush();
  assert.ok(!r.log.includes('cold:start'));
  assert.deepEqual(r.intents[0], { kind: 'nextEpisode', save });
  r.coordinator.menuAdapter().continueEpisode({ ...save, next: null });
  await r.flush();
  assert.equal(r.intents.length, 1, 'a save with no next episode starts nothing');
});

test('New Game of an episode loads its level; one without a cold open shows the loading screen (cold-open, session-loading)', async () => {
  const r = coldOpenRig({ episodes: { ep01: { level: 'slice01', coldOpen: true }, ep02: { level: 'deck02' } } });
  r.coordinator.menuAdapter().newGame('ep02', 1, 'standard');
  await r.flush();
  assert.deepEqual(r.log.slice(0, 4), ['menu:hide', 'backdrop:hide', 'loading:show', 'session:create:live']);
  assert.ok(!r.log.includes('cold:start'));
  assert.deepEqual(r.intents[0], { kind: 'newGame', episode: 'ep02', slot: 1, difficulty: 'standard', coldOpen: false, levelParam: 'deck02' });
  const s = coldOpenRig({ episodes: { ep01: { level: 'slice01', coldOpen: true } } });
  s.coordinator.menuAdapter().newGame('ep01', 0, 'standard');
  await s.flush();
  assert.equal(s.log[0], 'cold:start', 'Episode 1 keeps its cold open');
  assert.deepEqual(s.intents[0], { kind: 'newGame', episode: 'ep01', slot: 0, difficulty: 'standard', coldOpen: true, levelParam: 'slice01', held: true });
});

test('cold open: the session loads held, shows nothing, and starts only when the cold open has played through', async () => {
  const r = coldOpenRig();
  r.coordinator.menuAdapter().newGame('ep01', 0, 'standard');
  await r.flush();
  assert.deepEqual(r.log, ['cold:start', 'loading:prepare', 'session:create:held'], 'no loading screen, and the menu stays up for the signal loss');
  r.finishLoad();
  await r.flush();
  assert.ok(!r.log.includes('session:start'), 'a ready session waits for the cold open');
  r.endCold('ended');
  await r.flush();
  assert.ok(r.log.indexOf('session:start') >= 0 && r.log.indexOf('session:start') < r.log.indexOf('cold:stop'));
  assert.ok(!r.log.includes('loading:reveal') && !r.log.includes('loading:show'));
  assert.ok(r.coordinator.active);
});

test('cold open: skipped with the session ready, the intro starts and the cold open fades off it, no loading screen', async () => {
  const r = coldOpenRig();
  r.coordinator.menuAdapter().newGame('ep01', 0, 'standard');
  await r.flush();
  r.finishLoad();
  await r.flush();
  r.endCold('skipped');
  await r.flush();
  const at = (k: string) => r.log.indexOf(k);
  assert.ok(at('session:start') < at('cold:fadeOut') && at('cold:fadeOut') < at('cold:stop'));
  assert.ok(!r.log.includes('loading:reveal'));
});

test('cold open: over before the load is done, the loading screen shows at its progress and the session starts when ready', async () => {
  for (const how of ['ended', 'skipped'] as const) {
    const r = coldOpenRig();
    r.coordinator.menuAdapter().newGame('ep01', 0, 'standard');
    await r.flush();
    r.endCold(how);
    await r.flush();
    assert.ok(r.log.includes('loading:reveal') && r.log.includes('cold:stop'), how);
    assert.ok(!r.log.includes('loading:show'), 'revealed at its progress, not restarted');
    assert.ok(!r.log.includes('session:start'));
    r.finishLoad();
    await r.flush();
    assert.ok(r.log.includes('session:start') && r.log.at(-1) === 'loading:hide', how);
  }
});

test('cold open: a load that fails stops the cold open and shows the error', async () => {
  const r = coldOpenRig();
  r.coordinator.menuAdapter().newGame('ep01', 0, 'standard');
  await r.flush();
  r.failLoad(new Error('missing level'));
  await r.flush();
  assert.ok(r.log.indexOf('cold:stop') >= 0 && r.log.indexOf('cold:stop') < r.log.indexOf('loading:error:missing level'));
  assert.equal(r.coordinator.active, null);
});

test('no cold open for a developer URL (?debug&jump= or ?seq=), Continue or Load game: the loading screen as before', async () => {
  const r = coldOpenRig({ coldOpen: false });
  r.coordinator.menuAdapter().newGame('ep01', 0, 'standard');
  await r.flush();
  assert.deepEqual(r.log.slice(0, 4), ['menu:hide', 'backdrop:hide', 'loading:show', 'session:create:live']);
  const s = coldOpenRig();
  void s.coordinator.start({ kind: 'autoLoad', plan: { levelParam: 'slice01', jump: 'r11', seq: null, enemies: null, give: null } });
  await s.flush();
  assert.ok(!s.log.includes('cold:start') && s.log.includes('loading:show'));
});

test('an episode with an opening cinematic but no cold open starts its held session once the load is shown away (opening-cinematic spec)', async () => {
  const r = coldOpenRig({ coldOpen: false, opening: true });
  r.coordinator.menuAdapter().newGame('ep02', 0, 'standard');
  await r.flush();
  r.finishLoad();
  await r.flush();
  assert.deepEqual(r.log.slice(-2), ['loading:hide', 'session:start']);
  const plain = coldOpenRig({ coldOpen: false });
  plain.coordinator.menuAdapter().newGame('ep01', 0, 'standard');
  await plain.flush();
  plain.finishLoad();
  await plain.flush();
  assert.ok(!plain.log.includes('session:start'), 'a session without a cinematic is never started twice');
});
