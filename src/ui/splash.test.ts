import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

// startSplash with a minimal fake DOM, in the reduced-motion path so each card is a plain timed hold.
type Handler = (e: unknown) => void;
const keyHandlers: Handler[] = [];
const g = globalThis as Record<string, unknown>;
g.window = globalThis;
g.matchMedia = () => ({ matches: true });
g.addEventListener = (type: string, h: Handler) => void (type === 'keydown' && keyHandlers.push(h));
g.removeEventListener = (type: string, h: Handler) => {
  if (type === 'keydown') keyHandlers.splice(keyHandlers.indexOf(h), 1);
};
g.MutationObserver = class {
  observe(): void {}
  disconnect(): void {}
};
g.document = { querySelector: () => null };

function fakeEl(): { hidden: boolean; classList: { add: (c: string) => void; contains: () => boolean }; textContent: string; style: Record<string, string>; remove: () => void; removed: boolean } {
  const el = { hidden: true, textContent: '', style: {} as Record<string, string>, removed: false, classList: { add: () => undefined, contains: () => false }, remove: () => void (el.removed = true) };
  return el;
}

const { startSplash, ZOMBIE_SPLASH_SAMPLES } = await import('./splash.ts');

function fakeRoot(): { root: HTMLElement; engine: ReturnType<typeof fakeEl>; dev: ReturnType<typeof fakeEl>; pointerHandlers: Handler[]; rootEl: ReturnType<typeof fakeEl> } {
  const engine = fakeEl();
  const dev = fakeEl();
  const rootEl = fakeEl();
  const pointerHandlers: Handler[] = [];
  const parts: Record<string, unknown> = { '#splash-engine': engine, '#splash-dev': dev, '#splash-dev img': { style: {} } };
  const root = Object.assign(rootEl, {
    querySelector: (sel: string) => parts[sel] ?? null,
    addEventListener: (type: string, h: Handler) => void (type === 'pointerdown' && pointerHandlers.push(h)),
    removeEventListener: () => undefined,
  });
  return { root: root as unknown as HTMLElement, engine, dev, pointerHandlers, rootEl };
}

test('no key or click advances a splash card; each plays its full length', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { root, engine, dev, pointerHandlers } = fakeRoot();
    const splash = startSplash(root, '');
    assert.equal(keyHandlers.length, 0, 'the splash listens for no key press (no skip, no audio gate here)');
    assert.equal(pointerHandlers.length, 0, 'and for no click');

    const finished = splash.finish();
    await Promise.resolve();
    assert.equal(engine.hidden, false, 'the engine card is showing');

    for (const key of ['Escape', 'Enter', ' ']) for (const h of keyHandlers) h({ key, repeat: false });
    for (const h of pointerHandlers) h({});
    mock.timers.tick(3199);
    await Promise.resolve();
    assert.equal(engine.hidden, false, 'still showing 1 ms before its hold ends');

    mock.timers.tick(1);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    assert.equal(engine.hidden, true, 'the engine card ends at its full length');
    assert.equal(dev.hidden, false, 'then the developer card shows');

    mock.timers.tick(3200);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    mock.timers.tick(700); // the fade-out
    await finished;
    assert.equal(dev.hidden, true);
  } finally {
    mock.timers.reset();
  }
});

test('?nosplash still removes the splash at once', () => {
  const { root, rootEl } = fakeRoot();
  const splash = startSplash(root, '?nosplash');
  assert.equal(rootEl.removed, true);
  assert.ok(splash);
});

test('the audio-unlock prompt still waits for a key press, then the splash plays', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { root, engine } = fakeRoot();
    const splash = startSplash(root, '');
    let resumed = 0;
    const ctx = { state: 'suspended' };
    splash.attachAudio({ ctx, resume: async () => void resumed++ } as never);
    const finished = splash.finish();
    await Promise.resolve();
    assert.equal(keyHandlers.length, 1, 'the one key listener is the audio-unlock prompt');
    assert.equal(engine.hidden, true, 'no card plays before the player unlocks audio');
    keyHandlers[0]!({ key: 'a', repeat: false });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    assert.equal(resumed, 1);
    assert.equal(engine.hidden, false, 'the engine card plays after the unlock');
    assert.equal(keyHandlers.length, 0, 'the prompt listener is gone');
    mock.timers.tick(3200);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    mock.timers.tick(3200);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    mock.timers.tick(700);
    await finished;
  } finally {
    mock.timers.reset();
  }
});

