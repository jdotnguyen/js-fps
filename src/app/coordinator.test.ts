import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SessionCoordinator, type SessionLifecycleHost } from './coordinator.ts';
import type { PlaySession, SessionIntent } from './session.ts';
import type { SaveData } from '../game/save.ts';
import upperJson from '../data/episodes/ep04/episode.json' with { type: 'json' };
import episodeJson from '../data/episodes/ep03/episode.json' with { type: 'json' };
import { episodeValidator } from '../data/types/episode.ts';
import { openingCinematicFor } from './openingCinematic.ts';
import { sessionDestination } from './sessionDestination.ts';
import { parseLaunchPlan } from './launch.ts';

const episode = episodeValidator('ep03')(episodeJson, 'ep03/episode.json');
const bridge = { episode: episode.id, level: 'mina_morning', next: null } as SaveData;

test('Episode 3 starts at reception, preserves the saved visit and accepts either direct visit without a film', () => {
  function check(intent: SessionIntent, level: string) {
    const dest = sessionDestination(intent, [episode]);
    assert.equal(dest.sessionEpisode, episode.id);
    assert.equal(dest.levelId, level);
    assert.equal(openingCinematicFor(intent, () => episode, episode.id), null);
  }
  check({ kind: 'newGame', slot: 2, episode: episode.id, difficulty: 'story' }, bridge.level);
  check({ kind: 'nextEpisode', save: { ...bridge, episode: 'ep02', level: 'research_wing', next: episode.id } }, bridge.level);
  for (const level of [bridge.level, 'stairwell']) {
    check({ kind: 'load', save: { ...bridge, level } }, level);
    check({ kind: 'autoLoad', plan: parseLaunchPlan('?slot=scratch&level=' + level).autoLoad! }, level);
  }
});

test('Upper Deck preserves direct station jumps, old visits and both evening entry routes', () => {
  const upper = episodeValidator('ep04')(upperJson, 'ep04/episode.json');
  const target = (intent: SessionIntent) => sessionDestination(intent, [upper]).levelId;
  assert.equal(target({ kind: 'newGame', slot: 0, difficulty: 'story', episode: upper.id }), 'josh_evening');
  assert.equal(target({ kind: 'nextEpisode', save: { ...bridge, next: upper.id } }), 'josh_evening');
  assert.equal(target({ kind: 'load', save: { ...bridge, episode: upper.id, level: 'upper_deck' } }), 'upper_deck');
  for (const q of ['jump=ud_start', 'level=josh_evening&jump=ud_lift', 'level=upper_deck']) {
    assert.equal(target({ kind: 'autoLoad', plan: parseLaunchPlan('?debug&slot=scratch&' + q).autoLoad! }), 'upper_deck');
  }
});

test('a live visit unloads before the next prepares, retries from the saved visit and plays its film just once', async (t) => {
  const log: string[] = [];
  let fail = true;
  t.mock.method(console, 'error', () => {});
  const coordinator = new SessionCoordinator({
    episode: () => episode,
    showTitleBackdrop() {}, hideTitleBackdrop() {}, showTitleMenu() {}, hideMenu() {}, setTitleMusic() {},
    startColdOpen() { throw new Error('unexpected cold open'); },
    showLoading() {}, async hideLoading() { log.push('ready'); },
    showLoadError(message) { log.push(message); },
    async createSession(intent) {
      const { levelId } = sessionDestination(intent, [episode]);
      const id = openingCinematicFor(intent, () => episode, episode.id);
      log.push('load ' + levelId);
      if (intent.kind === 'transition') {
        assert.equal(intent.save, bridge);
        if (fail) throw new Error('load failed');
      }
      return {
        game: { episode: episode.id, snapshot: () => bridge } as unknown as PlaySession['game'],
        levelId, opening: !!id,
        resetTutorials() {},
        start() { log.push('play ' + id); },
        dispose() { log.push('dispose ' + levelId); },
      };
    },
  });
  await coordinator.start({ kind: 'load', save: bridge });
  const first = coordinator.active!.game;
  assert.equal(await coordinator.transitionLevel(first, 'research_wing'), false);
  assert.equal(await coordinator.transitionLevel(first, 'stairwell'), false);
  assert.deepEqual(log, ['load mina_morning', 'ready', 'dispose mina_morning', 'load stairwell', 'load failed']);
  fail = false;
  log.length = 0;
  await coordinator.start({ kind: 'load', save: bridge });
  assert.equal(await coordinator.transitionLevel(first, 'stairwell'), false);
  const current = coordinator.active!.game;
  const load = coordinator.transitionLevel(current, 'stairwell');
  assert.equal(await coordinator.transitionLevel(current, 'stairwell'), false);
  assert.equal(await load, true);
  assert.equal(await coordinator.transitionLevel(coordinator.active!.game, 'stairwell'), false);
  assert.deepEqual(log, ['load mina_morning', 'ready', 'dispose mina_morning', 'load stairwell', 'ready', 'play main_stairwell']);
});

// session-loading "A teardown error still reaches the title".

test('a session that throws while disposing still reaches the title', async (t) => {
  const shown: string[] = [];
  const failure = new Error('freed engine');
  const session = {
    dispose: () => {
      throw failure;
    },
  } as unknown as PlaySession;
  const host: SessionLifecycleHost = {
    showTitleBackdrop: () => void shown.push('backdrop'),
    hideTitleBackdrop: () => {},
    showTitleMenu: () => void shown.push('menu'),
    hideMenu: () => {},
    showLoading: () => {},
    hideLoading: async () => {},
    showLoadError: () => {},
    setTitleMusic: () => {},
    createSession: async () => session,
  };
  const logged = t.mock.method(console, 'error', () => {});
  const coordinator = new SessionCoordinator(host);
  await coordinator.start({ kind: 'newGame', slot: 0, difficulty: 'standard' });
  assert.equal(coordinator.active, session);

  assert.doesNotThrow(() => coordinator.enterTitle());
  assert.deepEqual(shown, ['backdrop', 'menu']);
  assert.equal(coordinator.active, null);
  assert.deepEqual(logged.mock.calls.map((c) => c.arguments), [['[session] dispose failed', failure]]);
});
