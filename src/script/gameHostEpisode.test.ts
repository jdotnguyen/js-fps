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
