import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { CameraFeedOptions } from '../script/host.ts';
import { DESK_FEED_ID, DESK_STATES, DESK_VIEWS, StairwellDesk, deskKeyAction, nextChannel, type DeskChannel } from './stairwellDesk.ts';
import { buildStairwellConsole, findDeskConsole, SCREEN } from '../world/stairwellConsole.ts';

function rig(reducedMotion = false) {
  let clicks = 0;
  const events = new EventBus();
  const root = new THREE.Group();
  const monitor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1));
  monitor.userData.stairDeskMonitor = true;
  root.add(monitor);
  const finish = () => new THREE.MeshStandardMaterial();
  buildStairwellConsole(root, {
    enamel: finish(), ivory: finish(), steel: finish(), dark: finish(),
    own: (mat) => mat,
    texture: () => new THREE.Texture(),
    sign: () => finish(),
  });
  const deskConsole = findDeskConsole(root)!;
  let framed: THREE.Vector3 | null = null;
  let walking = false;
  const applied: Array<{ id: string; opts: CameraFeedOptions }> = [];
  const pushes: string[] = [];
  let held = 0;
  const listeners = new Map<string, (e: Event) => void>();
  const keys = {
    addEventListener: (type: string, fn: (e: Event) => void) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
  } as unknown as Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
  let approachDisposed = 0;
  const approachRoot = new THREE.Group();
  const channels: Array<DeskChannel | null> = [];
  events.on('stairwell:camera', ({ channel }) => channels.push(channel));
  const desk = new StairwellDesk({
    events,
    root,
    feeds: { apply: (id, opts) => applied.push({ id, opts }) },
    player: {
      control: {
        push: (over, owner) => {
          assert.equal(over.look, 'locked', 'look input cannot move the view off the active feed');
          pushes.push(owner ?? '');
          held++;
          return () => {
            held--;
          };
        },
      },
      lookAt: () => {},
      walkTo: () => {
        walking = true;
        return Promise.resolve();
      },
      cancelWalk: () => {
        walking = false;
      },
      frameView: (target) => {
        framed = target;
      },
    },
    playing: () => true,
    reducedMotion: () => reducedMotion,
    onKey: () => clicks++,
    keys,
    buildApproach: () => ({ root: approachRoot, dispose: () => approachDisposed++ }),
  });
  const state = (s: string): void => events.emit('stairwell:state' as never, { state: s } as never);
  const key = (code: string): void => listeners.get('keydown')?.({ code, repeat: false } as unknown as Event);
  const screen = monitor.children[0] as THREE.Mesh;
  return {
    events, desk, applied, pushes, held: () => held, channels, state, key, screen, listeners, approachRoot, approachDisposed: () => approachDisposed,
    clicks: () => clicks,
    console: deskConsole, framed: () => framed, walking: () => walking,
  };
}

test('with reduced motion each changed selector clicks once and Back immediately releases input', () => {
  const r = rig(true);
  r.state('inspect');
  r.desk.enter();
  r.desk.select(2);
  r.desk.select(1);
  r.desk.select(1);
  assert.equal(r.clicks(), 2);
  r.key('Backspace');
  assert.equal(r.held(), 0);
  assert.equal(r.desk.channel, null);
  r.desk.dispose();
});

test('channels wrap both ways and the keys map to cycle and back', () => {
  assert.equal(nextChannel(1, -1), 4);
  assert.equal(nextChannel(4, 1), 1);
  assert.equal(nextChannel(2, 1), 3);
  assert.equal(deskKeyAction('ArrowLeft'), -1);
  assert.equal(deskKeyAction('KeyD'), 1);
  assert.equal(deskKeyAction('KeyE'), 'back');
  assert.equal(deskKeyAction('KeyR'), null);
  assert.deepEqual(DESK_VIEWS.map((v) => v.channel), [1, 2, 3, 4]);
});

test('the desk is available from inspect through approach only', () => {
  const r = rig();
  assert.equal(r.desk.available, false, 'no state yet');
  r.desk.enter();
  assert.equal(r.desk.active, false);
  for (const s of ['inspect', 'car_lit', 'car_confirmed', 'motion_alert', 'approach']) {
    r.state(s);
    assert.ok(r.desk.available, s);
  }
  for (const s of ['assist', 'secured', 'chase', 'caught', 'collapsed']) {
    r.state(s);
    assert.equal(r.desk.available, false, s);
    assert.equal(DESK_STATES.has(s), false);
  }
  r.desk.dispose();
});

