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
  roll?: string;
  coda?: (signal: AbortSignal) => Promise<void>;
  prelude?: (signal: AbortSignal) => Promise<void>;
  fadeIn?: number;
  midRoll?: { at: number; play: (signal: AbortSignal) => Promise<void>; lead?: { seconds: number; cue: () => void } };
}

/** Each episode's credits scene, as its `credits.json` names it. */
const POST_CREDITS: Record<string, string> = { ep01: 'topside_call', ep02: 'security_room', ep04: 'surface_packets', ep05: 'kessler_call' };

/** The shell's side of the credits, with every call it receives logged in order. */
function rig(t: TestContext, setup: { session?: boolean; score?: boolean; sceneFails?: boolean; loadFails?: boolean; sceneLoads?: Promise<void>; roomFade?: number } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const log: string[] = [];
  const events = new EventBus();
  let inSession = setup.session ?? false;
  let score: { playing: boolean; fadeOutAll: (s: number) => void } | null =
    (setup.score ?? false) ? { playing: true, fadeOutAll: (s) => void log.push(`score:fade ${s}`) } : null;
  let opened: { onClose: (how?: 'ended' | 'closed') => void; opts: Opts } | null = null;
  let loadFails = setup.loadFails ?? false;
  const asked: string[] = [];
  /** The `postCredits` ids the shell was asked to build. */
  const built: string[] = [];

  const scene = {
    sessionGone: null as (() => Promise<void>) | null,
    signal: null as AbortSignal | null,
    end: (): void => undefined,
    fail: (_: Error): void => undefined,
  };
  const made: CreditsScene = {
    prepare: async () => void log.push('scene:prepare'),
    afterCards: (signal) => {
      log.push('scene:play');
      scene.signal = signal;
      return new Promise<void>((resolve, reject) => {
        scene.end = resolve;
        scene.fail = reject;
      });
    },
    dispose: () => void log.push('scene:dispose'),
  };
  /** Episode 2's kind of scene: a prelude, a mid-roll return and a carried radio (ep02-ending-and-credits D3, D5). */
  const room: CreditsScene = {
    prepare: async () => void log.push('room:prepare'),
    prelude: async () => void log.push('room:prelude'),
    // Episode 2's scene cuts to its card on a beat: no fade from the game (ep02-security-room-hails D13). A scene may still ask for one.
    ...(setup.roomFade ? { fadeIn: setup.roomFade } : {}),
    midRoll: { at: 0.35, play: async () => void log.push('room:midRoll'), lead: { seconds: 2, cue: () => void log.push('room:lead') } },
    carry: { start: (s) => void log.push(`radio:start ${s}`), fadeOut: (s) => void log.push(`radio:fade ${s}`) },
    dispose: () => void log.push('room:dispose'),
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
    evening: () => inSession ? {version:1, josh:40, nick:38, opened:true, portrait:'solo', offset:.3} : undefined,
    createScene: async (id, sessionGone, evening) => {
      if (evening) log.push('wins ' + evening.josh);
      built.push(id);
      if (id === 'security_room') {
        log.push('room:create');
        return room;
      }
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
      const postCredits = POST_CREDITS[episode];
      return { headline: [{ title: episode }], sections: [], ...(postCredits ? { postCredits } : {}) };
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
    built,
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

test('a pending receipt owns the outgoing save even after the session leaves', async t => {
  const r = rig(t, {session:true});
  r.run.prepare('ep04');
  r.leaveSession();
  await r.flush();
  assert.ok(r.log.includes('wins 40'));
  r.run.discard();
});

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
  assert.deepEqual(r.opened().opts.credits, { headline: [{ title: 'ep01' }], sections: [], postCredits: 'topside_call' });
  r.opened().onClose('closed');
  r.take();
  await r.run.show({ episode: 'ep02' });
  assert.deepEqual(r.asked, ['ep01', 'ep02']);
});

test('the Tokyo call waits for the last shift to finish even when prepared before the first card', async (t) => {
  const r = rig(t, { session: true });
  await r.run.show({ fromSlice: true, episode: 'ep05' });
  r.leaveSession();
  await r.flush();
  const { interlude, roll, coda } = r.opened().opts;
  assert.equal(interlude, undefined);
  assert.equal(roll, 'last_shift');
  assert.ok(coda);
  assert.equal(r.scene.signal, null);
  const signal = new AbortController().signal;
  const call = coda(signal);
  await r.flush();
  assert.equal(r.scene.signal, signal);
  r.scene.end();
  await call;
  r.opened().onClose('ended');
  assert.equal(r.log.filter(l => l === 'scene:play').length, 1);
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

// ---------------------------------------------------------------- a scene per episode (ep02-ending-and-credits D3, D5, D6)

test("each episode's credits build the scene its postCredits names: Episode 2 never builds the Topside call", async (t) => {
  const r = rig(t, { session: true });
  await r.run.show({ fromSlice: true, episode: 'ep01' });
  await r.flush();
  assert.deepEqual(r.built, ['topside_call']);
  r.opened().onClose();
  await r.run.show({ fromSlice: true, episode: 'ep02' });
  await r.flush();
  assert.deepEqual(r.built, ['topside_call', 'security_room']);
});

test('Episode 2: prepared during the reunion, its radio starts before the cut, and the credits adopt it', async (t) => {
  const r = rig(t, { session: true, score: true });
  r.run.prepare('ep02');
  await r.flush();
  assert.deepEqual(r.take(), ['preparation:hold', 'room:create', 'room:prepare']);
  r.run.prepare('ep02');
  await r.flush();
  assert.deepEqual(r.take(), [], 'preparing again keeps the one already made');

  r.run.startCarry('ep02', 0.5);
  await r.flush();
  assert.deepEqual(r.take(), ['radio:start 0.5'], 'the L-cut: the radio fades in over the lead-in');

  await r.run.show({ instant: true, fromSlice: true, episode: 'ep02' });
  await r.flush();
  assert.deepEqual(r.take(), ['theme:hold', 'credits:show'], 'adopted: nothing made twice, the radio not restarted');
  assert.equal(r.run.carriesScore, false, 'no score is carried under a scene that carries its own sound');
  const { opts } = r.opened();
  assert.equal(opts.interlude, undefined, 'no scene after the cards');
  assert.ok(opts.prelude, 'the room opens the credits');
  assert.equal(opts.fadeIn, undefined, 'cut to, with no fade to black');
  assert.equal(opts.midRoll?.at, 0.35, 'and returns mid-roll');
  assert.equal(opts.midRoll?.lead?.seconds, 2, 'with its lead-in a bar before');
  opts.midRoll!.lead!.cue();
  assert.deepEqual(r.take(), ['room:lead'], "which is the scene's own");

  r.leaveSession();
  await opts.prelude!(new AbortController().signal);
  await opts.midRoll!.play(new AbortController().signal);
  await r.tick(600_000);
  assert.deepEqual(r.take(), ['room:prelude', 'room:midRoll'], 'the theme is held throughout, and no score fades');

  r.opened().onClose('ended');
  assert.deepEqual(r.take(), ['radio:fade 3', 'theme:in 3', 'room:dispose', 'preparation:release', 'closed', 'rollEnded ep02'], 'the radio fades as the theme comes in');
});

test('Episode 2 credits opened without the lead-in still carry the radio, started as they open', async (t) => {
  const r = rig(t, { session: true });
  r.run.prepare('ep02');
  await r.flush();
  r.take();
  await r.run.show({ instant: true, fromSlice: true, episode: 'ep02' });
  await r.flush();
  assert.deepEqual(r.take(), ['theme:hold', 'radio:start 0.3', 'credits:show']);
});

test('Escape on Episode 2 credits quits the session, fades the radio and frees the room', async (t) => {
  const r = rig(t, { session: true });
  r.run.prepare('ep02');
  r.run.startCarry('ep02', 0.5);
  await r.run.show({ instant: true, fromSlice: true, episode: 'ep02' });
  await r.flush();
  r.take();
  r.opened().onClose('closed');
  assert.deepEqual(r.take(), ['quit (score stopped)', 'radio:fade 3', 'theme:in 3', 'room:dispose', 'preparation:release', 'closed']);
});

test('a scene that asks for a fade from the game still gets it, passed to the overlay with its prelude', async (t) => {
  const r = rig(t, { roomFade: 1.5 });
  r.run.prepare('ep02');
  await r.flush();
  await r.run.show({ instant: true, fromSlice: true, episode: 'ep02' });
  await r.flush();
  assert.equal(r.opened().opts.fadeIn, 1.5);
});

test('a session that ends without reaching the credits frees the scene prepared for them', async (t) => {
  const r = rig(t, { session: true });
  r.run.prepare('ep02');
  r.run.startCarry('ep02', 0.5);
  await r.flush();
  r.take();
  r.run.discard();
  assert.deepEqual(r.take(), ['room:dispose', 'preparation:release']);
  r.run.discard();
  assert.deepEqual(r.take(), [], 'only once');
  await r.run.show({ fromSlice: true, episode: 'ep02' });
  await r.flush();
  assert.deepEqual(r.built, ['security_room', 'security_room'], 'a later showing makes its own');
});

test('a scene that arrives after the session was discarded is freed, and its radio never starts', async (t) => {
  const r = rig(t, { session: true });
  // Within one turn: the episode's credits data, and so its scene, have not arrived yet.
  r.run.prepare('ep02');
  r.run.startCarry('ep02', 0.5);
  r.run.discard();
  await r.flush();
  const log = r.take();
  assert.ok(!log.includes('radio:start 0.5'), log.join(', '));
  assert.ok(log.includes('room:dispose'), log.join(', '));
});

test("a scene prepared for another episode is freed when this one's credits open", async (t) => {
  const r = rig(t, { session: true });
  r.run.prepare('ep02');
  await r.flush();
  r.take();
  await r.run.show({ fromSlice: true, episode: 'ep01' });
  await r.flush();
  const log = r.take();
  assert.ok(log.includes('room:dispose'));
  assert.deepEqual(r.built, ['security_room', 'topside_call']);
});

test('the title menu credits free a prepared scene and build none', async (t) => {
  const r = rig(t);
  r.run.prepare('ep02');
  await r.flush();
  r.take();
  await r.run.show({ episode: 'ep02' });
  await r.flush();
  assert.deepEqual(r.take(), ['room:dispose', 'preparation:release', 'credits:show']);
  assert.equal(r.opened().opts.prelude, undefined);
  assert.equal(r.opened().opts.midRoll, undefined);
});
