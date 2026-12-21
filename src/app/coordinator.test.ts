import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SessionCoordinator, type SessionLifecycleHost } from './coordinator.ts';
import type { PlaySession, SessionIntent } from './session.ts';
import type { SaveData } from '../game/save.ts';
import upperJson from '../data/episodes/ep04/episode.json' with { type: 'json' };
import { episodeValidator } from '../data/types/episode.ts';
import { sessionDestination } from './sessionDestination.ts';
import { parseLaunchPlan } from './launch.ts';

const bridge = { episode: 'ep03', level: 'stairwell', next: null } as SaveData;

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
