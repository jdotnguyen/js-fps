import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SessionCoordinator, type SessionLifecycleHost } from './coordinator.ts';
import type { PlaySession } from './session.ts';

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