function fakeVideo(): { currentTime: number; muted: boolean; hidden: boolean; plays: number; listeners: Record<string, Handler>; play: () => Promise<void>; pause: () => void; addEventListener: (t: string, h: Handler) => void; removeEventListener: (t: string) => void } {
  const v = {
    currentTime: 9,
    muted: false,
    hidden: false,
    plays: 0,
    listeners: {} as Record<string, Handler>,
    play: async () => void v.plays++,
    pause: () => undefined,
    addEventListener: (type: string, h: Handler) => void (v.listeners[type] = h),
    removeEventListener: (type: string) => void delete v.listeners[type],
  };
  return v;
}

test('both cards play their intro videos to the end, their sound on the SFX bus', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  g.matchMedia = () => ({ matches: false });
  try {
    const { root, engine, dev } = fakeRoot();
    const engineVideo = fakeVideo();
    const devVideo = fakeVideo();
    const videos: Record<string, unknown> = { '#splash-engine video': engineVideo, '#splash-dev video': devVideo };
    const querySelector = (root as unknown as { querySelector: (s: string) => unknown }).querySelector;
    Object.assign(root, { querySelector: (sel: string) => videos[sel] ?? querySelector(sel) });
    const sfx = { name: 'sfx' };
    const routed: unknown[] = [];
    const ctx = { state: 'running', createMediaElementSource: (v: unknown) => ({ connect: (to: unknown) => void routed.push([v, to]) }) };

    const splash = startSplash(root, '');
    splash.attachAudio({ ctx, buses: { sfx } } as never);
    const finished = splash.finish();
    await Promise.resolve();
    assert.equal(engine.hidden, false, 'the engine card is showing');
    assert.equal(engineVideo.plays, 1, 'its video plays');
    assert.equal(engineVideo.currentTime, 0, 'from its start');
    assert.deepEqual(routed, [[engineVideo, sfx]], 'its sound goes through the SFX bus');

    mock.timers.tick(5000);
    await Promise.resolve();
    assert.equal(engine.hidden, false, 'a slow video is not cut off at its nominal length');

    engineVideo.listeners.ended!({});
    for (let i = 0; i < 5; i++) await Promise.resolve();
    assert.equal(engine.hidden, true, 'the engine card ends when its video ends');
    assert.equal(dev.hidden, false, 'then the developer card shows');
    assert.equal(devVideo.plays, 1, 'and plays the signature video');
    assert.deepEqual(routed[1], [devVideo, sfx]);

    devVideo.listeners.ended!({});
    for (let i = 0; i < 5; i++) await Promise.resolve();
    assert.equal(dev.hidden, true, 'the developer card ends when its video ends');
    mock.timers.tick(700); // the fade-out
    await finished;
  } finally {
    g.matchMedia = () => ({ matches: true });
    mock.timers.reset();
  }
});

test('normal boot requests no gameplay samples, while ?zombiesplash prepares its own cues', () => {
  g.matchMedia = () => ({ matches: false });
  try {
    const requested: string[][] = [];
    const engine = {
      ctx: { state: 'running' },
      loadSamples: async (opts: { names?: Iterable<string> }) => {
        requested.push([...(opts.names ?? [])]);
      },
    };
    const normal = startSplash(fakeRoot().root, '');
    normal.attachAudio(engine as never);
    assert.deepEqual(requested, [], 'normal splash requests no gameplay samples');

    const zombie = startSplash(fakeRoot().root, '?zombiesplash');
    zombie.attachAudio(engine as never);
    assert.deepEqual(requested, [[...ZOMBIE_SPLASH_SAMPLES]], 'alternate splash owns its three cues');
  } finally {
    g.matchMedia = () => ({ matches: true });
  }
});

test('reduced-motion ?zombiesplash skips the zombie act and requests no samples', () => {
  g.matchMedia = () => ({ matches: true });
  const requested: string[][] = [];
  const zombie = startSplash(fakeRoot().root, '?zombiesplash');
  zombie.attachAudio({
    ctx: { state: 'running' },
    loadSamples: async (opts: { names?: Iterable<string> }) => {
      requested.push([...(opts.names ?? [])]);
    },
  } as never);
  assert.deepEqual(requested, []);
});
