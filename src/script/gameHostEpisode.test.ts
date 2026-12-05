/** The end of an episode as the game host runs it (episode-progression spec; add-episode-select D6). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGameHost, type GameHostDeps } from './gameHost.ts';
import { SceneTimers } from '../core/sceneTimers.ts';
import { ACTIONS } from './actions.ts';

function rig(withCredits = true) {
  const log: string[] = [];
  const game = { flags: {} as Record<string, unknown>, mode: 'playing', quitToTitle: () => log.push('title') };
  let cover!: () => void;
  const host = createGameHost({
    events: { on: () => () => undefined, emit: () => undefined },
    game,
    toasts: { show: (t: string) => log.push(`toast:${t}`) },
    finishEpisode: () => {
      log.push(`finish (slice_done ${String(game.flags['slice_done'])})`);
      return 'ep01';
    },
    ...(withCredits
      ? {
          showCredits: (opts?: unknown) => {
            log.push(`credits ${JSON.stringify(opts)}`);
            return new Promise<void>((r) => (cover = r));
          },
        }
      : {}),
  } as unknown as GameHostDeps);
  return { host, log, game, cover: () => cover() };
}

test('endEpisode records the episode and autosaves before the credits open, then goes to the title once they cover', async () => {
  const r = rig();
  r.host.endEpisode!();
  assert.deepEqual(r.log, ['finish (slice_done true)', 'credits {"fromSlice":true,"episode":"ep01"}']);
  r.cover();
  await new Promise((res) => setTimeout(res, 0));
  assert.equal(r.log.at(-1), 'title');
});

test('without a credits overlay, endEpisode still records the episode and goes to the title', () => {
  const r = rig(false);
  r.host.endEpisode!();
  assert.deepEqual(r.log, ['finish (slice_done true)', 'title', 'toast:End of slice']);
});


/** A host with the episode card wired, a fight that can be on, and the slot's seen record. */
function cardRig() {
  const shown: string[] = [];
  const seen = new Set<string>();
  const timers = new SceneTimers();
  const state = { fight: false, control: true };
  const game = { flags: {}, mode: 'playing', episode: 'ep01', slot: 0, quitToTitle: () => undefined };
  const host = createGameHost({
    events: { on: () => () => undefined, emit: () => undefined },
    game,
    titleCard: { show: (t: string, s: string, secs: number, o?: { overPlay?: boolean }) => shown.push(`${t}/${s}/${secs}/${o?.overPlay ? 'over' : 'black'}`), hide: () => undefined },
    saves: { seen: () => seen, markSeen: (_slot: number, id: string) => void seen.add(id) },
    episodeCard: {
      card: () => ({ title: 'EPISODE 1', sub: 'THALASSA DEEP', s: 4 }),
      ready: () => state.control && !state.fight,
      after: (s: number, fn: () => void, dropped: () => void) => timers.after(s, fn, dropped),
    },
  } as unknown as GameHostDeps);
  const run = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds * 60); i++) timers.update(1 / 60);
  };
  return { host, shown, seen, timers, state, run, game };
}

test('the episode card shows over live play with its own text, once per playthrough', () => {
  const r = cardRig();
  r.host.episodeCard!();
  assert.deepEqual(r.shown, ['EPISODE 1/THALASSA DEEP/4/over']);
  assert.ok(r.seen.has('episodeCard:ep01'));
  r.host.episodeCard!();
  assert.equal(r.shown.length, 1, 'a load, restart or replay never shows it again');
});

test('due during a fight, the card waits until the fight is over (episode-title-card spec)', () => {
  const r = cardRig();
  r.state.fight = true;
  r.host.episodeCard!();
  r.run(5);
  assert.deepEqual(r.shown, []);
  assert.equal(r.seen.has('episodeCard:ep01'), false, 'not marked until it shows');
  r.host.episodeCard!();
  r.state.fight = false;
  r.run(0.5);
  assert.deepEqual(r.shown, ['EPISODE 1/THALASSA DEEP/4/over'], 'shown once, not once per call');
});

test('a skipped intro still shows the card once the player has control', () => {
  const r = cardRig();
  r.state.control = false;
  ACTIONS['episodeCard']!.skip!({ do: 'episodeCard' } as never, { host: r.host } as never);
  r.run(2);
  assert.deepEqual(r.shown, []);
  r.state.control = true;
  r.run(0.5);
  assert.equal(r.shown.length, 1);
});

test('a restart that drops the wait lets the card come later, still only once', () => {
  const r = cardRig();
  r.state.fight = true;
  r.host.episodeCard!();
  r.timers.clear();
  r.state.fight = false;
  r.host.episodeCard!();
  assert.equal(r.shown.length, 1);
});

