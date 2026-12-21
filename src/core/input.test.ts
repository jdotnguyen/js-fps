import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { ACTIONS, type Keymap } from '../data/types/keymap.ts';
import { EventBus } from './events.ts';
import { EMPTY_GAMEPAD, type GamepadFrame } from './gamepad.ts';
import { Input } from './input.ts';

// ep03-rootworks-to-relay D2: what was held through a locked shot must not move the player when control returns.

const keymap = Object.fromEntries(ACTIONS.map((a) => [a, [a]])) as Keymap;

function setup(t: TestContext) {
  const window = new EventTarget();
  const restore = ['window', 'document'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  Object.defineProperty(globalThis, 'window', { value: window, configurable: true });
  Object.defineProperty(globalThis, 'document', { value: new EventTarget(), configurable: true });
  const input = new Input({} as HTMLElement, keymap, new EventBus());
  t.after(() => {
    input.dispose();
    for (const [name, was] of restore) {
      if (was) Object.defineProperty(globalThis, name, was);
      else delete (globalThis as Record<string, unknown>)[name];
    }
  });
  const key = (type: 'keydown' | 'keyup', code: string): void => {
    window.dispatchEvent(Object.assign(new Event(type), { code, repeat: false }));
  };
  return { input, key };
}

const stick = (x: number, y: number, lookX = 0): GamepadFrame => ({ ...EMPTY_GAMEPAD, connected: true, move: { x, y }, look: { x: lookX, y: 0 } });

test('discardMovement drops held movement keys until pressed again, and leaves other keys held', (t) => {
  const { input, key } = setup(t);
  key('keydown', 'moveForward');
  key('keydown', 'sprint');
  key('keydown', 'interact');
  input.discardMovement();
  assert.equal(input.isDown('moveForward'), false);
  assert.equal(input.isDown('sprint'), false);
  assert.equal(input.wasPressed('moveForward'), false, 'a press from the same step is gone too');
  assert.equal(input.isDown('interact'), true);
  key('keydown', 'moveForward');
  assert.equal(input.isDown('moveForward'), true);
});

test('discardMovement ignores a held stick until it returns to neutral, keeping the look stick', (t) => {
  const { input } = setup(t);
  input.setGamepad(stick(0, -1));
  input.discardMovement();
  input.setGamepad(stick(0, -1, 1));
  assert.equal(input.isDown('moveForward'), false);
  assert.equal(input.controllerLooking, true);
  input.setGamepad(stick(0, 0));
  input.setGamepad(stick(0, -1));
  assert.equal(input.isDown('moveForward'), true);
});

test('discardMovement with a neutral stick takes the next push at once', (t) => {
  const { input } = setup(t);
  input.setGamepad(stick(0, 0));
  input.discardMovement();
  input.setGamepad(stick(1, 0));
  assert.equal(input.isDown('moveRight'), true);
});

test('a film releases held movement and interaction edges before the next view starts', t => {
  const { input, key } = setup(t);
  key('keydown', 'moveForward');
  key('keydown', 'interact');
  input.discardActions();
  assert.equal(input.isDown('moveForward'), false);
  assert.equal(input.wasPressed('interact'), false);
  assert.equal(input.isDown('interact'), false);
  key('keyup', 'interact');
  key('keydown', 'interact');
  assert.equal(input.wasPressed('interact'), true);
});
