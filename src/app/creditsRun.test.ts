import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import type { CreditsInterlude } from '../ui/credits.ts';
import { createCreditsRun, type CreditsScene } from './creditsRun.ts';

interface Opts {
  credits?: { headline: unknown[] };
  instant?: boolean;
  fromSlice?: boolean;
  interlude?: CreditsInterlude;
}

/** The shell's side of the credits, with every call it receives logged in order. */
function rig(t: TestContext, setup: { session?: boolean; score?: boolean; sceneFails?: boolean; loadFails?: boolean; sceneLoads?: Promise<void> } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log: string[] = [];
  const events = new EventBus();
  let inSession = setup.session ?? false;
  let score: { playing: boolean; fadeOutAll: (s: number) => void } | null =
    (setup.score ?? false) ? { playing: true, fadeOutAll: (s) => void log.push(`score:fade ${s}`) } : null;
  let opened: { onClose: (how?: 'ended' | 'closed') => void; opts: Opts } | null = null;
  let loadFails = setup.loadFails ?? false;
  const asked: string[] = [];

  const scene = {
    sessionGone: null as (() => Promise<void>) | null,
    signal: null as AbortSignal | null,
    end: (): void => undefined,
    fail: (_: Error): void => undefined,
  };
  const made: CreditsScene = {
    prepare: async () => void log.push('scene:prepare'),
    play: (signal) => {
      log.push('scene:play');
      scene.signal = signal;
      return new Promise<void>((resolve, reject) => {
        scene.end = resolve;
        scene.fail = reject;
      });
    },
    dispose: () => void log.push('scene:dispose'),
  };

  const leaveSession = (): void => {
    inSession = false;
    events.emit('game:mode', { mode: 'title', from: 'playing' });
  };
  const run = createCreditsRun({
    load: async () => {
      if (loadFails) throw new Error('chunk missing');
      return {
        show: (onClose: ((how: 'ended' | 'closed') => void) | undefined, opts: Opts) => {
          log.push('credits:show');
          opened = { onClose: (how = 'closed') => onClose!(how), opts };
          return Promise.resolve();
        },
      };
    },
    createScene: async (sessionGone) => {
      log.push('scene:create');
      if (setup.sceneFails) throw new Error('no such chunk');
      scene.sessionGone = sessionGone;
      await setup.sceneLoads;
      return made;
    },
    menuMusic: { hold: (on, fade) => void log.push(on ? 'theme:hold' : `theme:in ${fade}`) },
    score: () => score,
    forgetScore: () => {
      log.push('score:forget');
      score = null;
    },
    inSession: () => inSession,
    quitToTitle: () => {
      log.push(`quit (score ${run.carriesScore ? 'kept' : 'stopped'})`);
      leaveSession();
    },
    events,
    holdPreparation: () => {
      log.push('preparation:hold');
      let released = false;
      return () => {
        if (released) return;
        released = true;
        log.push('preparation:release');
      };
    },
    closed: () => void log.push('closed'),
    credits: async (episode) => {
      asked.push(episode);
      return { headline: [{ title: episode }], sections: [] };
    },
    rollEnded: (episode) => void log.push(`rollEnded ${episode}`),
  });
  const flush = async (): Promise<void> => {
    await new Promise((r) => setImmediate(r));
  };
  return {
    run,
    log,
    asked,
    scene,
    flush,
    leaveSession,
    allowLoad: () => (loadFails = false),
    opened: () => opened!,
    tick: async (ms: number): Promise<void> => {
      t.mock.timers.tick(ms);
      await flush();
    },
    /** Take the entries logged since the last call. */
    take: (): string[] => log.splice(0),
  };
}

/** Run the interlude as `EndCredits` does, handing back how it ended. */
function playInterlude(interlude: CreditsInterlude, signal = new AbortController().signal) {
  const result = { state: 'playing' as 'playing' | 'ended' | 'failed' };
  interlude.play(signal).then(
    () => (result.state = 'ended'),
    () => (result.state = 'failed'),
  );
  return result;
}