// ---------------------------------------------------------------- the lead-in and early preparation (ep02-ending-and-credits D5, D6)

/** A host for Episode 2's end: its credits scene, the scene engine's hush and the event bus, all logged. */
function endingRig() {
  const log: string[] = [];
  const listeners = new Map<string, Array<(p: unknown) => void>>();
  const game = { flags: {} as Record<string, unknown>, mode: 'playing', episode: 'ep02', slot: 0, quitToTitle: () => log.push('title') };
  const host = createGameHost({
    events: {
      on: (name: string, fn: (p: unknown) => void) => {
        (listeners.get(name) ?? listeners.set(name, []).get(name)!).push(fn);
        return () => undefined;
      },
      emit: (name: string) => void log.push(`event ${name}`),
    },
    game,
    audio: { hush: (buses: readonly string[], s: number) => void log.push(`hush ${buses.join(',')} ${s}`) },
    speech: { say: () => null, stopAll: () => undefined, onlySpeakers: (who: readonly string[] | null) => void log.push(`speakers ${who === null ? 'all' : who.join(',')}`) },
    toasts: { show: () => undefined },
    credits: {
      prepare: (episode: string) => void log.push(`credits:prepare ${episode}`),
      startCarry: (episode: string, s: number) => void log.push(`credits:carry ${episode} ${s}`),
    },
    finishEpisode: () => {
      log.push('finish');
      return 'ep02';
    },
    showCredits: (opts?: unknown) => {
      log.push(`credits ${JSON.stringify(opts)}`);
      return Promise.resolve();
    },
  } as unknown as GameHostDeps);
  const toTitle = (): void => {
    for (const fn of listeners.get('game:mode') ?? []) fn({ mode: 'title' });
  };
  return { host, log, toTitle };
}

/** Run one action step as the sequence runtime does, `dt` at a time, until it finishes; returns the steps taken. */
function runStep(step: Record<string, unknown>, host: ReturnType<typeof endingRig>['host'], dt = 1 / 60): number {
  const def = ACTIONS[step['do'] as string]!;
  const running = def.start(def.validate(step, 'step'), { host, seqId: 'test', missing: () => undefined } as never);
  if (!running) return 0;
  let n = 0;
  while (!running.update(dt)) if (++n > 10_000) throw new Error('never finished');
  return n + 1;
}

test('prepareCredits asks the shell to prepare the running episode\'s credits scene', () => {
  const r = endingRig();
  runStep({ do: 'prepareCredits' }, r.host);
  assert.deepEqual(r.log, ['credits:prepare ep02']);
});

test('endEpisode with a lead-in: the radio comes in as the platform fades, and the episode ends at the cut', () => {
  const r = endingRig();
  const def = ACTIONS['endEpisode']!;
  const running = def.start(def.validate({ do: 'endEpisode', leadIn: 0.5 }, 'step'), { host: r.host, seqId: 'test' } as never)!;
  assert.deepEqual(r.log, ['credits:carry ep02 0.5', 'hush ambience,sfx,music,voice 0.5'], 'the L-cut starts at once');
  for (let i = 0; i < 29; i++) assert.equal(running.update(1 / 60), false);
  assert.ok(!r.log.includes('finish'), 'not yet recorded: the episode ends at the cut');
  assert.equal(running.update(1 / 60) || running.update(1 / 60), true);
  assert.deepEqual(r.log.slice(2), ['event story:slice_end', 'finish', 'credits {"fromSlice":true,"instant":true,"episode":"ep02"}'], 'recorded and autosaved at the cut, then the credits cut in');
  r.toTitle();
  assert.equal(r.log.at(-1), 'speakers all', 'the title lifts the hush');
});

test('endEpisode without a lead-in is as it always was', () => {
  const r = endingRig();
  assert.equal(runStep({ do: 'endEpisode' }, r.host), 0, 'instant');
  assert.deepEqual(r.log, ['event story:slice_end', 'finish', 'credits {"fromSlice":true,"episode":"ep02"}']);
});

test("endEpisode's lead-in is 0 to 1 s", () => {
  const def = ACTIONS['endEpisode']!;
  for (const leadIn of [-0.1, 1.5]) assert.throws(() => def.validate({ do: 'endEpisode', leadIn }, 'step'), /leadIn/);
});

test('a skipped endEpisode ends the episode once, at once', () => {
  const r = endingRig();
  const def = ACTIONS['endEpisode']!;
  const running = def.start(def.validate({ do: 'endEpisode', leadIn: 0.5 }, 'step'), { host: r.host, seqId: 'test' } as never)!;
  running.skip!();
  running.skip!();
  assert.equal(r.log.filter((l) => l === 'finish').length, 1);
});