test('entry, switching and exit each emit the channel; null releases the view and input', () => {
  const r = rig();
  r.state('inspect');
  assert.equal(r.desk.interactable().enabled!(), true);
  r.desk.interactable().use();
  assert.equal(r.desk.channel, 1);
  assert.equal(r.held(), 1);
  assert.equal(r.screen.visible, true);
  assert.equal(r.desk.interactable().enabled!(), false, 'no re-entry at the desk');
  r.key('KeyD');
  r.key('ArrowRight');
  r.key('KeyA');
  r.key('ArrowLeft');
  r.key('ArrowLeft');
  assert.deepEqual(r.channels, [1, 2, 3, 2, 1, 4]);
  r.key('KeyE');
  assert.deepEqual(r.channels.at(-1), null);
  assert.equal(r.held(), 0);
  assert.equal(r.screen.visible, false);
  assert.equal(r.applied.at(-1)!.opts.state, 'off');
  assert.ok(r.applied.every((a) => a.id === DESK_FEED_ID));
  // Off the desk, keys do nothing and no event fires.
  r.key('KeyD');
  assert.equal(r.channels.length, 7);
  r.desk.dispose();
});

test('selection alone never moves the encounter state', () => {
  const r = rig();
  r.state('inspect');
  const seen: string[] = [];
  r.events.on('stairwell:state' as never, ((p: { state: string }) => seen.push(p.state)) as never);
  r.desk.enter();
  for (let i = 0; i < 8; i++) r.desk.cycle(1);
  r.desk.exit();
  assert.deepEqual(seen, []);
  r.desk.dispose();
});

test('only the selected camera set renders, and both sets are hidden off the desk', () => {
  const r = rig();
  const visible = () => [r.desk.liftCar.root.visible, r.approachRoot.visible];
  r.state('approach');
  assert.deepEqual(visible(), [false, false]);
  r.desk.enter();
  assert.deepEqual(visible(), [true, false]);
  r.desk.select(2);
  assert.deepEqual(visible(), [false, true]);
  r.desk.select(3);
  assert.deepEqual(visible(), [true, false]);
  r.desk.select(4);
  assert.deepEqual(visible(), [false, false]);
  r.desk.select(2);
  r.desk.exit();
  assert.deepEqual(visible(), [false, false]);
  assert.equal(r.screen.visible, false, 'a hidden screen means CameraFeeds renders nothing');
  r.desk.dispose();
});

for (const [name, fire] of [
  ['the first blow (assist)', (r: ReturnType<typeof rig>) => r.state('assist')],
  ['a level reset', (r: ReturnType<typeof rig>) => r.events.emit('level:reset', undefined as never)],
  ['a restart', (r: ReturnType<typeof rig>) => r.events.emit('game:restarted', undefined as never)],
  ['the title', (r: ReturnType<typeof rig>) => r.events.emit('game:mode', { mode: 'title' } as never)],
  ['disposal', (r: ReturnType<typeof rig>) => r.desk.dispose()],
] as const) {
  test(`${name} releases the desk input and view`, () => {
    const r = rig();
    r.state('motion_alert');
    r.desk.enter(3);
    assert.equal(r.held(), 1);
    fire(r);
    assert.equal(r.held(), 0);
    assert.equal(r.desk.active, false);
    assert.equal(r.channels.at(-1), null);
    assert.equal(r.screen.visible, false);
    assert.equal(r.framed(), null, 'the operator shot is released');
    assert.equal(r.walking(), false, 'the step to the desk is stopped');
    assert.equal(r.console.lit, null, 'no channel key stays lit');
    r.desk.dispose();
  });
}

test('the operator shot holds while seated and the lit key follows the channel', () => {
  const r = rig();
  r.state('inspect');
  assert.equal(r.console.lit, null);
  r.desk.enter();
  const centre = new THREE.Vector3(SCREEN.x, SCREEN.y, SCREEN.z);
  assert.deepEqual(r.framed(), centre);
  assert.equal(r.walking(), true, 'Okafor steps up to the desk');
  assert.equal(r.console.lit, 1);
  r.key('KeyD');
  assert.equal(r.console.lit, 2);
  r.key('ArrowLeft');
  r.key('ArrowLeft');
  assert.equal(r.console.lit, 4);
  assert.deepEqual(r.framed(), centre);
  r.key('KeyE');
  assert.equal(r.console.lit, null);
  assert.equal(r.framed(), null);
  r.desk.dispose();
});

test('disposal removes the key listener, the screen and the corridor set', () => {
  const r = rig();
  r.desk.dispose();
  r.desk.dispose();
  assert.equal(r.listeners.size, 0);
  assert.equal(r.screen.parent, null);
  assert.equal(r.approachDisposed(), 1);
  r.state('inspect');
  assert.equal(r.desk.available, false);
});

test('the controller cycles with the D-pad and leaves with B', () => {
  const r = rig();
  r.state('inspect');
  r.desk.enter();
  const frame = (pressed: string[], down: string[] = []) => ({ pressed: new Set(pressed), down: new Set(down), move: { x: 0, y: 0 } }) as never;
  assert.equal(r.desk.controller(frame(['Right'], ['Right'])), true);
  assert.equal(r.desk.channel, 2);
  r.desk.controller(frame(['B']));
  assert.equal(r.desk.active, false);
  assert.equal(r.desk.controller(frame(['B'])), false, 'off the desk the frame is not taken');
  r.desk.dispose();
});