test('credits from the title menu: no scene, and the music is left alone', async (t) => {
  const r = rig(t, { score: true });
  await r.run.show();
  assert.deepEqual(r.take(), ['credits:show']);
  assert.equal(r.opened().opts.interlude, undefined);
  assert.equal(r.run.carriesScore, false);
  r.opened().onClose();
  assert.deepEqual(r.take(), ['closed']);
});

test('after the slice: the score fades with the last card, the scene plays in silence, then the theme comes in', async (t) => {
  const r = rig(t, { session: true, score: true });
  await r.run.show({ fromSlice: true });
  await r.flush();
  // The credits and the scene load side by side, so which is ready first is not promised.
  assert.deepEqual(r.take().sort(), ['credits:show', 'preparation:hold', 'scene:create', 'scene:prepare', 'theme:hold'], 'prepared as the credits open');
  assert.equal(r.run.carriesScore, true);

  r.leaveSession(); // `endEpisode` goes to the title once the credits cover the screen
  const { interlude } = r.opened().opts;
  interlude!.lastCardOut!();
  assert.deepEqual(r.take(), ['score:fade 3', 'score:forget']);
  assert.equal(r.run.carriesScore, false);

  await r.tick(1150);
  const result = playInterlude(interlude!);
  await r.tick(3000 - 1150 - 1);
  assert.deepEqual(r.take(), [], 'the score has not gone yet');
  await r.tick(1);
  assert.deepEqual(r.take(), ['scene:play']);

  await r.tick(90_000);
  assert.deepEqual(r.take(), [], 'the theme is still held');
  r.scene.end();
  await r.flush();
  assert.equal(result.state, 'ended');
  assert.deepEqual(r.take(), ['theme:in 3', 'preparation:release']);

  r.opened().onClose();
  assert.deepEqual(r.take(), ['scene:dispose', 'closed'], 'the ringing tail goes; no music cue twice');
});

test('a scene that cannot play is skipped, and the theme comes in under the scroll', async (t) => {
  for (const sceneFails of [false, true]) {
    const r = rig(t, { score: true, sceneFails });
    await r.run.show({ fromSlice: true });
    await r.flush();
    r.opened().opts.interlude!.lastCardOut!();
    r.take();
    const result = playInterlude(r.opened().opts.interlude!);
    await r.tick(3000);
    if (!sceneFails) r.scene.fail(new Error('asset failed'));
    await r.flush();
    assert.equal(result.state, 'failed', 'the credits hear of it and skip');
    assert.deepEqual(r.take().filter((e) => e !== 'scene:play'), ['theme:in 3', 'preparation:release']);
    r.opened().onClose();
    t.mock.timers.reset();
  }
});

test('closed during the scene: it is disposed, and the theme comes in once', async (t) => {
  const r = rig(t, { score: true });
  await r.run.show({ fromSlice: true });
  await r.flush();
  const { interlude } = r.opened().opts;
  interlude!.lastCardOut!();
  const closing = new AbortController();
  playInterlude(interlude!, closing.signal);
  await r.tick(3000);
  r.take();
  // As `EndCredits.hide` does: the signal first, then the close callback.
  closing.abort();
  r.opened().onClose();
  r.scene.end();
  await r.flush();
  assert.deepEqual(r.take(), ['theme:in 3', 'scene:dispose', 'preparation:release', 'closed']);
});

test('closed during the cards: the session quits while it still counts the score as carried, which then fades', async (t) => {
  const r = rig(t, { session: true, score: true });
  await r.run.show({ fromSlice: true });
  await r.flush();
  r.take();
  r.opened().onClose();
  assert.deepEqual(r.take(), ['quit (score kept)', 'score:fade 3', 'score:forget', 'theme:in 3', 'scene:dispose', 'preparation:release', 'closed']);
  assert.equal(r.run.carriesScore, false);
});

test('closed before the scene was even loaded: it is disposed when it arrives, never prepared', async (t) => {
  let arrive!: () => void;
  const r = rig(t, { sceneLoads: new Promise<void>((resolve) => (arrive = resolve)) });
  await r.run.show({ fromSlice: true });
  r.opened().onClose();
  assert.ok(!r.take().includes('scene:dispose'), 'nothing to dispose yet');
  arrive();
  await r.flush();
  assert.deepEqual(r.take(), ['scene:dispose']);
});

test('with no score left playing, the theme is still held until the scene ends, and nothing waits', async (t) => {
  const r = rig(t);
  await r.run.show({ fromSlice: true });
  await r.flush();
  assert.ok(r.log.includes('theme:hold'));
  r.take();
  r.opened().opts.interlude!.lastCardOut!();
  playInterlude(r.opened().opts.interlude!);
  await r.flush();
  assert.deepEqual(r.take(), ['scene:play']);
});

test('credits that fail to load release everything, and can be opened again', async (t) => {
  const error = t.mock.method(console, 'error', () => undefined);
  const r = rig(t, { score: true, loadFails: true });
  await r.run.show({ fromSlice: true });
  await r.flush();
  assert.equal(error.mock.callCount(), 1);
  for (const done of ['score:fade 3', 'theme:in 3', 'preparation:release']) assert.ok(r.log.includes(done), done);
  assert.ok(r.log.includes('scene:dispose'));
  assert.equal(r.run.carriesScore, false);
  r.allowLoad();
  r.take();
  await r.run.show();
  assert.deepEqual(r.take(), ['credits:show']);
});

test('opening the credits again while they are open changes nothing', async (t) => {
  const r = rig(t);
  await r.run.show({ fromSlice: true });
  await r.flush();
  r.take();
  await r.run.show({ fromSlice: true });
  await r.run.show();
  assert.deepEqual(r.take(), []);
});

test('the scene waits for the session to be gone before it takes the canvas', async (t) => {
  const r = rig(t, { session: true });
  await r.run.show({ fromSlice: true });
  await r.flush();
  let gone = false;
  void r.scene.sessionGone!().then(() => (gone = true));
  await r.flush();
  assert.equal(gone, false);
  r.leaveSession();
  await r.flush();
  assert.equal(gone, true);
  let again = false;
  void r.scene.sessionGone!().then(() => (again = true));
  await r.flush();
  assert.equal(again, true, 'and at once when there is none');
});

test("each showing plays its episode's credits; Episode 1's when none is named (add-episode-select D11)", async (t) => {
  const r = rig(t);
  await r.run.show();
  assert.deepEqual(r.asked, ['ep01']);
  assert.deepEqual(r.opened().opts.credits, { headline: [{ title: 'ep01' }], sections: [] });
  r.opened().onClose('closed');
  r.take();
  await r.run.show({ episode: 'ep02' });
  assert.deepEqual(r.asked, ['ep01', 'ep02']);
});

test('a roll after an episode that runs out offers the next episode (D7)', async (t) => {
  const r = rig(t, { session: true });
  await r.run.show({ fromSlice: true, episode: 'ep01' });
  r.leaveSession();
  r.take();
  r.opened().onClose('ended');
  assert.deepEqual(r.take().filter((l) => l.startsWith('rollEnded')), ['rollEnded ep01']);
});

test('Escape on the credits after an episode goes to the main menu, with no next-episode offer (D7)', async (t) => {
  const r = rig(t, { session: true });
  await r.run.show({ fromSlice: true, episode: 'ep01' });
  r.opened().onClose('closed');
  assert.ok(!r.log.some((l) => l.startsWith('rollEnded')));
});

test('the title menu credits never lead on to an episode', async (t) => {
  const r = rig(t);
  await r.run.show({ episode: 'ep01' });
  r.opened().onClose('ended');
  assert.ok(!r.log.some((l) => l.startsWith('rollEnded')));
});
